import { createMcpHandler } from "agents/mcp";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { index, pages } from "./content.js";

interface Env {}

interface ForecastOverview {
  areaName: string;
  areas: string;
  risk: number;
  riskText: string;
  url: string;
  areaId: number;
  validToDate?: string;
}

function areaSlugFromUrl(url: string): string {
  // "/oversikt-alla-omraden/abisko_riksgransfjallen/" → "abisko_riksgransfjallen"
  const parts = url.replace(/\/$/, "").split("/");
  return parts[parts.length - 1];
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function createServer() {
  const server = new McpServer({
    name: "Lavin MCP",
    version: "1.0.0",
  });

  server.tool(
    "get_avalanche_forecast",
    "Get current avalanche danger forecasts for Swedish mountain areas from lavinprognoser.se. Without an area parameter, returns an overview of all areas with current danger levels and their slugs. With an area slug, returns a compact summary with risk level, recommendation, and instructions for drilling into specific sections. Current areas include: abisko_riksgransfjallen, kebnekaisefjallen, vastra_vindelfjallen, sodra_lapplandsfjallen, sodra_jamtlandsfjallen, vastra_harjedalsfjallen.",
    {
      area: z
        .string()
        .optional()
        .describe(
          "Area slug from the overview list. Omit for overview of all areas with slugs."
        ),
    },
    async ({ area }) => {
      // Always fetch the overview to get current areas
      const overviewRes = await fetch("https://lavinprognoser.se/index.json");
      if (!overviewRes.ok) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Failed to fetch forecast data: HTTP ${overviewRes.status}`,
            },
          ],
          isError: true,
        };
      }
      const overviewJson = (await overviewRes.json()) as any;
      const allAreas: ForecastOverview[] =
        overviewJson?.content?.areaPageLinksArea?.areaPageLinks ?? [];

      if (!area) {
        if (!allAreas.length) {
          return {
            content: [
              {
                type: "text" as const,
                text: "No forecast areas found.",
              },
            ],
            isError: true,
          };
        }
        const lines = allAreas.map(
          (a) =>
            `- **${a.areaName}** (${a.areas}): Risk ${a.risk} — ${a.riskText}  [slug: \`${areaSlugFromUrl(a.url)}\`]`
        );
        return {
          content: [
            {
              type: "text" as const,
              text: `# Lavinprognoser — Översikt\n\n${lines.join("\n")}\n\nUse get_avalanche_forecast with an area slug for a detailed summary.`,
            },
          ],
        };
      }

      // Fuzzy match area slug
      const match = allAreas.find((a) => {
        const slug = areaSlugFromUrl(a.url);
        return (
          slug === area ||
          slug.includes(area) ||
          a.areaName.toLowerCase().includes(area.toLowerCase())
        );
      });
      const resolvedSlug = match ? areaSlugFromUrl(match.url) : area;
      const areaName = match?.areaName || area;

      const res = await fetch(
        `https://lavinprognoser.se/oversikt-alla-omraden/${resolvedSlug}.json`
      );
      if (!res.ok) {
        const available = allAreas
          .map((a) => `\`${areaSlugFromUrl(a.url)}\` (${a.areaName})`)
          .join(", ");
        return {
          content: [
            {
              type: "text" as const,
              text: `Failed to fetch forecast for "${area}": HTTP ${res.status}. Available areas: ${available}`,
            },
          ],
          isError: true,
        };
      }

      const data = (await res.json()) as any;
      const f = data?.content?.forecast;
      if (!f) {
        return {
          content: [
            {
              type: "text" as const,
              text: `No forecast data found for "${area}".`,
            },
          ],
          isError: true,
        };
      }

      // Build compact summary
      const lines: string[] = [];
      lines.push(`# Lavinprognos: ${areaName}`);
      lines.push(`**Risknivå:** ${f.risk} — ${f.riskLabel || ""}`);
      if (f.validFrom || f.validTo) {
        lines.push(`**Giltig:** ${f.validFrom || "?"} till ${f.validTo || "?"}`);
      }
      if (f.recommendation) {
        lines.push(`\n## Rekommendation\n${f.recommendation}`);
      }
      if (f.probability) {
        lines.push(`\n## Sannolikhet\n${f.probability}`);
      }

      // List available sections for drill-down
      const availableSections: string[] = [];
      if (f.avalancheProblem?.problems?.length) {
        availableSections.push("avalanche_problems");
      }
      if (f.snowInfo?.content) {
        availableSections.push("snow_report");
      }
      if (f.weatherInfo?.content) {
        availableSections.push("weather");
      }
      if (f.trend?.trendContent) {
        availableSections.push("trend");
      }

      if (availableSections.length) {
        lines.push(`\n## Mer information`);
        lines.push(`Use get_forecast_section for details:`);
        for (const s of availableSections) {
          lines.push(
            `- get_forecast_section(area: "${resolvedSlug}", section: "${s}")`
          );
        }
      }

      return {
        content: [{ type: "text" as const, text: lines.join("\n") }],
      };
    }
  );

  server.tool(
    "get_forecast_section",
    "Get a specific section of the avalanche forecast for an area. Use get_avalanche_forecast first to see which sections are available.",
    {
      area: z.string().describe("Area slug, e.g. 'sodra_jamtlandsfjallen'"),
      section: z
        .enum(["avalanche_problems", "snow_report", "weather", "trend"])
        .describe("Which section to retrieve"),
    },
    async ({ area, section }) => {
      const res = await fetch(
        `https://lavinprognoser.se/oversikt-alla-omraden/${area}.json`
      );
      if (!res.ok) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Failed to fetch forecast for "${area}": HTTP ${res.status}`,
            },
          ],
          isError: true,
        };
      }

      const data = (await res.json()) as any;
      const f = data?.content?.forecast;
      if (!f) {
        return {
          content: [
            {
              type: "text" as const,
              text: `No forecast data found for "${area}".`,
            },
          ],
          isError: true,
        };
      }

      let text = "";

      if (section === "avalanche_problems") {
        const problems = f.avalancheProblem?.problems ?? [];
        if (!problems.length) {
          text = "Inga lavinproblem rapporterade.";
        } else {
          const parts: string[] = [`# Lavinproblem — ${area}\n`];
          for (const p of problems) {
            const name =
              p.description?.title || p.heading || `Problem ${p.index + 1}`;
            parts.push(`## ${name}`);
            // Sensitivity and spread
            if (p.spread) {
              const s = p.spread;
              const details: string[] = [];
              if (s.sensitivity) details.push(`**Känslighet:** ${s.sensitivity}`);
              if (s.spread) details.push(`**Utbredning:** ${s.spread}`);
              if (details.length) parts.push(details.join(" | "));
            }
            // Information items
            if (Array.isArray(p.information)) {
              for (const info of p.information) {
                if (info.description) parts.push(stripHtml(info.description));
              }
            }
            // Position
            if (p.position?.content) {
              parts.push(
                `**${p.position.heading || "Position"}:** ${stripHtml(p.position.content)}`
              );
            }
            parts.push("");
          }
          text = parts.join("\n");
        }
      } else if (section === "snow_report") {
        const raw = f.snowInfo?.content || "";
        text = `# Snörapport — ${area}\n\n${stripHtml(raw) || "Ingen snörapport tillgänglig."}`;
      } else if (section === "weather") {
        const raw = f.weatherInfo?.content || "";
        text = `# Väderprognos — ${area}\n\n${stripHtml(raw) || "Ingen väderprognos tillgänglig."}`;
      } else if (section === "trend") {
        const t = f.trend || {};
        const parts: string[] = [`# Trend — ${area}\n`];
        if (t.trendLabel) parts.push(`**Trend:** ${t.trendLabel}`);
        if (t.trendDate) parts.push(`**Datum:** ${t.trendDate}`);
        if (t.trendRisk) parts.push(`**Kommande risk:** ${t.trendRisk}`);
        if (t.trendContent) parts.push(`\n${stripHtml(t.trendContent)}`);
        text = parts.join("\n");
      }

      return {
        content: [{ type: "text" as const, text }],
      };
    }
  );

  server.tool(
    "list_avalanche_topics",
    "List all available avalanche education topics from SVELAV (Swedish avalanche education). Returns chapter structure with topic IDs you can use with get_avalanche_topic.",
    {},
    async () => {
      const chapters = new Map<number, typeof index>();
      for (const entry of index) {
        if (!chapters.has(entry.chapter)) {
          chapters.set(entry.chapter, []);
        }
        chapters.get(entry.chapter)!.push(entry);
      }

      const lines: string[] = ["# SVELAV Lavinutbildning — Innehåll\n"];
      for (const [chapter, entries] of chapters) {
        lines.push(`## Kapitel ${chapter}`);
        for (const e of entries) {
          lines.push(`- **${e.id}**: ${e.title} — ${e.description}`);
        }
        lines.push("");
      }
      lines.push(
        "Use get_avalanche_topic with a topic ID (e.g. '1-1', '2-3') to read the full content."
      );

      return {
        content: [{ type: "text" as const, text: lines.join("\n") }],
      };
    }
  );

  server.tool(
    "get_avalanche_topic",
    "Get the full educational content for a specific avalanche topic from SVELAV. Use list_avalanche_topics first to see available IDs.",
    {
      topic_id: z
        .string()
        .describe('Topic ID, e.g. "1-1", "2-3", "5-1"'),
    },
    async ({ topic_id }) => {
      const content = pages[topic_id];
      if (!content) {
        const available = index.map((e) => e.id).join(", ");
        return {
          content: [
            {
              type: "text" as const,
              text: `Topic "${topic_id}" not found. Available topics: ${available}`,
            },
          ],
          isError: true,
        };
      }

      return {
        content: [{ type: "text" as const, text: content }],
      };
    }
  );

  return server;
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/") {
      return new Response(
        JSON.stringify({
          name: "Lavin MCP Server",
          description:
            "Live avalanche forecasts and avalanche education for Swedish mountains",
          endpoints: {
            mcp: "/mcp",
            sse: "/sse",
          },
          tools: [
            "get_avalanche_forecast",
            "list_avalanche_topics",
            "get_avalanche_topic",
          ],
        }),
        {
          headers: { "content-type": "application/json" },
        }
      );
    }

    return createMcpHandler(createServer())(request, env, ctx);
  },
};
