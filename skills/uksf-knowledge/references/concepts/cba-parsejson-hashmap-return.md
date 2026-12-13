---
title: "`CBA_fnc_parseJSON` mode 2 returns native HashMap"
summary: "`CBA_fnc_parseJSON` with mode 2 returns Arma's native HashMap, not a Location/Namespace. Use `getOrDefault` / `keys`, NOT `getVariable` / `CBA_fnc_allVariables`."
---

# `CBA_fnc_parseJSON` mode 2 returns native HashMap

**Claim**: `CBA_fnc_parseJSON` has multiple modes. **Mode 2** returns Arma's **native HashMap** type, introduced in Arma 3 v2.02+. This is different from modes that return a Location or Namespace.

**Correct API for mode 2 results**:
```sqf
private _map = [_jsonString, 2] call CBA_fnc_parseJSON;

// ✅ Use native HashMap commands
private _value = _map getOrDefault ["someKey", -1];
private _allKeys = keys _map;
_map set ["newKey", 42];

// ❌ WRONG — these are for Location/Namespace, not HashMap
_map getVariable "someKey";          // fails
_map call CBA_fnc_allVariables;      // fails
```

**Why**:
- Mode 0 (pre-hashmap days) used Location/Namespace to simulate key/value storage.
- Mode 2 uses the engine-native HashMap type that BI added post-CBA-era.
- Same function name, different return types, different APIs. Easy to mix up.

**Cross-reference**:
- Native HashMap iteration order is nondeterministic — see hashmap-iteration-nondeterminism. If you iterate `keys _map`, do not assume any particular order.

**Pitfalls**:
- Error message is cryptic when you call `getVariable` on a HashMap.
- Mode 0 vs Mode 2 confusion is common because CBA evolved across Arma engine upgrades.
- Always pass an explicit mode argument — don't rely on defaults.
