#!/usr/bin/env node
/**
 * Executable entry point: MCP over stdio (newline-delimited JSON-RPC on
 * stdin/stdout, logs on stderr). Nothing but protocol messages touches stdout.
 */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer, SERVER_NAME, SERVER_VERSION } from "./server.js";
import { ALL_TOOLS } from "./tools/index.js";

export async function main(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`${SERVER_NAME} ${SERVER_VERSION} ready: ${ALL_TOOLS.length} tools on stdio`);
}

await main();
