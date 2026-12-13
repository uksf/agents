---
title: "SQF `deleteAt -1` is a safe no-op"
summary: "Single-index `_arr deleteAt -1` is a no-op that returns Nothing — no error, no mutation. Makes `deleteAt (find X)` safe without a -1 guard. Multi-index syntax (Arma 2.18+) treats -1 differently."
---

# SQF `deleteAt -1` is a safe no-op

**Claim**: `_array deleteAt -1` (single-index form) is a **safe no-op**. It returns `Nothing`, does not modify the array, and does not raise an error. This makes the common `_array deleteAt (_array find _value)` pattern safe without adding a guard against "not found" (which returns -1).

**Source**: BI wiki `deleteAt`: *"if the index is a negative Number, no error will appear, making it ideal for using with find or findIf."*

**Implication**:
```sqf
// SAFE — no guard needed
_array deleteAt (_array find _value);
_array deleteAt (_array findIf {...});

// REDUNDANT — do not add -1 guards
private _idx = _array find _value;
if (_idx != -1) then { _array deleteAt _idx; };
```

**Exception — multi-index form (Arma 2.18+)**:
`_array deleteAt [-1, 0]` (syntax 3) treats `-1` as **"last element"** — different semantics. Only the single-index form is the safe no-op.

**Why it matters**:
- Cleaner SQF, no noise guards.
- Prevents the common mistake of forgetting the guard when refactoring find-then-delete into a single expression.

**Pitfalls**:
- Don't confuse with multi-index form.
- Works for `deleteAt` only — other array-mutation commands do NOT share this semantics.
