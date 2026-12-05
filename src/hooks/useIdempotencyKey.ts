import { useCallback, useRef } from "react";
import { IDEMPOTENCY_HEADER } from "@/constants/sale";

// crypto.randomUUID only exists on https and localhost; a phone testing on a
// LAN address over http still gets 32 random hex digits.
const newKey = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

// One Idempotency-Key per request: sending the same body again (a retry on
// a bad connection, a second tap) reuses the key, so the server does it
// once; a changed body gets a new key.
export const useIdempotencyKey = () => {
  const last = useRef<{ body: string; key: string } | null>(null);

  return useCallback((body: unknown) => {
    const text = JSON.stringify(body);
    if (last.current?.body !== text) last.current = { body: text, key: newKey() };
    return { [IDEMPOTENCY_HEADER]: last.current.key };
  }, []);
};
