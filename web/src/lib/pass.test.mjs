import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("./pass.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const { passabilityScore } = await import(
  "data:text/javascript;base64," + Buffer.from(compiled).toString("base64")
);

const safe = { tempC: 0, snowfall: 0, windspeed: 0, visibility: 10_000 };

function expectBand(overrides, expected) {
  const values = { ...safe, ...overrides };
  assert.equal(
    passabilityScore(values.tempC, values.snowfall, values.windspeed, values.visibility),
    expected
  );
}

test("snowfall boundaries are inclusive", () => {
  expectBand({ snowfall: 0.99 }, "go");
  expectBand({ snowfall: 1 }, "chains");
  expectBand({ snowfall: 2 }, "hold");
  expectBand({ snowfall: 5 }, "closed");
});

test("temperature boundaries are inclusive", () => {
  expectBand({ tempC: -2.9 }, "go");
  expectBand({ tempC: -3 }, "chains");
  expectBand({ tempC: -6 }, "hold");
  expectBand({ tempC: -10 }, "closed");
});

test("wind boundaries are inclusive", () => {
  expectBand({ windspeed: 29.9 }, "go");
  expectBand({ windspeed: 30 }, "chains");
  expectBand({ windspeed: 50 }, "hold");
  expectBand({ windspeed: 70 }, "closed");
});

test("visibility boundaries match the published bands", () => {
  expectBand({ visibility: 500 }, "go");
  expectBand({ visibility: 499 }, "chains");
  expectBand({ visibility: 200 }, "chains");
  expectBand({ visibility: 199 }, "hold");
  expectBand({ visibility: 100 }, "hold");
  expectBand({ visibility: 99 }, "closed");
});

test("the most severe signal wins across variables", () => {
  expectBand({ snowfall: 1, windspeed: 70 }, "closed");
});
