import { spawnSync } from "node:child_process";

const PROBE = "import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)";
const DEFAULT_CANDIDATES = process.platform === "win32" ? [["python3"], ["python"], ["py", "-3"]] : [["python3"], ["python"]];
let cached;

function works(candidate) {
  return spawnSync(candidate[0], [...candidate.slice(1), "-c", PROBE], { timeout: 10_000, windowsHide: true }).status === 0;
}

export function pythonCommand(candidates) {
  if (candidates) return candidates.find(works);
  if (cached === undefined) cached = DEFAULT_CANDIDATES.find(works) ?? null;
  return cached ?? undefined;
}
