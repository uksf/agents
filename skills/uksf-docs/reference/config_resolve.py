import re, sys
if len(sys.argv) != 2 or sys.argv[1].startswith("-"):
    asked = any(a in ("-h", "--help") for a in sys.argv[1:])
    print("usage: python3 config_resolve.py <config.cpp>\nResolves ace_overpressure_* values through the class inheritance chain for the AT launchers in a config dump.", file=sys.stdout if asked else sys.stderr)
    sys.exit(0 if asked else 2)
CFG = sys.argv[1]
cls={}; cur=None
clsre=re.compile(r'^\t\tclass ([A-Za-z0-9_]+)(?:\s*:\s*([A-Za-z0-9_]+))?\s*\{')
propre=re.compile(r'^\t\t\tace_overpressure_(angle|range|damage|offset|priority|backblast)\s*=\s*([-\d.]+)\s*;')
for l in open(CFG,encoding='utf-8',errors='replace'):
    m=clsre.match(l)
    if m:
        cur=m.group(1)
        e=cls.setdefault(cur,{'parent':None,'props':{}})
        if m.group(2): e['parent']=m.group(2)
        continue
    pm=propre.match(l)
    if pm and cur:
        v=pm.group(2); v=float(v) if '.' in v else int(v)
        cls[cur]['props'][pm.group(1)]=v
def resolve(name):
    out={}; n=name; s=set()
    while n and n in cls and n not in s:
        s.add(n)
        for k,v in cls[n]['props'].items(): out.setdefault(k,(v,n))
        n=cls[n]['parent']
    return out
targets=["launch_MRAWS_olive_F","launch_MRAWS_green_F","launch_MRAWS_sand_F","launch_NLAW_F",
         "UK3CB_BAF_Javelin_Slung_Tube","UK3CB_BAF_AT4_CS_AP_Launcher","UK3CB_BAF_AT4_CS_AT_Launcher",
         "CUP_launch_FIM92Stinger"]
print("total weapon classes parsed:",len(cls))
for t in targets:
    if t not in cls: print(f"\n{t}: NOT FOUND"); continue
    r=resolve(t); chain=[]; n=t; s=set()
    while n and n in cls and n not in s: s.add(n); chain.append(n); n=cls[n]['parent']
    print(f"\n{t}\n  chain: "+" -> ".join(chain[:8]))
    for k in ("priority","angle","range","damage","offset","backblast"):
        print(f"  {k:9}= "+(f"{r[k][0]}   (from {r[k][1]})" if k in r else "(unset -> ACE default 0/absent)"))
