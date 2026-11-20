import { registerReadTools } from "@/tools/read.js";
import { registerWriteTools } from "@/tools/write.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp";

export function registerTools(server: McpServer) {
  registerReadTools(server);
  registerWriteTools(server);
}
