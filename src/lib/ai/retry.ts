import { isAbortError, ProviderError } from "./errors";

export interface RetryOptions {
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  signal?: AbortSignal;
  /** Injected for tests. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  random?: () => number;
}

export function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Exponential backoff with full jitter; honours `Retry-After` when provided. */
export function backoffDelay(
  attempt: number,
  error: unknown,
  { baseDelayMs = 800, maxDelayMs = 10_000, random = Math.random }: RetryOptions = {},
): number {
  if (error instanceof ProviderError && error.retryAfterMs != null) {
    return Math.min(error.retryAfterMs, maxDelayMs);
  }
  const ceiling = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
  return Math.round(ceiling / 2 + random() * (ceiling / 2));
}

/** Retries retryable ProviderErrors (rate limits, 5xx, transient network). */
export async function withRetry<T>(fn: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const { retries = 2, signal, sleep = abortableSleep } = options;
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const canRetry =
        attempt < retries &&
        !signal?.aborted &&
        !isAbortError(error) &&
        error instanceof ProviderError &&
        error.retryable;
      if (!canRetry) throw error;
      await sleep(backoffDelay(attempt, error, options), signal);
    }
  }
}
