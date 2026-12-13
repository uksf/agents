---
title: "BI Wiki — drawIcon3D"
summary: "Arma `drawIcon3D` renders world-space text or icons each frame, normally from a `Draw3D` mission event handler using visual object position."
---
# BI Wiki — drawIcon3D

`drawIcon3D` draws a world-space icon and text label. The caller must invoke it every frame, normally from a `Draw3D` mission event handler.

## Relevant use

- Use an empty or suitable texture with label text to show a short NPC emote above an object.
- Supply a visual render-time object position converted to `PositionAGL`, such as `ASLToAGL getPosASLVisual object`.
- Keep state outside the event-handler code block because SQF callbacks do not capture lexical scope. Store active emotes in a component global map.
- Remove expired entries from the map so the per-frame handler stays bounded.

## Limits

HUD visibility affects 3D icons. Keep spoken dialogue as the primary signal; floating text emotes are a fallback for body language that Arma animations cannot represent.
