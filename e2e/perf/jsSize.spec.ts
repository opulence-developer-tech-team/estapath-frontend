import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { APIRequestContext, expect, test } from "@playwright/test";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { PERF } from "./perf.config";
import { perfScreens } from "./screens";

// Doc 17 §C3: no existing screen's first-visit JavaScript grows. For each
// screen: the scripts its own HTML asks for (what a first visit must have
// before it can be used), as sent over the network. What Next fetches ahead
// for other pages is left out: it changes from one run to the next.
//
// PERF_BEFORE_URL is the web app of an earlier commit, built the same way and
// running beside this one against the same API; each screen is set beside it.
//
//   PERF_BEFORE_URL=http://localhost:3005 PERF_LABEL=x npm run perf:pages -- --project=js-size
test("the JavaScript each screen's first visit asks for", async ({ page, browser }) => {
  const signIn = (request: APIRequestContext, email: string) => request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json" }, data: { email, password: seedPassword() } });
  expect((await signIn(page.request, SEEDED.owner)).status()).toBe(200);
  const known = new Map<string, number>();
  const scriptsOf = async (request: APIRequestContext, web: string, url: string) => {
    const res = await request.get(`${web}${url}`);
    const html = await res.text();
    const found = [...new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((match) => match[1]))];
    for (const src of found) {
      if (known.has(web + src)) continue;
      known.set(web + src, gzipSync(await (await request.get(`${web}${src}`)).body()).length);
    }
    return { status: res.status(), files: found, kb: found.reduce((sum, src) => sum + known.get(web + src)!, 0) / 1024 };
  };
  const before = process.env.PERF_BEFORE_URL;
  const rows = [];
  for (const { screen, path: url, email } of await perfScreens(page)) {
    const context = await browser.newContext();
    expect((await signIn(context.request, email ?? SEEDED.owner)).status()).toBe(200);
    const now = await scriptsOf(context.request, WALKTHROUGH.appUrl, url);
    const was = before ? await scriptsOf(context.request, before, url) : undefined;
    rows.push({ screen, nowKb: now.kb, beforeKb: was?.status === 200 ? was.kb : undefined, now: now.files, before: was?.files });
    await context.close();
  }
  fs.writeFileSync(path.join(PERF.outDir, `${PERF.label}-js-size.json`), JSON.stringify(rows, null, 2));
  for (const { screen, nowKb, beforeKb } of rows) console.log(`${screen.padEnd(26)} ${nowKb.toFixed(1).padStart(6)} KB${beforeKb === undefined ? "" : `  before ${beforeKb.toFixed(1)} KB  ${(nowKb - beforeKb).toFixed(1).padStart(5)} KB`}`);
});
