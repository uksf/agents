#!/usr/bin/env python3
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
from delta import Doc, run, GREEN, CORAL, AMBER, BLUE, GREY

BG = "#1a1a1a"
FONT = '-apple-system, BlinkMacSystemFont, sans-serif'

LAUNCHERS = [
    ("Carl Gustav M4", 60, 15, 0.70, 1.05, CORAL, "AT recoilless",
     "The worst offender. A 60° half-angle fan, 15 m straight out the back."),
    ("Javelin", 60, 10, 0.70, 1.00, CORAL, "AT (top-attack)",
     "Modelled on hard-launch values: a wide 60° cone, 10 m. No soft-launch reduction in the config."),
    ("FIM-92 Stinger", 45, 15, 0.30, 1.00, AMBER, "AA MANPADS",
     "Reaches 15 m but at low damage. A hard knock rather than a kill, over a long fan."),
    ("NLAW", 30, 2, 0.60, 1.05, AMBER, "AT (soft-launch)",
     "Soft-launch: a tight 30° cone only 2 m deep. Punchy point-blank, harmless past a couple of metres."),
    ("AT4 CS AT", 30, 1, 0.20, 1.00, GREEN, "AT (confined-space)",
     "Confined-space design: 1 m, low damage. Safe to fire with friendlies close behind."),
    ("AT4 CS AP", 30, 1, 0.20, 1.00, GREEN, "AP (confined-space)",
     "Same confined-space profile as the AT4 CS AT: negligible backblast."),
]

PXM = 24


def _hdr(w, title, sub):
    return (f'<text x="{w/2}" y="30" text-anchor="middle" fill="#eee" font-size="17" font-weight="600">{title}</text>'
            f'<text x="{w/2}" y="51" text-anchor="middle" fill="#999" font-size="12">{sub}</text>')


def _cone_path(cx, cy, half, R):
    a = math.radians(half)
    lx, ly = cx - R * math.sin(a), cy + R * math.cos(a)
    rx, ry = cx + R * math.sin(a), cy + R * math.cos(a)
    return f'M {cx:.1f} {cy:.1f} L {lx:.1f} {ly:.1f} A {R:.1f} {R:.1f} 0 0 0 {rx:.1f} {ry:.1f} Z'


def _person(x, y, fill, s=1.0):
    return (f'<g transform="translate({x:.0f},{y:.0f}) scale({s})" fill="{fill}">'
            f'<circle cx="0" cy="-6" r="3.4"/>'
            f'<path d="M -4 6 Q 0 -3 4 6 Z"/></g>')


def cone_svg(name, half, rng, peak, offset, color, kind, note):
    W = 800
    cx, cy = W / 2, 140
    R = rng * PXM
    a = math.radians(half)
    H = int(cy + R + 86)
    gid = "g" + name.replace(" ", "").replace("-", "")
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="{FONT}">']
    s.append(f'<rect width="{W}" height="{H}" fill="{BG}"/>')
    s.append(f'<defs><radialGradient id="{gid}" cx="50%" cy="0%" r="70%">'
             f'<stop offset="0%" stop-color="{CORAL}" stop-opacity="{0.30 + 0.45*peak:.2f}"/>'
             f'<stop offset="60%" stop-color="{CORAL}" stop-opacity="0.05"/>'
             f'<stop offset="100%" stop-color="{CORAL}" stop-opacity="0"/></radialGradient></defs>')
    s.append(_hdr(W, f"{name} - backblast zone (top-down)",
                  f"{kind} · half-angle {half}° (a {2*half}° fan) · range {rng} m · peak {peak:g} damage"))
    for m in (list(range(5, rng + 1, 5)) or [rng]):
        rr = m * PXM
        s.append(f'<path d="M {cx-rr:.0f} {cy} A {rr} {rr} 0 0 0 {cx+rr:.0f} {cy}" fill="none" stroke="#3a3a3a" stroke-width="1"/>')
        s.append(f'<text x="{cx+rr+5:.0f}" y="{cy+14}" fill="#888" font-size="11">{m} m</text>')
    cone = _cone_path(cx, cy, half, R)
    for rf in (1.0, 0.78, 0.55, 0.30):
        s.append(f'<path d="{_cone_path(cx, cy, half, R*rf)}" fill="{color}" fill-opacity="0.11" stroke="none"/>')
    s.append(f'<path d="{cone}" fill="url(#{gid})" stroke="none"/>')
    s.append(f'<path d="{cone}" fill="none" stroke="{color}" stroke-width="2.4"/>')
    ra = min(66, 0.6 * R)
    la = (cx - ra * math.sin(a), cy + ra * math.cos(a))
    rb = (cx + ra * math.sin(a), cy + ra * math.cos(a))
    s.append(f'<path d="M {la[0]:.0f} {la[1]:.0f} A {ra:.0f} {ra:.0f} 0 0 0 {rb[0]:.0f} {rb[1]:.0f}" fill="none" stroke="#fff" stroke-width="1.3" opacity="0.7"/>')
    s.append(f'<text x="{cx}" y="{cy + ra + 15:.0f}" text-anchor="middle" fill="#fff" font-size="12" font-weight="600">{2*half}°</text>')
    s.append(f'<line x1="{cx}" y1="{cy}" x2="{cx}" y2="{cy+R:.0f}" stroke="#777" stroke-width="1" stroke-dasharray="3,5" opacity="0.35"/>')
    if peak >= 0.5:
        ds = rng * (1 - (0.5 / peak) ** 2)
        s.append(f'<path d="{_cone_path(cx, cy, half, ds*PXM)}" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="3,3" opacity="0.85"/>')
        if ds * PXM >= 22:
            s.append(_person(cx, cy + ds * PXM, CORAL))
        s.append(f'<text x="{cx-10:.0f}" y="{cy + ds*PXM + 4:.0f}" text-anchor="end" fill="#fff" font-size="11">~{ds:.1f} m: incapacitating</text>')
    s.append(f'<g transform="translate({cx},{cy})"><line x1="0" y1="0" x2="0" y2="-40" stroke="#eee" stroke-width="3"/>'
             f'<polygon points="-5,-34 0,-46 5,-34" fill="#eee"/></g>')
    s.append(_person(cx, cy - 2, "#eee", 1.1))
    s.append(f'<text x="{cx+12}" y="{cy-26}" fill="#bbb" font-size="12">firer, muzzle / line of fire</text>')
    s.append(f'<text x="{cx}" y="{cy+R+30:.0f}" text-anchor="middle" fill="{color}" font-size="12">shaded slice = anyone here takes backblast, apex ~{offset:.2f} m behind the muzzle</text>')
    s.append(f'<text x="{W/2}" y="{H-14}" text-anchor="middle" fill="#888" font-size="11">damage peaks at {peak:g} closest to the firer, fading to zero at the edge and the far end</text>')
    s.append('</svg>')
    return "".join(s)


def compare_svg():
    W, H = 800, 660
    PC = 20
    cx, cy = W / 2, 108
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="{FONT}">']
    s.append(f'<rect width="{W}" height="{H}" fill="{BG}"/>')
    s.append(_hdr(W, "All launchers, backblast area on one scale",
                  "top-down, apex at the launcher, cone points back"))
    for m in (5, 10, 15):
        rr = m * PC
        s.append(f'<path d="M {cx-rr} {cy} A {rr} {rr} 0 0 0 {cx+rr} {cy}" fill="none" stroke="#3a3a3a" stroke-width="1"/>')
        s.append(f'<text x="{cx+rr+4}" y="{cy+14}" fill="#777" font-size="11">{m} m</text>')
    order = sorted(LAUNCHERS, key=lambda x: -x[2] * x[1])
    style = {}
    seen_color = {}
    for (name, half, rng, peak, offset, color, kind, note) in order:
        if name == "AT4 CS AP":
            continue
        n = seen_color.get(color, 0); seen_color[color] = n + 1
        dash = "8,5" if n else ""
        style[name] = (color, dash)
        da = f' stroke-dasharray="{dash}"' if dash else ""
        R = rng * PC
        s.append(f'<path d="{_cone_path(cx, cy, half, R)}" fill="{color}" fill-opacity="0.09" stroke="{color}" stroke-width="1.9"{da}/>')
    s.append(f'<g transform="translate({cx},{cy})"><line x1="0" y1="0" x2="0" y2="-38" stroke="#eee" stroke-width="3"/><polygon points="-5,-32 0,-44 5,-32" fill="#eee"/><circle cx="0" cy="0" r="4" fill="#eee"/></g>')
    s.append(f'<text x="{cx+12}" y="{cy-32}" text-anchor="start" fill="#bbb" font-size="11">muzzle</text>')
    seen = set(); rows = []
    for (name, half, rng, peak, offset, color, kind, note) in LAUNCHERS:
        label = "AT4 CS (AT/AP)" if name.startswith("AT4 CS") else name
        key = "AT4 CS AT" if name.startswith("AT4 CS") else name
        if label in seen:
            continue
        seen.add(label)
        rows.append((label, half, rng, peak, key))
    ly0 = cy + 15 * PC + 56
    s.append(f'<line x1="60" y1="{ly0-26}" x2="{W-60}" y2="{ly0-26}" stroke="#333" stroke-width="1"/>')
    s.append(f'<text x="60" y="{ly0-8}" fill="#aaa" font-size="12" font-weight="600">launcher, half-angle, range, peak damage</text>')
    for i, (label, half, rng, peak, key) in enumerate(rows):
        color, dash = style[key]
        da = f' stroke-dasharray="{dash}"' if dash else ""
        yy = ly0 + 16 + i * 22
        s.append(f'<line x1="60" y1="{yy-4}" x2="90" y2="{yy-4}" stroke="{color}" stroke-width="2.6"{da}/>')
        s.append(f'<text x="100" y="{yy}" fill="{color}" font-size="12" font-weight="600">{label}</text>')
        s.append(f'<text x="250" y="{yy}" fill="#ccc" font-size="12">{half}° half-angle, {rng} m, peak {peak:g} damage</text>')
    s.append(f'<text x="{W/2}" y="{H-14}" text-anchor="middle" fill="#888" font-size="11">shaded area = where the launcher can wound someone behind the firer</text>')
    s.append('</svg>')
    return "".join(s)


def anatomy_svg():
    W, H = 800, 470
    cx, cy = 300, 120
    half, rng = 50, 12
    R = rng * PXM
    a = math.radians(half)
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="{FONT}">']
    s.append(f'<rect width="{W}" height="{H}" fill="{BG}"/>')
    s.append(_hdr(W, "How the backblast cone is built", "the same four numbers drive every launcher"))
    s.append(f'<defs><radialGradient id="ga" cx="50%" cy="0%" r="100%"><stop offset="0%" stop-color="{CORAL}" stop-opacity="0.5"/><stop offset="100%" stop-color="{CORAL}" stop-opacity="0"/></radialGradient></defs>')
    s.append(f'<path d="{_cone_path(cx, cy, half, R)}" fill="url(#ga)" stroke="{CORAL}" stroke-width="1.6"/>')
    s.append(f'<line x1="{cx}" y1="{cy}" x2="{cx}" y2="{cy+R:.0f}" stroke="{CORAL}" stroke-width="1" stroke-dasharray="4,5" opacity="0.7"/>')
    s.append(f'<g transform="translate({cx},{cy})"><line x1="0" y1="0" x2="0" y2="-44" stroke="#eee" stroke-width="3"/><polygon points="-5,-38 0,-50 5,-38" fill="#eee"/><circle cx="0" cy="0" r="4" fill="#eee"/></g>')
    s.append(f'<text x="{cx+12}" y="{cy-30}" fill="#bbb" font-size="12">muzzle / line of fire (forward)</text>')
    s.append(f'<text x="{cx+12}" y="{cy+8}" fill="{BLUE}" font-size="12">apex: ~1 m behind the muzzle (offset)</text>')
    s.append(f'<line x1="{cx}" y1="{cy+R+0:.0f}" x2="{cx}" y2="{cy+R+0:.0f}"/>')
    s.append(f'<text x="{cx}" y="{cy+R+24:.0f}" text-anchor="middle" fill="{CORAL}" font-size="12">range: how deep the cone reaches ({rng} m shown)</text>')
    lx, ly = cx - R * math.sin(a), cy + R * math.cos(a)
    s.append(f'<text x="{lx-6:.0f}" y="{ly:.0f}" text-anchor="end" fill="{CORAL}" font-size="12">half-angle: how wide ({half}° shown)</text>')
    s.append(f'<text x="560" y="345" fill="#ccc" font-size="12">strongest on the axis,</text>')
    s.append(f'<text x="560" y="362" fill="#ccc" font-size="12">near the apex,</text>')
    s.append(f'<text x="560" y="379" fill="#888" font-size="12">fading to zero at the</text>')
    s.append(f'<text x="560" y="396" fill="#888" font-size="12">edge and the far end</text>')
    def _pt(rad, ang):
        return (cx + rad * math.sin(ang), cy + rad * math.cos(ang))
    phi, dphi, rw = math.radians(-26), math.radians(7), 0.5 * R
    a1, a2 = _pt(rw, phi - dphi), _pt(rw, phi + dphi)
    b1, b2 = _pt(R, phi - dphi), _pt(R, phi + dphi)
    s.append(f'<path d="M {a1[0]:.0f} {a1[1]:.0f} L {b1[0]:.0f} {b1[1]:.0f} '
             f'A {R:.0f} {R:.0f} 0 0 0 {b2[0]:.0f} {b2[1]:.0f} L {a2[0]:.0f} {a2[1]:.0f} Z" '
             f'fill="{BG}" fill-opacity="0.8"/>')
    s.append(f'<line x1="{a1[0]:.0f}" y1="{a1[1]:.0f}" x2="{a2[0]:.0f}" y2="{a2[1]:.0f}" stroke="#9a9a9a" stroke-width="7" stroke-linecap="round"/>')
    wl = _pt(rw, phi)
    s.append(f'<text x="{wl[0]-14:.0f}" y="{wl[1]-4:.0f}" text-anchor="end" fill="{GREEN}" font-size="12">solid cover</text>')
    sh = _pt((rw + R) / 2 + 4, phi)
    s.append(f'<text x="{sh[0]:.0f}" y="{sh[1]:.0f}" text-anchor="middle" fill="{GREEN}" font-size="11">shadow: no blast</text>')
    s.append('</svg>')
    return "".join(s)


def build():
    d = Doc()
    d.h1("AT Launcher Backblast")
    d.para(run("Every AT and launcher in the arsenal throws a lethal pressure cone straight out the back when fired on foot. "
               "This is what that cone looks like for each one: how far it reaches, how wide, and how hard it hits. "
               "Every figure is live in our modpack, read straight from the config; nothing here is rounded off.",
               italic=True))

    d.h1("How it works")
    d.para("Pull the trigger on foot and ACE spawns a backblast cone pointing ", run("straight back from the launcher", bold=True),
           ". Anyone caught in it takes damage. Four numbers per weapon define the cone:")
    d.bullet(run("Half-angle", bold=True), " - how wide the cone opens, off the centre line. A 60° half-angle is a 120° fan.")
    d.bullet(run("Range", bold=True), " - how far back it reaches. The distance coefficient is set to 1, so these are literal metres.")
    d.bullet(run("Peak damage", bold=True), " - the hit at the apex, on the 0-1 body-damage scale. 0.7 is a severe, usually incapacitating wound; 0.2 is a hard knock.")
    d.bullet(run("Offset", bold=True), " - how far behind the muzzle the cone starts (~1 m for all of them).")
    d.svg(anatomy_svg())
    d.para("Damage is strongest on the axis right behind the launcher and ", run("fades to zero", bold=True),
           " toward the edge of the cone and the end of its range - falling off with both distance and angle.")
    d.quote(run("Line of sight matters: ", color=GREEN), run("a solid wall, vehicle or ridge", bold=True),
            " between the launcher and a man blocks the backblast entirely. ",
            run("Foliage, smoke and bushes do not", color=CORAL), " - they are ignored.")
    d.quote(run("Firing on foot is always a rear cone.", color=BLUE),
            " The only way it bites the firer is reflection - fire with a wall or vehicle close behind your back and the blast bounces onto you. Keep your own back clear.")

    d.h1("Launchers")
    d.para("Same scale on every diagram, so the cones compare directly. Ordered worst to mildest.")
    for (name, half, rng, peak, offset, color, kind, note) in LAUNCHERS:
        if name == "AT4 CS AP":
            continue
        title_name = "AT4 CS (AT and AP)" if name == "AT4 CS AT" else name
        d.h2(run(title_name, color=color))
        d.para(run(f"{half}° half-angle", bold=True), " · ",
               run(f"{rng} m range", bold=True), " · ",
               run(f"peak {peak:g} damage", bold=True), f" · {kind}")
        d.para(note)
        d.svg(cone_svg(name, half, rng, peak, offset, color, kind, note))

    d.h1("Side by side")
    d.para("Every cone from the same launch point, same scale. The Carl Gustav and Javelin fans are the ones that get people killed; the AT4 CS barely registers.")
    d.svg(compare_svg())

    d.h1(run("What this means on the ground", color=GREEN))
    d.bullet(run("Clear behind the gunner.", bold=True), " Before an AT gunner fires a ",
             run("Carl Gustav or Javelin", color=CORAL), ", nobody stands in the ",
             run("120° fan", bold=True), " out to 10-15 m behind him - that is nearly everything to his rear, a whole fireteam's worth of space.")
    d.bullet(run("Stinger gunners too.", bold=True), " Lower damage, but the fan still reaches 15 m - don't crowd directly behind an air-defence shot.")
    d.bullet(run("NLAW and AT4 CS are the close-quarters options.", color=GREEN),
             " Tiny 1-2 m cones - safe to fire with mates just off to the side or a couple of metres back. Use these when the team is stacked up.")
    d.bullet(run("Never fire with your back to a wall.", bold=True),
             " The blast reflects off it and onto you. Step out from cover, or fire with open space behind.")
    d.bullet(run("A wall behind the target is a shield.", bold=True),
             " Solid cover between the launcher and a bystander stops the blast. A bush or a smoke cloud does nothing.")

    d.h1("Brief")
    d.quote(run("Carl Gustav / Javelin: ", color=CORAL, italic=True), "120° fan, 10-15 m killer zone. Clear everyone behind before firing.")
    d.quote(run("Stinger: ", color=AMBER, italic=True), "90° fan, 15 m, low damage. Don't crowd the back.")
    d.quote(run("NLAW: ", color=AMBER, italic=True), "60° fan, 2 m. Punchy point-blank, safe past a couple of metres.")
    d.quote(run("AT4 CS (AT/AP): ", color=GREEN, italic=True), "60° fan, 1 m, negligible. Confined-space safe.")
    d.quote(run("Always: ", color=BLUE, italic=True), "keep your own back clear of walls; solid cover stops it, foliage and smoke don't.")

    d.para(run("Values are the live ace_overpressure settings per launcher (angle, range, damage, offset), with the backblast distance coefficient at 1.", italic=True, color=GREY))
    return d


if __name__ == "__main__":
    if len(sys.argv) > 2 or any(a.startswith("-") for a in sys.argv[1:]):
        asked = any(a in ("-h", "--help") for a in sys.argv[1:])
        print("usage: python3 build_at_doc.py [out.json]\ndefault out: at_backblast.json; also writes svg/ beside it", file=sys.stdout if asked else sys.stderr)
        sys.exit(0 if asked else 2)
    out = sys.argv[1] if len(sys.argv) > 1 else "at_backblast.json"
    doc = build()
    doc.dump(out)
    print("wrote", out, "ops:", len(doc.delta()["ops"]))
    import os
    sd = os.path.join(os.path.dirname(out) or ".", "svg")
    os.makedirs(sd, exist_ok=True)
    open(os.path.join(sd, "anatomy.svg"), "w").write(anatomy_svg())
    open(os.path.join(sd, "compare.svg"), "w").write(compare_svg())
    for L in LAUNCHERS:
        open(os.path.join(sd, "cone_" + L[0].replace(" ", "_").replace("-", "") + ".svg"), "w").write(cone_svg(*L))
    print("svgs in", sd)
