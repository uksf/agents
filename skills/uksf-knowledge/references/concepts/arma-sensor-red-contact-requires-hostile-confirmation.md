---
title: "Arma sensor red contact requires hostile confirmation"
summary: "Active radar can detect an unknown contact without making it red. The sensor display needs hostile confirmation; datalink reporting shares contacts but does not confirm allegiance."
---
# Arma sensor red contact requires hostile confirmation

Active radar detection does not guarantee hostile classification. A sensor contact can be detected by `activeradar` while `getSensorTargets` reports its relationship as `"unknown"`. The sensor display uses red for a confirmed hostile target, not for every detected vehicle on an enemy faction. Friendly contacts can appear green because own-side identity and datalink data establish their relationship.

Use `target confirmSensorTarget [observerSide, true]` when a script has authoritative evidence that the target is hostile. `setVehicleReportRemoteTargets true` and `reportRemoteTarget` distribute contacts. They do not replace hostile confirmation.

The UKSF Reaper properties removed in commit `d2c862a` (`radarTarget`, `visualTarget`, `nvTarget`, and `irTarget`) described how sensors detect the Reaper as a target. They did not control how the Reaper classifies other contacts.

Source: [BI Wiki — sensor target classification](../sources/bi-wiki-sensor-target-classification.md)
