import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// The import samples of 09 §11 (copies in fixtures/import), with phones of
// the caller's own, so one run's buyers never match another's by phone.

export const IMPORT_FIXTURES = path.join(__dirname, "fixtures/import");

export interface UploadFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

// ledger-clean.csv with "0803 111" → the prefix (e.g. "0809 123").
export const cleanSheet = (prefix: string): UploadFile => ({
  name: "ledger-clean.csv",
  mimeType: "text/csv",
  buffer: Buffer.from(fs.readFileSync(path.join(IMPORT_FIXTURES, "ledger-clean.csv"), "utf8").replaceAll("0803 111", prefix)),
});

// ledger-messy.xlsx with 0803 111 → 0803 <tag> in every way the file writes
// a phone (0803-111-…, +234 803 111 …, 8031110003), rebuilt in `dir`.
export const messySheet = (dir: string, tag: string): UploadFile => {
  fs.mkdirSync(dir, { recursive: true });
  const parts = ["xl/sharedStrings.xml", "xl/worksheets/sheet1.xml"];
  execFileSync("unzip", ["-o", "-q", path.join(IMPORT_FIXTURES, "ledger-messy.xlsx"), ...parts, "-d", dir]);
  for (const part of parts) {
    const file = path.join(dir, part);
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/803([ -]?)111/g, `803$1${tag}`));
  }
  const out = path.join(dir, "ledger-messy.xlsx");
  fs.copyFileSync(path.join(IMPORT_FIXTURES, "ledger-messy.xlsx"), out);
  execFileSync("zip", ["-q", out, ...parts], { cwd: dir });
  return { name: "ledger-messy.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: fs.readFileSync(out) };
};

// The photographed page: the owner's own (D5) when it is there, else the generated sample.
export const ledgerPhoto = (backendPath: string) => {
  const own = path.join(backendPath, "docs/samples/import/ledger-page-1.jpg");
  return fs.existsSync(own) ? { file: own, own: true } : { file: path.join(IMPORT_FIXTURES, "ledger-page.jpg"), own: false };
};
