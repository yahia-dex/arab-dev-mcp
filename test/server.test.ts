import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const serverPath = fileURLToPath(new URL("../src/cli.js", import.meta.url));

let client: Client;

before(async () => {
  const transport = new StdioClientTransport({ command: process.execPath, args: [serverPath] });
  client = new Client({ name: "arab-dev-mcp-test", version: "1.0.0" }, { capabilities: {} });
  await client.connect(transport);
});

after(async () => {
  await client.close();
});

test("server lists every tool with a schema and a description", async () => {
  const { tools } = await client.listTools();
  assert.ok(tools.length >= 25, `expected at least 25 tools, got ${tools.length}`);
  for (const tool of tools) {
    assert.ok(tool.name, "tool name missing");
    assert.equal(tool.inputSchema.type, "object", `${tool.name} inputSchema must be an object`);
    assert.ok((tool.description ?? "").length > 30, `${tool.name} needs a real description`);
  }
  const names = tools.map((t) => t.name);
  for (const expected of ["arabic_slugify", "arabic_number_words", "eg_phone_parse", "egp_format", "hijri_convert", "quiz_validate"]) {
    assert.ok(names.includes(expected), `missing tool ${expected}`);
  }
});

test("a real tool call returns a real result", async () => {
  const result = await client.callTool({ name: "eg_phone_parse", arguments: { phone: "+20 100 555 1234" } });
  const text = (result.content as Array<{ type: string; text: string }>)[0].text;
  const parsed = JSON.parse(text) as { valid: boolean; e164: string; operator: string };
  assert.equal(parsed.valid, true);
  assert.equal(parsed.e164, "+201005551234");
  assert.equal(parsed.operator, "Vodafone");
});

test("a tool added in 0.2.0 answers over the protocol", async () => {
  const result = await client.callTool({ name: "arabic_ordinal", arguments: { number: 21, feminine: true } });
  const text = (result.content as Array<{ type: string; text: string }>)[0].text;
  const parsed = JSON.parse(text) as { word: string; feminine: boolean };
  assert.equal(parsed.word, "الحادية والعشرون");
  assert.equal(parsed.feminine, true);
});

test("bad arguments are rejected with a clear message", async () => {
  const result = await client.callTool({ name: "arabic_slugify", arguments: {} });
  assert.equal(result.isError, true);
  const text = (result.content as Array<{ type: string; text: string }>)[0].text;
  assert.match(text, /text is required/);
});

test("unknown tools are reported, not crashed on", async () => {
  const result = await client.callTool({ name: "does_not_exist", arguments: {} });
  assert.equal(result.isError, true);
  const text = (result.content as Array<{ type: string; text: string }>)[0].text;
  assert.match(text, /Unknown tool/);
});
