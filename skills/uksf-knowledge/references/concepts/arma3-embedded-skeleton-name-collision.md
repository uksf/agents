---
title: "Arma 3 embedded skeleton name collision breaks weapon reloads"
summary: "Two mods' ODOL models with the same embedded skeleton name but different bone counts: Arma keeps the first loaded; the other family's weapons never finish reloading. Rename one skeleton."
---
When two weapon models embed a skeleton with the same name but a different bone set, Arma 3 registers only the first one it loads. Every model loaded later with that name uses the wrong skeleton, and its reload never completes: ammo stays at 0 and the weapon state never cycles. The RPT shows `Embedded skeleton <name> in '<first.p3d>' has different [ bones count ] in different p3d files. Skeleton/model '<second.p3d>' will probably not work correctly.`

Which family breaks depends on load order in the session, so the bug looks intermittent. Test both orders.

## Known case (verified 2026-10-11)
CUP M249 models (`cup_weapons_m249.pbo`) and the 3CB L110 models (`uk3cb_baf_weapons_L110.pbo`, 5 models) both embed `M249skel`. With CUP loaded first, all 3CB L110 variants failed to reload; with 3CB first, `CUP_lmg_L110A1` and `CUP_lmg_m249_pip4` failed. Renaming the 3CB skeleton to `L110skel` gave zero skeleton warnings and normal ~10 s reloads for nine M249 and L110 variants in both orders.

## Fix
Rename the skeleton in the ODOL of one family. The skeleton name is the first asciiz string of the ODOL skeleton block, and the model.cfg is not in the PBO, so a same-length rename changes only those bytes. For a Workshop-managed PBO, ship it as a `uksf-patcher` manifest with the `set-skeleton-name` op (uksf-patcher commit `dd0d23e`, modpack manifest `patches/uk3cb_baf_weapons_L110.pbo.json`, commit `3f2aa964` on `rpt-pass4`).

Related: UKSF patcher manifests live in the modpack.
