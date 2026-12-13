---
title: "Arma 3 callExtension size + timing limits"
summary: "Output buffer 10240 B, arg-array length 2048, no per-arg-string cap, 1s execution timeout per call."
---

# Arma 3 callExtension size + timing limits

Authoritative numbers from BI wiki (callExtension page), verified 2026-04-27.

## Hard limits

| Boundary | Limit | Notes |
|---|---|---|
| **Output buffer** (ext → SQF return string) | **10240 bytes** | Engine passes `outputSize` to extension. arma-rs returns `Option<size_t>` from `write_cstr`; oversize writes return error code 4 ("Attempted to write a value larger than the buffer"). |
| **Argument array length** | **2048 elements** (Arma 3 v1.92+; was 1024 before) | Per `callExtension ["fn", [arg1, arg2, ...]]`. Element-count cap, not byte cap. |
| **Per-arg string size** | **No documented limit** | Wiki: "Currently there is no limit how much data you can send to the extension." UKSF config-export ships 1 MB chunks per `configExportWrite` call (`FLUSH_THRESHOLD 1048576` in `fnc_configExport.sqf`) → proven safe. |
| **Execution timeout** | **1000 ms per call** (clients hardcoded; server default 1s, override via `callExtReportLimit`) | Exceeding logs `301: EXECUTION_WARNING_TAKES_TOO_LONG`. Long work must use arma-rs async callbacks (fire-and-forget) — the synchronous extension call must return inside the budget. |
| **RVExtensionVersion buffer** | **32 bytes** | Version string returned on ext load. |

## Implications for Rust extension authors (arma-rs)

- **Never block** the synchronous command body on HTTP, file IO, or anything that can stall ≥1s. Spawn a worker thread / Tokio task and return `"ok"` immediately. Use `Context::callback_data` to push results back when async work completes.
- **Return strings**: keep responses small (status string + maybe small payload). For large results use a callback-based or chunk-pull pattern. Arma-rs handles the buffer write + size validation; oversize triggers error code 4.
- **Input chunking**: the arg-array length cap (2048) is generous; the practical bottleneck is per-call timeout. Stream large data via many calls each ≤1MB to stay well under per-call CPU cost.

## Implications for SQF authors

- Streaming pattern (proven by `uksf_common_fnc_configExport`):
  1. `extOpen` — server-side ext opens output sink, returns handle/status.
  2. Loop: `extWrite [chunk]` where `count chunk <= 1_048_576` (1 MB). Use `joinString` on a `pushBack` buffer rather than `+=` (latter is O(N²)).
  3. `extClose` — flush + signal completion.
- For arbitrary result-collection use cases, the same shape applies: `open / chunk×N / finish`.
- Don't try to round-trip large data through the return channel — 10240 B is a hard cap and arma-rs will refuse.

## Pitfalls observed

- `+=` string concat in tight loops will dominate runtime at MB-scale buffers. Always pushBack-array + joinString-on-flush.
- Synchronous heavy work inside the extension command body silently triggers `301` warnings spamming the RPT and stutters the server tick. Use async callbacks.
- Output buffer "may or may not change in future" per wiki — treat 10240 as the contract and assume no growth.

## Source quotes

> "Currently there is no limit how much data you can send to the extension. However there is a limit on how much data you can return from extension in one call. The limit is known to the extension and is passed in int outputSize. The limit may or may not change in the future and is currently 10240 bytes."

> "The array of arguments could be anything and all elements will be converted to strings… There is currently a limit on how many arguments can be sent and it is 2048 (since Arma 3 v1.92; previous limit: 1024)."

> "The extension execution timeout, after which 301: EXECUTION_WARNING_TAKES_TOO_LONG warning is issued, is hardcoded on clients and is 1000.0 milliseconds (1 second). On the server the default limit is also 1 second, however it is possible to set custom limit with callExtReportLimit param."
