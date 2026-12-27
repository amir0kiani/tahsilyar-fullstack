import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("LLM provider routing", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("routes text completions to GapGPT and enforces the configured model", async () => {
    vi.stubEnv("AI_PROVIDER", "gapgpt");
    vi.stubEnv("GAPGPT_API_BASE_URL", "https://api.gapgpt.ir/v1/");
    vi.stubEnv("GAPGPT_API_KEY", "test-gapgpt-key");
    vi.stubEnv("GAPGPT_MODEL", "gpt-6-luna");

    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id: "test-response",
      created: 1,
      model: "gpt-6-luna",
      choices: [{ index: 0, message: { role: "assistant", content: "سلام" }, finish_reason: "stop" }],
      usage: { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 },
    }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const { invokeLLM } = await import("./llm");
    const result = await invokeLLM({
      model: "gemini-3-flash-preview",
      messages: [{ role: "user", content: "سلام" }],
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.gapgpt.ir/v1/chat/completions");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-gapgpt-key");
    expect(JSON.parse(String(init.body)).model).toBe("gpt-6-luna");
    expect(result.model).toBe("gpt-6-luna");
    expect(result.usage).toEqual({ prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 });
  });

  it("fails closed when GapGPT is selected without its secret", async () => {
    vi.stubEnv("AI_PROVIDER", "gapgpt");
    vi.stubEnv("GAPGPT_API_KEY", "");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { invokeLLM } = await import("./llm");
    await expect(invokeLLM({
      messages: [{ role: "user", content: "سلام" }],
    })).rejects.toThrow("GAPGPT_API_KEY is not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not silently fall back to Forge when GapGPT returns an error", async () => {
    vi.stubEnv("AI_PROVIDER", "gapgpt");
    vi.stubEnv("GAPGPT_API_KEY", "test-gapgpt-key");
    const fetchMock = vi.fn().mockResolvedValue(new Response("upstream unavailable", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const { invokeLLM } = await import("./llm");
    await expect(invokeLLM({
      messages: [{ role: "user", content: "سلام" }],
    })).rejects.toThrow("503");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("keeps Forge as the default provider when no provider is selected", async () => {
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("BUILT_IN_FORGE_API_URL", "https://forge.manus.im");
    vi.stubEnv("BUILT_IN_FORGE_API_KEY", "test-forge-key");

    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id: "test-response",
      created: 1,
      model: "gemini-3-flash-preview",
      choices: [{ index: 0, message: { role: "assistant", content: "سلام" }, finish_reason: "stop" }],
    }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const { invokeLLM } = await import("./llm");
    await invokeLLM({
      model: "gemini-3-flash-preview",
      messages: [{ role: "user", content: "سلام" }],
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://forge.manus.im/v1/chat/completions");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-forge-key");
    expect(JSON.parse(String(init.body)).model).toBe("gemini-3-flash-preview");
  });
});
