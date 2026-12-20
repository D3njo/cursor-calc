# Cursor Calc ⬡

A static PWA to estimate [Cursor AI](https://cursor.sh) Composer session costs
across different models.

## Features

- **Workflow Steps** – configure model, input, cached-input, and output tokens per step
- **Presets** – start from common workflows like bugfixes, features, and refactors, with a one-step undo
- **Session Config** – set N sessions, default step model, review model, and review cadence
- **Model Editor** – add/edit/remove models with custom pricing ($/M tokens)
- **Persistence & Sharing** – save a custom default, reset, JSON import/export, and share links
- **Results** – cost breakdown, step-level detail, currency display, and plan coverage
- **PWA** – installable on mobile & desktop with scoped offline caching

## Usage

Live: [d3njo.github.io/cursor-calc](https://d3njo.github.io/cursor-calc)

Open `index.html` directly or serve the repository root with any static file server.

Examples:

```bash
# Python 3
python -m http.server 8000

# Node.js (without installing a project dependency)
npx serve .
```

Then open `http://localhost:8000` for Python or the URL printed by `npx serve`.

## Model catalog

The list of Cursor models and their prices lives in [`models.json`](./models.json)
and is loaded same-origin at startup (no CORS, works offline once cached).
A scheduled GitHub Action (`.github/workflows/update-models.yml`) refreshes the
catalog once a day via [`scripts/update-models.mjs`](./scripts/update-models.mjs).
The script reads the official markdown docs at
[docs.grok.com/build/agents-window/models-and-pricing](https://docs.grok.com/build/agents-window/models-and-pricing)
(legacy `cursor.com/docs/models-and-pricing` redirects there; the same path
serves markdown when requested with `Accept: text/markdown`). Current docs list
per-model rates as bullets; older markdown tables and the HTML pricing tables
are still accepted as fallbacks. It commits any pricing changes automatically.
To refresh on demand, run the workflow manually from the **Actions** tab, or run
`node scripts/update-models.mjs` locally.

**Gemini 3.5 Flash** and all other catalog models come from `models.json`. You can still
add your own custom models in the Models tab. Saves that still reference the old
built-in `custom-gemini-3-5-flash` id are migrated to the catalog entry on load.

The scraper prefers markdown via content negotiation, falls back to HTML tables,
and retries invalid/empty bodies. When pricing is unchanged it still refreshes
`checkedAt` (and `updatedAt` if the catalog had not been verified in a while).
If the raw docs body has not changed for more than four days, the workflow logs
a GitHub warning so a stale CDN response is easier to spot without failing the run.

## Tests

```bash
node --test scripts/calc.test.mjs scripts/parse-pricing.test.mjs
node scripts/update-models.mjs
```

Each catalog model includes `notes` and parsed `rules` from the docs (cache
discounts, 2× input above 200k, Max Mode waivers, etc.). The app applies these
in cost estimates when you enable **Max Mode** or exceed token thresholds.

## Validation

Serve the static files and load the app in a browser. Token fields match the
usage dashboard: input (non-cache), cache read, cache write, and output.
