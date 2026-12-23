import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

// Load exportUtils directly via TS transpile strip-types or simple TS evaluation
import ts from "typescript";

const srcPath = path.resolve(process.cwd(), "lib/exportUtils.ts");
const source = readFileSync(srcPath, "utf8");
const transpiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

const mod = { exports: {} };
const fn = new Function("exports", "module", transpiled);
fn(mod.exports, mod);
const { escapeCsvCell, buildCsvString, parseCsvText, formatTime12h } = mod.exports;

// Test CSV Escaping & BOM-ready output
assert.equal(escapeCsvCell('₹1,250 "Net"'), '"₹1,250 ""Net"""');
assert.equal(escapeCsvCell(null), "");

const csv = buildCsvString(["Name", "Amount"], [["Rahul", "₹5,000"], ["Anita\nSite", "1200"]]);
assert.ok(csv.includes('"₹5,000"'));
assert.ok(csv.includes('"Anita\nSite"'));

// Test CSV parsing (with UTF-8 BOM & quoted commas)
const parsed = parseCsvText('\uFEFFname,email,notes\r\n"Rahul Sharma","rahul@example.com","Bhilwara, RJ"\r\n');
assert.equal(parsed.length, 1);
assert.equal(parsed[0].name, "Rahul Sharma");
assert.equal(parsed[0].notes, "Bhilwara, RJ");

// Test 12-hour AM/PM formatting (prevents 7:00 AM / 7:00 PM confusion)
assert.equal(formatTime12h("07:00"), "7:00 AM");
assert.equal(formatTime12h("19:00"), "7:00 PM");
assert.equal(formatTime12h("09:30"), "9:30 AM");
assert.equal(formatTime12h("12:00"), "12:00 PM");
assert.equal(formatTime12h("00:15"), "12:15 AM");

console.log("[PASS] exportUtils unit tests (CSV escaping, UTF-8 BOM/₹, parser, 12h AM/PM formatter)");
