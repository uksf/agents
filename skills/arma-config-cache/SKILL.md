---
name: arma-config-cache
description: "Use when looking up Arma 3 / UKSF modpack class definitions, base class inheritance, CfgPatches owners, which addon or PBO defines a class or string, CBA setting values, or any static config not requiring live game state. Use before any grep or Select-String over mod PBOs. Covers the @cache directory (config dump, CBA settings, CBA settings reference), finding the latest version, and query recipes. Prefer over arma-dev-test-server for static lookups. The local cache does not update itself: get the newest export from the UKSF website before a lookup."
---

# Arma config cache

The UKSF API generates three artifacts for each non-draft modpack release, by booting a synthetic Arma server under that modpack's PBO set. They are the authoritative source for *static* config questions: class definitions, inheritance, attribute values, CfgPatches ownership, and CBA settings.

This skill is for **lookups only**. For *editing* `.cpp`/`.hpp` files, use `arma-config-syntax`. Cache discovers what is there; syntax writes the override.

## When to use

- "What does class X inherit from?" → print class X's block (parents and properties) with this recipe, `f` being the config dump path:

  ```bash
  awk -v c='AH64_Apache' 'BEGIN{c=tolower(c)} !p && tolower($0) ~ "^[ \t]*class[ \t]+" c "[ \t]*([:{]|$)" {p=1; d=0; n++} p{print FNR": "$0; d+=gsub(/\{/,"{")-gsub(/\}/,"}"); if(d<=0 && /[{}]/) p=0} END{if(!n) print "no class " c " in " FILENAME; exit !n}' "$f"
  ```

  It ignores case and indentation, prints every definition with line numbers, and says "no class ..." and exits 1 when nothing matched. Do not chain `grep -n` into `sed`.
- "What value does class X have for property Y, inherited values included?", or a survey across many classes and nested classes such as turrets → run `scripts/config-resolve.mjs` as `references/query-recipes.md` shows. Do not write your own resolver.
- "What addon owns class X?" → grep `units[]` in `config_<v>.cpp`, walk back to enclosing `CfgPatches` class
- "Which mod or PBO defines X?" (a class, a cloudlet, a shader, an overlay string) → grep `config_<v>.cpp` at the local path under "File location" first. Never search a PBO directory (`@mod/addons`, a modpack build folder, an Arma install) recursively in the foreground, local or over ssh: thousands of PBOs block the call until the tool timeout. If the dump cannot answer, write the scan as a script file with its own timeout , run it in the background with output to a file, and read its output file.
- "What is CBA setting X set to?" → grep `cba_settings_<v>.sqf`
- "What CBA settings exist / what are their default values / types?" → query `cba_settings_reference_<v>.json`
- Inheritance chains, base-class lookups, config-property reads
- Checking whether a class exists in the released modpack
- Auditing class duplication across mods

## When NOT to use

- Anything depending on **runtime** state — variables, hashmap contents, function returns at runtime, mission state. Use `arma-dev-test-server` skill instead.
- Anything depending on **uncommitted local changes** — cache reflects the last released modpack only.
- Engine-internal behaviour not exposed in config.

## File location

All three files live alongside each other in `<cache>`, a local-setup value from the `uksf-setup` skill:

```
<cache>/config_<modpack-version>.cpp
<cache>/cba_settings_<modpack-version>.sqf
<cache>/cba_settings_reference_<modpack-version>.json
```

e.g. `config_5.23.10.cpp`, `cba_settings_5.23.10.sqf`, `cba_settings_reference_5.23.10.json`. The API exports the files after each release. You get them from the UKSF website.

## Refresh the local cache before a lookup

The local cache does not update itself. A release exports new files on the server only. Before you trust a lookup, make sure the local copy matches the newest export.

1. Find the newest published release on the website, **Modpack > Releases**. A local modpack checkout can be ahead of the newest release, so its version is not proof of what was published.
2. Check that the file the lookup needs exists for that version. Each file is separate, so a current config file does not prove the CBA files are current:
   ```bash
   ls "<cache>/" | grep -F '<version>'
   ```
3. If the file you need is missing for that version, ask the user to download it from the website: **Modpack > Releases**, select the release, then the **Data Export** menu (**Config**, **CBA Settings**, **Settings Reference**). The menu shows only to website admins. A user who does not see it asks an admin for the files. The config file is about 145 MB.
4. Save the files in `<cache>` with the names above. A file that the user did not download is missing, not empty: do not look it up.

When an admin cannot download a file for a published release, the website does not say why. The export can still be running, can have failed, or can have never run, and a list that failed to load looks the same. The admin can run "Trigger Data Export" in the admin tools, wait, and check the release again. Until the file exists, say that the lookup cannot be made from the cache. Do not use an older version's file without saying so. The cache shows released config only. For a change that is not released yet, read the source or use `arma-dev-test-server`.

## Finding the latest version

1. **Website:** the newest release on **Modpack > Releases**. This is the version the cache must match.
2. **Local modpack source:** `<repos>/modpack/addons/main/script_version.hpp` holds the `MAJOR.MINOR.PATCHLVL` defines of the checkout, for example `5.23.10`. It can be ahead of the release.

Listing on disk:

```bash
ls "<cache>/" | grep -E '^(config|cba_settings|cba_settings_reference)_[0-9]'
```

## Related skills

- `arma-config-syntax` — for *editing* `.cpp`/`.hpp` files (syntax, macros, HEMTT lint).
- `arma-dev-test-server` — for runtime/SQF behavioural questions.
- `sqf-command-lookup` — for BI wiki SQF command reference (engine commands, not modpack config).

## Further reference

- `references/cache-file-formats.md` — the exact format and query patterns for each of the three cache files, plus the legacy `AllInOne<NNN>.cpp` naming convention. Load it once you know which file you need.
- `references/query-recipes.md` — the `config-resolve.mjs` resolver for inherited and nested-class values, plus copy-ready grep recipes for inheritance walks and addon-ownership lookups. Load it when a one-off grep from "When to use" is not enough.
