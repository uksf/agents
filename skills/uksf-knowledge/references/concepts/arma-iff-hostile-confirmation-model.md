---
title: "Arma IFF hostile confirmation model"
summary: "Use automatic IFF for positive friendly identification. Keep non-responders unknown, then confirm only an attributable locker or weapon source as hostile."
---
# Arma IFF hostile confirmation model

A realistic Arma sensor model must separate friendly identification from hostile intent. Automatic IFF should make a valid same-side responder friendly. A failed or absent reply should remain unknown. It should not reveal the engine-side value as enemy.

Confirm one contact as hostile when it performs an attributable hostile act, such as maintaining a fire-control lock or launching a weapon at the observer. In Arma, `getSensorThreats` exposes `"locked"`, `"marked"`, and `"missile"` threats. `confirmSensorTarget` can then make that specific source red for the observer side. This preserves unknown contacts and avoids perfect BVR side revelation.

Sources: Mode 5 IFF automatic challenge and response and [BI Wiki sensor target classification](../sources/bi-wiki-sensor-target-classification.md).
