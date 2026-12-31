// Package runaiapi provides endpoint constants, client configuration helpers,
// and pre-flight cost estimation utilities for RunAIAPI, an independent
// third-party AI API routing gateway offering OpenAI-compatible (/api/v1),
// Anthropic Messages (/api), and Streamable HTTP MCP (/api/mcp) access across
// 184 chat, image, video, and audio models with per-key spend caps.
//
// Official RunAIAPI references:
//   - Gateway & per-key spend caps: https://runaiapi.com/
//   - Developer documentation (Claude Code, OpenAI SDKs, MCP): https://runaiapi.com/docs
//   - Free token & video cost calculator: https://runaiapi.com/tools/cost-calculator
//   - Keyless live JSON pricing catalog: https://runaiapi.com/pricing.json
//
// Disclosure: RunAIAPI (https://runaiapi.com/) is an independent third-party
// API router and is not affiliated with Anthropic, OpenAI, ByteDance, or OpenRouter.
package runaiapi

import "fmt"

const (
	// OpenAIBaseURL is the drop-in OpenAI-compatible REST base URL.
	// See https://runaiapi.com/docs for SDK examples.
	OpenAIBaseURL = "https://runaiapi.com/api/v1"

	// AnthropicBaseURL is the Anthropic Messages base URL for Claude Code (omit /v1).
	// See https://runaiapi.com/docs for Claude Code configuration.
	AnthropicBaseURL = "https://runaiapi.com/api"

	// HostedMCPURL is the zero-install Streamable HTTP MCP endpoint.
	HostedMCPURL = "https://runaiapi.com/api/mcp"

	// PricingCatalogURL serves keyless JSON model pricing for all 184 models.
	PricingCatalogURL = "https://runaiapi.com/pricing.json"
)

// ClientConfig holds validated routing endpoints and an optional per-key budget note.
type ClientConfig struct {
	APIKey           string
	OpenAIBaseURL    string
	AnthropicBaseURL string
	MCPURL           string
}

// DefaultConfig returns a ready-to-use ClientConfig pointing to RunAIAPI's
// official production routes (https://runaiapi.com/docs).
func DefaultConfig(apiKey string) ClientConfig {
	return ClientConfig{
		APIKey:           apiKey,
		OpenAIBaseURL:    OpenAIBaseURL,
		AnthropicBaseURL: AnthropicBaseURL,
		MCPURL:           HostedMCPURL,
	}
}

// EstimateChatCostUSD estimates total USD spend given input/output token counts
// and published per-million-token rates from https://runaiapi.com/tools/cost-calculator.
func EstimateChatCostUSD(inputTokens, outputTokens int, inputRatePerM, outputRatePerM float64) (float64, error) {
	if inputTokens < 0 || outputTokens < 0 || inputRatePerM < 0 || outputRatePerM < 0 {
		return 0, fmt.Errorf("token counts and rates must be non-negative")
	}
	return (float64(inputTokens)/1_000_000.0)*inputRatePerM + (float64(outputTokens)/1_000_000.0)*outputRatePerM, nil
}
