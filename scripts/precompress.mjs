// Compresses the built files once, as small as they go, for the proxy to
// serve as they are (18 Part A3): brotli's slowest level takes seconds here
// and would be far too slow for each visitor. The .gz is for a browser that
// doesn't know brotli.
//   node scripts/precompress.mjs .next/static
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const folder = process.argv[2];
const TEXT = [".js", ".css", ".svg", ".json", ".txt", ".html"];
let before = 0;
let after = 0;
for (const entry of fs.readdirSync(folder, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !TEXT.includes(path.extname(entry.name))) continue;
  const file = path.join(entry.parentPath, entry.name);
  const content = fs.readFileSync(file);
  const brotli = zlib.brotliCompressSync(content, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: zlib.constants.BROTLI_MAX_QUALITY,
      [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: content.length,
    },
  });
  // A tiny file can come out larger: then it is served as it is.
  if (brotli.length < content.length) fs.writeFileSync(`${file}.br`, brotli);
  const gzip = zlib.gzipSync(content, { level: 9 });
  if (gzip.length < content.length) fs.writeFileSync(`${file}.gz`, gzip);
  before += gzip.length;
  after += brotli.length;
}
if (!after) throw new Error(`Nothing to compress in ${folder}`);
console.log(`Built files: ${(before / 1024).toFixed(0)} KB as gzip, ${(after / 1024).toFixed(0)} KB as brotli`);
