/**
 * Library entry point: call the same tools the MCP server exposes, without
 * speaking the protocol. Every call is validated against the tool's schema.
 */
import { ALL_TOOLS, findTool } from "./tools/index.js";
import { validateArguments } from "./lib/validate.js";
import type { JsonSchema } from "./lib/validate.js";
import type { ToolDef } from "./lib/tools.js";

export interface ToolSummary {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema;
}

export type RunResult = { ok: true; tool: string; result: unknown } | { ok: false; tool: string; error: string };

export function listTools(): ToolSummary[] {
  return ALL_TOOLS.map((tool) => ({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

export function toolNames(): string[] {
  return ALL_TOOLS.map((tool) => tool.name);
}

/** Run one tool by name. Never throws: validation and tool errors come back as { ok: false }. */
export function runTool(name: string, args: Record<string, unknown> = {}): RunResult {
  const tool = findTool(name);
  if (!tool) return { ok: false, tool: name, error: `unknown tool "${name}"; available: ${toolNames().join(", ")}` };
  const validated = validateArguments(tool.inputSchema, args);
  if (!validated.ok) return { ok: false, tool: name, error: `invalid arguments: ${validated.errors.join("; ")}` };
  try {
    return { ok: true, tool: name, result: tool.run(validated.value) };
  } catch (error) {
    return { ok: false, tool: name, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Run one tool and throw on failure, for callers that prefer exceptions. */
export function runToolOrThrow<T = unknown>(name: string, args: Record<string, unknown> = {}): T {
  const outcome = runTool(name, args);
  if (!outcome.ok) throw new Error(outcome.error);
  return outcome.result as T;
}

export { ALL_TOOLS, findTool };
export type { ToolDef };
