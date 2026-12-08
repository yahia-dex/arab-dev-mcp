import { bumpSemver, compareSemver, inspectSemver, parseSemver, satisfiesSemver } from "../lib/semver.js";
import { parseDotenv, stringifyDotenv } from "../lib/env-parse.js";
import { markdownTable } from "../lib/markdown.js";
import { flattenJson, getJsonPath, unflattenJson } from "../lib/json-path.js";
import { buildUrl, editUrlParams, parseUrl, resolveUrl } from "../lib/urls.js";
import { convertBase, convertCase, formatBytes, parseBytes, renderTemplate } from "../lib/dev-strings.js";
import { convertTime } from "../lib/timezones.js";
import { estimateTokens } from "../lib/tokens.js";
import { boolArg, numArg, objArg, optStr, reqStr, strArray, type ToolDef } from "../lib/tools.js";

function asJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (text === "") throw new Error("value is an empty string, not JSON");
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`value is a string but not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export const devExtraTools: ToolDef[] = [
  {
    name: "semver_tool",
    title: "Semantic versions",
    description:
      "Parse a version into its parts, compare two versions with the real semver precedence rules (prereleases included), bump a release (major, minor, patch, prerelease), or check a version against a range with ^, ~, >=, *, x, hyphen ranges and ||.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["parse", "compare", "bump", "satisfies"], description: "What to do" },
        version: { type: "string", description: "The version to inspect, e.g. 1.4.2 or 2.0.0-rc.1" },
        other: { type: "string", description: "Second version for action \\\"compare\\\"" },
        release: { type: "string", enum: ["major", "minor", "patch", "premajor", "preminor", "prepatch", "prerelease"], description: "Release type for action \\\"bump\\\"" },
        preid: { type: "string", description: "Prerelease identifier for pre* bumps, default beta", default: "beta" },
        range: { type: "string", description: "Range for action \\\"satisfies\\\", e.g. ^1.2.0 or >=1.0.0 <2.0.0" },
      },
      required: ["action", "version"],
    },
    run: (args) => {
      const action = reqStr(args, "action");
      const version = reqStr(args, "version");
      if (action === "parse") return inspectSemver(version);
      if (action === "compare") {
        const other = optStr(args, "other");
        if (!other) throw new Error("action compare needs an \\\"other\\\" version");
        const result = compareSemver(version, other);
        return { version, other, result, relation: result === 0 ? "equal" : result > 0 ? "greater" : "less" };
      }
      if (action === "bump") {
        const release = optStr(args, "release");
        if (!release) throw new Error("action bump needs a \\\"release\\\" type");
        return { version, release, next: bumpSemver(version, release as "major", optStr(args, "preid") ?? "beta") };
      }
      if (action === "satisfies") {
        const range = optStr(args, "range");
        if (!range) throw new Error("action satisfies needs a \\\"range\\\"");
        return satisfiesSemver(version, range);
      }
      throw new Error("action must be parse, compare, bump or satisfies");
    },
  },
  {
    name: "dotenv_parse",
    title: "Parse .env files",
    description:
      "Parse .env text into a key/value map, handling export prefixes, single and double quotes, \\n escapes, multi-line quoted values and inline comments, and reporting duplicate keys and malformed lines instead of dropping them. Also renders a map back to .env text.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["parse", "stringify"], description: "parse text into values (default), or render values as .env text", default: "parse" },
        text: { type: "string", description: ".env text for action parse" },
        values: { type: "object", description: "Key/value map for action stringify" },
        quote: { type: "string", enum: ["auto", "always", "never"], description: "Quoting for stringify (default auto)", default: "auto" },
      },
    },
    run: (args) => {
      const action = optStr(args, "action") ?? "parse";
      if (action === "stringify") {
        const values = objArg(args, "values");
        if (!values) throw new Error("action stringify needs a values object");
        return { text: stringifyDotenv(values, { quote: (optStr(args, "quote") as "auto" | "always" | "never" | undefined) ?? "auto" }) };
      }
      if (action !== "parse") throw new Error("action must be parse or stringify");
      return parseDotenv(optStr(args, "text") ?? "");
    },
  },
  {
    name: "markdown_table",
    title: "Markdown table",
    description:
      "Turn JSON records (or arrays of arrays) into a GitHub Markdown table, sizing columns to their widest cell, escaping pipes and newlines, and right-aligning numeric columns unless you set the alignment yourself.",
    inputSchema: {
      type: "object",
      properties: {
        rows: { type: "any", description: "Array of objects, or array of arrays with columns given" },
        columns: { type: "array", items: { type: "string" }, description: "Column order and headers (default: keys in first-seen order)" },
        align: { type: "string", enum: ["auto", "left", "right", "center"], description: "Alignment for every column (default auto: numeric columns right)", default: "auto" },
        maxWidth: { type: "integer", description: "Clip cells longer than this many characters (0 = no clip)", minimum: 0, maximum: 500, default: 0 },
      },
      required: ["rows"],
    },
    run: (args) => {
      const rows = asJson(args.rows);
      const columns = strArray(args, "columns");
      return markdownTable(rows, {
        ...(columns.length > 0 ? { columns } : {}),
        align: (optStr(args, "align") as "auto" | "left" | "right" | "center" | undefined) ?? "auto",
        maxWidth: numArg(args, "maxWidth", 0),
      });
    },
  },
  {
    name: "json_path",
    title: "JSON path query",
    description:
      "Read values out of a JSON document with paths like $.user.roles[0], $.items[*].name or $..id, returning every match with its full path. The same path shape json_diff reports, so a diff line can be followed straight into the value.",
    inputSchema: {
      type: "object",
      properties: {
        value: { type: "any", description: "JSON value, or JSON text" },
        path: { type: "string", description: "Path expression, e.g. $.a.b[0] or $..name", default: "$" },
        limit: { type: "integer", description: "Maximum matches to return (default 200)", minimum: 1, maximum: 2000, default: 200 },
      },
      required: ["value"],
    },
    run: (args) => getJsonPath(asJson(args.value), optStr(args, "path") ?? "$", { limit: numArg(args, "limit", 200) }),
  },
  {
    name: "json_flatten",
    title: "Flatten / unflatten JSON",
    description:
      "Flatten nested JSON into $.a.b[0] keys for diffing, logging or a spreadsheet, and rebuild the nested document from those keys.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["flatten", "unflatten"], description: "flatten (default) or unflatten", default: "flatten" },
        value: { type: "any", description: "JSON value (or JSON text) to flatten, or the flat object to unflatten" },
      },
      required: ["value"],
    },
    run: (args) => {
      const action = optStr(args, "action") ?? "flatten";
      const value = asJson(args.value);
      if (action === "flatten") return flattenJson(value);
      if (action === "unflatten") {
        if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error("unflatten needs an object of path -> value");
        return unflattenJson(value as Record<string, unknown>);
      }
      throw new Error("action must be flatten or unflatten");
    },
  },
  {
    name: "url_tool",
    title: "URL parse, build and edit",
    description:
      "Parse a URL into its parts with repeated query keys kept, build one from parts, set or remove query parameters, or resolve a relative reference against a base URL.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["parse", "build", "params", "resolve"], description: "What to do" },
        url: { type: "string", description: "URL for parse, params and resolve" },
        base: { type: "string", description: "Base URL for resolve, or for a relative url in parse" },
        parts: {
          type: "object",
          description: "Parts for action build",
          properties: {
            protocol: { type: "string", description: "http or https (default https)" },
            host: { type: "string", description: "Host, with port if needed" },
            pathname: { type: "string", description: "Path" },
            query: { type: "object", description: "Query parameters; arrays become repeated keys" },
            hash: { type: "string", description: "Fragment" },
          },
        },
        set: { type: "object", description: "Parameters to set for action params; null removes a key" },
        remove: { type: "array", items: { type: "string" }, description: "Parameters to remove for action params" },
        relative: { type: "string", description: "Relative reference for action resolve" },
      },
      required: ["action"],
    },
    run: (args) => {
      const action = reqStr(args, "action");
      if (action === "parse") {
        const url = optStr(args, "url");
        if (!url) throw new Error("action parse needs a url");
        return parseUrl(url, { ...(optStr(args, "base") ? { base: optStr(args, "base") as string } : {}) });
      }
      if (action === "build") {
        const parts = objArg(args, "parts");
        if (!parts) throw new Error("action build needs parts");
        const query = objArg(parts, "query");
        return buildUrl({
          ...(optStr(parts, "protocol") ? { protocol: optStr(parts, "protocol") as string } : {}),
          ...(optStr(parts, "host") ? { host: optStr(parts, "host") as string } : {}),
          ...(optStr(parts, "pathname") ? { pathname: optStr(parts, "pathname") as string } : {}),
          ...(query ? { query: query as Record<string, string | number | boolean | Array<string | number | boolean>> } : {}),
          ...(optStr(parts, "hash") ? { hash: optStr(parts, "hash") as string } : {}),
        });
      }
      if (action === "params") {
        const url = optStr(args, "url");
        if (!url) throw new Error("action params needs a url");
        const set = objArg(args, "set");
        return editUrlParams(url, {
          ...(set ? { set: set as Record<string, string | number | boolean | null> } : {}),
          remove: strArray(args, "remove"),
        });
      }
      if (action === "resolve") {
        const url = optStr(args, "url");
        const relative = optStr(args, "relative");
        if (!url || !relative) throw new Error("action resolve needs url and relative");
        return resolveUrl(url, relative);
      }
      throw new Error("action must be parse, build, params or resolve");
    },
  },
  {
    name: "case_convert",
    title: "Convert identifier case",
    description:
      "Convert a phrase or identifier between camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, Title Case and dot.case, splitting on case changes, spaces, dashes and underscores. Arabic words are kept rather than dropped.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text or identifier to convert" },
        target: { type: "string", enum: ["camel", "pascal", "snake", "kebab", "constant", "title", "dot"], description: "Target case" },
      },
      required: ["text", "target"],
    },
    run: (args) => {
      const target = reqStr(args, "target");
      if (!["camel", "pascal", "snake", "kebab", "constant", "title", "dot"].includes(target)) {
        throw new Error("target must be camel, pascal, snake, kebab, constant, title or dot");
      }
      return convertCase(reqStr(args, "text"), target as "camel");
    },
  },
  {
    name: "bytes_format",
    title: "Format and parse byte sizes",
    description:
      "Format a byte count as a readable size in SI (kB, MB) or IEC (KiB, MiB) units, or read a size such as \\\"1.5 MB\\\" or \\\"512kb\\\" back into bytes.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["format", "parse"], description: "format bytes into text (default) or parse text into bytes", default: "format" },
        value: { type: "any", description: "Byte count for format, or a size string for parse" },
        system: { type: "string", enum: ["si", "iec"], description: "SI (1000) or IEC (1024) units for format (default si)", default: "si" },
        decimals: { type: "integer", description: "Decimals for format (default 1)", minimum: 0, maximum: 6, default: 1 },
      },
      required: ["value"],
    },
    run: (args) => {
      const action = optStr(args, "action") ?? "format";
      if (action === "parse") return parseBytes(String(args.value));
      if (action !== "format") throw new Error("action must be format or parse");
      const numeric = typeof args.value === "number" ? args.value : Number(String(args.value));
      if (!Number.isFinite(numeric)) throw new Error("value must be a number of bytes");
      return formatBytes(numeric, {
        system: (optStr(args, "system") as "si" | "iec" | undefined) ?? "si",
        decimals: numArg(args, "decimals", 1),
      });
    },
  },
  {
    name: "tz_convert",
    title: "Convert between timezones",
    description:
      "Convert a wall-clock time from one IANA timezone to another and show both local times, their UTC offsets, the weekday and the hour difference. Input without an offset is read in the source zone, which is how a meeting time is usually written.",
    inputSchema: {
      type: "object",
      properties: {
        date: { type: "string", description: "YYYY-MM-DD or ISO datetime; add Z or an offset for an absolute instant" },
        from: { type: "string", description: "Source IANA timezone (default Africa/Cairo)", default: "Africa/Cairo" },
        to: { type: "string", description: "Target IANA timezone, e.g. Europe/London", default: "UTC" },
      },
      required: ["date", "to"],
    },
    run: (args) =>
      convertTime(reqStr(args, "date"), {
        from: optStr(args, "from") ?? "Africa/Cairo",
        to: optStr(args, "to") ?? "UTC",
      }),
  },
  {
    name: "template_render",
    title: "Fill a template",
    description:
      "Fill {{name}} placeholders in a message or config template, with {{name|fallback}} support, dotted keys into nested values, and a report of missing and unused keys. Nothing is silently blanked unless you ask for it.",
    inputSchema: {
      type: "object",
      properties: {
        template: { type: "string", description: "Template text with {{placeholders}}" },
        values: { type: "object", description: "Values to substitute; nested objects can be reached with dots" },
        missing: { type: "string", enum: ["keep", "empty", "error"], description: "What to do with a missing key: keep the placeholder (default), blank it, or fail", default: "keep" },
      },
      required: ["template", "values"],
    },
    run: (args) => {
      const values = objArg(args, "values");
      if (!values) throw new Error("values must be an object");
      return renderTemplate(reqStr(args, "template"), values, {
        missing: (optStr(args, "missing") as "keep" | "empty" | "error" | undefined) ?? "keep",
      });
    },
  },
  {
    name: "base_convert",
    title: "Convert number bases",
    description:
      "Convert a number between any bases from 2 to 36 using BigInt, so long IDs and hashes keep every digit instead of losing precision.",
    inputSchema: {
      type: "object",
      properties: {
        value: { type: "string", description: "The number in its source base" },
        from: { type: "integer", description: "Source base, 2-36", minimum: 2, maximum: 36 },
        to: { type: "integer", description: "Target base, 2-36", minimum: 2, maximum: 36 },
      },
      required: ["value", "from", "to"],
    },
    run: (args) => convertBase(reqStr(args, "value"), numArg(args, "from", Number.NaN), numArg(args, "to", Number.NaN)),
  },
  {
    name: "token_estimate",
    title: "Estimate tokens",
    description:
      "Estimate how many tokens a prompt or document will cost, counting Arabic separately because Arabic text needs far more tokens per character than English. An estimate for budgeting, not a real tokenizer.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string", description: "Text to estimate" } },
      required: ["text"],
    },
    run: (args) => estimateTokens(reqStr(args, "text")),
  },
];
