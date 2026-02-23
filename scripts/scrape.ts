import * as cheerio from "cheerio";
import TurndownService from "turndown";
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";

const BASE = "https://svelav.se/lavinkunskap/lavinkunskap";

interface Page {
  id: string;
  slug: string;
  title: string;
  chapter: number;
  description: string;
}

const PAGES: Page[] = [
  // Chapter 1: Grundkurs
  {
    id: "1-0",
    slug: "grundkurs",
    title: "Lavinkunskap - inledning",
    chapter: 1,
    description: "Introduktion till lavinkunskap och varför det är viktigt",
  },
  {
    id: "1-1",
    slug: "grundkurs/1-1-vem-behover-kunskap-om-laviner",
    title: "Vem behöver kunskap om laviner och varför?",
    chapter: 1,
    description:
      "Vilka som behöver lavinkunskap och varför det är livsviktigt",
  },
  {
    id: "1-2",
    slug: "grundkurs/del-2",
    title: "Fakta om laviner",
    chapter: 1,
    description: "Grundläggande fakta om laviner och lavintyper",
  },
  {
    id: "1-3",
    slug: "grundkurs/vem-behover-kunskap-om-laviner",
    title: "Hur uppstår laviner?",
    chapter: 1,
    description: "Hur och varför laviner bildas",
  },
  {
    id: "1-4",
    slug: "grundkurs/avsnitt-14-kunskapstest-1",
    title: "Kunskapstest 1",
    chapter: 1,
    description: "Test av grundläggande lavinkunskap",
  },
  // Chapter 2: Var förberedd
  {
    id: "2-0",
    slug: "del-2-var-forberedd",
    title: "Förberedelser - inledning",
    chapter: 2,
    description: "Introduktion till förberedelser inför tur i lavinterräng",
  },
  {
    id: "2-1",
    slug: "del-2-var-forberedd/avsnitt-21-utbildning-utrustning-och-ovning",
    title: "Utbildning, utrustning och övning",
    chapter: 2,
    description: "Vilken utbildning, utrustning och övning som behövs",
  },
  {
    id: "2-2",
    slug: "del-2-var-forberedd/avsnitt-22-informationsinsamling-och-turplanering",
    title: "Informationsinsamling och turplanering",
    chapter: 2,
    description: "Hur man samlar information och planerar turer",
  },
  {
    id: "2-3",
    slug: "del-2-var-forberedd/23-klassning-av-lavinterrang",
    title: "Klassning av lavinterräng",
    chapter: 2,
    description: "Hur lavinterräng klassificeras och bedöms",
  },
  {
    id: "2-4",
    slug: "del-2-var-forberedd/del-24-om-lavinskalan",
    title: "Om lavinskalan",
    chapter: 2,
    description: "Den europeiska lavinskalan och dess nivåer",
  },
  {
    id: "2-5",
    slug: "del-2-var-forberedd/del-25-lavinprognoser",
    title: "Lavinprognoser",
    chapter: 2,
    description: "Vad lavinprognoser är och var man hittar dem",
  },
  {
    id: "2-6",
    slug: "del-2-var-forberedd/del-26-att-forsta-en-lavinprognos",
    title: "Att förstå en lavinprognos",
    chapter: 2,
    description: "Hur man tolkar och förstår en lavinprognos",
  },
  {
    id: "2-7",
    slug: "del-2-var-forberedd/del-27-lokal-bedomning-av-lavinfara",
    title: "Lokal bedömning av lavinfara",
    chapter: 2,
    description: "Hur man gör lokala bedömningar av lavinfaran",
  },
  {
    id: "2-8",
    slug: "del-2-var-forberedd/avsnitt-28-kunskapstest-2",
    title: "Kunskapstest 2",
    chapter: 2,
    description: "Test av kunskaper om förberedelser",
  },
  // Chapter 3: Medvetenhet
  {
    id: "3-0",
    slug: "del-3-medvetenhet",
    title: "Medvetenhet och risk - inledning",
    chapter: 3,
    description:
      "Introduktion till riskmedvetenhet och beslutsfattande i lavinterräng",
  },
  {
    id: "3-1",
    slug: "del-3-medvetenhet/avsnitt-31-beslutsfattande",
    title: "Beslutsfattande",
    chapter: 3,
    description: "Hur man fattar bra beslut i lavinterräng",
  },
  {
    id: "3-2",
    slug: "del-3-medvetenhet/avsnitt-32-manskliga-faktorer",
    title: "Mänskliga faktorer",
    chapter: 3,
    description:
      "Mänskliga faktorer som påverkar beslutsfattande och riskbedömning",
  },
  {
    id: "3-3",
    slug: "del-3-medvetenhet/avsnitt-33-riskhantering",
    title: "Riskhantering",
    chapter: 3,
    description: "Strategier och metoder för riskhantering",
  },
  {
    id: "3-4",
    slug: "del-3-medvetenhet/avsnitt-34-kunskapstest-3",
    title: "Kunskapstest 3",
    chapter: 3,
    description: "Test av kunskaper om riskmedvetenhet",
  },
  // Chapter 4: Var uppmärksam
  {
    id: "4-0",
    slug: "del-4-var-uppmarksam",
    title: "Uppmärksamhet - inledning",
    chapter: 4,
    description:
      "Introduktion till vad man ska vara uppmärksam på i lavinterräng",
  },
  {
    id: "4-1",
    slug: "del-4-var-uppmarksam/del-41-sakra-vagval-i-lavinterrang",
    title: "Säkra vägval i lavinterräng",
    chapter: 4,
    description: "Hur man väljer säkra vägar genom lavinterräng",
  },
  {
    id: "4-2",
    slug: "del-4-var-uppmarksam/del-42-var-kan-laviner-starta",
    title: "Var kan laviner starta?",
    chapter: 4,
    description: "Vilka platser och förhållanden som gör att laviner startar",
  },
  {
    id: "4-3",
    slug: "del-4-var-uppmarksam/avsnitt-43-tydliga-tecken-pa-lavinfara",
    title: "Tydliga tecken på lavinfara",
    chapter: 4,
    description: "Hur man identifierar tecken på lavinfara i terrängen",
  },
  {
    id: "4-4",
    slug: "del-4-var-uppmarksam/avsnitt-44-riskhantering-ute-pa-fjallet",
    title: "Riskhantering ute på fjället",
    chapter: 4,
    description: "Praktisk riskhantering under tur i fjällen",
  },
  {
    id: "4-5",
    slug: "del-4-var-uppmarksam/avsnitt-45-kunskapstest-avsnitt-4",
    title: "Kunskapstest 4",
    chapter: 4,
    description: "Test av kunskaper om uppmärksamhet i lavinterräng",
  },
  // Chapter 5: Att vara redo
  {
    id: "5-0",
    slug: "kapitel-5-att-vara-redo-nar-det-hander",
    title: "Att vara redo när det händer - inledning",
    chapter: 5,
    description: "Introduktion till lavinräddning och beredskap",
  },
  {
    id: "5-1",
    slug: "kapitel-5-att-vara-redo-nar-det-hander/avsnitt-51-kamratraddning",
    title: "Kamraträddning",
    chapter: 5,
    description:
      "Hur man genomför kamraträddning vid lavinolycka",
  },
  {
    id: "5-2",
    slug: "kapitel-5-att-vara-redo-nar-det-hander/organiserad-raddning",
    title: "Organiserad räddning",
    chapter: 5,
    description: "Hur organiserad räddning fungerar vid lavinolyckor",
  },
  {
    id: "5-3",
    slug: "kapitel-5-att-vara-redo-nar-det-hander/53-kunskapstest-5",
    title: "Kunskapstest 5",
    chapter: 5,
    description: "Test av kunskaper om lavinräddning",
  },
  // Chapter 6: Filmer
  {
    id: "6-0",
    slug: "6-tva-filmer-for-repetition-och-summering",
    title: "Filmer för repetition och summering",
    chapter: 6,
    description: "Sammanfattande filmer om lavinkunskap",
  },
  // Chapter 7: Quiz
  {
    id: "7-0",
    slug: "7-svelav-lavinquiz",
    title: "SVELAV Lavinquiz",
    chapter: 7,
    description: "Avslutande quiz för att testa dina lavinkunskaper",
  },
];

const CONTENT_DIR = join(import.meta.dirname!, "..", "content");
const SRC_DIR = join(import.meta.dirname!, "..", "src");

const turndown = new TurndownService({
  headingStyle: "atx",
  codeBlockStyle: "fenced",
});

// Remove images (they won't render in MCP context)
turndown.addRule("removeImages", {
  filter: "img",
  replacement: () => "",
});

// Remove iframes (videos, embeds)
turndown.addRule("removeIframes", {
  filter: "iframe",
  replacement: () => "",
});

async function scrapePage(page: Page): Promise<string> {
  const url = `${BASE}/${page.slug}/`;
  console.log(`  Fetching ${page.id}: ${url}`);

  const res = await fetch(url);
  if (!res.ok) {
    console.error(`  Failed to fetch ${url}: ${res.status}`);
    return `# ${page.title}\n\nContent could not be fetched.`;
  }

  const html = await res.text();
  const $ = cheerio.load(html);

  // Try multiple selectors for main content
  const selectors = [
    ".entry-content",
    "article .content",
    "article",
    ".post-content",
    ".page-content",
    "main",
    "#content",
    ".site-content",
  ];

  let contentHtml = "";
  for (const selector of selectors) {
    const el = $(selector);
    if (el.length > 0) {
      // Remove navigation elements, sidebars, menus
      el.find("nav, .sidebar, .menu, .widget, .footer, .navigation, .nav-links, .breadcrumb").remove();
      contentHtml = el.html() || "";
      if (contentHtml.trim().length > 100) {
        console.log(`  Found content with selector: ${selector} (${contentHtml.length} chars)`);
        break;
      }
    }
  }

  if (!contentHtml || contentHtml.trim().length < 100) {
    // Fallback: extract body content minus obvious non-content elements
    const body = $("body");
    body.find("header, footer, nav, script, style, .sidebar, .menu, .widget, .navigation").remove();
    contentHtml = body.html() || "";
    console.log(`  Using body fallback (${contentHtml.length} chars)`);
  }

  const markdown = turndown.turndown(contentHtml);

  // Clean up excessive whitespace
  const cleaned = markdown
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\s+$/gm, "")
    .trim();

  return `# ${page.title}\n\n${cleaned}`;
}

async function main() {
  console.log("Scraping svelav.se education content...\n");

  mkdirSync(CONTENT_DIR, { recursive: true });
  mkdirSync(SRC_DIR, { recursive: true });

  const results: { page: Page; markdown: string }[] = [];

  // Scrape pages sequentially to be polite to the server
  for (const page of PAGES) {
    const markdown = await scrapePage(page);
    results.push({ page, markdown });

    // Write markdown file
    const filename = `${page.id}.md`;
    writeFileSync(join(CONTENT_DIR, filename), markdown, "utf-8");

    // Small delay to be polite
    await new Promise((r) => setTimeout(r, 500));
  }

  // Write index.json
  const index = PAGES.map((p) => ({
    id: p.id,
    title: p.title,
    chapter: p.chapter,
    description: p.description,
  }));
  writeFileSync(
    join(CONTENT_DIR, "index.json"),
    JSON.stringify(index, null, 2),
    "utf-8"
  );
  console.log(`\nWrote ${PAGES.length} markdown files + index.json to content/`);

  // Generate src/content.ts
  const contentTs = generateContentModule(results);
  writeFileSync(join(SRC_DIR, "content.ts"), contentTs, "utf-8");
  console.log("Generated src/content.ts");
}

function generateContentModule(
  results: { page: Page; markdown: string }[]
): string {
  const indexEntries = results.map(({ page }) => ({
    id: page.id,
    title: page.title,
    chapter: page.chapter,
    description: page.description,
  }));

  const pageEntries = results
    .map(({ page, markdown }) => {
      const escaped = markdown.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$/g, "\\$");
      return `  "${page.id}": \`${escaped}\``;
    })
    .join(",\n");

  return `// Auto-generated by scripts/scrape.ts — do not edit manually
export interface TopicEntry {
  id: string;
  title: string;
  chapter: number;
  description: string;
}

export const index: TopicEntry[] = ${JSON.stringify(indexEntries, null, 2)};

export const pages: Record<string, string> = {
${pageEntries}
};
`;
}

main().catch(console.error);
