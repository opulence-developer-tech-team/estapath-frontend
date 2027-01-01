import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { googleContent } from "@/resources/googleSignIn";
import { GoogleOffer } from "@/utils/enum";
import { isInAppBrowser, keepOffer, offerFor } from "@/utils/googleSignIn";

const CHROME_ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const SAFARI_PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

describe("the Google button's offer (doc 19 §D1)", () => {
  it.each([
    ["Facebook on iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/FBIOS;FBAV/480.0]"],
    ["Instagram", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0"],
    ["any app's own browser on Android", "Mozilla/5.0 (Linux; Android 14; SM-A057F; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36"],
  ])("knows %s", (_, userAgent) => {
    expect(isInAppBrowser(userAgent)).toBe(true);
    expect(offerFor(true, userAgent)).toBe(GoogleOffer.OpenInBrowser);
    expect(offerFor(false, userAgent)).toBe(GoogleOffer.None);
  });

  it.each([["Chrome on Android", CHROME_ANDROID], ["Safari on iPhone", SAFARI_PHONE], ["no name at all", null]])("gives %s the button", (_, userAgent) => {
    expect(offerFor(true, userAgent)).toBe(GoogleOffer.Button);
  });
});

describe("the API's answer, kept on the web server", () => {
  it("is read once for everybody who asks at the same time, then kept", async () => {
    const read = vi.fn(async () => true);
    const offered = keepOffer(read, 60_000, () => 0);
    expect(await Promise.all([offered(), offered(), offered()])).toEqual([true, true, true]);
    await offered();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("when old, is used at once and read again behind it", async () => {
    let now = 0;
    let answer = true;
    const offered = keepOffer(async () => answer, 60_000, () => now);
    await offered();
    answer = false;
    now = 60_000;
    expect(await offered()).toBe(true);
    await vi.waitFor(async () => expect(await offered()).toBe(false));
  });

  it("not answered: no button, asked again next time; a known answer stays", async () => {
    let now = 0;
    const read = vi.fn<() => Promise<boolean>>().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce(true).mockRejectedValue(new Error("down"));
    const offered = keepOffer(read, 60_000, () => now);
    expect(await offered()).toBe(false);
    expect(await offered()).toBe(true);
    now = 60_000;
    expect(await offered()).toBe(true);
    await Promise.resolve();
    expect(await offered()).toBe(true);
  });
});

it("the button's font file has every letter of its two labels", () => {
  const css = fs.readFileSync(path.resolve(__dirname, "../../src/app/globals.css"), "utf8");
  const ranges = css
    .match(/"GoogleSans-Button";[^}]*unicode-range: ([^;]+);/)![1]
    .split(", ")
    .map((part) => part.slice(2).split("-").map((code) => parseInt(code, 16)));
  for (const letter of googleContent.signIn + googleContent.signUp) {
    expect(ranges.some(([from, to = from]) => letter.charCodeAt(0) >= from && letter.charCodeAt(0) <= to), letter).toBe(true);
  }
});
