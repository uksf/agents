---
name: sqf-command-lookup
description: Use when working on Arma 3 SQF code — proactively looks up commands and BIS functions on the BI wiki through a local cache (`scripts/sqf-wiki.mjs get <name>`), and ACE, CBA, or ACRE functions in their upstream source, to verify syntax, parameters, locality, and behaviour. Also use when investigating SQF bugs to confirm correct command usage, and when a fetch of community.bistudio.com returns 403 or "Just a moment...".
---

# SQF Command Lookup

Use the BI wiki to verify SQF command syntax, parameters, return type, locality, and behaviour. For an ACE, CBA, or ACRE function, read the upstream source. Use the `<sources>` checkout from the local-setup values (`uksf-setup` skill) when it is set, and use the directory names present there. When no checkout is set, read the upstream GitHub repository.

## When to look up

- You are uncertain about a command.
- You investigate a bug that uses a command.
- Locality can affect multiplayer behaviour.

Skip a command that you already verified in this session.

## Procedure

1. Run `node <skill-dir>/scripts/sqf-wiki.mjs get <name>...` with the case-sensitive name, such as `setPos`, `remoteExec`, or `BIS_fnc_spawn`. Put every name in one call. It prints syntax, parameters, return value, locality, multiplayer notes, and the first example from a local cache. When the cache is older than 7 days, it refetches the requested pages and asks you to run `sync` detached. An unknown name is fetched live and cached. Each wiki call takes about 40 seconds.
2. If the output says `no full sync on this machine yet`, start `node <skill-dir>/scripts/sqf-wiki.mjs sync --full` detached once. It takes about an hour. `get` works while it runs.
3. If the script exits 3, it needs a Cloudflare clearance cookie. Open `https://community.bistudio.com/wiki/setPos` in a browser that your agent controls and has a remote debugging port. If the page shows "Just a moment..." for more than a minute, restart the browser with a visible window and ask the user to complete the check. Then run the script again.
4. If the script prints `no wiki page <name>`, check the close matches it lists. Only if none fits, open the wiki page in the browser and read it there.
5. Keep qualification notes that change behaviour. Summarise the result for the user.
