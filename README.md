# RunAIAPI MCP Server

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![RunAIAPI MCP server](https://glama.ai/mcp/servers/xiaosanpao/runaiapi-mcp/badges/score.svg)](https://glama.ai/mcp/servers/xiaosanpao/runaiapi-mcp)

Official open-source **Model Context Protocol (MCP)** server for **[RunAIAPI](https://runaiapi.com/)** — a unified AI API gateway covering OpenAI-/Anthropic-compatible LLMs alongside image generation and async video generation behind one API key.

- **Official MCP Docs**: https://runaiapi.com/mcp (Chinese: https://runaiapi.com/zh/mcp)
- **Hosted Remote Streamable HTTP Endpoint**: `https://runaiapi.com/api/mcp`
- **Official MCP Registry ID**: `com.runaiapi/mcp`
- **Public Pricing JSON (keyless, all 47 models)**: https://runaiapi.com/pricing.json
- **Free 47-Model API Cost Calculator (no login)**: https://runaiapi.com/tools/cost-calculator

---

## Tools (6)

| Tool | Auth | Description |
| --- | --- | --- |
| `list_models` | None (keyless) | List available models across chat, image, video, and audio TTS with category/family filters. |
| `estimate_video_cost` | None (keyless) | Calculate exact USD pricing for Seedance, Kling, Vidu, Wan, Hailuo, and HappyHorse by resolution and duration. |
| `chat_completion` | Bearer API Key | Run chat and coding completions across Claude, Codex, GPT, DeepSeek, Kimi, GLM, Qwen, Grok, and Gemini. |
| `generate_image` | Bearer API Key | Generate images via Nano Banana, GPT Image, Seedream, and Qwen Image. |
| `create_video_task` | Bearer API Key | Submit async text-to-video or image-to-video jobs (returns `task_id`). |
| `get_video_task` | Bearer API Key | Poll async video job status and retrieve the final MP4 URL. |

---

## Option 1: Hosted Remote MCP (Zero Install)

Clients that support Streamable HTTP MCP (Claude Code, Cursor, Codex CLI, VS Code) can connect directly without installing anything:

```bash
claude mcp add --transport http runaiapi https://runaiapi.com/api/mcp \
  --header "Authorization: Bearer YOUR_RUNAIAPI_KEY"
```

Or omit the `Authorization` header to use the keyless `list_models` and `estimate_video_cost` tools immediately.

### Example: Generate a Video from Claude Code (Claude Opus 5.5 / 5.6)

With the MCP connected in Claude Code, ask Claude Opus 5.5 / 5.6 to estimate cost first and then render an MP4 clip:

1. `estimate_video_cost` (`model="seedance-2-6"`, `resolution="1080p"`, `duration_seconds=5`) → returns the exact USD quote with no API key required.
2. `create_video_task` (`model="seedance-2-6"`, `prompt="Macro slow-motion shot of espresso crema swirling into a warm ceramic cup"`, `resolution="1080p"`, `duration=5`) → returns `{ "task_id": "..." }`.
3. `get_video_task` (`task_id="..."`) → returns the downloadable MP4 URL once completed (failed upstream jobs auto-refund to your balance).

### OpenCode (V1 & V2)

Add RunAIAPI as both an OpenAI-compatible model provider and a remote MCP server in your `opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "runaiapi": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "RunAIAPI",
      "options": {
        "baseURL": "https://runaiapi.com/api/v1",
        "apiKey": "{env:RUNAIAPI_API_KEY}"
      }
    }
  },
  "mcp": {
    "runaiapi": {
      "type": "remote",
      "url": "https://runaiapi.com/api/mcp",
      "headers": {
        "Authorization": "Bearer {env:RUNAIAPI_API_KEY}"
      }
    }
  }
}
```

Works with both **OpenCode V1 and V2** (or omit the `headers` block in `mcp.runaiapi` to call `list_models` and `estimate_video_cost` without an API key).

---

## Option 2: Local `stdio` MCP Server (This Repo)

For MCP hosts that require a local `stdio` process:

### Run via `npx`

```json
{
  "mcpServers": {
    "runaiapi": {
      "command": "npx",
      "args": ["-y", "github:xiaosanpao/runaiapi-mcp"],
      "env": {
        "RUNAIAPI_API_KEY": "your-runaiapi-key-optional-for-read-tools"
      }
    }
  }
}
```

### Build from source

```bash
git clone https://github.com/xiaosanpao/runaiapi-mcp.git
cd runaiapi-mcp
npm install
npm run build
npm start
```

### Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `RUNAIAPI_API_KEY` | Optional | — | RunAIAPI Bearer key (`https://runaiapi.com/`). Not required for `list_models` or `estimate_video_cost`. |
| `RUNAIAPI_MCP_URL` | Optional | `https://runaiapi.com/api/mcp` | Custom MCP JSON-RPC endpoint override. |

---

## Glama MCP Server

You can view this server on the [Glama MCP Server directory](https://glama.ai/mcp/servers/xiaosanpao/runaiapi-mcp) to:

- Browse the server's tools and check its quality score
- Test the server online using [MCP Inspector](https://glama.ai/mcp/inspector)

<a href="https://glama.ai/mcp/servers/xiaosanpao/runaiapi-mcp">
  <img width="380" height="200" src="https://glama.ai/mcp/servers/xiaosanpao/runaiapi-mcp/badge" alt="RunAIAPI MCP server" />
</a>

---

## Development & Testing

```bash
npm install
npm run typecheck
npm run build
npm test
```

The test suite verifies header handling, JSON-RPC forwarding, and an end-to-end `stdio` MCP handshake (`initialize` → `tools/list` → keyless `estimate_video_cost` call).

## License

[MIT](LICENSE)
