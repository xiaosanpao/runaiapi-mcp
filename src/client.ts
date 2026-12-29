export interface McpToolAnnotations {
  title?: string;
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  annotations?: McpToolAnnotations;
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
  executionTimeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export const DEFAULT_MCP_ENDPOINT = "https://runaiapi.com/api/mcp";
export const DEFAULT_DISCOVERY_TIMEOUT_MS = 30_000;
export const DEFAULT_EXECUTION_TIMEOUT_MS = 180_000;

export const FALLBACK_TOOLS: McpToolDefinition[] = [
  {
    name: "list_models",
    description:
      "List available RunAIAPI models across Claude, Codex, OpenAI GPT, DeepSeek, Kimi, GLM, Qwen, Grok, Gemini, Image (Seedream, GPT Image, Nano Banana, Qwen Image), Video (Seedance, Kling, Vidu, Wan, Hailuo, HappyHorse, Veo), and Audio (Seed Audio 1.5, MiniMax Speech 2.6). No API key required.",
    annotations: {
      title: "List RunAIAPI Models",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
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
      "Calculate estimated USD cost for any RunAIAPI video model (Seedance, Kling, Vidu, Wan, Hailuo H3, HappyHorse, Veo) across its full supported duration range. No API key required.",
    annotations: {
      title: "Estimate Video Generation Cost",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      required: ["model"],
      properties: {
        model: {
          type: "string",
          description: "Video model ID (e.g. seedance-2-6, kling-4-omni).",
        },
        resolution: {
          type: "string",
          enum: ["480p", "720p", "1080p", "4K"],
          default: "720p",
          description: "Output video resolution tier supported by the selected model (480p, 720p, 1080p, or 4K).",
        },
        duration: {
          type: "integer",
          minimum: 1,
          maximum: 30,
          default: 5,
          description: "Clip duration in integer seconds within the model supported range.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "chat_completion",
    description:
      "Call a RunAIAPI chat/coding model (Claude, Codex, GPT, DeepSeek, Kimi, GLM, Qwen, Grok, Gemini). Requires Authorization: Bearer <RUNAIAPI_KEY>.",
    annotations: {
      title: "Run Chat Completion",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      required: ["prompt"],
      properties: {
        model: {
          type: "string",
          default: "claude-sonnet-5-6",
          description: "Chat or coding model ID to invoke (defaults to claude-sonnet-5-6).",
        },
        prompt: {
          type: "string",
          description: "User message to send to the model.",
        },
        system: {
          type: "string",
          description: "Optional system instruction.",
        },
        max_tokens: {
          type: "integer",
          minimum: 1,
          maximum: 8192,
          description: "Optional maximum completion tokens to generate (1 to 8192).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "generate_image",
    description:
      "Generate an image using RunAIAPI /v1/images/generations. Requires Authorization: Bearer <RUNAIAPI_KEY>.",
    annotations: {
      title: "Generate Image",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      required: ["prompt"],
      properties: {
        model: {
          type: "string",
          default: "image-pro",
          description: "Image generation model ID (defaults to image-pro).",
        },
        prompt: {
          type: "string",
          description: "Visual description of the image to generate.",
        },
        size: {
          type: "string",
          default: "1024x1024",
          description: "Output image dimensions in WIDTHxHEIGHT pixels (defaults to 1024x1024).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "create_video_task",
    description:
      "Submit an async text-to-video or image-to-video job on Seedance, Kling, Vidu, Wan, Hailuo H3, HappyHorse, or Veo. Returns task_id to poll via get_video_task. Requires Authorization: Bearer <RUNAIAPI_KEY>.",
    annotations: {
      title: "Create Async Video Task",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      required: ["model", "prompt"],
      properties: {
        model: {
          type: "string",
          description: "Video model ID (e.g. seedance-2-6, kling-4-omni, wan-3-0).",
        },
        prompt: {
          type: "string",
          description: "Scene and camera motion prompt.",
        },
        image: {
          type: "string",
          description: "Optional first-frame image URL for image-to-video.",
        },
        resolution: {
          type: "string",
          enum: ["480p", "720p", "1080p", "4K"],
          default: "720p",
          description: "Target output video resolution supported by the selected model (defaults to 720p).",
        },
        duration: {
          type: "integer",
          minimum: 1,
          maximum: 30,
          default: 5,
          description: "Clip duration in integer seconds within the model supported range.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_video_task",
    description:
      "Poll an async RunAIAPI video job status by task_id and retrieve the MP4 URL once succeeded. Requires Authorization: Bearer <RUNAIAPI_KEY>.",
    annotations: {
      title: "Poll Video Task Status",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      required: ["task_id"],
      properties: {
        task_id: {
          type: "string",
          description: "Task ID returned by create_video_task.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "create_audio_task",
    description:
      "Submit an async ByteDance Seed Audio 1.5 job for text/image/video-to-audio scene generation, stem separation, or 30-language video dubbing (up to 6 min). Returns task_id to poll via get_audio_task. Requires Authorization: Bearer <RUNAIAPI_KEY>.",
    annotations: {
      title: "Create Seed Audio 1.5 Task",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        model: {
          type: "string",
          enum: ["seed-audio-1.5"],
          default: "seed-audio-1.5",
          description: "Async audio model ID (currently supports seed-audio-1.5).",
        },
        task_type: {
          type: "string",
          enum: ["generate", "separate", "dubbing"],
          default: "generate",
          description:
            "Audio operation type: generate (text/image/video-to-audio), separate (stem isolation), or dubbing (30-language video dubbing).",
        },
        prompt: {
          type: "string",
          description:
            "Scene audio prompt or separation instruction (required for generate and separate; omit for dubbing).",
        },
        audio_urls: {
          type: "array",
          items: { type: "string" },
          description:
            "Optional reference audio URLs (1-6) or source audio URL (1 for separate).",
        },
        image_urls: {
          type: "array",
          items: { type: "string" },
          description: "Optional reference image URL (1) for generate.",
        },
        video_urls: {
          type: "array",
          items: { type: "string" },
          description: "Optional source video URL (1) for video-to-audio or dubbing.",
        },
        target_language: {
          type: "string",
          description:
            "Required target language code for dubbing (e.g. en, zh, ja, ko, es-ES, es-MX).",
        },
        output_format: {
          type: "string",
          enum: ["mp3", "wav", "pcm", "ogg_opus"],
          default: "mp3",
          description: "Desired output audio container format (mp3, wav, pcm, or ogg_opus).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_audio_task",
    description:
      "Poll an async Seed Audio 1.5 job status by task_id and retrieve audio/stem/dubbed-video URLs once succeeded. Requires Authorization: Bearer <RUNAIAPI_KEY>.",
    annotations: {
      title: "Poll Audio Task Status",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      required: ["task_id"],
      properties: {
        task_id: {
          type: "string",
          description: "Task ID returned by create_audio_task.",
        },
      },
      additionalProperties: false,
    },
  },
];

interface JsonRpcPayload<TResult> {
  id?: string | number | null;
  result?: TResult;
  error?: { code?: number; message?: string };
}

function parsePositiveInt(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const parsed = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/**
 * Parse a Streamable HTTP text/event-stream body and extract the JSON-RPC
 * payload matching `expectedId` (or the final JSON-RPC response frame).
 */
export function parseSseJsonRpc<TResult>(
  rawSse: string,
  expectedId?: number
): JsonRpcPayload<TResult> {
  const frames: JsonRpcPayload<TResult>[] = [];
  const blocks = rawSse.replace(/\r\n/g, "\n").split("\n\n");

  for (const block of blocks) {
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) continue;
    const joined = dataLines.join("\n").trim();
    if (!joined || joined === "[DONE]") continue;
    try {
      const parsed = JSON.parse(joined) as JsonRpcPayload<TResult>;
      if (parsed && typeof parsed === "object") {
        frames.push(parsed);
      }
    } catch {
      // Ignore non-JSON comments or keepalive frames.
    }
  }

  if (expectedId !== undefined) {
    const matched = frames.find((frame) => frame.id === expectedId);
    if (matched) return matched;
  }
  const withOutcome = [...frames]
    .reverse()
    .find((frame) => frame.result !== undefined || frame.error !== undefined);
  if (withOutcome) return withOutcome;

  throw new Error("RunAIAPI MCP SSE stream did not contain a valid JSON-RPC response.");
}

export class RunAIAPIClient {
  readonly endpoint: string;
  readonly apiKey?: string;
  readonly timeoutMs: number;
  readonly executionTimeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private nextId = 1;
  private cachedTools: McpToolDefinition[] | null = null;

  constructor(options: RunAIAPIClientOptions = {}) {
    this.endpoint = (options.endpoint ?? process.env.RUNAIAPI_MCP_URL ?? DEFAULT_MCP_ENDPOINT).trim();
    const rawKey = options.apiKey ?? process.env.RUNAIAPI_API_KEY;
    this.apiKey = rawKey && rawKey.trim().length > 0 ? rawKey.trim() : undefined;
    const envTimeout = parsePositiveInt(process.env.RUNAIAPI_MCP_TIMEOUT_MS);
    this.timeoutMs = options.timeoutMs ?? DEFAULT_DISCOVERY_TIMEOUT_MS;
    this.executionTimeoutMs =
      options.executionTimeoutMs ?? options.timeoutMs ?? envTimeout ?? DEFAULT_EXECUTION_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "User-Agent": "runaiapi-mcp/1.1.0",
    };
    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }
    return headers;
  }

  async rpc<TResult>(
    method: string,
    params: Record<string, unknown> = {},
    timeoutOverrideMs?: number
  ): Promise<TResult> {
    const id = this.nextId++;
    const timeout =
      timeoutOverrideMs ??
      (method === "tools/call" ? this.executionTimeoutMs : this.timeoutMs);

    const response = await this.fetchImpl(this.endpoint, {
      method: "POST",
      headers: this.buildHeaders(),
      body: JSON.stringify({
        jsonrpc: "2.0",
        id,
        method,
        params,
      }),
      signal: AbortSignal.timeout(timeout),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`RunAIAPI MCP HTTP ${response.status}: ${text.slice(0, 300)}`);
    }

    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    let payload: JsonRpcPayload<TResult>;
    if (contentType.includes("text/event-stream")) {
      const sseText = await response.text();
      payload = parseSseJsonRpc<TResult>(sseText, id);
    } else {
      payload = (await response.json()) as JsonRpcPayload<TResult>;
    }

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
    const isReadOnlyTool = name === "list_models" || name === "estimate_video_cost";
    return this.rpc<McpCallResult>(
      "tools/call",
      {
        name,
        arguments: args,
      },
      isReadOnlyTool ? this.timeoutMs : this.executionTimeoutMs
    );
  }
}
