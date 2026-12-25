import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { APIRequestContext, expect, test } from "@playwright/test";
import { seedPassword, SEEDED } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { PERF, runFile } from "./perf.config";

// Phase 5d: how long saving and reading a chat takes, a short one (sample 1,
// 14 messages) and a long one (sample 7, 2,400 messages, read in part), from
// "Save the messages" to the review being ready. The stack runs the FAKE AI
// provider, so these times are the app's own work (saving, packing,
// checking), not a real model's: a real read adds the model's time. Writes
// perf-results/<label>-chat-read-<project>.json. Records are QA ones ("QA
// Perf Chat …" buyers, cleared by the walkthrough reset); no money.

const BACKEND = WALKTHROUGH.backendPath;
const READY = ["ready_for_review", "failed"];

const call = (request: APIRequestContext) => async (method: "get" | "post", url: string, data?: unknown, raw?: Buffer) => {
  const res = await request[method](`${WALKTHROUGH.apiUrl}/api/v1${url}`, {
    headers: { Origin: WALKTHROUGH.appUrl, ...(method !== "get" && { "Idempotency-Key": crypto.randomUUID() }), ...(raw && { "Content-Type": "text/plain" }) },
    ...(raw ? { data: raw } : data !== undefined && { data }),
  });
  expect(res.status(), `${method.toUpperCase()} ${url}`).toBeLessThan(300);
  return (await res.json()).data;
};

const longText = () => {
  // The generator is TypeScript in the backend's fixtures; its lines are rebuilt here the same way.
  const pad = (value: number) => String(value).padStart(2, "0");
  const start = Date.UTC(2025, 9, 1, 8, 0, 0);
  const step = Math.floor((420 * 24 * 60 * 60 * 1000) / 2400);
  const lines: string[] = [];
  for (let i = 0; i < 2400; i++) {
    const at = new Date(start + i * step);
    const stamp = `[${pad(at.getUTCDate())}/${pad(at.getUTCMonth() + 1)}/${at.getUTCFullYear()}, ${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}:${pad(at.getUTCSeconds())}]`;
    const buyer = i % 2 === 0;
    lines.push(`${stamp} ${buyer ? "Seun Afolabi" : "Ada Okafor"}: ${buyer ? `Message ${i + 1} about the plot in Palm Grove` : `Reply ${i + 1}: noted, I will check`}`);
  }
  return Buffer.from(`${lines.join("\n")}\n`);
};

test("time to save and read a short and a long chat (fake AI provider)", async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "API timings: once is enough");
  test.setTimeout(15 * 60_000);
  const api = call(request);
  const login = await request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers: { Origin: WALKTHROUGH.appUrl }, data: { email: SEEDED.owner, password: seedPassword() } });
  expect(login.status()).toBe(200);

  const samples = [
    { chat: "short (sample 1, 14 messages)", bytes: fs.readFileSync(path.join(BACKEND, "tests/fixtures/chats/01-iphone-clean.txt")), buyer: "Chidinma Eze" },
    { chat: "long (sample 7, 2,400 messages)", bytes: longText(), buyer: "Seun Afolabi" },
  ];
  const rows: Record<string, unknown>[] = [];
  for (const sample of samples) {
    for (let run = 1; run <= 3; run++) {
      const { buyer } = await api("post", "/buyers", { name: `QA Perf Chat ${crypto.randomBytes(3).toString("hex")}`, phone: `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`, source: "referral", confirmSimilar: true });
      const uploadStart = Date.now();
      const { chatImport } = await api("post", `/chat-imports?buyerId=${buyer.id}&name=${encodeURIComponent("WhatsApp Chat.txt")}`, undefined, sample.bytes);
      const uploadMs = Date.now() - uploadStart;
      const roles = (chatImport.senders as { index: number; label: string }[]).map((sender) => ({ index: sender.index, role: sender.label === sample.buyer ? "buyer" : "staff" }));
      const confirmStart = Date.now();
      await api("post", `/chat-imports/${chatImport.id}/confirm`, { roles });
      const confirmMs = Date.now() - confirmStart;
      let status = "";
      let read: unknown;
      while (Date.now() - confirmStart < 5 * 60_000) {
        const { chatImport: now } = await api("get", `/chat-imports/${chatImport.id}`);
        status = now.status;
        read = now.read;
        if (READY.includes(status)) break;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const row = { provider: "fake", chat: sample.chat, run, uploadMs, confirmMs, saveAndReadMs: Date.now() - confirmStart, status, read };
      rows.push(row);
      console.log(`fake provider  ${sample.chat.padEnd(32)} run ${run}  upload ${uploadMs} ms  confirm ${confirmMs} ms  save and read ${row.saveAndReadMs} ms  ${status}`);
      expect(status).toBe("ready_for_review");
    }
  }
  fs.mkdirSync(PERF.outDir, { recursive: true });
  fs.writeFileSync(runFile(PERF.label, testInfo.project.name, testInfo.repeatEachIndex, "-chat-read"), JSON.stringify(rows, null, 2));
});
