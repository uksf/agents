---
title: "Arma 3 proximityExplosionDistance does nothing"
summary: "CfgAmmo proximityExplosionDistance is an engine artifact that never honors. Missile detonation comes from direct contact, fuseDistance arming + impact, or scripted triggerAmmo via custom prox-fuze."
---

# Arma 3 proximityExplosionDistance does nothing

The `CfgAmmo >> proximityExplosionDistance` field is present on missile base classes (e.g. `ammo_Missile_LongRangeAABase` ships with `proximityExplosionDistance = 40`) but the engine **does not act on it** for missile detonation. Setting, raising, or removing the field has no observable effect on whether or when a missile self-detonates near a target.

## What actually triggers missile detonation

1. **Direct geometric contact** — missile mesh intersects target geometry. This is what most "near miss" hits actually are: the per-frame physics step interpolates collision and detonates on contact, even when the script-level distance sample shows the missile several metres away.
2. **`fuseDistance`** — arms the warhead after the missile has flown that distance from the launcher. Arming-only, not a detonation trigger by itself.
3. **`timeToLive`** — self-destruct at end of life.
4. **Scripted `triggerAmmo`** — the only reliable proximity-fuze path. Required for non-contact detonations within a configurable radius.

## Validation

Tested in Arma 3 v2.20 with a custom missile class set to `proximityExplosionDistance = 5/40/100`. No change in detonation behaviour against an airborne target — every detonation correlated with closest-approach distance under ~5m (direct contact, regardless of the field value).

## Practical implication

For BVR/MR/SR AAM mods that need a working proximity fuze, **do not rely on `proximityExplosionDistance`**. Either:
- Bake a custom prox-fuze function into ACE missileguidance's per-frame handler (see `ace-missileguidance-prox-fuze-pattern.md`)
- Or accept that "hits" are direct contact only and tune the missile maneuverability/seeker so it physically intersects the target

## Common confusion

Mod authors often add `proximityExplosionDistance = N` to a missile class and observe that "hits" happen at near-miss distances, then attribute that to the field working. The hits are direct contact via geometric intersection — the script-level minDist sampling is too coarse (typically 0.05s PFH) to catch the actual contact moment when relative velocity is 1500+ m/s.
