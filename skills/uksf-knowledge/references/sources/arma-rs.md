---
title: "arma-rs — Rust framework for Arma 3 extensions"
summary: "Rust crate abstracting Arma 3's C FFI extension protocol."
---

# arma-rs — Rust Arma 3 extension framework

arma-rs is a Rust crate that wraps the raw C FFI extension API of Arma 3 in macros and traits. It handles serialisation, command routing, callbacks, and state. The UKSF modpack Rust extension in `extension/` uses it.

**Origin**: github.com/BrettMayson/arma-rs. Author: Brett Mayson (also ACE3 maintainer). Active Discord community.

**Key claims**:

### Architecture
- **`#[arma]` macro**: attribute macro that wires extension initialisation + command registration.
- **Command groups**: arbitrary nesting, invoked from SQF as `"group:command"`.
- **Callbacks**: extensions fire async callbacks back into Arma via the `Context` parameter — enables timer-based results, progress updates.
- **Persistent state**: type-indexed state at extension-level OR group-level. Survives across calls.
- **CallContext** (Arma v2.11+): caller identity, mission, server info accessible per-call.
- **Custom types**: `FromArma` / `IntoArma` traits (derive or manual) for SQF-value marshalling.

### Version support
- Arma extension API v2.11+ — CallContext support.
- v2.18+ — optimised context requests.

### Build
- Standard Rust `cdylib` crate-type → `.dll` on Windows (Arma extension convention).
- HEMTT packages the built DLL automatically.

**Relevance**:
- Basis for UKSF modpack's `extension/` directory (`uksf_x64.dll`). Handles HTTP bridge between game and UKSF API.
- Cross-reference with hemtt.md — HEMTT knows to package Rust-built DLLs.

**Pitfalls / caveats**:
- **Minimum Rust version not explicitly documented** — treat MSRV as "recent stable" until confirmed.
- **License not extracted from README landing** — repo metadata needed.
- Arma extension API is thread-unsafe on the game side; callbacks must serialise data carefully.
- Extension DLLs must be x64-matched to Arma 3 64-bit (`_x64.dll` naming convention).
