import { nextRuns } from "../lib/cron.js";
import { formatEgyptianDate } from "../lib/dates.js";
import { base64Decode, base64Encode, decodeJwt, hashText, hmacText } from "../lib/hashing.js";
import { generateIds, id_generate_kinds } from "../lib/ids.js";
import { diffJson, formatJson, minifyJson, parseJsonWithPosition } from "../lib/json-tools.js";
import { convertColor, diffLines, parseCsv, parseDuration, scanSecrets, testRegex, toCsv } from "../lib/text-utils.js";
import { boolArg, numArg, optStr, reqStr, type ToolDef } from "../lib/tools.js";

export const devTools: ToolDef[] = [
  {
    name: "id_generate",
    title: "Generate IDs",
    description: "Generate uuid v4, time-ordered uuid v7, ULID or nanoid identifiers in bulk, optionally with a prefix (e.g. usr_).",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: [...id_generate_kinds], description: "Identifier kind (default uuid7)", default: "uuid7" },
        count: { type: "integer", description: "How many to generate (1-100)", minimum: 1, maximum: 100, default: 1 },
        prefix: { type: "string", description: "Optional prefix added to every id" },
        size: { type: "integer", description: "Length for nanoid (default 21)", minimum: 4, maximum: 128 },
      },
      required: ["kind"],
    },
    run: (args) =>
      generateIds({
        kind: reqStr(args, "kind"),
        count: numArg(args, "count", 1),
        prefix: optStr(args, "prefix"),
        size: numArg(args, "size", 21),
      }),
  },
  {
    name: "hash_text",
    title: "Hash text",
    description: "Hash text with md5, sha1, sha256 or sha512, optionally as an HMAC with a key.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to hash" },
        algorithm: { type: "string", enum: ["md5", "sha1", "sha256", "sha512"], description: "Hash algorithm (default sha256)", default: "sha256" },
        encoding: { type: "string", enum: ["hex", "base64"], description: "Output encoding (default hex)", default: "hex" },
        hmacKey: { type: "string", description: "If set, produce an HMAC with this key" },
      },
      required: ["text"],
    },
    run: (args) => {
      const text = reqStr(args, "text");
      const algorithm = (optStr(args, "algorithm") as "md5" | "sha1" | "sha256" | "sha512" | undefined) ?? "sha256";
      const encoding = (optStr(args, "encoding") as "hex" | "base64" | undefined) ?? "hex";
      const key = optStr(args, "hmacKey");
      const digest = key ? hmacText(text, key, algorithm, encoding) : hashText(text, algorithm, encoding);
      return { digest, algorithm, encoding, hmac: Boolean(key), length: text.length };
    },
  },
  {
    name: "base64_codec",
    title: "Base64 encode/decode",
    description: "Encode UTF-8 text to base64 (standard or URL-safe) and decode base64 back to text, including Arabic content.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["encode", "decode"], description: "encode or decode" },
        text: { type: "string", description: "Input text" },
        urlSafe: { type: "boolean", description: "Use URL-safe alphabet on encode", default: false },
      },
      required: ["action", "text"],
    },
    run: (args) => {
      const action = reqStr(args, "action");
      const text = reqStr(args, "text");
      if (action === "encode") return { action, output: base64Encode(text, boolArg(args, "urlSafe", false)) };
      if (action === "decode") return { action, output: base64Decode(text) };
      throw new Error("action must be encode or decode");
    },
  },
  {
    name: "json_tool",
    title: "JSON format/validate",
    description: "Format, minify or validate JSON, reporting the exact line and column of a syntax error instead of a character offset.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["format", "minify", "validate"], description: "What to do" },
        text: { type: "string", description: "JSON text" },
        indent: { type: "integer", description: "Indent spaces for format (default 2)", minimum: 0, maximum: 8, default: 2 },
        sortKeys: { type: "boolean", description: "Sort object keys alphabetically", default: false },
      },
      required: ["action", "text"],
    },
    run: (args) => {
      const action = reqStr(args, "action");
      const text = reqStr(args, "text");
      if (action === "validate") {
        const parsed = parseJsonWithPosition(text);
        if (parsed.ok) {
          return { valid: true, type: Array.isArray(parsed.value) ? "array" : typeof parsed.value, issue: null };
        }
        return { valid: false, type: null, issue: parsed.issue };
      }
      if (action === "format") return { output: formatJson(text, numArg(args, "indent", 2), boolArg(args, "sortKeys", false)) };
      if (action === "minify") return { output: minifyJson(text) };
      throw new Error("action must be format, minify or validate");
    },
  },
  {
    name: "json_diff",
    title: "JSON diff",
    description: "Compare two JSON documents structurally and list every added, removed or changed value with its path ($.user.roles[2]).",
    inputSchema: {
      type: "object",
      properties: {
        a: { type: "any", description: "Original JSON value, or JSON text" },
        b: { type: "any", description: "New JSON value, or JSON text" },
        limit: { type: "integer", description: "Maximum changes to report (default 200)", minimum: 1, maximum: 2000, default: 200 },
      },
      required: ["a", "b"],
    },
    run: (args) => {
      const decode = (value: unknown): unknown => {
        if (typeof value !== "string") return value;
        const parsed = parseJsonWithPosition(value);
        return parsed.ok ? parsed.value : value;
      };
      const changes = diffJson(decode(args.a), decode(args.b), numArg(args, "limit", 200));
      return { changed: changes.length > 0, count: changes.length, changes };
    },
  },
  {
    name: "cron_next_runs",
    title: "Cron next runs",
    description: "Validate a 5-field cron expression and list its next run times in a real timezone (Africa/Cairo by default), with the Egyptian local time for each.",
    inputSchema: {
      type: "object",
      properties: {
        expression: { type: "string", description: "Cron expression: minute hour day-of-month month day-of-week" },
        count: { type: "integer", description: "How many runs to list (1-50)", minimum: 1, maximum: 50, default: 5 },
        timezone: { type: "string", description: "IANA timezone (default Africa/Cairo)", default: "Africa/Cairo" },
        from: { type: "string", description: "ISO datetime to start from (default now)" },
      },
      required: ["expression"],
    },
    run: (args) => {
      const expression = reqStr(args, "expression");
      const timezone = optStr(args, "timezone") ?? "Africa/Cairo";
      const fromInput = optStr(args, "from");
      const from = fromInput ? new Date(fromInput) : new Date();
      if (Number.isNaN(from.getTime())) throw new Error(`invalid from "${fromInput}"`);
      const runs = nextRuns(expression, from, timezone, numArg(args, "count", 5));
      return {
        expression,
        timezone,
        runs: runs.map((date) => ({
          iso: date.toISOString(),
          local: formatEgyptianDate(date, { timeZone: timezone, withTime: true }),
        })),
      };
    },
  },
  {
    name: "regex_test",
    title: "Test a regex",
    description: "Run a regular expression against text and return matches with capture groups, named groups and an optional replacement, or the exact syntax error.",
    inputSchema: {
      type: "object",
      properties: {
        pattern: { type: "string", description: "Regular expression source" },
        flags: { type: "string", description: "Flags such as \"gi\" (g is added automatically)", default: "" },
        text: { type: "string", description: "Text to test against" },
        maxMatches: { type: "integer", description: "Maximum matches to return (default 50)", minimum: 1, maximum: 1000, default: 50 },
        replacement: { type: "string", description: "If set, return text with matches replaced" },
      },
      required: ["pattern", "text"],
    },
    run: (args) =>
      testRegex(
        reqStr(args, "pattern"),
        optStr(args, "flags") ?? "",
        reqStr(args, "text"),
        numArg(args, "maxMatches", 50),
        optStr(args, "replacement"),
      ),
  },
  {
    name: "text_diff",
    title: "Line diff",
    description: "Diff two blocks of text line by line (LCS) and return a unified +/- view with added and removed counts.",
    inputSchema: {
      type: "object",
      properties: {
        a: { type: "string", description: "Original text" },
        b: { type: "string", description: "New text" },
        includeUnchanged: { type: "boolean", description: "Include unchanged lines in the line list (default false)", default: false },
      },
      required: ["a", "b"],
    },
    run: (args) => {
      const result = diffLines(reqStr(args, "a"), reqStr(args, "b"));
      const includeUnchanged = boolArg(args, "includeUnchanged", false);
      return {
        added: result.added,
        removed: result.removed,
        unchanged: result.unchanged,
        unified: result.unified,
        lines: includeUnchanged ? result.lines : result.lines.filter((l) => l.type !== "equal"),
      };
    },
  },
  {
    name: "csv_convert",
    title: "CSV <-> JSON",
    description: "Parse CSV (quotes, embedded commas and newlines) into JSON records, or turn JSON records/arrays into CSV.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["to_json", "to_csv"], description: "Direction of conversion" },
        text: { type: "string", description: "CSV text for to_json" },
        rows: { type: "any", description: "Array of objects or arrays for to_csv" },
        delimiter: { type: "string", description: "Field delimiter (default ,)", default: "," },
      },
      required: ["action"],
    },
    run: (args) => {
      const action = reqStr(args, "action");
      const delimiter = optStr(args, "delimiter") ?? ",";
      if (action === "to_json") {
        const parsed = parseCsv(reqStr(args, "text"), delimiter);
        return { headers: parsed.headers, count: parsed.records.length, records: parsed.records };
      }
      if (action === "to_csv") {
        const rows = args.rows;
        if (!Array.isArray(rows)) throw new Error("rows must be an array of objects or arrays for to_csv");
        const csv = toCsv(rows as Array<Array<unknown> | Record<string, unknown>>, delimiter);
        return { csv, lines: csv === "" ? 0 : csv.split("\n").length };
      }
      throw new Error("action must be to_json or to_csv");
    },
  },
  {
    name: "color_convert",
    title: "Color convert",
    description: "Convert a color between hex, rgb() and hsl(), and report WCAG contrast against white and black so Arabic UI text stays readable.",
    inputSchema: {
      type: "object",
      properties: { color: { type: "string", description: "#rrggbb, #rgb, rgb(r,g,b) or hsl(h,s%,l%)" } },
      required: ["color"],
    },
    run: (args) => convertColor(reqStr(args, "color")),
  },
  {
    name: "duration_convert",
    title: "Parse durations",
    description: "Parse \"1h30m\", \"2 hours 15 minutes\", Arabic units (ساعة/دقيقة/ثانية) or \"01:30:00\" into seconds, ISO 8601 (PT1H30M) and a human string.",
    inputSchema: {
      type: "object",
      properties: { value: { type: "string", description: "Duration text or a number of seconds" } },
      required: ["value"],
    },
    run: (args) => parseDuration(reqStr(args, "value")),
  },
  {
    name: "secret_scan",
    title: "Scan for secrets",
    description: "Scan text before it is pasted or committed: AWS keys, private key blocks, GitHub/Slack/Stripe/OpenAI tokens, JWTs, assigned passwords and Egyptian phone numbers. Findings are redacted.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string", description: "Text to scan" } },
      required: ["text"],
    },
    run: (args) => {
      const result = scanSecrets(reqStr(args, "text"));
      return { clean: result.clean, count: result.findings.length, findings: result.findings };
    },
  },
  {
    name: "jwt_decode",
    title: "Decode a JWT",
    description: "Decode a JWT header and claims, show exp/iat as ISO timestamps, whether it is expired and how long is left. Never verifies the signature.",
    inputSchema: {
      type: "object",
      properties: { token: { type: "string", description: "The JWT" } },
      required: ["token"],
    },
    run: (args) => decodeJwt(reqStr(args, "token")),
  },
  {
    name: "unix_time",
    title: "Unix time",
    description: "Get the current Unix time, convert Unix seconds/milliseconds to ISO and Egyptian local time, or convert an ISO date to Unix time.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["now", "to_date", "to_unix"], description: "Conversion to perform" },
        value: { type: "any", description: "Unix timestamp for to_date, ISO string for to_unix" },
        timezone: { type: "string", description: "IANA timezone (default Africa/Cairo)", default: "Africa/Cairo" },
      },
      required: ["action"],
    },
    run: (args) => {
      const action = reqStr(args, "action");
      const timezone = optStr(args, "timezone") ?? "Africa/Cairo";
      const now = new Date();
      if (action === "now") {
        return {
          unix: Math.floor(now.getTime() / 1000),
          unixMs: now.getTime(),
          iso: now.toISOString(),
          local: formatEgyptianDate(now, { timeZone: timezone, withTime: true }),
        };
      }
      const value = args.value;
      if (action === "to_date") {
        const numeric = typeof value === "number" ? value : Number(String(value));
        if (!Number.isFinite(numeric)) throw new Error("value must be a unix timestamp");
        const ms = Math.abs(numeric) < 1e11 ? numeric * 1000 : numeric;
        const date = new Date(ms);
        return { unix: Math.floor(ms / 1000), unixMs: ms, iso: date.toISOString(), local: formatEgyptianDate(date, { timeZone: timezone, withTime: true }) };
      }
      if (action === "to_unix") {
        if (typeof value !== "string" && typeof value !== "number") throw new Error("value must be an ISO date string");
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) throw new Error(`invalid date "${String(value)}"`);
        return { unix: Math.floor(date.getTime() / 1000), unixMs: date.getTime(), iso: date.toISOString(), local: formatEgyptianDate(date, { timeZone: timezone, withTime: true }) };
      }
      throw new Error("action must be now, to_date or to_unix");
    },
  },
];
