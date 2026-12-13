#!/usr/bin/env python3
import json
import sys


def _inline(text, a):
    pre = post = ""
    if a.get("bold"):
        pre += "**"; post = "**" + post
    if a.get("italic"):
        pre += "_"; post = "_" + post
    if a.get("color"):
        pre += "<c:%s>" % a["color"]; post = "</c>" + post
    if a.get("link"):
        pre = "<a:%s>" % a["link"] + pre; post = "</a>" + post
    return pre + text + post


def _prefix(a):
    if a.get("header") == 1:
        return "# "
    if a.get("header") == 2:
        return "## "
    if a.get("header") == 3:
        return "### "
    if a.get("list") == "bullet":
        return "  " * a.get("indent", 0) + "- "
    if a.get("list") == "ordered":
        return "  " * a.get("indent", 0) + "1. "
    if a.get("blockquote"):
        return "> "
    return ""


def render(path):
    ops = json.load(open(path, encoding="utf-8"))["ops"]
    out, buf = [], ""
    for o in ops:
        ins = o.get("insert", "")
        a = o.get("attributes", {})
        if not isinstance(ins, str):
            buf += "[SVG EMBED]" if "image" in ins else "[EMBED %s]" % json.dumps(ins)
            continue
        parts = ins.split("\n")
        for i, part in enumerate(parts):
            if part:
                buf += _inline(part, a)
            if i < len(parts) - 1:
                out.append(_prefix(a) + buf)
                buf = ""
    if buf.strip():
        out.append(buf)
    return "\n".join(out)


if __name__ == "__main__":
    if len(sys.argv) < 2 or any(a.startswith("-") for a in sys.argv[1:]):
        asked = any(a in ("-h", "--help") for a in sys.argv[1:])
        print("usage: python3 render.py <delta.json> [more.json ...]", file=sys.stdout if asked else sys.stderr)
        sys.exit(0 if asked else 2)
    for p in sys.argv[1:]:
        print("\n########## %s ##########\n" % p.split("/")[-1])
        print(render(p))
