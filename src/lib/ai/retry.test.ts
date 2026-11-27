import { describe, expect, it, vi } from "vitest";

import { ProviderError } from "./errors";
import { backoffDelay, withRetry } from "./retry";

const rateLimited = () =>
  new ProviderError({ kind: "rate_limit", provider: "openai", message: "429" });
const noSleep = vi.fn(async () => {});

describe("withRetry", () => {
  it("retries retryable errors and then succeeds", async () => {
    const fn = vi.fn().mockRejectedValueOnce(rateLimited()).mockResolvedValueOnce("ok");
    await expect(withRetry(fn, { sleep: noSleep })).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("gives up after the retry budget", async () => {
    const fn = vi.fn().mockRejectedValue(rateLimited());
    await expect(withRetry(fn, { retries: 2, sleep: noSleep })).rejects.toBeInstanceOf(
      ProviderError,
    );
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("does not retry auth errors", async () => {
    const fn = vi
      .fn()
      .mockRejectedValue(new ProviderError({ kind: "auth", provider: "openai", message: "401" }));
    await expect(withRetry(fn, { sleep: noSleep })).rejects.toMatchObject({ kind: "auth" });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("does not retry Ollama network errors (usually CORS)", async () => {
    const fn = vi
      .fn()
      .mockRejectedValue(new ProviderError({ kind: "network", provider: "ollama", message: "x" }));
    await expect(withRetry(fn, { sleep: noSleep })).rejects.toMatchObject({ kind: "network" });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("stops when aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const fn = vi.fn().mockRejectedValue(rateLimited());
    await expect(
      withRetry(fn, { signal: controller.signal, sleep: noSleep }),
    ).rejects.toBeInstanceOf(ProviderError);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("backoffDelay", () => {
  it("grows exponentially with jitter", () => {
    const opts = { baseDelayMs: 100, random: () => 1 };
    expect(backoffDelay(0, new Error(), opts)).toBe(100);
    expect(backoffDelay(2, new Error(), opts)).toBe(400);
  });

  it("honours Retry-After", () => {
    const error = new ProviderError({
      kind: "rate_limit",
      provider: "gemini",
      message: "x",
      retryAfterMs: 3000,
    });
    expect(backoffDelay(0, error)).toBe(3000);
  });
});
