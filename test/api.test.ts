import assert from "node:assert/strict";
import { test } from "node:test";
import { listTools, runTool, runToolOrThrow, toolNames } from "../src/api.js";

test("the library lists the same tools the server advertises", () => {
  const tools = listTools();
  assert.equal(tools.length, 31);
  for (const tool of tools) {
    assert.ok(tool.name.length > 3);
    assert.ok(tool.description.length > 30, `${tool.name} needs a description`);
    assert.equal(tool.inputSchema.type, "object");
  }
  assert.equal(new Set(toolNames()).size, tools.length, "tool names must be unique");
});

test("runTool returns a typed result without the protocol", () => {
  const outcome = runTool("eg_phone_parse", { phone: "01012345678" });
  assert.equal(outcome.ok, true);
  if (outcome.ok) {
    const result = outcome.result as { valid: boolean; e164: string; operator: string };
    assert.equal(result.valid, true);
    assert.equal(result.e164, "+201012345678");
    assert.equal(result.operator, "Vodafone");
  }
});

test("runTool reports bad arguments and unknown tools instead of throwing", () => {
  const missing = runTool("arabic_slugify", {});
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.match(missing.error, /text is required/);

  const unknown = runTool("no_such_tool", {});
  assert.equal(unknown.ok, false);
  if (!unknown.ok) assert.match(unknown.error, /unknown tool/);

  const wrongType = runTool("arabic_slugify", { text: 42 });
  assert.equal(wrongType.ok, false);
});

test("runToolOrThrow throws on failure and returns the value on success", () => {
  const slug = runToolOrThrow<{ slug: string }>("arabic_slugify", { text: "ذاكر" });
  assert.equal(slug.slug, "dhakr");
  assert.throws(() => runToolOrThrow("nope", {}), /unknown tool/);
});
