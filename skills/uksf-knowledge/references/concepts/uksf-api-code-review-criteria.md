---
title: "UKSF API code review criteria"
summary: "Review criteria for UKSF .NET API changes: async/LINQ/dispose correctness, modern C#, module DI and CQRS, MongoContext data access, typed SignalR hubs, endpoint auth, fully mocked tests, and field-by-field API/web contract checks."
---
# UKSF API code review criteria

Review .NET and C# changes to the UKSF API against these criteria on top of the universal review dimensions.

### C# correctness *(sharpens: logic, robustness)*
- async/await misuse — fire-and-forget without error handling, missing ConfigureAwait, deadlocks from `.Result`/`.Wait()`
- LINQ pitfalls — multiple enumeration of IEnumerable, deferred-execution surprises, null in aggregates
- Dispose/using — IDisposable not disposed, missing `using`
- Nullable reference type misuse; non-thread-safe collections under shared access

### Modern C#
- Use latest language features for the version in use
- Pattern matching (is, switch expressions, property patterns); collection expressions
- Primary constructors for simple DI classes; raw string literals; file-scoped namespaces
- Global usings where appropriate; target-typed `new`; required members and init-only properties

### Architecture & DI
- Service registration follows the module extension-method pattern (e.g. `AddModpack()`)
- No business logic in controllers or SignalR hubs — delegate to services/commands/queries
- CQRS: commands for writes, queries for reads; module boundaries respected (no cross-module direct references)
- Correct service lifetime (Singleton vs Scoped vs Transient); constructor injection, no service-locator
- `IScheduledAction` for recurring background tasks; MassTransit sagas for complex async workflows

### Data Access (MongoDB)
- Use `MongoContext<T>` or `CachedMongoContext<T>` — no direct MongoDB driver usage; models extend `MongoObject`
- Query efficiency — filter server-side, don't load whole collections; `CachedMongoContext` invalidates correctly
- No raw string collection/field names — use `nameof` or typed expressions; proper indexes on hot fields

### Real-Time (SignalR)
- Hub methods delegate to services — no business logic in hubs
- Proper group management (add/remove on connect/disconnect); disconnect cleanup (no leaks)
- Typed hub clients (`IModpackClient`, etc.); correct `IHubContext<THub, TClient>` injection in services

### Security *(sharpens: security)*
- Auth attributes on all controller endpoints (`[Authorize]`, permission policies)
- Input validation on all public API parameters; sanitize user-provided file paths/names
- No hardcoded secrets/connection strings/credentials; rate limiting on sensitive endpoints

### Testing *(sharpens: tests)*
- All external deps mocked — never connect to real services (no real MongoDB, Teamspeak, Discord, Steam, SMTP, process execution)
- Use EphemeralMongo for integration tests; FluentAssertions for readable assertions
- Meaningful assertions (not "no exception thrown"); test names describe scenario + outcome; mock isolation per test

## API and web boundary

For a change that spans the API and the web app, apply both the API and the web criteria. Compare each DTO, SignalR payload, and route field by field on both sides: names, types, nullability, and enum values.
