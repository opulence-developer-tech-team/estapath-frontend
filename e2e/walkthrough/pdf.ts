import { execFileSync } from "node:child_process";
import { WALKTHROUGH } from "./walkthrough.config";

// A downloaded file, opened and read as the buyer's phone would: the words of
// all its pages. The backend's own reader for tests does the work, outside
// Playwright, which can't load it.
const READER = `
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { readFileSync } = await import("node:fs");
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(process.argv[1])), verbosity: 0 }).promise;
  const pages = [];
  for (let page = 1; page <= pdf.numPages; page++) pages.push((await (await pdf.getPage(page)).getTextContent()).items.map((item) => item.str ?? "").join(" "));
  process.stdout.write(JSON.stringify(pages));
`;
export const pdfPages = (file: string): string[] =>
  (JSON.parse(execFileSync("node", ["--input-type=module", "-e", READER, file], { cwd: WALKTHROUGH.backendPath, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })) as string[]).map((page) => page.replace(/\s+/g, " ").normalize("NFC"));
