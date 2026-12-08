# arab-dev-mcp

An MCP server of **Arabic and Egyptian developer tools that actually work**: Arabic text cleanup, RTL typography and slugging, EGP money and تفقيط, Hijri and Coptic dates, Egyptian phones, national IDs, governorates and landline codes, exam-bank operations, plus everyday dev utilities.

72 tools, one process, no stubs. Every tool has an input schema, a real implementation and a unit test. Use it as a library (`runTool`) or as an MCP server over stdio.

```bash
npm install
npm run build      # tsc -> dist/
npm test           # 93 tests, including a live client/server round trip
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

const ordinal = runToolOrThrow<{ word: string }>("arabic_ordinal", { number: 21 });
console.log(ordinal.word);   // الحادي والعشرون

const id = runToolOrThrow<{ id: string }>("eg_national_id_fixture", { birthDate: "2000-10-10", governorate: "02", seed: "demo" });
runTool("eg_national_id", { id: id.id });   // the fixture reads back as a valid ID

const bad = runTool("arabic_slugify", {});
// { ok: false, tool: "arabic_slugify", error: "invalid arguments: arguments.text is required" }
```

Import the pure helpers directly when you do not want the tool registry:

```ts
import { slugifyArabic, cleanPdfText, normalizeArabic } from "arab-dev-mcp/lib/arabic";
import { wrapArabicText, justifyKashida, truncateArabic, isolateBidiRuns } from "arab-dev-mcp/lib/typography";
import { arabicPlural, arabicOrdinal, arabicStopwords, toArabizi } from "arab-dev-mcp/lib/arabic-words";
import { fixKeyboardLayout, dedupeArabic, similarity } from "arab-dev-mcp/lib/arabic-keys";
import { formatEgp, parseEgp } from "arab-dev-mcp/lib/currency";
import { gregorianToHijri, formatEgyptianDate } from "arab-dev-mcp/lib/dates";
import { parseEgyptianPhone, parseEgyptianNationalId } from "arab-dev-mcp/lib/phone";
import { gregorianToCoptic, copticToGregorian, egVat, egpBreakdown, addWorkdays, lookupGovernorate } from "arab-dev-mcp/lib/egypt-data";
import { validateQuestions, parseQuizText } from "arab-dev-mcp/lib/quiz";
import { shuffleQuiz, gradeQuiz, quizBankStats, quizToGift } from "arab-dev-mcp/lib/quiz-bank";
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
| `createServer()` | A configured `Server` instance (MCP SDK) with all 72 tools registered |
| `ALL_TOOLS`, `findTool(name)` | The raw tool definitions, for wrapping or filtering |

Each pure module is also exported on its own subpath (`arab-dev-mcp/lib/*`), so a build can take `egypt-data` without the tool registry or the MCP SDK:

| Module | What is in it |
| --- | --- |
| `lib/arabic` | digits, normalization, slug, PDF cleanup, bidi inspection, stats, collation |
| `lib/typography` | line wrapping, kashida justification, truncation, bracket mirroring, bidi isolates, Arabic placeholder text |
| `lib/arabic-words` | counted nouns (1/2/3-10/11+), ordinals 1-100, stopwords, Arabizi |
| `lib/arabic-keys` | keyboard-layout repair, bigram similarity, deduplication |
| `lib/numbers-ar` | تفقيط and currency wording |
| `lib/currency` | EGP format and parse |
| `lib/dates` | Hijri conversion, Egyptian formatting, relative time, zoned offsets |
| `lib/phone` | Egyptian mobiles and national IDs |
| `lib/egypt-data` | governorates, landline area codes, Coptic calendar, cash breakdown, VAT, working days, ID fixtures, DST |
| `lib/quiz` | exam-question validation and text parsing |
| `lib/quiz-bank` | seeded shuffling, grading, bank statistics, Markdown/GIFT export, sampling, grade bands |
| `lib/semver`, `lib/env-parse`, `lib/markdown`, `lib/json-path`, `lib/urls`, `lib/dev-strings`, `lib/timezones`, `lib/tokens` | version ranges, .env files, Markdown tables, JSON paths, URLs, casing/templates/bytes/bases, timezone conversion, token estimates |
| `lib/cron`, `lib/ids`, `lib/hashing`, `lib/json-tools`, `lib/text-utils`, `lib/validate`, `lib/tools` | cron, identifiers, hashing, JSON formatting, diffs/CSV/durations/colors/secrets, schema validation, tool types |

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
| `arabic_pluralize` | The counted-noun form that agrees with a number: 1 كتاب, 2 كتابان, 3 كتب, 11 كتاباً, 100 كتاب |
| `arabic_ordinal` | Ordinals 1-100 in both genders: الأول, الحادية عشرة, الحادي والعشرون, المئة |
| `arabic_keyboard_fix` | Text typed with the wrong keyboard layout, both ways (`hgsghl` <-> السلام), including the b key for لا |
| `arabic_dedupe` | Group Arabic strings that differ only in spelling or small typos, with per-item similarity scores |
| `arabic_stopwords` | Detect, count or remove the common Arabic function words, with a coverage ratio |
| `arabic_to_arabizi` | Egyptian chat Latin (فرانكو): 3 for ع, 7 for ح, 2 for ق, or plain letters |

### Arabic typography

| Tool | What it does |
| --- | --- |
| `arabic_wrap` | Wrap text to a line width, keeping trailing punctuation with its word; reports each line's width |
| `arabic_kashida` | Justify a short line with tatweel after connecting letters, spread evenly, and say why it stopped |
| `arabic_truncate` | Truncate on a word boundary with an ellipsis, dropping trailing punctuation |
| `arabic_mirror` | Mirror brackets, guillemets and arrows for RTL display |
| `arabic_bidi_isolate` | Wrap Latin words and numbers in Unicode isolates so mixed lines render in written order |
| `arabic_lorem` | Seeded Arabic placeholder text for RTL layouts and screenshots |

### Egypt

| Tool | What it does |
| --- | --- |
| `eg_phone_parse` | Any Egyptian number format -> E.164 + national format + operator (Vodafone, Etisalat, Orange, WE) |
| `eg_phone_batch` | Normalize a whole list, report the invalid ones with reasons and the duplicates |
| `eg_national_id` | Validate a 14-digit ID and read birth date, age, gender, governorate |
| `eg_national_id_fixture` | Build a shape-valid test ID from a birth date, gender and governorate (fixture, not a real person) |
| `eg_governorate` | Look up one of the 27 governorates by code, Arabic/English name, capital or ISO code, with region and area codes |
| `eg_area_code` | Landline area code for a city, or the city for a code (02, 03, 040, 050, 065...), with subscriber digit counts |
| `eg_landline_parse` | Split a landline into area code, city, governorate and subscriber, in E.164 and national form |
| `egp_format` | EGP amounts with Arabic-Indic or ASCII digits, symbol/code/name, separators |
| `egp_parse` | Read amounts out of messy text: `١٢٬٣٤٥٫٦٧ ج.م`, `EGP 12,345.67`, `(1,200)` |
| `egp_breakdown` | Cash drawer breakdown into 200/100/50/20/10/5/1 and 50/25 قرش pieces, with the remainder |
| `eg_vat` | Add or extract 14% VAT with piastre rounding: base, VAT and total |
| `eg_workdays` | Add or count working days around the Fri/Sat weekend, skipping holidays you pass in |
| `eg_date_format` | Arabic date ("الثلاثاء، ٨ ديسمبر ٢٠٢٦"), optional time, Hijri and relative time |
| `hijri_convert` | Gregorian <-> Hijri (Umm al-Qura) both directions, Arabic month names |
| `coptic_date` | Gregorian <-> Coptic dates with the month names Egyptians still use (توت ... مسرى، نسيء) |
| `eg_dst` | Egyptian UTC offset, whether DST is in force, and when the clock next changes |

### Exam bank

| Tool | What it does |
| --- | --- |
| `quiz_validate` | Validate mcq/true_false/short_answer/essay questions with exact error paths and warnings for missing explanations or sources |
| `quiz_parse_text` | Parse pasted exam text (numbered questions, أ) ب) ج) options, الإجابة:) into structured questions |
| `quiz_shuffle` | Seeded exam variants that shuffle questions and options and remap the answer index |
| `quiz_grade` | Grade a submission: mcq by index or letter, صح/خطأ, short answers folded for hamza, essays pending |
| `quiz_stats` | Coverage and gaps: counts by type/difficulty/year, answer-position balance, duplicates, missing explanations |
| `quiz_export_markdown` | Printable paper with Arabic option letters, optional answer key and explanations |
| `quiz_export_gift` | Moodle GIFT export with escaped special characters and short-answer alternatives |
| `quiz_sample` | Reproducible sample, optionally spread evenly across difficulty or type |
| `eg_grade_scale` | Percentage -> Egyptian band: ممتاز، جيد جداً، جيد، مقبول، راسب |

### Dev utilities

| Tool | What it does |
| --- | --- |
| `id_generate` | uuid v4, time-ordered uuid v7, ULID, nanoid, with prefixes |
| `hash_text` | md5/sha1/sha256/sha512, plain or HMAC |
| `base64_codec` | Encode/decode base64 (standard or URL-safe), Arabic-safe |
| `json_tool` | Format, minify or validate JSON with line and column on errors |
| `json_diff` | Structural diff with paths (`$.y[1]`) |
| `json_path` | Read values with `$.items[*].name` or `$..id`, returning every match with its path |
| `json_flatten` | Flatten to `$.a.b[0]` keys, or rebuild the nested document from them |
| `cron_next_runs` | Validate a 5-field cron and list next runs in a real timezone |
| `regex_test` | Test a regex, get groups and replacements, or the exact syntax error |
| `text_diff` | Line diff with unified +/- output |
| `csv_convert` | CSV <-> JSON with proper quote handling |
| `markdown_table` | Records -> a Markdown table with sized columns, escaped pipes and numeric alignment |
| `dotenv_parse` | .env parsing with quotes, escapes, comments, duplicate and malformed-line reports |
| `url_tool` | Parse, build, edit query parameters and resolve relative URLs, keeping repeated keys |
| `case_convert` | camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, Title Case, dot.case |
| `template_render` | Fill `{{placeholders}}` with fallbacks and a missing/unused key report |
| `bytes_format` | Byte counts to SI/IEC sizes and back |
| `base_convert` | Any base 2-36 with BigInt, so long IDs keep every digit |
| `semver_tool` | Parse, compare, bump and range-check versions (`^`, `~`, `*`, `x`, hyphen, `\|\|`) |
| `tz_convert` | Convert a wall-clock time between IANA zones with both offsets and the hour gap |
| `color_convert` | hex/rgb/hsl conversion plus WCAG contrast |
| `duration_convert` | "1h30m", "01:30:00", "ساعتين" -> seconds + ISO 8601 |
| `secret_scan` | Catch AWS/GitHub/Slack/Stripe/OpenAI keys, JWTs, passwords and Egyptian phone numbers before they leak (redacted) |
| `jwt_decode` | Decode a JWT, show exp/iat, expiry status. Never verifies |
| `unix_time` | Unix <-> ISO <-> Egyptian local time |
| `token_estimate` | Rough token cost of a prompt, charging Arabic separately because it needs more tokens per character |

## Layout

```
src/
  index.ts              library entry: re-exports the API and the server
  api.ts                listTools / runTool / runToolOrThrow
  server.ts             MCP server: list/call handlers, error handling
  cli.ts                the arab-dev-mcp executable (stdio transport)
  lib/                  pure logic, no protocol code
    arabic.ts           digits, normalization, slug, PDF cleanup, bidi, stats, sort
    typography.ts       wrapping, kashida, truncation, mirroring, isolates, lorem
    arabic-words.ts     counted nouns, ordinals, stopwords, Arabizi
    arabic-keys.ts      keyboard layout repair, similarity, dedupe
    numbers-ar.ts       تفقيط and currency wording
    currency.ts         EGP format/parse
    dates.ts            Hijri conversion, Egyptian formatting, relative time
    phone.ts            Egyptian phones and national IDs
    egypt-data.ts       governorates, area codes, Coptic calendar, cash, VAT, workdays, DST
    quiz.ts             exam-question validation and text parsing
    quiz-bank.ts        shuffle, grade, stats, Markdown/GIFT export, sampling, bands
    semver.ts env-parse.ts markdown.ts json-path.ts urls.ts dev-strings.ts timezones.ts tokens.ts random.ts
    cron.ts ids.ts hashing.ts json-tools.ts text-utils.ts validate.ts tools.ts
  tools/                tool definitions: name, schema, description, run()
test/                   93 tests (node:test), including an MCP client round trip
scripts/demo.mjs        live session: lists tools, calls them, prints results
```

Design rules kept throughout:

- **No stubs.** If a tool cannot do the thing, it returns an error explaining what was wrong with the input.
- **The protocol is not hand-rolled.** The official `@modelcontextprotocol/sdk` handles framing and lifecycle; this repo owns the tools.
- **Argument validation before execution.** A small JSON-Schema validator checks types, ranges and enums and applies defaults, so a bad call fails with a readable message instead of `NaN`.
- **Timezones are explicit.** Every date tool takes an IANA timezone and defaults to `Africa/Cairo`.
- **Arabic is handled as Arabic.** Arabic-Indic digits, duals, ta-marbuta folding, bidi controls, kashida, Umm al-Qura and Coptic dates are first-class, not ASCII with a translation layer.
- **Seeded where it matters.** Shuffled exams, samples and placeholder text take a seed, so the same input gives the same paper twice.

## Versioning

Semantic versioning, changelog in [CHANGELOG.md](CHANGELOG.md). 0.x releases may still adjust tool arguments.

## Roadmap

The point of the server is that it grows: more Egyptian data (postal codes, holidays per year, school calendars), more Arabic typography (line-breaking for justification, number shaping), and exam-bank operations (blueprint checks, distractor analysis). Adding a tool means adding one `ToolDef` and one test.

## License

MIT
