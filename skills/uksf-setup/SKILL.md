---
name: uksf-setup
description: "Use before any UKSF skill step that names a path placeholder such as <repos>, <arma>, <modset>, <cache>, <sources>, <server-profiles>, <jwt-minter>, or <scratch>. Defines each placeholder and says where its value comes from. Also use when you set up an agent for UKSF work for the first time."
---

# UKSF local setup values

The shared UKSF skills never name a path on one person's machine. They name a placeholder. You resolve each placeholder from the local-setup values.

## Find the values

1. Look for a private skill named `uksf-maintainer`. If it exists, read it. It holds a maintainer's values and procedures.
2. Otherwise, look in the user's own agent instructions for a section named `UKSF local setup`. That is the user-level `CLAUDE.md` or `AGENTS.md` in the home configuration of Claude Code or pi, never a file tracked in a UKSF repo.
3. If a value is in neither place, ask the user for it once. Suggest that the user adds it to that section so the next session has it.

Never guess a value, and never search a whole disk for one.

## Placeholders

| Placeholder | Meaning | Example |
|---|---|---|
| `<repos>` | Folder that holds the UKSF repo checkouts: `modpack`, `uksf_air`, `ace`, `acre2` | `/path/to/uksf` |
| `<arma>` | Arma 3 install folder | `<steam library>/steamapps/common/Arma 3` |
| `<modset>` | Folder that holds the synced UKSF Dev modset (`@CBA_A3`, `@uksf_ace`, and the rest) | `<arma>/uksf-dev` |
| `<cache>` | Folder that holds the config cache exports (`arma-config-cache` skill) | `<arma>/@cache` |
| `<sources>` | Optional checkout of upstream ACE, CBA, and ACRE sources | `/path/to/upstream` |
| `<server-profiles>` | The `SERVER_PATH_PROFILES` folder of the API that runs dev-run servers | `/path/to/Servers/Profiles` |
| `<jwt-minter>` | Command that writes an admin JWT signed with that API's key | `node /path/to/mint-jwt.js` |
| `<scratch>` | Folder for temporary files, probes, and drafts | `/path/to/scratch` |

## Template for agent instructions

Copy this into your user-level agent instructions, not into a UKSF repo, and fill in your values. Delete a line you do not use.

```markdown
## UKSF local setup
- <repos>: 
- <arma>: 
- <modset>: 
- <cache>: 
- <sources>: 
- <server-profiles>: 
- <jwt-minter>: 
- <scratch>: 
```
