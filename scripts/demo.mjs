#!/usr/bin/env node
/**
 * Live demo: starts the MCP server exactly the way a client does (stdio),
 * lists the tools it advertises, then calls a few with real inputs.
 * Usage: node scripts/demo.mjs
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";

const serverPath = fileURLToPath(new URL("../dist/src/cli.js", import.meta.url));
const line = (char = "-") => char.repeat(78);

const CALLS = [
  ["arabic_slugify", { text: "مراجعة رياضيات للثانوية العامة - الفصل الأول" }],
  ["eg_phone_parse", { phone: "+20 100 555 1234" }],
  ["arabic_number_words", { amount: 1235.75, prefix: true, suffix: true }],
  ["egp_format", { amount: 12345.6, digits: "arabic", thousands: "٬", decimalMark: "٫" }],
  ["hijri_convert", { date: "2026-12-08T12:00:00Z" }],
  ["eg_date_format", { date: "2026-12-08T09:00:00Z", withTime: true, relativeTo: "2026-12-08T12:00:00Z" }],
  ["quiz_validate", { questions: [{ type: "mcq", question: "إيه ناتج ٢ + ٢؟", options: ["٣", "٤", "٤"], answer: 3 }] }],
  ["arabic_pdf_clean", { text: "ده نص متقطع\nفي وسط الجملة.\n14\nعلى فكرة (كده\n" }],
  ["cron_next_runs", { expression: "0 9 * * 0", count: 2, from: "2026-12-08T12:00:00Z" }],
  ["secret_scan", { text: "AWS_KEY=AKIAIOSFODNN7EXAMPLE and phone 01012345678" }],
  ["arabic_ordinal", { number: 21, feminine: true }],
  ["arabic_wrap", { text: "ده نص طويل عايزين نقسمه على أسطر بعرض محدد مع الحفاظ على الكلمات كاملة", width: 28 }],
  ["eg_governorate", { query: "الإسكندرية" }],
  ["coptic_date", { action: "to_coptic", date: "2026-01-07" }],
  ["eg_vat", { amount: 1500, mode: "add" }],
  ["semver_tool", { action: "satisfies", version: "1.4.2", range: "^1.2.0" }],
];

const transport = new StdioClientTransport({ command: process.execPath, args: [serverPath], stderr: "inherit" });
const client = new Client({ name: "arab-dev-mcp-demo", version: "1.0.0" }, { capabilities: {} });
await client.connect(transport);

const info = client.getServerVersion();
console.log(line("="));
console.log(`arab-dev-mcp  ${info?.version ?? ""}  |  MCP over stdio  |  live session ${new Date().toISOString()}`);
console.log(line("="));

const { tools } = await client.listTools();
console.log(`\n${tools.length} tools advertised by the server:\n`);
tools.forEach((tool, index) => {
  console.log(`  ${String(index + 1).padStart(2, " ")}. ${tool.name.padEnd(22)} ${(tool.title ?? "").slice(0, 46)}`);
});

console.log(`\n${line("=")}\nReal calls, real results\n${line("=")}`);
for (const [name, args] of CALLS) {
  const result = await client.callTool({ name, arguments: args });
  const text = result.content[0].text;
  let shown = text;
  try {
    shown = JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    /* keep raw text */
  }
  const lines = shown.split("\n");
  const clipped = lines.length > 22 ? [...lines.slice(0, 22), `  ... (${lines.length - 22} more lines)`] : lines;
  console.log(`\n> ${name} ${JSON.stringify(args)}`);
  console.log(clipped.map((l) => `  ${l}`).join("\n"));
  if (result.isError) console.log("  !! isError");
}

console.log(`\n${line("=")}\nDone: ${tools.length} tools, ${CALLS.length} live calls, no stubs.\n${line("=")}`);
await client.close();
