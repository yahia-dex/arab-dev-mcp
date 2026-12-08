import assert from "node:assert/strict";
import { test } from "node:test";
import { bumpSemver, compareSemver, inspectSemver, satisfiesSemver } from "../src/lib/semver.js";
import { parseDotenv, stringifyDotenv } from "../src/lib/env-parse.js";
import { markdownTable } from "../src/lib/markdown.js";
import { flattenJson, getJsonPath, unflattenJson } from "../src/lib/json-path.js";
import { buildUrl, editUrlParams, parseUrl, resolveUrl } from "../src/lib/urls.js";
import { convertBase, convertCase, formatBytes, parseBytes, renderTemplate } from "../src/lib/dev-strings.js";
import { convertTime } from "../src/lib/timezones.js";
import { estimateTokens } from "../src/lib/tokens.js";

test("semantic versions parse, compare and bump", () => {
  const parsed = inspectSemver("v2.1.3-rc.1+build.5");
  assert.equal(parsed.valid, true);
  assert.equal(parsed.parsed?.major, 2);
  assert.equal(parsed.parsed?.minor, 1);
  assert.equal(parsed.parsed?.patch, 3);
  assert.deepEqual(parsed.parsed?.prerelease, ["rc", "1"]);
  assert.deepEqual(parsed.parsed?.build, ["build", "5"]);
  assert.equal(inspectSemver("1.2").valid, false);
  assert.match(inspectSemver("nope").error ?? "", /not a semantic version/);

  assert.equal(compareSemver("1.0.0", "1.0.1"), -1);
  assert.equal(compareSemver("1.0.0", "1.0.0"), 0);
  assert.equal(compareSemver("1.0.0-alpha", "1.0.0"), -1);
  assert.equal(compareSemver("1.0.0-alpha.2", "1.0.0-alpha.10"), -1);

  assert.equal(bumpSemver("1.4.2", "major"), "2.0.0");
  assert.equal(bumpSemver("1.4.2", "minor"), "1.5.0");
  assert.equal(bumpSemver("1.4.2", "patch"), "1.4.3");
  assert.equal(bumpSemver("1.4.2", "prerelease"), "1.4.3-beta.0");
  assert.equal(bumpSemver("1.4.3-beta.0", "prerelease"), "1.4.3-beta.1");
  assert.equal(bumpSemver("1.4.2", "premajor", "rc"), "2.0.0-rc.0");
});

test("version ranges follow caret, tilde, comparator, wildcard and union rules", () => {
  assert.equal(satisfiesSemver("1.4.2", "^1.2.0").satisfies, true);
  assert.equal(satisfiesSemver("2.0.0", "^1.2.0").satisfies, false);
  assert.equal(satisfiesSemver("0.2.5", "^0.2.0").satisfies, true);
  assert.equal(satisfiesSemver("0.3.0", "^0.2.0").satisfies, false);
  assert.equal(satisfiesSemver("1.2.9", "~1.2.0").satisfies, true);
  assert.equal(satisfiesSemver("1.3.0", "~1.2.0").satisfies, false);
  assert.equal(satisfiesSemver("1.2.3", ">=1.0.0 <2.0.0").satisfies, true);
  assert.equal(satisfiesSemver("1.2.3", "1.2.x").satisfies, true);
  assert.equal(satisfiesSemver("1.3.0", "1.2.x").satisfies, false);
  assert.equal(satisfiesSemver("1.2.3", "2.0.0 || 1.2.3").satisfies, true);
  assert.equal(satisfiesSemver("1.2.3", "1.0.0 - 1.5.0").satisfies, true);
  assert.equal(satisfiesSemver("2.0.0-rc.1", "^1.0.0").satisfies, false);
  assert.equal(satisfiesSemver("1.2.3", "*").satisfies, true);
});

test(".env parsing handles quotes, export, escapes and reports problems", () => {
  const parsed = parseDotenv(
    ['# comment', "export A=1", 'B="two words"', "C='lit $x'", 'D="line1\\nline2"', "E=plain # trailing", "A=3", "bad line", "9N=no"].join("\n"),
  );
  assert.equal(parsed.values.A, "3");
  assert.equal(parsed.values.B, "two words");
  assert.equal(parsed.values.C, "lit $x");
  assert.equal(parsed.values.D, "line1\nline2");
  assert.equal(parsed.values.E, "plain");
  assert.deepEqual(parsed.duplicates, ["A"]);
  assert.equal(parsed.errors.length, 2);
  assert.equal(parsed.errors[0].line, 8);
  assert.match(parsed.errors[1].message, /not a valid variable name/);
  assert.equal(parsed.count, 6);

  const multi = parseDotenv('KEY="first\nsecond"\nOTHER=1');
  assert.equal(multi.values.KEY, "first\nsecond");
  assert.equal(multi.values.OTHER, "1");

  const rendered = stringifyDotenv({ A: "1", B: "two words" });
  assert.equal(rendered, 'A=1\nB="two words"');
});

test("Markdown tables align numeric columns and escape pipes", () => {
  const table = markdownTable([
    { name: "أحمد", score: 92, note: "a|b" },
    { name: "منى", score: 88, note: "ok" },
  ]);
  assert.deepEqual(table.alignments, ["left", "right", "left"]);
  assert.ok(table.markdown.split("\n")[1].includes("----:"));
  assert.ok(table.markdown.includes("a\\|b"));
  assert.equal(table.rows, 2);

  const arrays = markdownTable([["a", 1], ["bb", 22]], { columns: ["k", "v"] });
  assert.ok(arrays.markdown.startsWith("| k "));
  assert.throws(() => markdownTable([]), /non-empty array/);
});

test("JSON paths read values and flatten/unflatten round-trips", () => {
  const doc = { user: { id: 7, roles: ["admin", "dev"] }, items: [{ name: "a" }, { name: "b" }], meta: { id: 9 } };
  const names = getJsonPath(doc, "$.items[*].name");
  assert.deepEqual(names.matches.map((m) => m.value), ["a", "b"]);
  assert.deepEqual(names.matches.map((m) => m.path), ["$.items[0].name", "$.items[1].name"]);

  const ids = getJsonPath(doc, "$..id");
  assert.deepEqual(ids.matches.map((m) => m.value).sort(), [7, 9]);
  assert.equal(getJsonPath(doc, "$.user.roles[1]").matches[0].value, "dev");
  assert.equal(getJsonPath(doc, "$.user.roles[-1]").matches[0].value, "dev");
  assert.equal(getJsonPath(doc, "$.missing").count, 0);
  assert.throws(() => getJsonPath(doc, "$.user["), /unclosed/);

  const flat = flattenJson({ a: { b: [1, 2] }, c: "x", d: {}, e: [] });
  assert.deepEqual(flat.flat, { "$.a.b[0]": 1, "$.a.b[1]": 2, "$.c": "x", "$.d": {}, "$.e": [] });
  assert.equal(flat.keys, 5);
  const back = unflattenJson(flat.flat);
  assert.deepEqual(back.value, { a: { b: [1, 2] }, c: "x", d: {}, e: [] });
});

test("URLs parse, build, edit and resolve", () => {
  const parsed = parseUrl("https://ex.com:8443/p?a=1&a=2&b=x#f");
  assert.equal(parsed.hostname, "ex.com");
  assert.equal(parsed.port, "8443");
  assert.deepEqual(parsed.query.a, ["1", "2"]);
  assert.equal(parsed.params.length, 3);
  assert.equal(parseUrl("../x", { base: "https://ex.com/a/b" }).pathname, "/x");

  const built = buildUrl({ host: "api.ex.com", pathname: "/v1/items", query: { q: "مصر", page: 2, tag: ["a", "b"] }, hash: "top" });
  assert.equal(built.href, "https://api.ex.com/v1/items?q=%D9%85%D8%B5%D8%B1&page=2&tag=a&tag=b#top");
  assert.throws(() => buildUrl({ pathname: "/" }), /host is required/);

  const edited = editUrlParams("https://ex.com/p?a=1&z=9", { set: { b: 2, a: null }, remove: ["z"] });
  assert.equal(edited.href, "https://ex.com/p?b=2");
  assert.equal(edited.changed, 3);

  assert.deepEqual(resolveUrl("https://ex.com/a/b", "../c?x=1"), { href: "https://ex.com/c?x=1", sameOrigin: true });
  assert.equal(resolveUrl("https://ex.com/a", "https://other.com/x").sameOrigin, false);
});

test("identifier casing converts between the common styles", () => {
  assert.equal(convertCase("arab dev MCP_server v2", "camel").output, "arabDevMcpServerV2");
  assert.equal(convertCase("arab dev MCP_server v2", "pascal").output, "ArabDevMcpServerV2");
  assert.equal(convertCase("arab dev MCP_server v2", "snake").output, "arab_dev_mcp_server_v2");
  assert.equal(convertCase("arab dev MCP_server v2", "kebab").output, "arab-dev-mcp-server-v2");
  assert.equal(convertCase("arab dev MCP_server v2", "constant").output, "ARAB_DEV_MCP_SERVER_V2");
  assert.equal(convertCase("arab dev MCP_server v2", "title").output, "Arab Dev Mcp Server V2");
  assert.equal(convertCase("arab dev", "dot").output, "arab.dev");
  assert.equal(convertCase("اسم المشروع", "snake").output, "اسم_المشروع");
  assert.throws(() => convertCase("---", "camel"), /no letters/);
});

test("byte sizes format and parse", () => {
  assert.equal(formatBytes(1536).formatted, "1.5 kB");
  assert.equal(formatBytes(1536, { system: "iec" }).formatted, "1.5 KiB");
  assert.equal(formatBytes(999).formatted, "999 B");
  assert.equal(formatBytes(1024 ** 3 * 2.5, { decimals: 2 }).formatted, "2.68 GB");
  assert.equal(parseBytes("1.5 MB").bytes, 1572864);
  assert.equal(parseBytes("512kb").bytes, 524288);
  assert.equal(parseBytes("2 GiB").bytes, 2147483648);
  assert.equal(parseBytes("100").bytes, 100);
  assert.throws(() => parseBytes("10 lightyears"), /unknown size unit/);
});

test("timezone conversion shows both sides and the offset gap", () => {
  const tokyo = convertTime("2026-07-01T09:00", { from: "Africa/Cairo", to: "Asia/Tokyo" });
  assert.equal(tokyo.assumed, true);
  assert.equal(tokyo.instant, "2026-07-01T06:00:00.000Z");
  assert.equal(tokyo.from.local, "2026-07-01 09:00:00");
  assert.equal(tokyo.to.local, "2026-07-01 15:00:00");
  assert.equal(tokyo.differenceHours, 6);
  assert.equal(tokyo.from.offset, "+03:00");
  assert.equal(tokyo.to.weekday, "Wednesday");

  const winter = convertTime("2026-01-15T09:00:00Z", { to: "Europe/London" });
  assert.equal(winter.assumed, false);
  assert.equal(winter.from.local, "2026-01-15 11:00:00");
  assert.equal(winter.to.local, "2026-01-15 09:00:00");
  assert.equal(winter.sameDate, true);
  assert.throws(() => convertTime("tomorrow", { to: "UTC" }), /cannot read/);
});

test("templates fill placeholders and report what is missing", () => {
  const filled = renderTemplate("أهلاً {{name}}، {{city|القاهرة}}", { name: "يحيى" });
  assert.equal(filled.output, "أهلاً يحيى، القاهرة");
  assert.equal(filled.replaced, 2);
  assert.deepEqual(filled.missing, []);

  const kept = renderTemplate("{{a}} {{b}}", { a: 1 });
  assert.equal(kept.output, "1 {{b}}");
  assert.deepEqual(kept.missing, ["b"]);
  assert.deepEqual(kept.unused, []);

  assert.equal(renderTemplate("{{b}}", {}, { missing: "empty" }).output, "");
  assert.throws(() => renderTemplate("{{b}}", {}, { missing: "error" }), /missing value for "b"/);
  assert.equal(renderTemplate("{{user.name}}", { user: { name: "منى" } }).output, "منى");
  assert.deepEqual(renderTemplate("{{a}}", { a: 1, b: 2 }).unused, ["b"]);
});

test("number bases convert without losing precision", () => {
  assert.equal(convertBase("ff", 16, 2).value, "11111111");
  assert.equal(convertBase("11111111", 2, 16).value, "ff");
  assert.equal(convertBase("-10", 10, 2).value, "-1010");
  assert.equal(convertBase("zz", 36, 10).value, "1295");
  assert.equal(convertBase("0", 10, 7).value, "0");
  assert.equal(convertBase("340282366920938463463374607431768211455", 10, 16).value, "ffffffffffffffffffffffffffffffff");
  assert.throws(() => convertBase("2", 2, 10), /not a base-2 digit/);
  assert.throws(() => convertBase("1", 1, 10), /between 2 and 36/);
});

test("token estimates charge Arabic more than Latin", () => {
  const arabic = estimateTokens("مرحبا بكم في العالم");
  const latin = estimateTokens("hello world this is it");
  assert.equal(arabic.approximate, true);
  assert.ok(arabic.tokens > latin.tokens, `Arabic ${arabic.tokens} should cost more than Latin ${latin.tokens}`);
  assert.equal(arabic.breakdown.arabic, 16);
  assert.match(arabic.method, /not a real tokenizer/);
  assert.equal(estimateTokens("").tokens, 0);
  assert.equal(estimateTokens("a").tokens, 1);
});
