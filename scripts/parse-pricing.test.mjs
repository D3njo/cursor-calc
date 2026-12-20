import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseModelsFromMarkdown,
  parseModelsFromMarkdownLists,
  parseAutoPoolFromMarkdown,
  applyNotesToModels,
  catalogIsStale,
} from "./update-models.mjs";

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "pricing-snippet.md");
const LIST_FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "pricing-list-snippet.md");

test("parseModelsFromMarkdown extracts API model rows", () => {
  const md = readFileSync(FIXTURE, "utf8");
  const models = parseModelsFromMarkdown(md);
  assert.ok(models.length >= 2);
  const sonnet = models.find((m) => m.name === "Claude 4.6 Sonnet");
  assert.ok(sonnet);
  assert.equal(sonnet.inputP, 3);
  assert.equal(sonnet.cacheP, 0.3);
  assert.equal(sonnet.cacheWriteP, 3.75);
  assert.equal(sonnet.outputP, 15);
  assert.ok(sonnet.rules?.maxModeWaivesLongSurcharge);
  const gpt = models.find((m) => m.name === "GPT-5.4");
  assert.equal(gpt.rules?.cachedInputDiscountPct, 90);
  assert.equal(gpt.rules?.fastModeAvailable, true);
  assert.equal(gpt.rules?.fastModeMultiplier, 2);
  const sonnet1m = models.find((m) => m.name === "Claude 4 Sonnet 1M");
  assert.equal(sonnet1m.rules?.longContextInputMultiplier, 2);
  const composer = models.find((m) => m.name === "Composer 2.5");
  assert.equal(composer.cacheWriteP, 0);
});

test("catalogIsStale is false for a recent timestamp", () => {
  assert.equal(catalogIsStale(new Date().toISOString()), false);
});

test("catalogIsStale is true for timestamps older than the stale window", () => {
  const old = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
  assert.equal(catalogIsStale(old), true);
});

test("parseAutoPoolFromMarkdown extracts Auto + Composer rates", () => {
  const md = readFileSync(FIXTURE, "utf8");
  const pool = parseAutoPoolFromMarkdown(md);
  assert.ok(pool);
  assert.equal(pool.inputP, 1.25);
  assert.equal(pool.cacheWriteP, 1.25);
  assert.equal(pool.cacheP, 0.25);
  assert.equal(pool.outputP, 6);
});

test("parseModelsFromMarkdownLists extracts bullet-list rates from current docs", () => {
  const md = readFileSync(LIST_FIXTURE, "utf8");
  const models = parseModelsFromMarkdownLists(md);
  assert.equal(models.length, 7);

  const composerFast = models.find((m) => m.name === "Composer 2.5 (Fast)");
  assert.ok(composerFast);
  assert.equal(composerFast.inputP, 3);
  assert.equal(composerFast.cacheP, 0.5);
  assert.equal(composerFast.cacheWriteP, 0);
  assert.equal(composerFast.outputP, 15);

  const sonnet = models.find((m) => m.name === "Claude Sonnet 5.5");
  assert.equal(sonnet.inputP, 2);
  assert.equal(sonnet.cacheWriteP, 2.5);
  assert.equal(sonnet.cacheP, 0.1);
  assert.equal(sonnet.outputP, 10);

  const ember = models.find((m) => m.name === "Muse Ember 1.1");
  assert.ok(ember);
  assert.equal(ember.inputP, 0);
  assert.equal(ember.outputP, 0);
  assert.equal(ember.rules?.free, true);

  const older = models.find((m) => m.name === "Claude 4.6 Sonnet");
  assert.equal(older.rules?.older, true);
  assert.match(older.notes, /Older model/);

  const fastMode = models.find((m) => m.name === "Claude Opus 4.7 (fast mode)");
  assert.ok(fastMode);
  assert.equal(fastMode.inputP, 30);
  assert.equal(fastMode.rules?.isFastModeVariant, true);
});

test("parseModelsFromMarkdown still reads legacy pricing tables", () => {
  const md = readFileSync(FIXTURE, "utf8");
  const models = parseModelsFromMarkdown(md);
  assert.ok(models.length >= 2);
});

test("applyNotesToModels attaches HTML docs notes to new catalog models", () => {
  const models = parseModelsFromMarkdownLists(readFileSync(LIST_FIXTURE, "utf8"));
  const html = `
    <ul>
      <li><span>Claude Sonnet 5.5:</span> Requires Max Mode on legacy request-based plans</li>
      <li><span>Claude Sonnet 5.5:</span> Up to 1M tokens with extended context at the same per-token rates (no long-context surcharge)</li>
      <li><span>Grok 4.7:</span> Fast mode is available at 2x pricing</li>
      <li><span>Grok 4.7:</span> Long context (&gt;256k input tokens) is billed at 2x standard rates, up to 500k</li>
    </ul>`;
  const annotated = applyNotesToModels(models, html);
  const sonnet = annotated.find((m) => m.name === "Claude Sonnet 5.5");
  assert.equal(sonnet.rules?.requiresMaxMode, true);
  assert.equal(sonnet.rules?.maxModeWaivesLongSurcharge, true);
  const grok = annotated.find((m) => m.name === "Grok 4.7");
  assert.equal(grok.rules?.fastModeAvailable, true);
  assert.equal(grok.rules?.fastModeMultiplier, 2);
  assert.equal(grok.rules?.longContextThresholdK, 256);
});
