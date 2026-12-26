export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface McpCallResult {
  content: Array<{ type: string; text?: string; [key: string]: unknown }>;
  isError?: boolean;
  [key: string]: unknown;
}

export interface RunAIAPIClientOptions {
  endpoint?: string;
  apiKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export const DEFAULT_MCP_ENDPOINT = "https://runaiapi.com/api/mcp";
const DEFAULT_TIMEOUT_MS = 60_000;

export const FALLBACK_TOOLS: McpToolDefinition[] = [
  {
    name: "list_models",
    description:
      "List available RunAIAPI models across Claude, Codex, OpenAI GPT, DeepSeek, Kimi, GLM, Qwen, Grok, Gemini, Image, Video, and Audio TTS. No API key required.",
    inputSchema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          enum: ["all", "chat", "image", "video", "audio"],
          description: "Filter models by modality category.",
        },
        family: {
          type: "string",
          description: "Filter models by model family.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "estimate_video_cost",
    description:
      "Calculate estimated USD cost for any RunAIAPI video model (Seedance, Kling, Vidu, Wan, Hailuo H3, HappyHorse) across its supported duration and resolution range. No API key required.",
    inputSchema: {
      type: "object",
      required: ["model"],
      properties: {
        model: { type: "string", description: "Video model ID (e.g. seedance-2-6, kling-4-omni)." },
        resolution: { type: "string", enum: ["480p", "720p", "1080p", "4K"], default: "720p" },
        duration: { type: "integer", minimum: 1, maximum: 30, default: 5 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "chat_completion",
    description:
      "Call a RunAIAPI chat/coding model (Claude, Codex, GPT, DeepSeek, Kimi, GLM, Qwen, Grok, Gemini). Requires RUNAIAPI_API_KEY.",
    inputSchema: {
      type: "object",
      required: ["model", "prompt"],
      properties: {
        model: { type: "string", description: "Model ID to call." },
        prompt: { type: "string", description: "User prompt." },
        system: { type: "string", description: "Optional system instruction." },
        max_tokens: { type: "integer", minimum: 1, maximum: 16384 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "generate_image",
    description:
      "Generate an image using RunAIAPI /v1/images/generations (Nano Banana, GPT Image, Seedream, Qwen Image). Requires RUNAIAPI_API_KEY.",
    inputSchema: {
      type: "object",
      required: ["model", "prompt"],
      properties: {
        model: { type: "string", description: "Image model ID." },
        prompt: { type: "string", description: "Image generation prompt." },
        size: { type: "string", description: "Output aspect/size." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "create_video_task",
    description:
      "Submit an async text-to-video or image-to-video job on Seedance, Kling, Vidu, Wan, Hailuo, or HappyHorse. Requires RUNAIAPI_API_KEY.",
    inputSchema: {
      type: "object",
      required: ["model", "prompt"],
      properties: {
        model: { type: "string", description: "Video model ID." },
        prompt: { type: "string", description: "Video prompt." },
        duration: { type: "integer", minimum: 1, maximum: 30 },
        resolution: { type: "string", enum: ["480p", "720p", "1080p", "4K"] },
        image_url: { type: "string", description: "Optional public HTTPS reference image URL." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_video_task",
    description:
      "Poll an async RunAIAPI video job status by task_id and retrieve the MP4 URL once succeeded. Requires RUNAIAPI_API_KEY.",
    inputSchema: {
      type: "object",
      required: ["task_id"],
      properties: {
        task_id: { type: "string", description: "Task ID returned by create_video_task." },
      },
      additionalProperties: false,
    },
  },
];

export class RunAIAPIClient {
  readonly endpoint: string;
  readonly apiKey?: string;
  readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private nextId = 1;
  private cachedTools: McpToolDefinition[] | null = null;

  constructor(options: RunAIAPIClientOptions = {}) {
    this.endpoint = (options.endpoint ?? process.env.RUNAIAPI_MCP_URL ?? DEFAULT_MCP_ENDPOINT).trim();
    const rawKey = options.apiKey ?? process.env.RUNAIAPI_API_KEY;
    this.apiKey = rawKey && rawKey.trim().length > 0 ? rawKey.trim() : undefined;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "User-Agent": "runaiapi-mcp/1.0.0",
    };
    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }
    return headers;
  }

  async rpc<TResult>(method: string, params: Record<string, unknown> = {}): Promise<TResult> {
    const id = this.nextId++;
    const response = await this.fetchImpl(this.endpoint, {
      method: "POST",
      headers: this.buildHeaders(),
      body: JSON.stringify({
        jsonrpc: "2.0",
        id,
        method,
        params,
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`RunAIAPI MCP HTTP ${response.status}: ${text.slice(0, 300)}`);
    }

    const payload = (await response.json()) as {
      result?: TResult;
      error?: { code?: number; message?: string };
    };

    if (payload.error) {
      throw new Error(
        `RunAIAPI MCP error ${payload.error.code ?? "unknown"}: ${payload.error.message ?? "Unknown error"}`
      );
    }
    if (payload.result === undefined) {
      throw new Error("RunAIAPI MCP returned an empty JSON-RPC result.");
    }
    return payload.result;
  }

  async listTools(): Promise<McpToolDefinition[]> {
    if (this.cachedTools) {
      return this.cachedTools;
    }
    try {
      const result = await this.rpc<{ tools?: McpToolDefinition[] }>("tools/list", {});
      if (Array.isArray(result.tools) && result.tools.length > 0) {
        this.cachedTools = result.tools;
        return result.tools;
      }
    } catch {
      // Fall back to static tool definitions if upstream is temporarily unreachable.
    }
    return FALLBACK_TOOLS;
  }

  async callTool(name: string, args: Record<string, unknown> = {}): Promise<McpCallResult> {
    return this.rpc<McpCallResult>("tools/call", {
      name,
      arguments: args,
    });
  }
}
