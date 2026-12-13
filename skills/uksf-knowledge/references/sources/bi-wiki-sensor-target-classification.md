---
title: "BI Wiki — sensor target classification"
summary: "Active radar can detect a target while its relationship stays unknown. confirmSensorTarget marks an entity hostile for one side and makes it red on the sensor display."
---
# BI Wiki — sensor target classification

The BI Wiki defines sensor target relationships separately from detection. `getSensorTargets` can return a target detected by active radar with relationship `"unknown"`. `confirmSensorTarget` marks an entity as confirmed hostile for one side. The sensor display then highlights that entity red. `reportRemoteTarget` shares a target through the side centre, but it does not itself confirm the target as hostile.

https://community.bistudio.com/wiki/getSensorTargets
https://community.bistudio.com/wiki/confirmSensorTarget
https://community.bistudio.com/wiki/reportRemoteTarget
https://community.bistudio.com/wiki/setVehicleReceiveRemoteTargets
