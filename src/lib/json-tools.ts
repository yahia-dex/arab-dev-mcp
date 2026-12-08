/** JSON formatting, validation with line numbers, and structural diff. */

export interface JsonIssue {
  message: string;
  line: number | null;
  column: number | null;
  position: number | null;
}

export function parseJsonWithPosition(text: string): { ok: true; value: unknown } | { ok: false; issue: JsonIssue } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const match = /position (\d+)/.exec(message);
    if (!match) return { ok: false, issue: { message, line: null, column: null, position: null } };
    const position = Number(match[1]);
    const before = text.slice(0, position);
    const line = before.split("\n").length;
    const column = position - before.lastIndexOf("\n");
    return { ok: false, issue: { message, line, column, position } };
  }
}

export function formatJson(text: string, indent = 2, sortKeys = false): string {
  const parsed = parseJsonWithPosition(text);
  if (!parsed.ok) throw new Error(`invalid JSON: ${parsed.issue.message}`);
  const value = sortKeys ? sortValue(parsed.value) : parsed.value;
  return JSON.stringify(value, null, indent);
}

export function minifyJson(text: string): string {
  const parsed = parseJsonWithPosition(text);
  if (!parsed.ok) throw new Error(`invalid JSON: ${parsed.issue.message}`);
  return JSON.stringify(parsed.value);
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = sortValue((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

export interface JsonChange {
  path: string;
  kind: "added" | "removed" | "changed";
  from?: unknown;
  to?: unknown;
}

export function diffJson(a: unknown, b: unknown, limit = 200): JsonChange[] {
  const changes: JsonChange[] = [];
  const walk = (left: unknown, right: unknown, path: string): void => {
    if (changes.length >= limit) return;
    if (left === right) return;
    const bothObjects = left !== null && right !== null && typeof left === "object" && typeof right === "object";
    if (!bothObjects) {
      if (left === undefined) changes.push({ path, kind: "added", to: right });
      else if (right === undefined) changes.push({ path, kind: "removed", from: left });
      else changes.push({ path, kind: "changed", from: left, to: right });
      return;
    }
    const leftArray = Array.isArray(left);
    const rightArray = Array.isArray(right);
    if (leftArray !== rightArray) {
      changes.push({ path, kind: "changed", from: left, to: right });
      return;
    }
    if (leftArray && rightArray) {
      const max = Math.max(left.length, right.length);
      for (let i = 0; i < max; i++) walk(left[i], right[i], `${path}[${i}]`);
      return;
    }
    const leftObj = left as Record<string, unknown>;
    const rightObj = right as Record<string, unknown>;
    const keys = new Set([...Object.keys(leftObj), ...Object.keys(rightObj)]);
    for (const key of keys) walk(leftObj[key], rightObj[key], path === "$" ? key : `${path}.${key}`);
  };
  walk(a, b, "$");
  return changes;
}
