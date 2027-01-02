import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import {
  RunAIAPIClient,
  DEFAULT_MCP_ENDPOINT,
  DEFAULT_DISCOVERY_TIMEOUT_MS,
  DEFAULT_EXECUTION_TIMEOUT_MS,
  FALLBACK_TOOLS,
  parseSseJsonRpc,
} from "../dist/client.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, "..");
const BIN_PATH = resolve(__dirname, "../dist/index.js");

test("package.json mcpName matches server.json name and version for MCP Registry", () => {
  const pkg = JSON.parse(readFileSync(resolve(ROOT_DIR, "package.json"), "utf8"));
  const srv = JSON.parse(readFileSync(resolve(ROOT_DIR, "server.json"), "utf8"));
  assert.equal(pkg.mcpName, "com.runaiapi/mcp");
  assert.equal(srv.name, pkg.mcpName);
  assert.equal(srv.version, pkg.version);
  assert.ok(
    typeof srv.description === "string" && srv.description.length > 0 && srv.description.length <= 100,
    `server.json description must be <= 100 chars (got ${srv.description?.length})`
  );
  assert.equal(srv.packages[0].identifier, pkg.name);
  assert.equal(srv.packages[0].version, pkg.version);
});

test("FALLBACK_TOOLS includes all 8 tools with annotations and parameter descriptions", () => {
  const names = FALLBACK_TOOLS.map((t) => t.name);
  assert.deepEqual(names, [
    "list_models",
    "estimate_video_cost",
    "chat_completion",
    "generate_image",
    "create_video_task",
    "get_video_task",
    "create_audio_task",
    "get_audio_task",
  ]);
  for (const tool of FALLBACK_TOOLS) {
    assert.ok(tool.annotations && typeof tool.annotations.readOnlyHint === "boolean", `${tool.name} missing annotations`);
    const props = tool.inputSchema.properties ?? {};
    for (const [key, schema] of Object.entries(props)) {
      assert.ok(
        typeof schema.description === "string" && schema.description.trim().length > 0,
        `${tool.name}.${key} missing description`
      );
    }
  }
  const createVideo = FALLBACK_TOOLS.find((t) => t.name === "create_video_task");
  assert.ok("image" in createVideo.inputSchema.properties);
  assert.ok(!("image_url" in createVideo.inputSchema.properties));
});

test("RunAIAPIClient omits Authorization header when no API key is set and sets distinct timeouts", () => {
  const client = new RunAIAPIClient({ apiKey: "" });
  assert.equal(client.endpoint, DEFAULT_MCP_ENDPOINT);
  assert.equal(client.timeoutMs, DEFAULT_DISCOVERY_TIMEOUT_MS);
  assert.equal(client.executionTimeoutMs, DEFAULT_EXECUTION_TIMEOUT_MS);
  assert.ok(client.executionTimeoutMs >= 180_000);
  const headers = client.buildHeaders();
  assert.equal(headers.Authorization, undefined);
  assert.equal(headers["Content-Type"], "application/json");
});

test("RunAIAPIClient sets Bearer Authorization header when API key is provided", () => {
  const client = new RunAIAPIClient({ apiKey: "sk-test-123" });
  const headers = client.buildHeaders();
  assert.equal(headers.Authorization, "Bearer sk-test-123");
});

test("parseSseJsonRpc and RunAIAPIClient handle text/event-stream responses cleanly", async () => {
  const sseBody = [
    ": keepalive",
    "",
    "event: message",
    'data: {"jsonrpc":"2.0","id":1,"result":{"content":[{"type":"text","text":"sse-ok"}]}}',
    "",
  ].join("\n");

  const parsed = parseSseJsonRpc(sseBody, 1);
  assert.equal(parsed.result.content[0].text, "sse-ok");

  const fakeFetch = async () =>
    new Response(sseBody, {
      status: 200,
      headers: { "Content-Type": "text/event-stream; charset=utf-8" },
    });

  const client = new RunAIAPIClient({ fetchImpl: fakeFetch });
  const res = await client.callTool("chat_completion", { prompt: "ping" });
  assert.equal(res.content[0].text, "sse-ok");
});

test("RunAIAPIClient forwards tools/list and tools/call via JSON-RPC", async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, method: body.method, params: body.params });
    if (body.method === "tools/list") {
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            tools: [{ name: "list_models", description: "List models", inputSchema: { type: "object" } }],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response(
      JSON.stringify({
        jsonrpc: "2.0",
        id: body.id,
        result: { content: [{ type: "text", text: "ok" }] },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  const client = new RunAIAPIClient({ fetchImpl: fakeFetch });
  const tools = await client.listTools();
  assert.equal(tools.length, 1);
  assert.equal(tools[0].name, "list_models");

  const res = await client.callTool("list_models", { category: "video" });
  assert.equal(res.content[0].text, "ok");
  assert.equal(calls.length, 2);
  assert.equal(calls[1].params.name, "list_models");
});

test("Stdio MCP server completes initialize, tools/list parity check, and keyless estimate_video_cost", async () => {
  const proc = spawn(process.execPath, [BIN_PATH], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  const responses = [];
  let buffer = "";

  proc.stdout.setEncoding("utf8");
  proc.stdout.on("data", (chunk) => {
    buffer += chunk;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.trim()) {
        responses.push(JSON.parse(line));
      }
    }
  });

  const send = (msg) => proc.stdin.write(`${JSON.stringify(msg)}\n`);
  const waitForId = (id, timeoutMs = 15000) =>
    new Promise((resolvePromise, reject) => {
      const start = Date.now();
      const timer = setInterval(() => {
        const found = responses.find((r) => r.id === id);
        if (found) {
          clearInterval(timer);
          resolvePromise(found);
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(timer);
          reject(new Error(`Timed out waiting for response id=${id}`));
        }
      }, 50);
    });

  try {
    send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "test-client", version: "1.1.0" },
      },
    });
    const initRes = await waitForId(1);
    assert.equal(initRes.result.serverInfo.name, "runaiapi-mcp");
    assert.equal(initRes.result.serverInfo.version, "1.1.0");

    send({ jsonrpc: "2.0", method: "notifications/initialized" });

    // Query the live remote endpoint directly (no silent fallback) to verify parity with FALLBACK_TOOLS
    const directClient = new RunAIAPIClient();
    const directList = await directClient.rpc("tools/list", {});
    assert.ok(Array.isArray(directList.tools) && directList.tools.length === FALLBACK_TOOLS.length);

    send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
    const listRes = await waitForId(2);
    const liveTools = listRes.result.tools;
    assert.deepEqual(
      liveTools.map((t) => t.name),
      directList.tools.map((t) => t.name)
    );
    assert.deepEqual(
      directList.tools.map((t) => t.name),
      FALLBACK_TOOLS.map((t) => t.name)
    );
    // Verify required fields and top-level property keys match live remote tools
    for (const fallback of FALLBACK_TOOLS) {
      const live = directList.tools.find((t) => t.name === fallback.name);
      assert.deepEqual(
        live.inputSchema.required ?? [],
        fallback.inputSchema.required ?? [],
        `required fields mismatch for ${fallback.name}`
      );
      assert.deepEqual(
        Object.keys(live.inputSchema.properties ?? {}).sort(),
        Object.keys(fallback.inputSchema.properties ?? {}).sort(),
        `property keys mismatch for ${fallback.name}`
      );
      for (const [key, liveProp] of Object.entries(live.inputSchema.properties ?? {})) {
        const fallbackProp = (fallback.inputSchema.properties ?? {})[key];
        assert.equal(liveProp.type, fallbackProp.type, `type mismatch for ${fallback.name}.${key}`);
        assert.equal(
          liveProp.items?.type,
          fallbackProp.items?.type,
          `items.type mismatch for ${fallback.name}.${key}`
        );
      }
    }

    send({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "estimate_video_cost",
        arguments: { model: "seedance-2-6", resolution: "720p", duration: 5 },
      },
    });
    const costRes = await waitForId(3);
    assert.ok(!costRes.result.isError);
    assert.ok(Array.isArray(costRes.result.content) && costRes.result.content.length > 0);
  } finally {
    proc.kill();
  }
});
