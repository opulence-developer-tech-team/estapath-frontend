import { useCallback, useRef } from "react";
import { IDEMPOTENCY_HEADER } from "@/constants/sale";
import { newIdempotencyKey } from "@/utils/idempotency";

const STORAGE_PREFIX = "estapath:key:";

// A short fingerprint of the request (FNV-1a), so the stored copy holds no
// names or amounts, only whether the same request is being sent again.
const fingerprint = (text: string) => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${text.length}:${(hash >>> 0).toString(16)}`;
};

interface ISavedKey {
  body: string;
  key: string;
}

// sessionStorage can be missing or refuse (private mode, full): the key then
// lives only as long as the page, as before.
const read = (name: string): ISavedKey | null => {
  try {
    const saved = sessionStorage.getItem(STORAGE_PREFIX + name);
    return saved ? (JSON.parse(saved) as ISavedKey) : null;
  } catch {
    return null;
  }
};
const write = (name: string, value: ISavedKey | null) => {
  try {
    if (value) sessionStorage.setItem(STORAGE_PREFIX + name, JSON.stringify(value));
    else sessionStorage.removeItem(STORAGE_PREFIX + name);
  } catch {
    // Kept in memory only.
  }
};

/**
 * One Idempotency-Key per money request: sending the same body again (a
 * retry on a bad connection, a second tap) reuses the key, so the server
 * does it once; a changed body gets a new key.
 *
 * persistAs (A1, 14 December 2026): the record-payment and new-sale forms
 * keep the key in sessionStorage under this name, so the same request sent
 * after a reload (the first answer was lost) is answered from the first
 * one instead of recorded again. forgetIdempotencyKey(name) once it has
 * succeeded.
 */
export const useIdempotencyKey = (persistAs?: string) => {
  const last = useRef<ISavedKey | null>(null);

  const headersFor = useCallback(
    (body: unknown) => {
      const text = fingerprint(JSON.stringify(body));
      if (last.current?.body !== text) {
        const saved = persistAs ? read(persistAs) : null;
        last.current = saved?.body === text ? saved : { body: text, key: newIdempotencyKey() };
        if (persistAs) write(persistAs, last.current);
      }
      return { [IDEMPOTENCY_HEADER]: last.current.key };
    },
    [persistAs]
  );

  return headersFor;
};

// Once the request has succeeded: a later, new request with the same
// details must get a new key, not the old answer.
export const forgetIdempotencyKey = (persistAs: string) => write(persistAs, null);
