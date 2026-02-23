# Lavin MCP

Remote MCP server providing live Swedish avalanche forecasts and education content.

- **Forecasts** from [lavinprognoser.se](https://lavinprognoser.se) (real-time)
- **Education** from [svelav.se](https://svelav.se) (bundled markdown)

## Connect

Add to Claude Code:

```bash
claude mcp add --transport http lavin https://lavin-mcp.molsby.workers.dev/mcp
```

Or add to `.mcp.json`:

```json
{
  "mcpServers": {
    "lavin": {
      "type": "http",
      "url": "https://lavin-mcp.molsby.workers.dev/mcp"
    }
  }
}
```

## Develop

```bash
npm install
npm run scrape   # fetch education content from svelav.se
npm run dev      # local server at localhost:8787
```

## Deploy

```bash
npx wrangler deploy
```
