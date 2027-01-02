# RunAIAPI MCP Server

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![RunAIAPI MCP server](https://glama.ai/mcp/servers/xiaosanpao/runaiapi-mcp/badges/score.svg)](https://glama.ai/mcp/servers/xiaosanpao/runaiapi-mcp)

Official Model Context Protocol (MCP) server (`com.runaiapi/mcp`) for **[RunAIAPI — Unified AI API](https://runaiapi.com/)**. Connect directly to the hosted Streamable HTTP endpoint (`https://runaiapi.com/api/mcp`) or run this repository locally over `stdio` to list 190+ models, estimate video cost, and invoke chat, coding, image, async video, and Seed Audio 1.5 tools from MCP clients with 0% Stripe top-up fee.

> **Catalog**: 190 models · **Last verified**: `2027-01-02` · **Live pricing**: [AI API Pricing](https://runaiapi.com/pricing) · [JSON Feed](https://runaiapi.com/pricing.json)

## Official Endpoints

| Interface | URL | Notes |
| --- | --- | --- |
| **Hosted Remote MCP (Streamable HTTP)** | `https://runaiapi.com/api/mcp` | Zero install; keyless `list_models` and `estimate_video_cost` |
| **OpenAI-Compatible API (Chat / Responses / Image / Video / Audio)** | `https://runaiapi.com/api/v1` | Standard REST endpoint for SDKs and CLI agents |
| **Anthropic Messages API** | `https://runaiapi.com/api` | No `/v1` suffix (Claude Code appends `/v1/messages`) |
| **Pricing JSON & Full Reference** | https://runaiapi.com/pricing.json · https://runaiapi.com/llms-full.txt | Keyless machine-readable catalog and billing rules |

> **Endpoint note**: Use `https://runaiapi.com/api/v1` (OpenAI/Responses) or `https://runaiapi.com/api` (Anthropic Messages). Do not use `api.runaiapi.com/v1` (returns HTTP 404).

---

## Table of Contents

- [Tools (8)](#tools-8)
- [Option 1: Hosted Remote MCP (Streamable HTTP)](#option-1-hosted-remote-mcp-streamable-http)
- [Option 2: Local `stdio` MCP Server](#option-2-local-stdio-mcp-server)
- [Client Configuration Examples](#client-configuration-examples)
- [Limits & Billing Notes](#limits--billing-notes)
- [Glama MCP Server](#glama-mcp-server)
- [Development & Testing](#development--testing)
- [Documentation](#documentation)

---

## Tools (8)

Two read-only discovery tools require **no API key**. Six execution tools require `Authorization: Bearer <RUNAIAPI_KEY>` (or `RUNAIAPI_API_KEY` in `stdio` mode).

| Tool | Auth | Scope & Notes |
| --- | --- | --- |
| `list_models` | None (keyless) | List catalog models across chat, image, video, and audio with `category` and `family` filters. |
| `estimate_video_cost` | None (keyless) | Calculate USD estimates for Seedance, Kling, Vidu, Wan, Hailuo, HappyHorse, and Veo by resolution and duration. |
| `chat_completion` | Bearer API Key | Run chat/coding completions (defaults to `claude-sonnet-5-6`; `max_tokens` up to `8192`). |
| `generate_image` | Bearer API Key | Generate images via `/api/v1/images/generations` (defaults to `image-pro`, `1024x1024`). |
| `create_video_task` | Bearer API Key | Submit async text-to-video or image-to-video jobs (returns `task_id`; optional `image` first-frame URL). |
| `get_video_task` | Bearer API Key | Poll async video job status by `task_id` and retrieve the MP4 URL once succeeded. |
| `create_audio_task` | Bearer API Key | Submit async **ByteDance `seed-audio-1.5`** jobs (`generate`, `separate`, or 30-language `dubbing` up to 6 min). |
| `get_audio_task` | Bearer API Key | Poll async `seed-audio-1.5` job status by `task_id` and retrieve output audio/stem/dubbed-video URLs. |

> **Audio tool scope**: `create_audio_task` currently supports `seed-audio-1.5` only. Other TTS models in the RunAIAPI catalog (such as MiniMax Speech 2.6) are invoked over REST `POST https://runaiapi.com/api/v1/audio/speech` rather than MCP.

---

## Option 1: Hosted Remote MCP (Streamable HTTP)

Clients supporting Streamable HTTP MCP (**Claude Code, Cursor, Codex CLI, OpenCode, VS Code**) can connect directly without installing a local binary:

```bash
claude mcp add --transport http runaiapi https://runaiapi.com/api/mcp \
  --header "Authorization: Bearer YOUR_RUNAIAPI_KEY"
```

Omit `--header` to test the keyless `list_models` and `estimate_video_cost` tools immediately.

### Example: Estimate & Render a Video from Claude Code

1. Call `estimate_video_cost` (`model="seedance-2-6"`, `resolution="1080p"`, `duration=5`) to preview USD cost without an API key.
2. Call `create_video_task` (`model="seedance-2-6"`, `prompt="Macro slow-motion shot of espresso crema swirling into a ceramic cup"`, `resolution="1080p"`, `duration=5`) to receive `{ "task_id": "..." }`.
3. Poll `get_video_task` (`task_id="..."`) until complete to retrieve the MP4 URL.

---

## Option 2: Local `stdio` MCP Server

For MCP hosts that require a local `stdio` subprocess (such as Claude Desktop):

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

### Build from Source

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
| `RUNAIAPI_API_KEY` | Optional | — | RunAIAPI Bearer key (`https://runaiapi.com/settings/apikeys`). Omit for keyless discovery tools. |
| `RUNAIAPI_MCP_URL` | Optional | `https://runaiapi.com/api/mcp` | Custom Streamable HTTP MCP endpoint override. |
| `RUNAIAPI_MCP_TIMEOUT_MS` | Optional | `180000` | Execution timeout (ms) for billable tool calls (`chat_completion`, `generate_image`, async submitters). Discovery tools default to `30000` ms. |

---

## Client Configuration Examples

### Claude Code (Native Anthropic Messages API)

```bash
export ANTHROPIC_BASE_URL="https://runaiapi.com/api"
export ANTHROPIC_AUTH_TOKEN="sk-runai-YOUR_KEY"
claude
```

- Set `ANTHROPIC_BASE_URL` **without** `/v1` — Claude Code appends `/v1/messages` automatically.
- Per Anthropic's authentication precedence, `ANTHROPIC_AUTH_TOKEN` takes priority over a signed-in claude.ai subscription; run `/status` inside Claude Code to verify the active endpoint.
- Full guide: https://runaiapi.com/integrations/claude-code

### Grok Build (`~/.grok/config.toml`)

```toml
[models]
default = "runaiapi-grok"

[model.runaiapi-grok]
model = "grok-4.7"
base_url = "https://runaiapi.com/api/v1"
env_key = "RUNAIAPI_API_KEY"
api_backend = "chat_completions"
```

Use `api_backend = "responses"` for Codex models or `"messages"` for Anthropic Messages models. Keep `base_url = "https://runaiapi.com/api/v1"` for all three backends. Full guide: https://runaiapi.com/integrations/grok-build

### OpenCode V2 (`opencode.json`)

Configure RunAIAPI as a custom OpenAI-compatible provider and remote MCP server per the current [`opencode.ai/config.json`](https://opencode.ai/config.json) schema:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "runaiapi": {
      "name": "RunAIAPI",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "https://runaiapi.com/api/v1",
        "apiKey": "{env:RUNAIAPI_API_KEY}"
      },
      "models": {
        "claude-sonnet-5-6": { "name": "Claude Sonnet 5.6" },
        "deepseek-v4-pro": { "name": "DeepSeek V4 Pro" },
        "grok-4.7": { "name": "Grok 4.7" }
      }
    }
  },
  "mcp": {
    "servers": {
      "runaiapi": {
        "type": "remote",
        "url": "https://runaiapi.com/api/mcp",
        "headers": {
          "Authorization": "Bearer {env:RUNAIAPI_API_KEY}"
        }
      }
    }
  }
}
```

---

## Limits & Billing Notes

- **Timeouts**: The local `stdio` bridge uses a `180s` upstream HTTP timeout for billable tool calls (`RUNAIAPI_MCP_TIMEOUT_MS` to adjust). Note that your MCP host (e.g., Claude Desktop / MCP SDK clients) enforces its own client-side tool timeout (often `60s` by default).
- **Streamable HTTP responses**: Both `application/json` and `text/event-stream` (SSE) JSON-RPC responses are handled by `RunAIAPIClient`.
- **Failure refunds**: Automatic balance refunds apply to **asynchronous video and audio jobs** (`create_video_task`, `create_audio_task`) that fail, time out, or are blocked by upstream moderation.
- **Spend safety**: Configure per-key hard USD spend caps and IP allowlists in [Console → API Keys](https://runaiapi.com/settings/apikeys). See live pricing and terms at https://runaiapi.com/pricing and https://runaiapi.com/terms.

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

The test suite verifies header handling, execution vs. discovery timeouts, `text/event-stream` (SSE) response parsing, all 8 fallback tool schemas and annotations, `server.json` / `package.json` `mcpName` consistency, and a live end-to-end `stdio` MCP handshake (`initialize` → `tools/list` → keyless `estimate_video_cost`).

## Documentation

- **MCP Documentation**: [English](https://runaiapi.com/mcp) · [中文](https://runaiapi.com/zh/mcp)
- **Integration Guides**: [Claude Code](https://runaiapi.com/integrations/claude-code) · [Grok Build](https://runaiapi.com/integrations/grok-build) · [Codex CLI](https://runaiapi.com/integrations/codex-cli) · [Cursor](https://runaiapi.com/integrations/cursor) · [n8n](https://runaiapi.com/integrations/n8n)
- **Unified AI API & Pricing**: [RunAIAPI Unified AI API](https://runaiapi.com/) · [AI API Pricing](https://runaiapi.com/pricing) · [AI API Cost Calculator](https://runaiapi.com/tools/cost-calculator)
- **Comparisons & Guides**: [OpenRouter Alternative](https://runaiapi.com/alternatives/openrouter) · [fal.ai Alternative](https://runaiapi.com/alternatives/fal-ai) · [Claude Code 5-Hour Limit Overflow Guide](https://runaiapi.com/claude-code-5-hour-limit)

## License

[MIT](LICENSE)
