import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, linkSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { extractPbo, lzssDecode } from "./pbo-extract.mjs";

const script = fileURLToPath(new URL("./pbo-extract.mjs", import.meta.url));
const root = mkdtempSync(join(tmpdir(), "pbo-extract-"));
const VERS = 0x56657273;
const CPRS = 0x43707273;
const abcPacked = Buffer.from([0x07, 0x61, 0x62, 0x63, 0x03, 0x03]);
const abcText = "abcabcabc";
const abcSum = 882;
const spacePacked = Buffer.from([0x01, 0x51, 0x03, 0x01]);
const spaceBytes = [0x51, 0x20, 0x20, 0x51, 0x20];
const spaceSum = 258;

function linkOrSymlink(target, path) {
  try {
    symlinkSync(target, path);
  } catch (error) {
    if (error.code !== "EPERM") throw error;
    linkSync(target, path);
  }
}

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n >>> 0, 0);
  return b;
}

function cstr(text) {
  return Buffer.concat([Buffer.from(text, "latin1"), Buffer.from([0])]);
}

function header(name, method, originalSize, dataSize) {
  return Buffer.concat([cstr(name), u32(method), u32(originalSize), u32(0), u32(0), u32(dataSize)]);
}

function vers(props) {
  const parts = [header("", VERS, 0, 0)];
  for (const [key, value] of Object.entries(props)) parts.push(cstr(key), cstr(value));
  parts.push(Buffer.from([0]));
  return Buffer.concat(parts);
}

function plain(name, body) {
  const data = Buffer.from(body);
  return { head: header(name, 0, data.length, data.length), data };
}

function compressed(name, method, body, packed, sum) {
  const data = Buffer.concat([Buffer.from(packed), u32(sum)]);
  return { head: header(name, method, body.length, data.length), data };
}

function pack(props, entries) {
  return Buffer.concat([
    props ? vers(props) : Buffer.alloc(0),
    ...entries.map((entry) => entry.head),
    header("", 0, 0, 0),
    ...entries.map((entry) => entry.data),
  ]);
}

function run(args) {
  return spawnSync(process.execPath, [script, ...args], {
    encoding: "utf8",
    timeout: 10000,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function writePbo(name, bytes) {
  const path = join(root, name);
  writeFileSync(path, bytes);
  return path;
}

try {
  const decoded = lzssDecode(abcPacked, abcText.length);
  assert.equal(Buffer.from(decoded.data).toString("utf8"), abcText);
  assert.equal(decoded.consumed, 6);
  const spaces = lzssDecode(spacePacked, spaceBytes.length);
  assert.deepEqual([...spaces.data], spaceBytes);
  assert.equal(spaces.consumed, 4);

  const demoEntries = [
    plain("config.cpp", "class Demo {};\n"),
    compressed("cba_settings.sqf", CPRS, abcText, abcPacked, abcSum),
  ];
  const demoPath = writePbo("demo.pbo", pack({ prefix: "x\\test\\addons\\demo" }, demoEntries));
  const demoOut = join(root, "demo");
  const ok = run([demoPath, demoOut]);
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(ok.stdout, `config.cpp\ncba_settings.sqf\nextracted 2 files to ${demoOut}\n`);
  assert.equal(readFileSync(join(demoOut, "config.cpp"), "utf8"), "class Demo {};\n");
  assert.equal(readFileSync(join(demoOut, "cba_settings.sqf"), "utf8"), abcText);
  assert.equal(readFileSync(join(demoOut, "$PBOPREFIX$"), "utf8"), "x\\test\\addons\\demo");
  const libOut = join(root, "lib");
  assert.deepEqual(extractPbo(demoPath, libOut), {
    files: ["config.cpp", "cba_settings.sqf"],
    properties: { prefix: "x\\test\\addons\\demo" },
  });

  const moreEntries = [
    compressed("spaces.txt", CPRS, Buffer.from(spaceBytes), spacePacked, spaceSum),
    compressed("signed.bin", CPRS, Buffer.from([0xff]), Buffer.from([0x01, 0xff]), 0xffffffff),
    compressed("by-size.txt", 0, abcText, abcPacked, abcSum),
    plain("dir\\note.txt", "ok"),
  ];
  const morePath = writePbo("more.pbo", pack(null, moreEntries));
  const moreOut = join(root, "more");
  const more = run([morePath, moreOut]);
  assert.equal(more.status, 0, more.stderr);
  assert.equal(more.stdout, `spaces.txt\nsigned.bin\nby-size.txt\ndir/note.txt\nextracted 4 files to ${moreOut}\n`);
  assert.deepEqual([...readFileSync(join(moreOut, "spaces.txt"))], spaceBytes);
  assert.deepEqual([...readFileSync(join(moreOut, "signed.bin"))], [0xff]);
  assert.equal(readFileSync(join(moreOut, "by-size.txt"), "utf8"), abcText);
  assert.equal(readFileSync(join(moreOut, "dir", "note.txt"), "utf8"), "ok");
  assert.equal(existsSync(join(moreOut, "$PBOPREFIX$")), false);

  const emptyPath = writePbo("empty.pbo", header("", 0, 0, 0));
  const empty = run([emptyPath, join(root, "empty-out")]);
  assert.equal(empty.status, 1);
  assert.equal(empty.stdout, "");
  assert.match(empty.stderr, /no files/);
  assert.ok(empty.stderr.includes(emptyPath), empty.stderr);

  const badPath = writePbo("bad.pbo", pack(null, [compressed("cba_settings.sqf", CPRS, abcText, abcPacked, 1)]));
  const badOut = join(root, "bad-out");
  const bad = run([badPath, badOut]);
  assert.equal(bad.status, 1);
  assert.equal(bad.stdout, "");
  assert.ok(bad.stderr.includes("cba_settings.sqf"), bad.stderr);
  assert.ok(bad.stderr.includes(badPath), bad.stderr);
  assert.equal(existsSync(join(badOut, "cba_settings.sqf")), false);

  const evilPath = writePbo("evil.pbo", pack(null, [plain("..\\evil.txt", "nope")]));
  const evilOut = join(root, "evil-out");
  const escaped = join(root, "evil.txt");
  const evil = run([evilPath, evilOut]);
  assert.equal(evil.status, 1);
  assert.equal(evil.stdout, "");
  assert.ok(evil.stderr.includes("..\\evil.txt"), evil.stderr);
  assert.ok(evil.stderr.includes(evilPath), evil.stderr);
  assert.equal(existsSync(escaped), false);
  assert.equal(existsSync(join(evilOut, "evil.txt")), false);
  assert.equal(existsSync(evilOut), false);

  const absName = join(root, "escaped.txt");
  const absPath = writePbo("abs.pbo", pack(null, [plain(absName, "nope")]));
  const abs = run([absPath, join(root, "abs-out")]);
  assert.equal(abs.status, 1);
  assert.equal(existsSync(absName), false);
  const drivePath = writePbo("drive.pbo", pack(null, [plain("C:\\secret.txt", "nope")]));
  const drive = run([drivePath, join(root, "drive-out")]);
  assert.equal(drive.status, 1);
  assert.ok(drive.stderr.includes("C:\\secret.txt"), drive.stderr);
  assert.equal(existsSync(join(root, "drive-out")), false);

  const dirTarget = join(root, "outside-dir");
  mkdirSync(dirTarget);
  writeFileSync(join(dirTarget, "keep.txt"), "dir-original");
  const dirOut = join(root, "symlink-dir-out");
  mkdirSync(dirOut);
  symlinkSync(dirTarget, join(dirOut, "dir"), "junction");
  const dirPbo = writePbo("symlink-dir.pbo", pack(null, [plain("dir\\victim.txt", "escaped")]));
  const dirLink = run([dirPbo, dirOut]);
  assert.equal(dirLink.status, 1);
  assert.equal(dirLink.stdout, "");
  assert.ok(dirLink.stderr.includes("already exists"), dirLink.stderr);
  assert.equal(existsSync(join(dirTarget, "victim.txt")), false);
  assert.equal(readFileSync(join(dirTarget, "keep.txt"), "utf8"), "dir-original");

  const fileTarget = join(root, "outside-victim.txt");
  writeFileSync(fileTarget, "file-original");
  const fileOut = join(root, "symlink-file-out");
  mkdirSync(fileOut);
  linkOrSymlink(fileTarget, join(fileOut, "victim.txt"));
  const filePbo = writePbo("symlink-file.pbo", pack(null, [plain("victim.txt", "escaped")]));
  const fileLink = run([filePbo, fileOut]);
  assert.equal(fileLink.status, 1);
  assert.equal(fileLink.stdout, "");
  assert.ok(fileLink.stderr.includes("already exists"), fileLink.stderr);
  assert.equal(readFileSync(fileTarget, "utf8"), "file-original");

  const prefixTarget = join(root, "outside-prefix.txt");
  writeFileSync(prefixTarget, "prefix-original");
  const prefixOut = join(root, "symlink-prefix-out");
  mkdirSync(prefixOut);
  linkOrSymlink(prefixTarget, join(prefixOut, "$PBOPREFIX$"));
  const prefixPbo = writePbo("symlink-prefix.pbo", pack({ prefix: "escaped" }, [plain("note.txt", "ok")]));
  const prefixLink = run([prefixPbo, prefixOut]);
  assert.equal(prefixLink.status, 1);
  assert.equal(prefixLink.stdout, "");
  assert.ok(prefixLink.stderr.includes("already exists"), prefixLink.stderr);
  assert.equal(readFileSync(prefixTarget, "utf8"), "prefix-original");

  const pastPath = writePbo("past.pbo", pack(null, [{ head: header("missing.bin", 0, 4, 4), data: Buffer.alloc(0) }]));
  const past = run([pastPath, join(root, "past-out")]);
  assert.equal(past.status, 1);
  assert.match(past.stderr, /data past end of file/);
  assert.ok(past.stderr.includes("missing.bin"), past.stderr);

  const shortPath = writePbo("short.pbo", Buffer.from([0, 1, 2, 3]));
  const short = run([shortPath, join(root, "short-out")]);
  assert.equal(short.status, 1);
  assert.match(short.stderr, /truncated file/);
  assert.ok(short.stderr.includes(shortPath), short.stderr);

  const usage = run([]);
  assert.equal(usage.status, 2);
  assert.equal(usage.stdout, "");
  assert.equal(usage.stderr, "usage: node pbo-extract.mjs <file.pbo> <outdir>\n");
  assert.equal(run([demoPath]).status, 2);
  assert.equal(run([demoPath, join(root, "extra-out"), "extra"]).status, 2);
} finally {
  rmSync(root, { recursive: true, force: true });
}

const skillUrl = new URL("../", import.meta.url);
const skillText = readFileSync(new URL("SKILL.md", skillUrl), "utf8");
const skillFiles = ["SKILL.md", ...["references", "scripts"].flatMap((dir) => readdirSync(new URL(`${dir}/`, skillUrl)).map((file) => `${dir}/${file}`))];
for (const [name, check] of [
  ...skillFiles.map((file) => [`no supportInfo wildcard preflight in ${file}`, () => assert.doesNotMatch(readFileSync(new URL(file, skillUrl), "utf8"), /supportInfo\s*\(\s*['"]\*:/)]),
  ["preflight queries n:, u: and b:", () => assert.ok(skillText.includes("['n:', 'u:', 'b:'] findIf { supportInfo (_x + _cmd) isNotEqualTo [] } < 0"))],
  ["a lookup miss is cleared by an effect read in the harness that shows it", () => assert.match(skillText, /listed command in the harness that shows its effect[^\n]*visual-client probe for a camera[^\n]*`positionCameraToWorld`/)],
]) {
  check();
  console.log(`ok skill text: ${name}`);
}

console.log("pbo-extract selfcheck ok");
