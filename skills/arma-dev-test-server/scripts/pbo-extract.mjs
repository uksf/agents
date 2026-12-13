import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const VERS = 0x56657273;
const CPRS = 0x43707273;
const fail = (pbo, entry, why) => { throw new Error(`${pbo}: ${entry}: ${why}`); };

function cstr(buf, at, pbo, entry) {
  const end = buf.indexOf(0, at);
  if (end < 0) fail(pbo, entry, "truncated file");
  return [buf.toString("latin1", at, end), end + 1];
}

function u32s(buf, at, pbo, entry) {
  if (at + 20 > buf.length) fail(pbo, entry, "truncated file");
  return [Array.from({ length: 5 }, (_, i) => buf.readUInt32LE(at + i * 4)), at + 20];
}

export function lzssDecode(buf, outSize) {
  const out = Buffer.alloc(outSize);
  let o = 0;
  let i = 0;
  const pull = (n) => {
    if (i + n > buf.length) throw new Error("truncated file");
    return buf.subarray(i, i += n);
  };
  while (o < outSize) {
    const flags = pull(1)[0];
    for (let bit = 0; bit < 8 && o < outSize; bit++) {
      if (flags & (1 << bit)) {
        out[o++] = pull(1)[0];
        continue;
      }
      const pair = pull(2);
      const rpos = pair[0] | ((pair[1] & 0xF0) << 4);
      for (let n = 0, rlen = (pair[1] & 0x0F) + 3; n < rlen && o < outSize; n++) {
        const src = o - rpos;
        out[o++] = src < 0 ? 0x20 : out[src];
      }
    }
  }
  return { data: out, consumed: i };
}

function sums(data) {
  return data.reduce(([u, s], b) => [(u + b) >>> 0, (s + (b << 24 >> 24)) >>> 0], [0, 0]);
}

function blocked(name) {
  const norm = name.replaceAll("\\", "/");
  const parts = norm.split("/");
  return norm.startsWith("/") || parts.includes("..") || parts.some((part) => /^[A-Za-z]:/.test(part));
}

function inflate(block, entry, pbo) {
  let decoded;
  try { decoded = lzssDecode(block, entry.originalSize); }
  catch (error) { fail(pbo, entry.name, error.message); }
  if (decoded.consumed + 4 > block.length) fail(pbo, entry.name, "data past end of file");
  if (!sums(decoded.data).includes(block.readUInt32LE(decoded.consumed))) fail(pbo, entry.name, "checksum mismatch");
  return decoded.data;
}

export function extractPbo(pboPath, outDir) {
  let buf;
  try { buf = readFileSync(pboPath); }
  catch (error) { throw new Error(`${pboPath}: ${error.message}`); }
  const properties = {};
  const entries = [];
  let at = 0;
  let ended = false;
  while (at < buf.length) {
    let name, fields;
    [name, at] = cstr(buf, at, pboPath, "(header)");
    [fields, at] = u32s(buf, at, pboPath, name || "(header)");
    const [method, originalSize, , , dataSize] = fields;
    if (!name && method === VERS) {
      for (;;) {
        let key, value;
        [key, at] = cstr(buf, at, pboPath, "(header)");
        if (!key) break;
        [value, at] = cstr(buf, at, pboPath, "(header)");
        properties[key] = value;
      }
      continue;
    }
    if (!name) { ended = true; break; }
    if (blocked(name)) fail(pboPath, name, "unsafe path");
    entries.push({ name, method, originalSize, dataSize });
  }
  if (!ended) fail(pboPath, "(header)", "truncated file");
  if (!entries.length) throw new Error(`${pboPath}: no files written`);
  mkdirSync(dirname(resolve(outDir)), { recursive: true });
  try { mkdirSync(outDir); }
  catch (error) { if (error.code === "EEXIST") fail(pboPath, outDir, "output directory already exists; pass a new directory"); throw error; }
  const files = [];
  for (const entry of entries) {
    if (at + entry.dataSize > buf.length) fail(pboPath, entry.name, "data past end of file");
    const block = buf.subarray(at, at + entry.dataSize);
    at += entry.dataSize;
    const compressed = entry.method === CPRS || (entry.originalSize !== 0 && entry.originalSize !== entry.dataSize);
    const data = compressed ? inflate(block, entry, pboPath) : block;
    const rel = entry.name.replaceAll("\\", "/");
    mkdirSync(dirname(join(outDir, rel)), { recursive: true });
    writeFileSync(join(outDir, rel), data, { flag: "wx" });
    files.push(rel);
  }
  if ("prefix" in properties) writeFileSync(join(outDir, "$PBOPREFIX$"), properties.prefix, { encoding: "latin1", flag: "wx" });
  return { files, properties };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const die = (message, code) => { console.error(message); process.exit(code); };
  const usage = "usage: node pbo-extract.mjs <file.pbo> <outdir>";
  if (process.argv.slice(2).some((arg) => arg === "--help" || arg === "-h")) {
    console.log(usage);
    process.exit(0);
  }
  if (process.argv.length !== 4) die(usage, 2);
  try {
    const { files } = extractPbo(process.argv[2], process.argv[3]);
    for (const file of files) console.log(file);
    console.log(`extracted ${files.length} files to ${process.argv[3]}`);
  } catch (error) { die(error.message, 1); }
}
