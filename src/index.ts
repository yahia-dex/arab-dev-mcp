/**
 * arab-dev-mcp — Arabic and Egyptian developer tools.
 *
 * Two ways in:
 *   import { runTool, listTools } from "arab-dev-mcp";            // library
 *   import { createServer } from "arab-dev-mcp/server";           // MCP server
 *
 * The executable entry point is `arab-dev-mcp` (dist/src/cli.js), which speaks
 * MCP over stdio.
 */
export * from "./api.js";
export { createServer, SERVER_NAME, SERVER_VERSION, SERVER_INSTRUCTIONS } from "./server.js";
