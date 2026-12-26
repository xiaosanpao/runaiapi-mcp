import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { RunAIAPIClient, DEFAULT_MCP_ENDPOINT } from "../dist/client.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BIN_PATH = resolve(__dirname, "../dist/index.js");

test("RunAIAPIClient omits Authorization header when no API key is set", () => {
  const client = new RunAIAPIClient({ apiKey: "" });
  assert.equal(client.endpoint, DEFAULT_MCP_ENDPOINT);
  const headers = client.buildHeaders();
  assert.equal(headers.Authorization, undefined);
  assert.equal(headers["Content-Type"], "application/json");
});

test("RunAIAPIClient sets Bearer Authorization header when API key is provided", () => {
  const client = new RunAIAPIClient({ apiKey: "sk-test-123" });
  const headers = client.buildHeaders();
  assert.equal(headers.Authorization, "Bearer sk-test-123");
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

test("Stdio MCP server completes initialize, tools/list, and keyless estimate_video_cost", async () => {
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
        clientInfo: { name: "test-client", version: "1.0.0" },
      },
    });
    const initRes = await waitForId(1);
    assert.equal(initRes.result.serverInfo.name, "runaiapi-mcp");

    send({ jsonrpc: "2.0", method: "notifications/initialized" });
    send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
    const listRes = await waitForId(2);
    const names = listRes.result.tools.map((t) => t.name);
    assert.ok(names.includes("list_models"));
    assert.ok(names.includes("estimate_video_cost"));
    assert.ok(names.includes("chat_completion"));
    assert.ok(names.includes("generate_image"));
    assert.ok(names.includes("create_video_task"));
    assert.ok(names.includes("get_video_task"));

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
