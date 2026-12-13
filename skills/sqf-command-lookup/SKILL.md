---
name: sqf-command-lookup
description: Use when working on Arma 3 SQF code — proactively looks up commands on the BI wiki, and ACE, CBA, or ACRE functions in their upstream source, to verify syntax, parameters, locality, and behaviour. Also use when investigating SQF bugs to confirm correct command usage.
---

# SQF Command Lookup

Use the BI wiki to verify SQF command syntax, parameters, return type, locality, and behaviour. For an ACE, CBA, or ACRE function, read the upstream source. Use the `<sources>` checkout from the local-setup values (`uksf-setup` skill) when it is set, and use the directory names present there. When no checkout is set, read the upstream GitHub repository.

## When to look up

- You are uncertain about a command.
- You investigate a bug that uses a command.
- Locality can affect multiplayer behaviour.

Skip a command that you already verified in this session.

## Procedure

1. Open the wiki page in a real browser that your agent controls. A plain HTTP fetch of the BI wiki gets HTTP 403.
2. Use the case-sensitive camelCase command name in the wiki URL, such as `https://community.bistudio.com/wiki/setPos`, `forEach`, or `remoteExec`.
3. If the page shows "Just a moment...", wait up to a minute for the Cloudflare check to clear. If it loops, restart the browser with a visible window and ask the user to complete the check.
4. Extract the syntax, parameters, return type, description, and argument/effect locality. Keep qualification notes that change behaviour.
5. Summarise the result. Do not print the full accessibility tree.
