# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
