import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const cli = join(import.meta.dirname, "..", "skills", "sqf-command-lookup", "scripts", "sqf-wiki.mjs");
const { writeAtomic } = await import(join(import.meta.dirname, "..", "skills", "sqf-command-lookup", "scripts", "sqf-wiki-cache.mjs"));
const commands = { title: "Category:Arma 3: Scripting Commands" };
const functions = { title: "Category:Arma 3: Functions" };

const setPos = (revid, descr) => ({ revid, timestamp: "2026-01-03T03:50:30Z", category: commands, content: `{{RV|type=command
|arg= global
|eff= global
|descr= ${descr}
|s1= object [[setPos]] pos
|p1= object: [[Object]]
|p2= pos: [[Position#PositionAGL|PositionAGL]]
|r1= [[Nothing]]
|x1= <sqf>player setPos [0, 0, 10];</sqf>
|x2= <sqf>never shown</sqf>
}}` });

const wiki = {
  setPos: setPos(100, "Sets object position. {{Feature|important|'''Avoid''' it on {{hl|c= simulation{{=}}\"house\"}}.}}"),
  remoteExec: { revid: 300, timestamp: "2026-12-04T10:00:00Z", category: commands, content: `{{RV|type=command
|serverExec= server
|descr= Asks the server to execute a function.
|s1= params [[remoteExec]] [order, targets]
|p1= '''order''': [[String]]
|r1= [[String]] or [[nil]]
|s2= [[remoteExec]] [functionName]
|p21= '''functionName''': [[String]]
|r2= [[String]]
|x1= Run a hint everywhere:
<sqf>"hi" remoteExec ["hint"]; // a || b</sqf>
}}` },
  "BIS fnc spawn": { revid: 50, timestamp: "2022-07-13T00:00:00Z", category: functions, content: "{{RV|type=function\n|descr= Runs code.\n|s1= code spawn [[BIS_fnc_spawn]]\n|p1= code: [[Code]]\n|r1= [[Nothing]]\n}}" },
};

const state = { log: [], changes: [], challenge: false, failAll: false };
const server = createServer((req, res) => {
  const query = Object.fromEntries(new URL(req.url, "http://fake").searchParams);
  state.log.push(query);
  const reply = (status, body) => res.writeHead(status).end(typeof body === "string" ? body : JSON.stringify(body));
  if (state.challenge) return reply(403, "<title>Just a moment...</title>");
  if (state.failAll) return reply(500, "boom");
  if (state.echo) return reply(200, { error: { code: `bad ${state.echo}`, info: `rejected cf_clearance=${state.echo}` } });
  if (query.generator === "recentchanges") return reply(200, { query: { pages: state.changes } });
  const normalized = [];
  const pages = query.titles.split("|").map((asked) => {
    const title = asked.replaceAll("_", " ");
    if (title !== asked) normalized.push({ from: asked, to: title });
    const page = wiki[title];
    if (!page) return { title, missing: true };
    return { title, categories: [page.category], revisions: [{ revid: page.revid, timestamp: page.timestamp, slots: { main: { content: page.content } } }] };
  });
  reply(200, { query: { normalized, pages } });
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));

const cache = mkdtempSync(join(tmpdir(), "sqf-wiki-"));
const env = { ...process.env, SQF_WIKI_CACHE: cache, SQF_WIKI_API: `http://127.0.0.1:${server.address().port}/api.php`, SQF_WIKI_CDP_PORT: "none" };

function run(...args) {
  state.log = [];
  return new Promise((done) => {
    const child = spawn(process.execPath, [cli, ...args], { env });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (code) => done({ code, stdout, stderr, calls: state.log.map((query) => query.generator ?? `titles=${query.titles}`) }));
  });
}

const setPosOut = (revid, descr) => `setPos (command, revid ${revid}, edited 2026-01-03)
Description: ${descr}
Syntax 1: object setPos pos
  - object: Object
  - pos: PositionAGL
  Returns: Nothing
Locality: argument global, effect global
Example 1: player setPos [0, 0, 10];`;
const remoteExecOut = `remoteExec (command, revid 300, edited 2026-12-04)
Description: Asks the server to execute a function.
Syntax 1: params remoteExec [order, targets]
  - order: String
  Returns: String or nil
Syntax 2: remoteExec [functionName]
  - functionName: String
  Returns: String
Server execution: server
Example 1:
  Run a hint everywhere:
  "hi" remoteExec ["hint"]; // a || b`;
const synced0 = "\n\ncache synced 0 days ago\n";
const setPosV1 = setPosOut(100, 'Sets object position. [important] Avoid it on simulation="house".');

try {
  let result = await run("get", "setPos", "remoteExec", "BIS_fnc_spawn");
  assert.deepEqual(result.calls, ["titles=setPos|remoteExec|BIS_fnc_spawn"], "unknown names are fetched live in one call");
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, `${setPosV1}\n\n${remoteExecOut}\n\nBIS fnc spawn (function, revid 50, edited 2022-07-13)\nDescription: Runs code.\nSyntax 1: code spawn BIS_fnc_spawn\n  - code: Code\n  Returns: Nothing${synced0}`);
  assert.match(result.stderr, /no full sync on this machine yet/);

  result = await run("get", "SETPOS", "BIS_fnc_spawn");
  assert.deepEqual(result.calls, [], "a cached page needs no wiki call");
  assert.equal(result.stdout, `${setPosV1}\n\nBIS fnc spawn (function, revid 50, edited 2022-07-13)\nDescription: Runs code.\nSyntax 1: code spawn BIS_fnc_spawn\n  - code: Code\n  Returns: Nothing${synced0}`);

  result = await run("get", "setPso");
  assert.deepEqual(result.calls, ["titles=setPso"]);
  assert.equal(result.code, 1);
  assert.equal(result.stdout, `no wiki page setPso\nclose matches: setPos${synced0}`);

  const tenDaysAgo = new Date(Date.now() - 10 * 86_400_000).toISOString();
  writeFileSync(join(cache, "meta.json"), JSON.stringify({ lastSync: tenDaysAgo }));
  state.failAll = true;
  result = await run("get", "setPos");
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.stdout, `${setPosV1}\n\nrefresh failed: wiki API HTTP 500\n\ncache synced 10 days ago\n`);
  assert.equal(JSON.parse(readFileSync(join(cache, "meta.json"), "utf8")).lastSync, tenDaysAgo, "a failed refresh leaves meta.json alone");

  state.failAll = false;
  wiki.setPos = setPos(200, "Moves the object.");
  const staleNote = "cache older than 7 days: these pages were refetched now. Run `node <skill-dir>/scripts/sqf-wiki.mjs sync` detached to refresh the rest.";
  result = await run("get", "setPos");
  assert.deepEqual(result.calls, ["titles=setPos"], "a stale cache refetches only the requested page");
  assert.equal(result.stdout, `${setPosOut(200, "Moves the object.")}\n\n${staleNote}\n\ncache synced 10 days ago\n`);

  wiki.remoteExec = { ...wiki.remoteExec, revid: 301 };
  state.changes = [
    { title: "setPos", lastrevid: 200, categories: [commands] },
    { title: "remoteExec", lastrevid: 301, categories: [commands] },
    { title: "Arma Reforger: Some Page", lastrevid: 9 },
  ];
  result = await run("sync");
  assert.deepEqual(result.calls, ["recentchanges", "titles=remoteExec"], "sync refetches only pages whose revid changed");
  assert.equal(state.log[0].grcend, tenDaysAgo);
  assert.match(result.stdout, /^synced: 3 pages changed on the wiki since \S+; refetched 1: remoteExec\n$/);
  result = await run("get", "setPos");
  assert.deepEqual(result.calls, [], "a synced cache needs no wiki call");
  assert.equal(result.stdout, `${setPosOut(200, "Moves the object.")}${synced0}`);

  writeFileSync(join(cache, "meta.json"), JSON.stringify({ lastSync: tenDaysAgo }));
  state.challenge = true;
  result = await run("get", "setPos");
  assert.equal(result.code, 3, "a challenge during a stale refresh still exits 3");
  assert.equal(result.stdout, `${setPosOut(200, "Moves the object.")}\n\nrefresh failed: the wiki needs a Cloudflare clearance cookie\n\ncache synced 10 days ago\n`);
  assert.match(result.stderr, /then run the script again\.$/m);

  rmSync(cache, { recursive: true, force: true });
  result = await run("get", "setPos");
  assert.equal(result.code, 3);
  assert.deepEqual(result.calls, ["titles=setPos"]);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /^the wiki needs a Cloudflare clearance cookie\. Open https:\/\/community\.bistudio\.com\/wiki\/setPos in your agent browser \(headed if the check loops\), then run the script again\.$/m);
  assert.equal(existsSync(join(cache, "cookie.json")), false);

  mkdirSync(cache, { recursive: true });
  writeFileSync(join(cache, "cookie.json"), '{"ua":"x","cf_clearance":"MALFORMEDSECRET');
  result = await run("get", "setPos");
  assert.equal(result.code, 3, "a malformed cookie file is a cache miss");
  assert.doesNotMatch(result.stdout + result.stderr, /MALFORMEDSECRET/);
  writeFileSync(join(cache, "cookie.json"), JSON.stringify({ ua: "x", cf_clearance: "BAD\nHEADERSECRET" }));
  result = await run("get", "setPos");
  assert.equal(result.code, 3, "a cookie that is not a safe header value is a cache miss");
  assert.doesNotMatch(result.stdout + result.stderr, /HEADERSECRET/);

  state.challenge = false;
  state.echo = "ECHOEDSECRET";
  writeFileSync(join(cache, "cookie.json"), JSON.stringify({ ua: "x", cf_clearance: "ECHOEDSECRET" }));
  result = await run("get", "setPos");
  assert.equal(result.code, 1);
  assert.equal(result.stderr, "sqf-wiki: the wiki API returned an error\n", "an API error never prints the response text");
  state.echo = undefined;

  const secretFile = join(cache, "secret.json");
  writeFileSync(`${secretFile}.${process.pid}.tmp`, "stale", { mode: 0o644 });
  process.env.SQF_WIKI_CACHE = cache;
  writeAtomic(secretFile, "{}", 0o600);
  assert.equal(statSync(secretFile).mode & 0o777, 0o600, "a stale temporary file cannot widen the cookie file mode");

  result = await run("bogus");
  assert.equal(result.code, 2);
  console.log("sqf-wiki selfcheck: all cases passed");
} finally {
  server.close();
  rmSync(cache, { recursive: true, force: true });
}
