# arab-dev-mcp

An MCP server of **Arabic and Egyptian developer tools that actually work**: Arabic text cleanup and slugging, EGP money formatting and تفقيط, Hijri dates, Egyptian phone numbers and national IDs, exam-question validation, plus everyday dev utilities.

31 tools, one process, no stubs. Every tool has an input schema, a real implementation and a unit test. Use it as a library (`runTool`) or as an MCP server over stdio.

```bash
npm install
npm run build      # tsc -> dist/
npm test           # 51 tests, including a live client/server round trip
npm run demo       # starts the server and calls real tools
```

## Install

Not published to npm. Install it from the repository:

```bash
npm install github:yahia-dex/arab-dev-mcp          # as a dependency
npm install --save-dev github:yahia-dex/arab-dev-mcp
npx arab-dev-mcp                                   # run the MCP server on stdio
```

Requires Node 20 or newer. The package ships compiled ESM plus TypeScript declarations.

## Use it as a library

Everything the server exposes is a plain function call. `runTool` validates the arguments against the tool's schema and never throws:

```ts
import { listTools, runTool, runToolOrThrow } from "arab-dev-mcp";

runTool("arabic_slugify", { text: "مراجعة رياضيات للثانوية العامة" });
// { ok: true, tool: "arabic_slugify", result: { slug: "mragaa-ryadyat-llthanwya-alaama", ... } }

const money = runToolOrThrow<{ words: string }>("arabic_number_words", { amount: 1235.75 });
console.log(money.words);
// فقط ألف ومئتان وخمسة وثلاثون جنيهاً وخمسة وسبعون قرشاً

const bad = runTool("arabic_slugify", {});
// { ok: false, tool: "arabic_slugify", error: "invalid arguments: arguments.text is required" }
```

Import the pure helpers directly when you do not want the tool registry:

```ts
import { slugifyArabic, cleanPdfText, normalizeArabic } from "arab-dev-mcp/lib/arabic";
import { formatEgp, parseEgp } from "arab-dev-mcp/lib/currency";
import { gregorianToHijri, formatEgyptianDate } from "arab-dev-mcp/lib/dates";
import { parseEgyptianPhone, parseEgyptianNationalId } from "arab-dev-mcp/lib/phone";
import { validateQuestions, parseQuizText } from "arab-dev-mcp/lib/quiz";
import { amountToArabicWords } from "arab-dev-mcp/lib/numbers-ar";

const { text } = cleanPdfText("ده نص مقطوع\nفي وسط الجملة.");
const id = parseEgyptianNationalId("30010150101234");
// { valid: true, birthDate: "2000-10-15", gender: "male", governorate: "القاهرة", ... }
```

Embed the MCP server in your own process (for example to mount it on a custom transport, or to add tools):

```ts
import { createServer } from "arab-dev-mcp/server";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const server = createServer();
await server.connect(new StdioServerTransport());
```

### Library API

| Export | What it does |
| --- | --- |
| `listTools()` | Every tool with its name, title, description and JSON input schema |
| `toolNames()` | Just the names, for menus and validation |
| `runTool(name, args)` | Validates and runs one tool. Returns `{ ok: true, result }` or `{ ok: false, error }`, never throws |
| `runToolOrThrow(name, args)` | Same, but throws on failure |
| `createServer()` | A configured `Server` instance (MCP SDK) with all tools registered |
| `ALL_TOOLS`, `findTool(name)` | The raw tool definitions, for wrapping or filtering |

## Use it from an MCP client

Claude Desktop (`claude_desktop_config.json`) or any MCP-compatible client:

```json
{
  "mcpServers": {
    "arab-dev-mcp": {
      "command": "node",
      "args": ["/absolute/path/to/arab-dev-mcp/dist/src/index.js"]
    }
  }
}
```

Any client that speaks MCP over stdio works the same way: newline-delimited JSON-RPC on stdin/stdout, logs on stderr. `initialize`, `tools/list`, `tools/call` are implemented by the official SDK; argument validation happens before any tool runs.

## Tools

### Arabic text

| Tool | What it does |
| --- | --- |
| `arabic_slugify` | Arabic -> ASCII URL slug, Egyptian transliteration (ج -> g), word-boundary length cap |
| `arabic_normalize` | Strip harakat/tatweel, unify أإآ->ا و ى->ي, optional ة->ه, punctuation, digit systems |
| `arabic_pdf_clean` | Repair PDF-extracted text: join broken lines, drop page numbers, fix mirrored brackets, remove zero-width/bidi controls. Returns a stats report |
| `arabic_digits` | Convert between ASCII, ٠١٢ and ۰۱۲ digits, or detect which are present |
| `arabic_text_stats` | Words, sentences, paragraphs, unique words, Arabic ratio, top words, reading time |
| `arabic_search_key` | Fold text into a search key (hamza, harakat, ta-marbuta) plus tokens |
| `arabic_sort` | Real Arabic collation via `Intl.Collator('ar-EG')`, not code-point order |
| `bidi_inspect` | Find invisible bidi controls (LRM/RLM/RLE/RLO/isolates) and mixed-direction problems |
| `arabic_number_words` | تفقيط: spell a number in Arabic, with جنيه/قرش wording, duals and plurals |

### Egypt

| Tool | What it does |
| --- | --- |
| `eg_phone_parse` | Any Egyptian number format -> E.164 + national format + operator (Vodafone, Etisalat, Orange, WE) |
| `eg_national_id` | Validate a 14-digit ID and read birth date, age, gender, governorate |
| `egp_format` | EGP amounts with Arabic-Indic or ASCII digits, symbol/code/name, separators |
| `egp_parse` | Read amounts out of messy text: `١٢٬٣٤٥٫٦٧ ج.م`, `EGP 12,345.67`, `(1,200)` |
| `eg_date_format` | Arabic date ("الثلاثاء، ٨ ديسمبر ٢٠٢٦"), optional time, Hijri and relative time |
| `hijri_convert` | Gregorian <-> Hijri (Umm al-Qura) both directions, Arabic month names |

### Exam bank

| Tool | What it does |
| --- | --- |
| `quiz_validate` | Validate mcq/true_false/short_answer/essay questions with exact error paths and warnings for missing explanations or sources |
| `quiz_parse_text` | Parse pasted exam text (numbered questions, أ) ب) ج) options, الإجابة:) into structured questions |

### Dev utilities

| Tool | What it does |
| --- | --- |
| `id_generate` | uuid v4, time-ordered uuid v7, ULID, nanoid, with prefixes |
| `hash_text` | md5/sha1/sha256/sha512, plain or HMAC |
| `base64_codec` | Encode/decode base64 (standard or URL-safe), Arabic-safe |
| `json_tool` | Format, minify or validate JSON with line and column on errors |
| `json_diff` | Structural diff with paths (`$.y[1]`) |
| `cron_next_runs` | Validate a 5-field cron and list next runs in a real timezone |
| `regex_test` | Test a regex, get groups and replacements, or the exact syntax error |
| `text_diff` | Line diff with unified +/- output |
| `csv_convert` | CSV <-> JSON with proper quote handling |
| `color_convert` | hex/rgb/hsl conversion plus WCAG contrast |
| `duration_convert` | "1h30m", "01:30:00", "ساعتين" -> seconds + ISO 8601 |
| `secret_scan` | Catch AWS/GitHub/Slack/Stripe/OpenAI keys, JWTs, passwords and Egyptian phone numbers before they leak (redacted) |
| `jwt_decode` | Decode a JWT, show exp/iat, expiry status. Never verifies |
| `unix_time` | Unix <-> ISO <-> Egyptian local time |

## Layout

```
src/
  index.ts              library entry: re-exports the API and the server
  api.ts                listTools / runTool / runToolOrThrow
  server.ts             MCP server: list/call handlers, error handling
  cli.ts                the arab-dev-mcp executable (stdio transport)
  lib/                  pure logic, no protocol code
    arabic.ts           digits, normalization, slug, PDF cleanup, bidi, stats, sort
    numbers-ar.ts       تفقيط and currency wording
    currency.ts         EGP format/parse
    dates.ts            Hijri conversion, Egyptian formatting, relative time
    phone.ts            Egyptian phones and national IDs
    quiz.ts             exam-question validation and text parsing
    cron.ts             cron parsing, timezone-aware next runs
    ids.ts hashing.ts json-tools.ts text-utils.ts validate.ts tools.ts
  tools/                tool definitions: name, schema, description, run()
test/                   51 tests (node:test), including an MCP client round trip
scripts/demo.mjs        live session: lists tools, calls them, prints results
```

Design rules kept throughout:

- **No stubs.** If a tool cannot do the thing, it returns an error explaining what was wrong with the input.
- **The protocol is not hand-rolled.** The official `@modelcontextprotocol/sdk` handles framing and lifecycle; this repo owns the tools.
- **Argument validation before execution.** A small JSON-Schema validator checks types, ranges and enums and applies defaults, so a bad call fails with a readable message instead of `NaN`.
- **Timezones are explicit.** Every date tool takes an IANA timezone and defaults to `Africa/Cairo`.
- **Arabic is handled as Arabic.** Arabic-Indic digits, duals, ta-marbuta folding, bidi controls and Umm al-Qura dates are first-class, not ASCII with a translation layer.

## Versioning

Semantic versioning, changelog in [CHANGELOG.md](CHANGELOG.md). 0.x releases may still adjust tool arguments.

## Roadmap

The point of the server is that it grows: more Egyptian and Arabic data tools (governorate and district data, school calendar, exam archives), then general dev utilities. Adding a tool means adding one `ToolDef` and one test.

## License

MIT
