import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { TRACES_DIR, watchVisit } from "./keptVisit";

// What is kept of a slow visit must be able to explain it: each request, with
// when it started and how long it took (doc 10 §8.14).
//
//   npm run perf:pages -- --project=kept-visit
const files = (name: string) => (fs.existsSync(TRACES_DIR) ? fs.readdirSync(TRACES_DIR).filter((file) => file.startsWith(name)) : []);

test("a kept visit holds its requests and their times; one not kept leaves nothing", async ({ browser, baseURL }) => {
  const name = `kept-visit-check-${Date.now()}`;
  for (const keep of [true, false]) {
    const context = await browser.newContext({ baseURL });
    const done = await watchVisit(context);
    await (await context.newPage()).goto("/sign-in");
    await done(keep ? name : undefined);
    await context.close();
  }
  const kept = files(name);
  const har = kept.find((file) => file.endsWith(".har"));
  try {
    expect(har, `the requests, among ${kept.join(", ")}`).toBeDefined();
    const { entries } = JSON.parse(fs.readFileSync(path.join(TRACES_DIR, har!), "utf8")).log as { entries: { startedDateTime: string; time: number; request: { url: string } }[] };
    const page = entries.find((entry) => new URL(entry.request.url).pathname === "/sign-in");
    expect(page?.time).toBeGreaterThan(0);
    expect(entries.filter((entry) => entry.request.url.endsWith(".js")).length).toBeGreaterThan(0);
    // Nothing of the second visit.
    expect(files("").filter((file) => file.startsWith("watching-"))).toEqual([]);
  } finally {
    // Only this check's own files.
    for (const file of files(name)) fs.rmSync(path.join(TRACES_DIR, file));
  }
});
