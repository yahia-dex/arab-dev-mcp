# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-09

Second batch: 41 more tools (72 total), same standard as the first release. Every tool has a real schema, a real implementation and a unit test.

### Added

- **Arabic text (6):** `arabic_pluralize` (counted-noun agreement), `arabic_ordinal` (1-100, both genders), `arabic_keyboard_fix` (wrong keyboard layout, both directions), `arabic_dedupe` (spelling-variant grouping with bigram similarity), `arabic_stopwords` (detect/remove/list), `arabic_to_arabizi` (فرانكو).
- **Arabic typography (6):** `arabic_wrap`, `arabic_kashida` (tatweel justification), `arabic_truncate`, `arabic_mirror`, `arabic_bidi_isolate` (the fix `bidi_inspect` recommends), `arabic_lorem` (seeded RTL placeholder text).
- **Egypt (10):** `eg_governorate` (27 governorates by code/name/capital/ISO), `eg_area_code`, `eg_landline_parse`, `egp_breakdown` (cash denominations), `eg_vat` (14% add/extract), `eg_workdays` (Fri/Sat weekend and holidays), `eg_national_id_fixture`, `eg_phone_batch`, `coptic_date` (Gregorian <-> Coptic), `eg_dst` (offset, DST and the next clock change).
- **Exam bank (7):** `quiz_shuffle` (seeded variants with remapped answer keys), `quiz_grade`, `quiz_stats`, `quiz_export_markdown`, `quiz_export_gift` (Moodle), `quiz_sample`, `eg_grade_scale`.
- **Dev utilities (12):** `semver_tool`, `dotenv_parse`, `markdown_table`, `json_path`, `json_flatten`, `url_tool`, `case_convert`, `bytes_format`, `base_convert`, `template_render`, `tz_convert`, `token_estimate`.
- New pure modules, each importable on its own subpath: `lib/typography`, `lib/arabic-words`, `lib/arabic-keys`, `lib/egypt-data`, `lib/quiz-bank`, `lib/semver`, `lib/env-parse`, `lib/markdown`, `lib/json-path`, `lib/urls`, `lib/dev-strings`, `lib/timezones`, `lib/tokens`, `lib/random`.
- 93 tests (up from 51), including schema invariants for every tool and a protocol round trip for a tool added in this release.

### Notes

- Governorate codes, landline area codes and the Coptic calendar are reference data; the Coptic year and Nayrouz dates are checked against known dates in the tests.
- `eg_national_id_fixture` produces shape-valid IDs for tests. The last digit is a sequence digit, not a published checksum.
- `token_estimate` is a character-ratio estimate for prompt budgeting, not a real tokenizer, and says so in its output.
- Nothing is published to npm; install from the repository.

## [0.1.0] - 2026-12-09

First release. One package, two ways in: an importable library and an MCP server over stdio.

### Added

- **Arabic tools (9):** `arabic_slugify`, `arabic_normalize`, `arabic_pdf_clean`, `arabic_digits`, `arabic_text_stats`, `arabic_search_key`, `arabic_sort`, `bidi_inspect`, `arabic_number_words`.
- **Egypt tools (6):** `eg_phone_parse`, `eg_national_id`, `egp_format`, `egp_parse`, `eg_date_format`, `hijri_convert`.
- **Exam bank tools (2):** `quiz_validate`, `quiz_parse_text`.
- **Dev utilities (14):** `id_generate`, `hash_text`, `base64_codec`, `json_tool`, `json_diff`, `cron_next_runs`, `regex_test`, `text_diff`, `csv_convert`, `color_convert`, `duration_convert`, `secret_scan`, `jwt_decode`, `unix_time`.
- Library entry points: `listTools()`, `toolNames()`, `runTool()`, `runToolOrThrow()`, and `createServer()` for embedding the server in another process.
- Subpath exports: `arab-dev-mcp`, `arab-dev-mcp/server`, `arab-dev-mcp/api`, `arab-dev-mcp/lib/*` for the pure helpers.
- `arab-dev-mcp` executable: MCP over stdio, 31 tools, argument validation before every call.
- 51 tests, including a real MCP client/server round trip over stdio.

### Notes

- Hijri conversion uses the Umm al-Qura calendar, which can differ by one day from Egyptian sighting-based dates.
- Nothing is published to npm; install from the repository.
