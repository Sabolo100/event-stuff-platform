import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";
import { google } from "@ai-sdk/google";
import type { LanguageModelV1 } from "ai";

/**
 * Provider-agnostic AI model factory.
 *
 * Controlled by two env vars:
 *   AI_PROVIDER  — "anthropic" | "openai" | "google"
 *   AI_MODEL     — model ID within that provider (optional override)
 *
 * Defaults: anthropic / claude-sonnet-4-6
 */

const DEFAULT_MODELS: Record<string, string> = {
  anthropic: "claude-sonnet-4-6",
  openai: "gpt-4o",
  google: "gemini-2.0-flash",
};

export function getModel(overrideModel?: string): LanguageModelV1 {
  const provider = process.env.AI_PROVIDER ?? "anthropic";
  const modelId =
    overrideModel ?? process.env.AI_MODEL ?? DEFAULT_MODELS[provider] ?? DEFAULT_MODELS.anthropic;

  switch (provider) {
    case "openai":
      return openai(modelId);
    case "google":
      return google(modelId);
    case "anthropic":
    default:
      return anthropic(modelId);
  }
}

/** Active provider name (for logging / display) */
export function getProviderName(): string {
  return process.env.AI_PROVIDER ?? "anthropic";
}
