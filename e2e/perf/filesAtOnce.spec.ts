import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { letters, qaRecords, readApi } from "../walkthrough/today";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { PERF } from "./perf.config";

// Doc 18 §F, correction 9: files go through our API, so a big one must not
// hold up anybody else. On the production stack (the cloud store): a receipt
// photo and the largest file allowed, one at a time and ten at once, with
// ordinary requests beside them. 95 of 100 of those answer within 300 ms.
// QA records only.
//
//   PERF_LABEL=x npm run perf:pages -- --project=files-at-once
const PEOPLE = 10;
const ROUNDS = 5;
const LIMIT_MS = 300;
const MB = 1024 * 1024;

const at = (values: number[], part: number) => Math.round([...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(part * values.length) - 1)]);

// A photo no other test or run has: noise, which can't be made smaller.
const photo = (width: number, height: number, quality: number) => sharp(crypto.randomBytes(width * height * 3), { raw: { width, height, channels: 3 } }).jpeg({ quality }).toBuffer();
const largestPhoto = async (limit: number) => {
  const jpeg = await photo(1_500, 1_500, 90);
  expect(jpeg.length).toBeLessThan(limit);
  // Bytes after a picture's end are allowed, and are stored with it.
  return Buffer.concat([jpeg, crypto.randomBytes(limit - jpeg.length)]);
};

// A chat export with its photos, stored as they are: `size` bytes in all.
const chatZip = (size: number) => {
  const chat = Buffer.from(["12/11/2026, 09:14 - QA Ada: Good morning", "12/11/2026, 09:15 - QA Buyer: Good morning, is the plot still there?"].join("\n"));
  const entries = [
    { name: "WhatsApp Chat with QA Buyer.txt", bytes: chat },
    { name: "IMG-20261112-WA0001.jpg", bytes: crypto.randomBytes(size - chat.length - 400) },
  ];
  const parts: Buffer[] = [];
  const list: Buffer[] = [];
  let offset = 0;
  for (const { name, bytes } of entries) {
    const title = Buffer.from(name);
    const about = Buffer.alloc(26);
    about.writeUInt16LE(20, 0);
    about.writeUInt32LE(zlib.crc32(bytes), 10);
    about.writeUInt32LE(bytes.length, 14);
    about.writeUInt32LE(bytes.length, 18);
    about.writeUInt16LE(title.length, 22);
    parts.push(Buffer.from("PK\x03\x04", "latin1"), about, title, bytes);
    const end = Buffer.alloc(16);
    end.writeUInt32LE(offset, 12);
    list.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), about, end.subarray(2), title);
    offset += 30 + title.length + bytes.length;
  }
  const directory = Buffer.concat(list);
  const tail = Buffer.alloc(18);
  tail.writeUInt16LE(entries.length, 4);
  tail.writeUInt16LE(entries.length, 6);
  tail.writeUInt32LE(directory.length, 8);
  tail.writeUInt32LE(offset, 12);
  return Buffer.concat([...parts, directory, Buffer.from("PK\x05\x06", "latin1"), tail]);
};

test("files through the API, and ordinary requests beside them", async ({ playwright }) => {
  const request = await playwright.request.newContext({ timeout: 120_000 });
  const headers = { Origin: WALKTHROUGH.appUrl };
  const login = await request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers, data: { email: SEEDED.owner, password: seedPassword() } });
  expect(login.status()).toBe(200);
  const { user } = await readApi(request, "/auth/me");
  // A buyer may have 20 chats a day: turn about, each has fewer.
  const records = qaRecords(request, user.id);
  const buyers: string[] = [];
  for (let one = 0; one < PEOPLE; one++) buyers.push((await records.buyer(`Files ${letters()}`)).id);
  let chats = 0;

  const timed = async (send: () => Promise<{ status: () => number; body: () => Promise<Buffer> }>, status: number, size?: number) => {
    const started = performance.now();
    const res = await send();
    const body = await res.body();
    expect(res.status(), status === 201 ? body.toString().slice(0, 300) : "").toBe(status);
    if (size) expect(body.length).toBe(size);
    return performance.now() - started;
  };
  const save = (route: string, bytes: Buffer, type: string) => request.post(`${WALKTHROUGH.apiUrl}/api/v1${route}`, { headers: { ...headers, "Content-Type": type, "Idempotency-Key": crypto.randomUUID() }, data: bytes });
  const upload = async (bytes: Buffer) => {
    const res = await save("/files/receipts?name=qa.jpg", bytes, "image/jpeg");
    expect(res.status(), await res.text()).toBe(201);
    return (await res.json()).data.file.id as string;
  };
  const ordinary = () => timed(() => request.get(`${WALKTHROUGH.apiUrl}/api/v1/auth/me`), 200);
  const open = (id: string, size: number) => () => timed(() => request.get(`${WALKTHROUGH.apiUrl}/api/v1/files/receipts/${id}`), 200, size);

  const usual = await photo(900, 700, 60);
  const largest = await largestPhoto(5 * MB);
  const zip = chatZip(20 * MB);
  // Each save is a new file: the same one twice is recognised, not stored.
  const fresh = (bytes: Buffer) => Buffer.concat([bytes.subarray(0, bytes.length - 16), crypto.randomBytes(16)]);
  const kinds = [
    { what: `Opening a receipt photo (${Math.round(usual.length / 1024)} KB)`, once: open(await upload(usual), usual.length) },
    { what: "Opening the largest file (5 MB)", once: open(await upload(largest), largest.length) },
    { what: "Saving the largest photo (5 MB)", once: () => timed(() => save("/files/receipts?name=qa.jpg", fresh(largest), "image/jpeg"), 201) },
    { what: "Saving the largest chat (20 MB)", once: () => timed(() => save(`/chat-imports?buyerId=${buyers[chats++ % buyers.length]}&name=${encodeURIComponent("WhatsApp Chat.zip")}`, zip, "application/zip"), 201) },
  ];

  const rows: { what: string; requests: number; medianMs: number; p95Ms: number; slowestMs: number }[] = [];
  const add = (what: string, values: number[]) => {
    rows.push({ what, requests: values.length, medianMs: at(values, 0.5), p95Ms: at(values, 0.95), slowestMs: at(values, 1) });
    return rows.at(-1)!;
  };
  const quiet: number[] = [];
  for (let turn = 0; turn < 100; turn++) quiet.push(await ordinary());
  add("An ordinary request, quiet", quiet);
  const late: string[] = [];
  for (const { what, once } of kinds) {
    for (const people of [1, PEOPLE]) {
      const theirs: number[] = [];
      const beside: number[] = [];
      let busy = true;
      const others = (async () => {
        while (busy) {
          beside.push(await ordinary());
          // Or its own questions reach the limit of requests a minute.
          await new Promise((resolve) => setTimeout(resolve, 15));
        }
      })();
      // One at a time: as many turns as there are people, so both are ten files a round.
      for (let round = 0; round < ROUNDS; round++) {
        if (people === 1) for (let turn = 0; turn < PEOPLE; turn++) theirs.push(await once());
        else theirs.push(...(await Promise.all(Array.from({ length: people }, once))));
      }
      busy = false;
      await others;
      const how = people === 1 ? "one at a time" : `${people} at once`;
      add(`${what}, ${how}`, theirs);
      const meanwhile = add(`  an ordinary request meanwhile`, beside);
      if (meanwhile.p95Ms > LIMIT_MS) late.push(`${what}, ${how}: ${meanwhile.p95Ms} ms`);
    }
  }
  fs.mkdirSync(PERF.outDir, { recursive: true });
  fs.writeFileSync(path.join(PERF.outDir, `${PERF.label}-files-at-once.json`), JSON.stringify(rows, null, 2));
  for (const { what, requests, medianMs, p95Ms, slowestMs } of rows) console.log(`${what}: median ${medianMs} ms, p95 ${p95Ms} ms, slowest ${slowestMs} ms of ${requests}`);
  await request.dispose();
  expect(late, `ordinary requests within ${LIMIT_MS} ms for 95 of 100`).toEqual([]);
});
