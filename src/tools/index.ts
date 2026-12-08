import { arabicTools } from "./arabic.tools.js";
import { devTools } from "./dev.tools.js";
import { egyptTools } from "./egypt.tools.js";
import { numberTools } from "./numbers.tools.js";
import { quizTools } from "./quiz.tools.js";
import type { ToolDef } from "../lib/tools.js";

export const ALL_TOOLS: ToolDef[] = [...arabicTools, ...numberTools, ...egyptTools, ...quizTools, ...devTools];

const seen = new Set<string>();
for (const tool of ALL_TOOLS) {
  if (seen.has(tool.name)) throw new Error(`duplicate tool name: ${tool.name}`);
  seen.add(tool.name);
}

export function findTool(name: string): ToolDef | undefined {
  return ALL_TOOLS.find((tool) => tool.name === name);
}
