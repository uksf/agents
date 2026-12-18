import { execFileSync } from "node:child_process";
import { readCookie, saveCookie } from "./sqf-wiki-cache.mjs";

export const cookieHelp = "the wiki needs a Cloudflare clearance cookie. Open https://community.bistudio.com/wiki/setPos in your agent browser (headed if the check loops), then run the script again.";

const headerSafe = (cookie) => /^[\x20-\x7e]{1,512}$/.test(cookie.ua) && /^[\x21-\x7e]{1,4096}$/.test(cookie.cf_clearance) && !cookie.cf_clearance.includes(";");

export class CookieError extends Error {}

const apiBase = () => process.env.SQF_WIKI_API || "https://community.bistudio.com/wikidata/api.php";

async function send(params, cookie, retries = 1) {
  const url = `${apiBase()}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;
  const headers = cookie ? { "user-agent": cookie.ua, cookie: `cf_clearance=${cookie.cf_clearance}` } : {};
  let response;
  try {
    response = await fetch(url, { headers, signal: AbortSignal.timeout(300_000) });
  } catch (error) {
    const code = /^[A-Z_]{2,40}$/.test(error?.cause?.code ?? "") ? error.cause.code : error?.name === "TimeoutError" ? "timeout" : "network error";
    throw new Error(`wiki request failed (${code})`);
  }
  const text = await response.text();
  if (response.status >= 502 && response.status <= 504 && retries > 0) {
    await new Promise((done) => setTimeout(done, 5000));
    return send(params, cookie, retries - 1);
  }
  if (response.status === 403 || text.includes("Just a moment...")) return { challenge: true };
  if (!response.ok) throw new Error(`wiki API HTTP ${response.status}`);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`wiki API returned a response that is not JSON (HTTP ${response.status})`);
  }
  if (body.error) throw new Error("the wiki API returned an error");
  return { body };
}

export async function request(params) {
  const cached = readCookie();
  let cookie = cached && headerSafe(cached) ? cached : await browserCookie();
  let result = await send(params, cookie);
  if (!result.challenge) return result.body;
  cookie = await browserCookie();
  if (cookie) result = await send(params, cookie);
  if (result.challenge) throw new CookieError(cookieHelp);
  return result.body;
}

export async function requestAll(params, onBatch) {
  let next = {};
  do {
    const body = await request({ ...params, ...next });
    await onBatch(body.query?.pages ?? [], body);
    next = body.continue ?? null;
  } while (next);
}

function processList() {
  try {
    if (process.platform !== "win32") return execFileSync("ps", ["-axo", "args"], { encoding: "utf8" });
    const command = "Get-CimInstance Win32_Process | ForEach-Object { $_.CommandLine }";
    return execFileSync("powershell", ["-NoProfile", "-Command", command], { encoding: "utf8" });
  } catch {
    return "";
  }
}

function debugPorts() {
  const configured = process.env.SQF_WIKI_CDP_PORT;
  if (configured) return configured === "none" ? [] : [configured];
  const ports = processList().split(/\r?\n/).filter((line) => /chrom/i.test(line))
    .map((line) => line.match(/--remote-debugging-port=(\d+)/)?.[1]).filter((port) => port && port !== "0");
  return [...new Set(ports)];
}

function cdpCall(url, method, params = {}) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const timer = setTimeout(() => { socket.close(); reject(new Error(`CDP ${method} timed out`)); }, 5000);
    socket.onerror = () => { clearTimeout(timer); reject(new Error(`CDP connection to ${url} failed`)); };
    socket.onopen = () => socket.send(JSON.stringify({ id: 1, method, params }));
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== 1) return;
      clearTimeout(timer);
      socket.close();
      if (message.error) reject(new Error(`CDP ${method}: ${message.error.message}`));
      else resolve(message.result);
    };
  });
}

const cdpJson = async (port, path) => (await fetch(`http://127.0.0.1:${port}${path}`, { signal: AbortSignal.timeout(5000) })).json();

async function pageUserAgent(port, fallback) {
  const page = (await cdpJson(port, "/json/list")).find((target) => target.type === "page" && target.url.includes("bistudio.com"));
  if (!page) return fallback;
  const { result } = await cdpCall(page.webSocketDebuggerUrl, "Runtime.evaluate", { expression: "navigator.userAgent" });
  return result?.value || fallback;
}

async function cookieFromPort(port) {
  const version = await cdpJson(port, "/json/version");
  const { cookies } = await cdpCall(version.webSocketDebuggerUrl, "Storage.getCookies");
  const clearance = cookies.find((cookie) => cookie.name === "cf_clearance" && cookie.domain.endsWith("bistudio.com"));
  return clearance && { ua: await pageUserAgent(port, version["User-Agent"]).catch(() => version["User-Agent"]), cf_clearance: clearance.value };
}

async function browserCookie() {
  for (const port of debugPorts()) {
    const cookie = await cookieFromPort(port).catch(() => null);
    if (!cookie || !headerSafe(cookie)) continue;
    saveCookie(cookie);
    return cookie;
  }
  return null;
}
