---
title: "UKSF web code review criteria"
summary: "Review criteria for UKSF Angular changes: subscription leaks, modern standalone Angular, DestroyableComponent and first() patterns, HTTP in services only, permission guards, SCSS variables, Vitest mocking, and ng build as the template gate."
---
# UKSF web code review criteria

Review Angular and TypeScript changes to the UKSF web app against these criteria on top of the universal review dimensions.

### Angular correctness *(sharpens: logic, robustness)*
- Subscription leaks — ongoing observables without `takeUntil` or `first()`
- Null/undefined template access — missing safe navigation or `@if` guards
- Stale closures / async timing races on unsubscribed observables
- Type mismatches — `any` casts hiding real type errors
- EventEmitter misuse in services (use `Subject` instead); missing error handling in `subscribe`

### Modern Angular
- Use latest framework features for the version in use
- Standalone components (no NgModules for features); `inject()` over constructor injection
- `@if`/`@for`/`@switch` control flow (not `*ngIf`/`*ngFor`); typed reactive forms (`FormBuilder`)
- Functional HTTP interceptors; lazy-loaded route arrays (not `loadChildren` with modules)

### Component Patterns
- `DestroyableComponent` base class for ongoing subscriptions
- `first()` for one-shot observables (HTTP, afterClosed) — no `destroy$` needed
- `takeUntil(this.destroy$)` for ongoing observables (route params, valueChanges, Subjects)
- Modal pattern: return data via `dialogRef.close(result)`, caller subscribes to `afterClosed()`
- `DebouncedCallback` utility instead of manual setTimeout; observer-object `subscribe` syntax (`{ next:, error: }`)

### HTTP & Services
- Extracted services handle all HTTP — components must NOT inject `HttpClient` directly
- Typed responses `httpClient.get<ResponseType>()`; dot access, not bracket access
- Services use `inject()` for `HttpClient`/`UrlService`; `providedIn: 'root'` for shared, feature-scoped otherwise

### Routing & Permissions
- `NgxPermissionsGuard` with proper permission levels; `loginRedirect` for unauthenticated redirects
- Lazy loading via `loadChildren` with route arrays
- Permission levels: UNLOGGED, UNCONFIRMED, MEMBER, RECRUITER, COMMAND, ADMIN

### Styling
- SCSS variables via `@use 'styles/variables' as v`; theme palette functions — never hardcode colours
- Shared form-field mixins for custom controls; `::ng-deep` only for third-party styling (no alternative)
- Spacing variables (`v.$spacing-4px`…`v.$spacing-40px`); layout breakpoints via `v.below(v.$layout-medium)`

### Testing *(sharpens: tests)*
- All external deps mocked — no real HTTP, SignalR, or browser APIs; no real WebSocket/postMessage
- Use `bun run test` (NOT `bun test`); `vi.useFakeTimers()` for setTimeout-dependent code
- Mock window/document/localStorage (unit tests run in Node.js); Vitest conventions (describe/it/expect, `vi.fn()`)
- `Account` is an interface, not a class — no `new Account()` or `instanceof`
- No `console.log` outside `LoggingService`

### The template compile is the authoritative gate
Vitest and `tsc --noEmit` never invoke the Angular template compiler. A binding to an input a component does not expose, an unknown element, and a wrong directive import all pass both and only surface when the app builds. Before calling a web task done, and before merge, run `ng build --configuration development`, or confirm the running dev server recompiles clean. Treat that clean recompile as the no-template-errors signal, not a green Vitest run.

## API and web boundary

For a change that spans the API and the web app, apply both the API and the web criteria. Compare each DTO, SignalR payload, and route field by field on both sides: names, types, nullability, and enum values.
