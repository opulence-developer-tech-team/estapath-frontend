import { RetryRequest } from "@/types/http";

// Requests that failed because the service was unavailable (503, timeout or
// no connection), each kept by the useHttp that sent it. The Try again
// button beside the message sends them again (P2-FIX). useHttp removes its
// entry when it sends anything else, succeeds, or unmounts.
const failed = new Map<symbol, RetryRequest>();

export const retryStore = {
  set(key: symbol, retry: RetryRequest) {
    failed.set(key, retry);
  },

  clear(key: symbol) {
    failed.delete(key);
  },

  retryAll() {
    const retries = [...failed.values()];
    failed.clear();
    retries.forEach((retry) => retry());
  },
};
