---
title: "SignalR JSON casing silent mismatch"
summary: "ASP.NET controllers default to camelCase (Web defaults). SignalR `AddJsonProtocol` defaults to null = PascalCase. Mismatch produces silent push failures — frontend sees `undefined`, no error."
---

# SignalR JSON casing silent mismatch

**Claim**: ASP.NET Core controllers and SignalR use **different JSON naming-policy defaults**. Controllers inherit `JsonSerializerDefaults.Web` → **camelCase**. SignalR's `AddJsonProtocol` defaults to **null** → **PascalCase**. If you don't configure SignalR explicitly, HTTP responses and SignalR pushes use different casing — **and the mismatch produces no error**.

**Failure mode**:
1. Frontend loads initial data over HTTP → works (camelCase matches TypeScript interfaces).
2. SignalR pushes updates → silently fail. TS code reads `update.server` but wire payload has `Server`. Result: `undefined`, no-op, stale UI.
3. No exception, no warning in either client or server logs.

**Fix**:
```csharp
services.AddSignalR().AddJsonProtocol(options => {
    options.PayloadSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    // + same enum converters / other options as the controller config
});
```

**Discovered**: UKSF.Api 2026-04-05 (`api/UKSF.Api.Core/ApiSharedExtensions.cs`). Symptom: server cards showed `players: 0` with players online. Initial HTTP load was right; every SignalR delta silently dropped.

**Why it's sneaky**:
- Failures are **silent** — no serialization error, no client-side exception.
- Two parallel JSON config blocks are easy to forget about separately.
- Debugging instinct is "logic bug" but it's a wire-format mismatch.

**Debugging checklist**:
1. Check wire payload casing in browser dev tools (Network → WS frames).
2. If `update.Server` instead of `update.server` → casing mismatch, not logic bug.
3. Grep codebase for other parallel serializer configs: MassTransit, background workers, file IO. Each has its own JSON options.

**Where used / cross-project generalisation**:
- UKSF.Api.Core hub config
- Same trap exists in **any .NET + SignalR project** where controllers use web defaults. Not UKSF-specific.
- Analogous traps: MassTransit message serialization, background-service JSON options, File-IO JSON round-trip with different options.
