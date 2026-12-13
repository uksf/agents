---
title: "Moving AI between server and headless client breaks server-driven vehicle mounting"
summary: "Server-run moveInCargo, unassignVehicle, doGetOut do nothing on HC-owned AI. setGroupOwner pushes seated units out; a dismounted group moved to an HC reboards its old vehicle. Keep transport groups blacklisted on the server."
---

# Moving AI between server and headless client breaks server-driven vehicle mounting

A script that seats and unseats AI from the server fails once ACE (`ace_headless`) moves those groups to a headless client (HC). Measured on an isolated dedicated server with a real HC, 27 October 2026.

## Observed behaviour

- `moveInCargo`, `unassignVehicle`, `doGetOut`, `action ["GetOut"]`, `forceSpeed`, `land`, and `flyInHeight` are local-argument commands. Run on the server against HC-owned units, they do nothing. Active pickups mounted 0 of N units in 4 of 4 trials.
- `setGroupOwner 2` changes `groupOwner` first. Unit locality follows later. A unit seated while its locality changes is pushed out of the vehicle. A mount made as soon as every unit reported `local` still mounted 1 of 2 units in 2 trials. A 3 s wait after all units are local removed this in 3 of 3 trials.
- A passenger group detached on the server and then moved to the HC by an ACE rebalance boarded its old carrier again on the HC (6 of 7 and 1 of 1 units). `leaveVehicle` on the server before the move did not prevent it. A deactivation guard that rejects "units in a vehicle with foreign crew" then retries forever. This matched 23,000 deactivation attempts for one pair in a 2-hour soak.
- `moveOut` is global-argument and does work from the server.

## What works

Keep every group that takes part in transport on the server for the rest of its life. Set the ACE group variable `acex_headless_blacklist` to true. ACE's `fnc_transferGroups` skips a blacklisted group, unit, or vehicle. If such a group is already on the HC, move it with `setGroupOwner 2` and wait until every unit is local plus a settle time before you seat anyone. Do not release the blacklist after the group leaves the vehicle.

Remote-executing each command to the owner does not work well. Ownership can change while the command is in flight, and the command is lost. An asynchronous mount also races with detach and with seat reservations for other groups.
