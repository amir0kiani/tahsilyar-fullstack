import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("GapGPT text provider and DeepSeek fallback", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const response = (model: string, content: string, usage = { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 }) =>
    new Response(JSON.stringify({
      id: `test-${model}`, created: 1, model,
      choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
      usage,
    }), { status: 200, headers: { "content-type": "application/json" } });

  it("uses GPT-6 Luna as primary", async () => {
    vi.stubEnv("GAPGPT_API_BASE_URL", "https://api.gapgpt.ir/v1/");
    vi.stubEnv("GAPGPT_API_KEY", "test-gapgpt-key");
    vi.stubEnv("GAPGPT_MODEL", "gpt-6-luna");
    vi.stubEnv("GAPGPT_FALLBACK_MODEL", "gapgpt/deepseek-v4.1-flash");
    const fetchMock = vi.fn().mockResolvedValue(response("gpt-6-luna", "سلام"));
    vi.stubGlobal("fetch", fetchMock);
    const { invokeLLM } = await import("./llm");
    const result = await invokeLLM({ messages: [{ role: "user", content: "سلام" }] });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).model).toBe("gpt-6-luna");
    expect(result.model).toBe("gpt-6-luna");
  });

  it("falls back to DeepSeek through GapGPT when primary returns no usable answer", async () => {
    vi.stubEnv("GAPGPT_API_KEY", "test-gapgpt-key");
    vi.stubEnv("GAPGPT_MODEL", "gpt-6-luna");
    vi.stubEnv("GAPGPT_FALLBACK_MODEL", "gapgpt/deepseek-v4.1-flash");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response("gpt-6-luna", ""))
      .mockResolvedValueOnce(response("gapgpt/deepseek-v4.1-flash", "پاسخ پشتیبان"));
    vi.stubGlobal("fetch", fetchMock);
    const { invokeLLM } = await import("./llm");
    const result = await invokeLLM({ messages: [{ role: "user", content: "سلام" }] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).model).toBe("gpt-6-luna");
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body)).model).toBe("gapgpt/deepseek-v4.1-flash");
    expect(result.model).toBe("gapgpt/deepseek-v4.1-flash");
    expect(result.choices[0].message.content).toBe("پاسخ پشتیبان");
    expect(result.usage).toEqual({ prompt_tokens: 6, completion_tokens: 4, total_tokens: 10 });
  });

  it("falls back on transient primary errors but not permanent client errors", async () => {
    vi.stubEnv("GAPGPT_API_KEY", "test-gapgpt-key");
    vi.stubEnv("GAPGPT_FALLBACK_MODEL", "gapgpt/deepseek-v4.1-flash");
    const transientFetch = vi.fn()
      .mockResolvedValueOnce(new Response("unavailable", { status: 503 }))
      .mockResolvedValueOnce(response("gapgpt/deepseek-v4.1-flash", "fallback"));
    vi.stubGlobal("fetch", transientFetch);
    const { invokeLLM } = await import("./llm");
    const result = await invokeLLM({ messages: [{ role: "user", content: "سلام" }] });
    expect(result.model).toBe("gapgpt/deepseek-v4.1-flash");
    expect(transientFetch).toHaveBeenCalledTimes(2);

    vi.resetModules();
    const permanentFetch = vi.fn().mockResolvedValue(new Response("bad request", { status: 400 }));
    vi.stubGlobal("fetch", permanentFetch);
    const { invokeLLM: invokeAgain } = await import("./llm");
    await expect(invokeAgain({ messages: [{ role: "user", content: "سلام" }] })).rejects.toThrow("400");
    expect(permanentFetch).toHaveBeenCalledOnce();
  });

  it("fails closed when the GapGPT secret is missing", async () => {
    vi.stubEnv("GAPGPT_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { invokeLLM } = await import("./llm");
    await expect(invokeLLM({ messages: [{ role: "user", content: "سلام" }] }))
      .rejects.toThrow("GAPGPT_API_KEY is not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
