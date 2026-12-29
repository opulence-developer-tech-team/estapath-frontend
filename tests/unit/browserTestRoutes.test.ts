import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// A page's last read can still be inside the test's own route.fetch() when the
// test ends: "apiResponse.json: Response has been disposed" then fails a test
// that has passed (receiptSharing.spec.ts, 29 December 2026). Every file that
// answers through the real API drops such a read as each test ends.
const root = path.resolve(__dirname, "../../e2e");
const files = fs.readdirSync(root, { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".spec.ts"));

describe("browser tests that hold or change the API's answers", () => {
  it("drop what is still being read when a test ends", () => {
    const using = files.filter((name) => fs.readFileSync(path.join(root, name), "utf8").includes("route.fetch()"));
    expect(using.length).toBeGreaterThan(0);
    expect(using.filter((name) => !/^dropReadsAtEnd\(/m.test(fs.readFileSync(path.join(root, name), "utf8")))).toEqual([]);
  });
});
