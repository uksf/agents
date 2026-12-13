---
title: "PBOs, binarised models, signing, and dependency patching"
summary: "How UKSF changes third-party PBOs: uksf-patcher manifests in uksf/modpack patches/<mod>/ pinned by pristineSha256, Latin-1 asset names for Cyrillic-mangled PBOs, ODOL editing rules (proxies, pylons, shadow volume, axes), uksf-sign hashing rules that match DSSignFile, HEMTT verify trusts the embedded key."
---
# PBOs, binarised models, signing, and dependency patching

UKSF does not fork third-party mods. When a Workshop dependency needs a fix (a model defect, a bad proxy, a config value that a config patch cannot reach), UKSF ships a patch manifest. The modpack build applies it to the downloaded PBO and signs the result with the UKSF key. Config-only fixes still belong in a normal addon config patch (see [arma-config-patching](arma-config-patching.md)). Use a PBO patch only when the fix is inside a file that config cannot override.

## Tools

Both tools are in the public repository `uksf/tooling` (Rust, GPL-2.0, Windows and Linux release binaries).

| Tool | Commands |
|---|---|
| `uksf-patcher` | `apply --addons <dir> --patches <dir> --state <dir> [--dry-run]`, `verify` (same options), `inspect <pbo> [filter]`, `hash <pbo> [path-in-pbo]`, `p3d <pbo> <path-in-pbo> [lod]`, `p3d roundtrip <path>`, `repack --recipe <json> --source <dir> --out <dir>` |
| `uksf-sign` | `create-key <name>`, `sign <key.biprivatekey> <file.pbo>...`, `verify <key.bikey> <file.pbo>...` |

The older C# repository `uksf/uksf-patcher` is frozen. Add new operations to `uksf/tooling/patcher`.

## Patch manifests

Manifests live in `uksf/modpack` under `patches/<mod folder>/<pbo name>.json`, for example `patches/@uksf_dependencies/Halmatic.pbo.json`. A manifest directly in `patches/` fails the build. Shape:

```json
{
  "format": 1,
  "pbo": "Halmatic.pbo",
  "pristineSha256": "<sha256 of the unpatched Workshop PBO>",
  "description": "What is wrong, what the patch changes, and why that is safe.",
  "assets": [
    { "path": "<path in PBO>", "sha256": "<sha256 of the original asset>", "ops": [ { "op": "remap-proxies", "rules": [ ... ] } ] }
  ]
}
```

- `pristineSha256` pins the Workshop version. When the mod author publishes an update, the hash no longer matches, and `apply`, `apply --dry-run`, and `verify` fail without writing. Check whether the update fixed the defect. Then rebase the manifest on the new PBO or delete it.
- `--state` holds the pristine backups and must be outside the mod folder, or the backups ship with the mod.
- The build step (`BuildStepPatchDependencies` in `uksf/api`) runs `apply` per mod folder, runs `verify` when anything changed, deletes the upstream signatures of patched PBOs, and leaves signing to the next step.
- Get `pristineSha256` with `uksf-patcher hash <pbo>` and an asset hash with `uksf-patcher hash <pbo> <path>`. List entries with `inspect`.
- Operations: `text-replace`, `sqfc-replace-string`, `replace-file` (a file next to the manifest), and model operations such as `remap-proxies`, `set-skeleton-name`, `set-bone-parent`, `set-animation-source`, `add-hide`, `set-rotation-range`, `move-rotation-axis`, `offset-uv`, `retexture`, `set-section-texture`, `stretch-along-axis`, `remove-faces`, `add-mesh`, `rebuild-shadow-volume`, `add-memory-point`, `set-memory-point`, `add-memory-proxies`, `add-physx`, and `strip-animations`. The dispatcher is `patcher/src/engine_ops.rs`; read it for the full list and each operation's keys.

## Obfuscated PBOs (Cyrillic name mangling)

Some third-party PBOs (seen on RKSL, Halmatic, kapaulio, lythium, and sps_ai content, made with Mikero DePbo 5.73 to 8.10) use a header-only protection. File data is not encrypted.

- Detect it by an `obfuscated=` property in the version entry, and entry names with non-ASCII bytes (Cyrillic UTF-8 lead bytes `0xD0`, `0xD1`) plus `*` and `?`, which Windows file names cannot hold.
- Decoy entries: names such as two tabs or `*.*`, with size 0 and no data.
- Mangled names: the start of each name is replaced. The name cannot be recovered.
- Fake extensions and poison `Cprs` entries: an entry named `.p3d` may hold PAA data, and some LZSS entries have `dataSize > originalSize`, which real compression cannot produce.

How to work with these PBOs:

- Treat each name as opaque bytes. Do not decode it. Copy unchanged entries and header records byte for byte, so binarised `.p3d` texture paths still resolve.
- In a patcher manifest, write an asset path with one character per raw byte (a Latin-1 reading). `uksf-patcher inspect` prints names that way. The Halmatic manifest is an example.
- Config strings and ODOL paths name mangled entries by the UTF-8 reading of the same bytes. Match both readings when you search for references.
- An entry is a real asset when it is stored or validly compressed and its content starts with a known magic: `GGAT` (PAA), `\0raP` (rapified config), `OggS`, `RTM_`, `ODOL` or `MLOD`, `0DHT`, or mostly printable text.
- Mangled `.hpp` source files left in the PBO can name assets that do not exist. The engine reads only `config.bin`.
- 3CB, MCC, and RHSUSAF PBOs are not obfuscated.

## Editing binarised models (ODOL)

Edit the binarised model. Do not convert to MLOD and binarise again: `ODOL2MLOD` empties the named selections of the visual LODs, because binarise stores bone membership per vertex, and the rebuilt model loses its animations.

- A read then write of an unedited ODOL v73 model is byte-identical. A writer must recompute the LOD start and end address table and each LOD's size field, because edits change lengths.
- ODOL v75 without encryption parses the same way. The two 4-byte fields at offset 8 are zero when the model is not encrypted; refuse v75 when they are not.
- A proxy is a pylon when its model's `CfgNonAIVehicles` class `Proxy<file name>` has `simulation = "pylonpod"`. Pylon N draws at proxy sequence id N. In visual and shadow LODs the proxy's selection is empty; in memory and geometry LODs the proxy triangle stays (1 face, 3 vertices, untextured section).
- A turret rejects a crew proxy with index 0 (`Bad cargo proxy index` in the RPT). The Halmatic patch renumbers the driver proxy from 0 to 1 with `remap-proxies`.
- ODOL stores vertex normals negated. The outward normal is `cross(v1 - v0, v2 - v0)` from face winding.
- Visual-LOD selections such as `barrel` are often empty after binarise. Select geometry by per-vertex bone reference plus position along an axis taken from memory points.
- SQF model space is not ODOL space: SQF `[x, y, z]` is ODOL `[x, -z, y]`.
- Shadow volume LOD `10000` is derived from `11000`. To change a cast shadow, edit `11000` and regenerate `10000` with `rebuild-shadow-volume`. A model without a skeleton keeps an empty neighbour-bone table.
- Parts that overlap along an axis (a shell inside its cartridge case) cannot be split by an axial threshold. Use `remove-faces` with `wholeParts`, which groups faces into connected parts.
- Give each visual LOD its own decimated copy of an imported mesh. Arma picks a LOD by screen size, so a zoomed distant camera does not show a low LOD; export and render each LOD to check it.
- A dedicated server launches every pylon weapon from one fixed fallback point. Check launch positions in a client.
- Two model families that embed a skeleton with the same name but different bones break reloads. Rename one with `set-skeleton-name` (see [arma-config-patching](arma-config-patching.md)).

## Signing

Arma checks a `.bisign` against three SHA-1 hashes. DSSignFile computes them from the PBO as stored:

- **hash1** is the 20-byte checksum stored after the data (one zero byte, then 20 bytes). It is not recomputed.
- **hash2** is `sha1(hash1 + names + prefix)`. `names` is the SHA-1 of the names of all non-empty entries, ASCII-lowercased, `/` changed to `\`, sorted by bytes, duplicates removed. `prefix` is the `prefix` property with a trailing `\` added when missing, or nothing.
- **hash3** is `sha1(files + names + prefix)`. `files` is the SHA-1 of the stored (still compressed) bytes of each signed file, in PBO order, or of `gnihton` (V3) or `nothing` (V2) when no file is signed. A file is signed when the lowercased extension of its last path segment is in the version's list.

HEMTT 1.23.1 recomputes the hashes from sorted, decompressed data, so it matches DSSignFile only for sorted, uncompressed PBOs such as HEMTT output. On third-party PBOs it gives different signatures, and on obfuscated names it fails with `Unexpected data after PBO checksum`. `uksf-sign` implements the DSSignFile rules itself and is tested against DSSignFile output (`sign/tests/fixtures`). A model of the rules matched 1,250 of 1,251 production signatures. It refuses a PBO whose signed files have duplicate names.

HEMTT 1.23.1 `BIPublicKey::verify` checks a signature with the key embedded in the `.bisign` and compares only the authority name. A signature from any key with the same authority passes. Compare modulus, exponent, and length with the trusted `.bikey` before you call `verify`. `uksf-sign verify` does this.

## Superseded pages

This page replaces: pbo-obfuscation-cyrillic-mangle, arma-odol-structural-editing, and the signing gotchas dssignfile-pbo-hashing-rules and hemtt-verify-trusts-embedded-key.
