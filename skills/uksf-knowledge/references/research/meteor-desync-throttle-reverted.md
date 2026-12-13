---
title: "Meteor guidance PFH desync-throttle experiment (reverted)"
summary: "Throttling ACE's Meteor guidance PFH to 10-20Hz did not measurably worsen head-on CPA in testing; hypothesis reverted, no code shipped."
---

# Meteor guidance PFH desync-throttle experiment (reverted)

Negative result from the same harness as [meteor-config-tuning-head-on](../concepts/meteor-config-tuning-head-on.md), run before the ZEM→APN nav-law upgrade superseded the question.

## Hypothesis

ACE's guidance PFH might run at a throttled effective rate under server desync, and that might degrade CPA.

## Method

Throttled the ACE guidance PFH to run effectively at 10-20 Hz (vs 60 Hz baseline) via an `if (skipCount < throttle) exitWith` hack on `fnc_guidancePFH.sqf`. Re-ran 5/10 km Meteor head-on, 3 iter per throttle (1, 3, 6).

## Result

| Range | Throttle 1 | Throttle 3 | Throttle 6 |
|---|---|---|---|
| 5 km | mean cpa 3.9 m | 5.8 m | **2.4 m** |
| 10 km | 9.9 m | 4.0 m | 6.5 m |

**Slower tick does NOT measurably worsen CPA on a straight-line head-on target.** Sometimes it improves it — at 60 Hz, ZEM with `navigationGain = 3` micro-hunts on near-zero LOS rate (each tick over-corrects); slower tick has fewer hunt cycles → straighter flight.

## Implication

Misses are **not (mostly) the ACE guidance code failing under desync**. Two more likely candidates:

1. **Damage cliff under CPA variance.** Even at 60 Hz we get cpa 1.5 m → dmg 0.55 (not a kill). 10 km mean cpa ~4 m + frag falloff = "scratched, kept flying", which reads as a miss.
2. **Maneuvering target × desync — untested in this rig.** Straight target on rails is best-case; player jinking + slow tick probably amplifies. Future test should add target bank/roll cycle.

ACE PFH throttle hack was reverted after the test; **no code shipped to ACE**. The maneuvering-target × desync question was answered instead by the ZEM→APN nav-law upgrade (see the main tuning page), which measured jink performance directly and made the throttle experiment moot.
