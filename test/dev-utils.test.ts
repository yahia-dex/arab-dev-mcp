import assert from "node:assert/strict";
import { test } from "node:test";
import { generateIds, nanoid, ulid, uuidv7 } from "../src/lib/ids.js";
import { base64Decode, base64Encode, decodeJwt, hashText, hmacText } from "../src/lib/hashing.js";
import { diffJson, formatJson, parseJsonWithPosition } from "../src/lib/json-tools.js";
import { nextRuns, parseCron } from "../src/lib/cron.js";
import { convertColor, diffLines, parseCsv, parseDuration, scanSecrets, testRegex, toCsv } from "../src/lib/text-utils.js";

test("uuid v7 is version 7 and time ordered", () => {
  const early = uuidv7(1_700_000_000_000);
  const late = uuidv7(1_800_000_000_000);
  assert.match(early, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.ok(early < late, "uuid v7 must sort by creation time");
});

test("ulid and nanoid shapes", () => {
  assert.equal(ulid().length, 26);
  assert.equal(nanoid(10).length, 10);
  assert.equal(new Set(Array.from({ length: 50 }, () => nanoid(12))).size, 50);
});

test("id_generate applies prefixes and counts", () => {
  const result = generateIds({ kind: "uuid4", count: 3, prefix: "usr_" });
  assert.equal(result.ids.length, 3);
  assert.ok(result.ids.every((id) => id.startsWith("usr_")));
  assert.throws(() => generateIds({ kind: "nope", count: 1 }));
  assert.throws(() => generateIds({ kind: "uuid4", count: 0 }));
});

test("hashing matches known digests", () => {
  assert.equal(hashText("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(hashText("abc", "sha256", "base64"), "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=");
  assert.equal(hmacText("a", "key").length, 64);
  assert.notEqual(hmacText("a", "key"), hmacText("a", "key2"));
});

test("base64 round trips Arabic text", () => {
  const text = "مراجعة رياضيات ٢٠٢٦";
  assert.equal(base64Decode(base64Encode(text)), text);
  assert.equal(base64Encode("a?b"), "YT9i");
  assert.equal(base64Encode("a?b", true), "YT9i");
  assert.throws(() => base64Decode("!!!not base64!!!"));
});

test("JSON validate reports line and column", () => {
  const bad = '{\n  "a": 1,\n  "b": 2,\n}';
  const parsed = parseJsonWithPosition(bad);
  assert.equal(parsed.ok, false);
  if (!parsed.ok) {
    assert.equal(parsed.issue.line, 4);
    assert.ok((parsed.issue.column ?? 0) > 0);
  }
  assert.equal(formatJson('{"b":1,"a":2}', 2, true), '{\n  "a": 2,\n  "b": 1\n}');
});

test("JSON diff reports paths", () => {
  const changes = diffJson({ x: 1, y: [1, 2], gone: true }, { x: 1, y: [1, 3], added: "new" });
  const summary = changes.map((c) => `${c.path}:${c.kind}`).sort();
  assert.deepEqual(summary, ["added:added", "gone:removed", "y[1]:changed"]);
});

test("cron parsing and next runs in Cairo", () => {
  const spec = parseCron("0 9 * * *");
  assert.deepEqual(spec.hours, [9]);
  assert.deepEqual(spec.minutes, [0]);
  const runs = nextRuns("0 9 * * *", new Date("2026-12-08T12:00:00Z"), "Africa/Cairo", 2);
  assert.equal(runs[0].toISOString(), "2026-12-09T07:00:00.000Z");
  assert.equal(runs[1].toISOString(), "2026-12-10T07:00:00.000Z");
  const quarter = nextRuns("*/15 * * * *", new Date("2026-12-08T12:00:00Z"), "UTC", 3);
  assert.deepEqual(quarter.map((d) => d.toISOString().slice(11, 16)), ["12:15", "12:30", "12:45"]);
  assert.throws(() => parseCron("0 9 * *"));
  assert.throws(() => parseCron("61 9 * * *"));
});

test("regex test returns groups and replacements", () => {
  const result = testRegex("(\\d{4})-(\\d{2})", "", "2026-12 and 2027-01");
  assert.equal(result.valid, true);
  assert.equal(result.matches.length, 2);
  assert.deepEqual(result.matches[0].groups, ["2026", "12"]);
  const replaced = testRegex("(\\d+)", "", "a1 b22", 10, "#$1");
  assert.equal(replaced.replaced, "a#1 b#22");
  const broken = testRegex("([a-z", "", "x");
  assert.equal(broken.valid, false);
  assert.ok(broken.error);
});

test("line diff counts adds and removes", () => {
  const result = diffLines("سطر أول\nسطر تاني\nسطر تالت", "سطر أول\nسطر جديد\nسطر تالت");
  assert.equal(result.removed, 1);
  assert.equal(result.added, 1);
  assert.equal(result.unchanged, 2);
  assert.ok(result.unified.includes("+سطر جديد"));
});

test("CSV parses quotes and round trips", () => {
  const parsed = parseCsv('الاسم,السعر\n"مصطفى, أحمد",120\nسارة,80');
  assert.deepEqual(parsed.headers, ["الاسم", "السعر"]);
  assert.equal(parsed.records[0]["الاسم"], "مصطفى, أحمد");
  const csv = toCsv(parsed.records);
  assert.equal(parseCsv(csv).records.length, 2);
  assert.equal(parseCsv(csv).records[1]["السعر"], "80");
});

test("color conversion and contrast", () => {
  const white = convertColor("#ffffff");
  assert.equal(white.rgb.r, 255);
  assert.equal(white.contrastOnWhite, 1);
  const dark = convertColor("rgb(30, 30, 30)");
  assert.equal(dark.hex, "#1e1e1e");
  assert.ok(dark.contrastOnWhite > 15);
  assert.equal(convertColor("hsl(0, 100%, 50%)").hex, "#ff0000");
});

test("duration parsing", () => {
  assert.equal(parseDuration("1h30m").seconds, 5400);
  assert.equal(parseDuration("01:30:00").seconds, 5400);
  assert.equal(parseDuration("2 hours 15 minutes").iso8601, "PT2H15M");
  assert.equal(parseDuration("ساعتين").seconds, 7200);
  assert.equal(parseDuration("90").human, "1m 30s");
  assert.throws(() => parseDuration("قريباً"));
});

test("secret scan finds credentials and redacts them", () => {
  const result = scanSecrets("const k = 'AKIAIOSFODNN7EXAMPLE'; phone 01012345678; password = 'hunter2hunter2'");
  assert.equal(result.clean, false);
  const kinds = result.findings.map((f) => f.kind);
  assert.ok(kinds.includes("aws_access_key_id"));
  assert.ok(kinds.includes("eg_phone"));
  assert.ok(kinds.includes("assigned_secret"));
  assert.ok(result.findings.every((f) => f.preview.includes("***")));
});

test("JWT decoding reads claims without verifying", () => {
  const b64 = (value: object): string => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "42", exp: 1_800_000_000 })}.sig`;
  const decoded = decodeJwt(token, new Date("2026-12-08T00:00:00Z"));
  assert.equal(decoded.header.alg, "HS256");
  assert.equal(decoded.payload.sub, "42");
  assert.equal(decoded.expired, false);
  assert.equal(decoded.expiresAt, new Date(1_800_000_000 * 1000).toISOString());
  assert.ok(decoded.warnings.some((w) => w.includes("not verified")));
});
