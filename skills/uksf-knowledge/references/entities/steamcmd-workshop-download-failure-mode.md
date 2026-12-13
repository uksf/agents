---
title: "SteamCMD workshop download failure mode"
summary: "SteamCMD has no reliable exit code and can leave a stale/empty content folder after a failed update, so a retry that doesn't delete that folder never refetches and masks the real error."
---
# SteamCMD workshop download failure mode

`steamcmd +workshop_download_item 107410 <id>` has two traps that interact:

1. **No reliable exit code.** Success/failure is only readable from stdout (e.g. `ERROR! Download item <id> failed (Failure).`). UKSF detects failure by scanning the output for markers (`failed`, `no connection`, `request revoked`, `missing game files`, `timeout`, `cancel(l)ed`).

2. **Failed update leaves a poisoned content folder.** A transient `(Failure)` mid-update can leave `steamapps/workshop/content/107410/<id>` present but stale or empty (Steam wipes old files before fetching new, then aborts). On the next download SteamCMD sees the item "present" + manifest complete and **skips the refetch**, so the folder stays PBO-less indefinitely.

## Why naive retry never recovers

If retry verification only checks "folder has ≥1 file of any kind", the stray non-PBO leftovers pass it → the download step reports success → the failure resurfaces one step later as the misleading `No PBO files found in ...`, hiding the real Steam `(Failure)`. The genuine error is masked and every retry repeats.

## Fix that actually recovers

A real "hard refresh" must **delete the mod's own content folder** (`content/107410/<id>`) before the retry round, not just `downloads/` + the app manifest `appworkshop_107410.acf`. That forces SteamCMD to download clean; if Steam genuinely still fails, its real output then surfaces as the persisted error.

Shipped in UKSF API `WorkshopModsProcessingService.ClearWorkshopCache` (commit `a809f29f`, 2026-06-26). See [uksf-api-stack](uksf-api-stack.md).
