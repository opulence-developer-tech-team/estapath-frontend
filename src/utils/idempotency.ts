// Idempotency-Key values (A1, 14 December 2026). crypto.randomUUID only
// exists on https and localhost; a phone testing on a LAN address over http
// still gets 32 random hex digits.
export const newIdempotencyKey = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

// What a write sends, as text: the same request sent again (Try again, a
// second tap) reuses its key. A file is known by its name, size and date.
export const requestSignature = (method: string, url: string, body: unknown, params?: unknown) => {
  const text =
    typeof File !== "undefined" && body instanceof File
      ? `file:${body.name}:${body.size}:${body.lastModified}`
      : typeof Blob !== "undefined" && body instanceof Blob
        ? `blob:${body.size}:${body.type}`
        : JSON.stringify(body ?? null);
  return `${method} ${url} ${JSON.stringify(params ?? null)}\n${text}`;
};
