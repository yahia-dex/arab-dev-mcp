/**
 * MCP server wiring: tool listing, argument validation and tool calls.
 * Importable without side effects; `src/cli.ts` connects it to stdio.
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { ALL_TOOLS, findTool } from "./tools/index.js";
import { validateArguments } from "./lib/validate.js";

export const SERVER_NAME = "arab-dev-mcp";
export const SERVER_VERSION = "0.2.0";
export const SERVER_INSTRUCTIONS =
  "Arabic and Egyptian developer tools: Arabic text cleanup, RTL typography (wrapping, kashida, bidi isolates), slugs and deduplication, EGP money and VAT, Hijri and Coptic dates, Egyptian phones, national IDs, governorates and landline codes, exam-bank operations, plus general dev utilities.";

export function createServer(): Server {
  const server = new Server(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { capabilities: { tools: {} }, instructions: SERVER_INSTRUCTIONS },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    const tools: Tool[] = ALL_TOOLS.map((tool) => ({
      name: tool.name,
      title: tool.title,
      description: tool.description,
      inputSchema: tool.inputSchema as unknown as Tool["inputSchema"],
    }));
    return { tools };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: rawArgs } = request.params;
    const tool = findTool(name);
    if (!tool) {
      return {
        content: [{ type: "text", text: `Unknown tool "${name}". Available: ${ALL_TOOLS.map((t) => t.name).join(", ")}` }],
        isError: true,
      };
    }
    const validated = validateArguments(tool.inputSchema, rawArgs ?? {});
    if (!validated.ok) {
      return { content: [{ type: "text", text: `Invalid arguments for ${name}:\n- ${validated.errors.join("\n- ")}` }], isError: true };
    }
    try {
      const result = await Promise.resolve(tool.run(validated.value));
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { content: [{ type: "text", text: `${name} failed: ${message}` }], isError: true };
    }
  });

  return server;
}
