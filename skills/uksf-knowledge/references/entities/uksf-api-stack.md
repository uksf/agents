---
title: "UKSF API stack (.NET 10 + Angular 21)"
summary: "Modular monolith .NET 10 API + Angular 21 standalone frontend. MongoDB, SignalR hubs, MassTransit sagas, EphemeralMongo tests. Tests must mock ALL external services."
---

# UKSF API stack

**TL;DR**: UKSF's backend + frontend. Modular monolith .NET 10 API with MongoDB persistence, SignalR real-time hubs, MassTransit sagas for long-running workflows. Angular 21 standalone-component frontend. **Tests must mock every external service.**

## Solution structure (api/)

- **UKSF.Api** — ASP.NET Core entry point
- **UKSF.Api.Core** — shared infra (data contexts, auth, logging, base services)
- **UKSF.Api.Modpack** — modpack building + Steam Workshop mod processing
- **UKSF.Api.ArmaServer** — game server management
- **UKSF.Api.ArmaMissions** — mission file management
- **UKSF.Api.Launcher** — *incomplete/abandoned, ignore*
- **UKSF.Api.Integrations.*** — Discord, Teamspeak, Instagram
- **Tests/** — `.Tests` suffix mirror of source

## DI pattern

Each module self-registers via extension method:
- `ApiModpackExtensions.AddModpack()`
- `ApiArmaServerExtensions.AddArmaServer()`
- etc.

Composed in `UKSF.Api/Extensions/ServiceExtensions.cs`:
- `AddContexts()` — Mongo data access
- `AddEventHandlers()` — domain event subscribers
- `AddServices()` — business logic
- `AddCommands()` / `AddQueries()` — CQRS
- `AddActions()` — scheduled background tasks

## Data access

- **MongoContext<T>** — async CRUD over MongoDB
- **CachedMongoContext<T>** — in-memory cached variant for hot collections
- All domain models extend **`MongoObject`**
- Collections registered via DI

## Real-time

**SignalR** — see signalr-core:
- Core hubs: `AllHub`, `AccountHub`, `NotificationHub`
- Module hubs: `ServersHub`, `ModpackHub`
- Angular frontend connects via `SignalRService`

## Background processing

- **`IScheduledAction`** — recurring tasks (log pruning, server update checks, Teamspeak snapshots, Instagram token refresh)
- **MassTransit** — saga state machines for long-running workflows. See masstransit-saga-state-machine. `WorkshopModStateMachine` coordinates Steam Workshop mod download → verify → extract → register.

## Authentication

JWT + multiple schemes:
- JwtBearer (primary API auth)
- Steam OpenID
- Cookie-based sessions

Frontend uses `@auth0/angular-jwt`.

## Testing

- **xUnit + FluentAssertions + Moq**
- **EphemeralMongo** — throwaway MongoDB for integration tests (replaced Mongo2Go)
- `UKSF.Api.Tests.Common` shared utilities

## Test safety — CRITICAL

CI runs the tests on GitHub-hosted runners, then deploys. Tests must never reach a real external service such as TeamSpeak, Discord, a game server, or MongoDB.

**Must-mock list** (from CLAUDE.md):
- **Teamspeak**: `ITeamspeakService`, `ITeamspeakManagerService`, `ITeamspeakGroupService`, hub context. Never launch `ts3server.exe` / `ts3client_win64.exe`.
- **Discord**: `IDiscordClientService`, `IDiscordMessageService`, `DiscordSocketClient`. Never call `Connect()` / `LoginAsync()` / `StartAsync()`.
- **HTTP externals**: `ISteamApiService`, `IInstagramService`, `IGithubService`, `IGameServersService`. No real HTTP.
- **MongoDB**: EphemeralMongo only. Never connect to live Mongo.
- **Filesystem**: `IFileSystemService`, `IMissionService`, `IModpackService`, `ILauncherFileService`. Temp-path only.
- **Processes**: `IProcessUtilities`, `ISteamCmdService`, `IGitService`. Never `Process.Start` against real executables.
- **Email**: `ISmtpClientContext`. No real SMTP.
- **SignalR hubs**: `IHubContext<THub, TClient>` always mocked.
- **MassTransit**: `IPublishEndpoint`, `IBus` mocked; saga logic via MassTransit test harness.
- **Scheduled actions**: never execute — they trigger externals.

## Frontend (web/)

Angular 21 standalone components with Material Design + PrimeNG (org charts only):
- **No NgModules** (SharedModule kept for Storybook compatibility only)
- `inject()` function for DI, `@if`/`@for` control flow
- Feature-based folder layout under `src/app/features/<feature>/`
- **Bun** as package manager (`bun install`, `bun start`)
- `@angular/build:application` builder
- Functional HTTP interceptor
- Vitest for unit tests (`bun run test`, not `bun test`), Playwright for E2E
- **Layout system**: see [uksf-web-layout-system](../concepts/uksf-web-layout-system.md) — shell-owned padding, gap-based spacing, tab-nav pattern. Single source of truth for page structure.

## See also

- [arma3-modpack-stack](arma3-modpack-stack.md) — the Arma-side of UKSF that bridges into this API via `uksf_x64.dll` HTTP extension
- [signalr-json-casing-mismatch](../concepts/signalr-json-casing-mismatch.md) — silent SignalR push failure pattern (UKSF 2026-04-05 fix)
- [uksf-web-layout-system](../concepts/uksf-web-layout-system.md) — frontend layout/spacing architecture
