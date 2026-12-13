## File details

### `config_<v>.cpp` — flattened engine config (~125-130 MB)

The full `config.bin` from a server boot, written as plain SQF-style `cpp` text. Source of truth for class definitions and inheritance.

- Grep with the `Grep` tool (ripgrep under the hood).
- Always pass `path` parameter to limit ripgrep to the single file (don't grep the whole `@cache` dir — it includes legacy files and the JSON reference).
- For class blocks, use the recipe in SKILL.md "When to use". The dump keeps original mixed case and indentation.

### `cba_settings_<v>.sqf` — applied CBA settings (~50-60 KB)

The actual server-applied CBA settings file used by CBA at runtime. Source of truth for *what is configured*. Format:

```sqf
// <Category name>
force force <SETTING_NAME> = <value>;
force force <SETTING_NAME> = <value>;

// <Next category>
...
```

`force force` means the setting is server-locked (clients cannot override). Values are SQF literals: booleans (`true`/`false`), numbers, strings (`"..."`), arrays (`[...]`).

Common queries:

- "Is setting X enabled?" → `Grep pattern: ^force force <SETTING_NAME>\s*=` in this file
- "What's set under category Y?" → `Grep pattern: ^// <Category>` and read the block until the next `^//` heading
- Bulk-extract all settings into a dict (Python):
  ```python
  import re
  text = open("<cache>/cba_settings_5.23.10.sqf").read()
  settings = dict(re.findall(r'^force force (\w+) = (.+);', text, re.MULTILINE))
  ```

### `cba_settings_reference_<v>.json` — full CBA setting catalogue (~430 KB)

A JSON document with metadata for every CBA setting registered by the modpack at boot. Source of truth for *what could be configured + defaults + UI metadata*. Schema:

```json
{
  "modpackVersion": "5.23.10",
  "gameVersion": "220",
  "exportedAt": "2026-05-08T18:52:03Z",
  "settings": [
    {
      "setting": "ace_advanced_ballistics_enabled",
      "displayName": "Enabled",
      "category": "ACE Advanced Ballistics",
      "subCategory": "",
      "tooltip": "Enables advanced ballistics...",
      "settingType": "CHECKBOX",  // or LIST, SLIDER, COLOR, EDITBOX, TIME, ...
      "valueInfo": { ... },        // type-specific (slider min/max, list values)
      "defaultValue": false,
      "isGlobal": "globalForceable",  // or "client", "globalForced", ...
      "isForced": true,
      "priority": "server"
    },
    ...
  ]
}
```

Common queries:

- "What does setting X mean / what's its default?" → `jq '.settings[] | select(.setting == "X")'`
- "All settings in category Y":
  ```bash
  jq '.settings[] | select(.category == "ACE Medical") | .setting' \
    "<cache>/cba_settings_reference_5.23.10.json"
  ```
- "Compare default vs applied" (Python):
  ```python
  import json, re
  ref = json.load(open("<cache>/cba_settings_reference_5.23.10.json"))
  defaults = {s["setting"]: s["defaultValue"] for s in ref["settings"]}
  applied = dict(re.findall(r'^force force (\w+) = (.+);',
                            open("<cache>/cba_settings_5.23.10.sqf").read(),
                            re.MULTILINE))
  # diff: applied[k] != str-form of defaults[k]
  ```

## Legacy file convention

Older files in the same directory follow `AllInOne<NNN>.cpp` (e.g. `AllInOne220Full.cpp` for Arma engine v2.20). These were manually exported per Arma engine version and may include variants like `Full`, `New`, `_PreRkslWeapons`. Use only for **historical config deltas** — do not query them for current-state lookups.
