import assert from "node:assert/strict";
import { test } from "node:test";
import { listTools, runTool, runToolOrThrow, toolNames } from "../src/api.js";

test("the library lists the same tools the server advertises", () => {
  const tools = listTools();
  assert.equal(tools.length, 72);
  for (const tool of tools) {
    assert.ok(tool.name.length > 3);
    assert.ok(tool.description.length > 30, `${tool.name} needs a description`);
    assert.equal(tool.inputSchema.type, "object");
  }
  assert.equal(new Set(toolNames()).size, tools.length, "tool names must be unique");
});

test("every tool has a title, a real description and a coherent schema", () => {
  for (const tool of listTools()) {
    assert.ok(tool.title.length > 3, `${tool.name} needs a title`);
    assert.ok(tool.description.length > 60, `${tool.name} needs a description that says what it does`);
    const properties = tool.inputSchema.properties ?? {};
    for (const key of tool.inputSchema.required ?? []) {
      assert.ok(key in properties, `${tool.name} requires "${key}" but does not declare it`);
    }
    for (const [key, property] of Object.entries(properties)) {
      assert.ok(property.description !== undefined || property.type === "object", `${tool.name}.${key} needs a description`);
    }
  }
  const names = toolNames();
  for (const expected of ["arabic_wrap", "arabic_kashida", "eg_governorate", "coptic_date", "quiz_grade", "semver_tool", "json_path"]) {
    assert.ok(names.includes(expected), `missing tool ${expected}`);
  }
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
