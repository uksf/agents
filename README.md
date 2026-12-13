# UKSF agents

Skills and verified knowledge for AI coding agents that work on UKSF code: the Arma 3 modpack and air mods, the UKSF API, and the UKSF web app. One copy serves both Claude Code and pi.

## Install

Claude Code:

```text
/plugin marketplace add uksf/agents
/plugin install uksf-agents@uksf
```

pi:

```bash
pi install git:github.com/uksf/agents
```

## Set your local paths

The skills never name a path on one person's machine. They use placeholders such as `<repos>` and `<arma>`. Copy the template in `skills/uksf-setup/SKILL.md` into your user-level `CLAUDE.md` or `AGENTS.md` (in your Claude Code or pi home configuration, not in a UKSF repo) and fill in your values. An agent asks you for a missing value once.

## What is here

| Skill | Use |
|---|---|
| `uksf-setup` | Defines the path placeholders and where their values come from |
| `uksf-knowledge` | Index of verified Arma, SQF, CBA, ACE, and config facts, and the review criteria for SQF, the API, and the web app |
| `arma-config-syntax` | Rules for editing Arma `.cpp` and `.hpp` config |
| `arma-config-cache` | Look up released modpack config, inheritance, and CBA settings from the config export |
| `arma-dev-test-server` | Run SQF on a synthetic server, or take screenshots with a real client, instead of asking someone to launch Arma |
| `sqf-command-lookup` | Check SQF commands on the BI wiki, and ACE, CBA, or ACRE functions in their source |
| `uksf-docs` | Write website docs in house style |

## Change the knowledge pages

`skills/uksf-knowledge` is an export from a maintainer's notes. A hand edit there is lost at the next export. To correct a page, open an issue or tell a maintainer.

## Check before you push

```bash
npm run check
```

It runs every skill selfcheck and `scripts/privacy-gate.mjs`. The gate fails on IP addresses, emails, remote shell commands, credentials, drive, home, and server paths, and privilege escalation. Names that are personal to one maintainer, such as host names, go in a private patterns file passed with `--patterns`. This repository is public: never commit a credential or a detail of one person's setup.
