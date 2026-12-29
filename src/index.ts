#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { RunAIAPIClient } from "./client.js";

export const SERVER_NAME = "runaiapi-mcp";
export const SERVER_VERSION = "1.1.0";

export function createRunAIAPIServer(client = new RunAIAPIClient()): Server {
  const server = new Server(
    {
      name: SERVER_NAME,
      version: SERVER_VERSION,
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    const tools = await client.listTools();
    return { tools };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: rawArgs } = request.params;
    const args =
      rawArgs && typeof rawArgs === "object"
        ? (rawArgs as Record<string, unknown>)
        : {};

    try {
      const result = await client.callTool(name, args);
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: message,
          },
        ],
      };
    }
  });

  return server;
}

async function main(): Promise<void> {
  if (process.argv.includes("--version") || process.argv.includes("-v")) {
    console.log(`${SERVER_NAME} ${SERVER_VERSION}`);
    return;
  }

  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log(
      [
        `${SERVER_NAME} ${SERVER_VERSION}`,
        "Local stdio MCP server for RunAIAPI (https://runaiapi.com/mcp).",
        "",
        "Environment variables:",
        "  RUNAIAPI_API_KEY         Optional Bearer API key (not needed for list_models / estimate_video_cost)",
        "  RUNAIAPI_MCP_URL         Override remote MCP endpoint (default: https://runaiapi.com/api/mcp)",
        "  RUNAIAPI_MCP_TIMEOUT_MS  Execution timeout in ms for billable tool calls (default: 180000)",
      ].join("\n")
    );
    return;
  }

  const server = createRunAIAPIServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith("/index.js") ||
    process.argv[1].endsWith("\\index.js") ||
    process.argv[1].endsWith("runaiapi-mcp"));

if (isDirectRun) {
  main().catch((err) => {
    console.error("Fatal error in runaiapi-mcp:", err);
    process.exit(1);
  });
}
