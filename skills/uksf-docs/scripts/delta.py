#!/usr/bin/env python3
"""Quill Delta builder for UKSF docs.

The docs store their content as a Quill Delta ({"ops": [...]}). Block formatting
(header/list/blockquote/indent) rides on the newline that ends a line; inline
formatting (bold/italic/color/link) rides on the text run. This builder hides
that split so authoring is `d.h2(...)`, `d.bullet(run("x", color=CORAL))`, etc.

Import it (`from delta import Doc, run, GREEN, ...`) to author a doc, or run
`python3 delta.py --demo` for the self-check.
"""
import base64
import json
import sys

# Semantic palette. Meaning is fixed; do not invent new colours.
GREEN = "#7fb685"  # works / good / positive verdict
CORAL = "#d99694"  # fails / danger / "does not work"
AMBER = "#e0b074"  # caution / partial / last-ditch
BLUE = "#8ab4d4"   # neutral aside / note
GREY = "#9a9a9a"   # fine-print / settings footnote


def run(text, *, bold=False, italic=False, color=None, link=None):
    """One inline run. Returns (text, attrs). Text must not contain a newline."""
    if "\n" in text:
        raise ValueError("inline run text cannot contain a newline")
    attrs = {}
    if bold:
        attrs["bold"] = True
    if italic:
        attrs["italic"] = True
    if color:
        attrs["color"] = color
    if link:
        attrs["link"] = link
    return (text, attrs)


class Doc:
    # Auto spacing (matches the reference docs): blank lines breathe between sections.
    # H1 gets two blank lines before it, H2/H3 one, images one each side, a callout
    # quote one before it (but consecutive quotes stay tight, e.g. a Brief cheat-card).
    def __init__(self):
        self.ops = []
        self._tail_blanks = 0   # trailing blank lines already emitted (dedups gaps)
        self._last = "start"    # last content block kind

    def _run_op(self, r):
        text, attrs = r if isinstance(r, tuple) else (r, {})
        op = {"insert": text}
        if attrs:
            op["attributes"] = attrs
        return op

    def _gap(self, n):
        # ensure n blank lines at the tail, but never lead the doc with blanks
        while self.ops and self._tail_blanks < n:
            self.ops.append({"insert": "\n"})
            self._tail_blanks += 1

    def _line(self, runs, block_attrs=None, kind="para"):
        # a callout quote breathes on both sides: leaving a quote group for other
        # content inserts a blank line after it (consecutive quotes stay tight)
        if kind != "quote" and self._last == "quote":
            self._gap(1)
        for r in runs:
            self.ops.append(self._run_op(r))
        nl = {"insert": "\n"}
        if block_attrs:
            nl["attributes"] = block_attrs
        self.ops.append(nl)
        self._tail_blanks = 0
        self._last = kind
        return self

    def h1(self, *runs):
        self._gap(2)
        return self._line(runs, {"header": 1}, "h1")

    def h2(self, *runs):
        self._gap(1)
        return self._line(runs, {"header": 2}, "h2")

    def h3(self, *runs):
        self._gap(1)
        return self._line(runs, {"header": 3}, "h3")

    def para(self, *runs):
        return self._line(runs, None, "para")

    def bullet(self, *runs, indent=0):
        a = {"list": "bullet"}
        if indent:
            a["indent"] = indent
        return self._line(runs, a, "li")

    def ordered(self, *runs, indent=0):
        a = {"list": "ordered"}
        if indent:
            a["indent"] = indent
        return self._line(runs, a, "li")

    def quote(self, *runs):
        if self._last not in ("start", "quote"):
            self._gap(1)
        return self._line(runs, {"blockquote": True}, "quote")

    def blank(self):
        self.ops.append({"insert": "\n"})
        self._tail_blanks += 1
        return self

    def svg(self, svg_markup):
        """Embed an inline SVG diagram as a base64 data-URI image, with a blank line each side."""
        self._gap(1)
        b64 = base64.b64encode(svg_markup.encode("utf-8")).decode("ascii")
        self.ops.append({"insert": {"image": "data:image/svg+xml;base64," + b64}})
        self.ops.append({"insert": "\n"})
        self._tail_blanks = 0
        self._last = "img"
        self.blank()
        return self

    def delta(self):
        return {"ops": self.ops}

    def dump(self, fp=None):
        text = json.dumps(self.delta(), ensure_ascii=False)
        if fp is None:
            return text
        with open(fp, "w", encoding="utf-8") as f:
            f.write(text)
        return fp


def _lines(ops):
    """Reconstruct block lines as (kind, is_blank) for spacing assertions."""
    out = []
    buf = False
    for o in ops:
        ins = o.get("insert", "")
        a = o.get("attributes", {})
        if not isinstance(ins, str):
            out.append(("img", False)); buf = False; continue
        parts = ins.split("\n")
        for i, p in enumerate(parts):
            if p:
                buf = True
            if i < len(parts) - 1:
                k = "h" if a.get("header") else ("quote" if a.get("blockquote") else ("li" if a.get("list") else "para"))
                out.append((k, not buf)); buf = False
    return out


def _demo():
    d = Doc()
    d.h1("Example mechanic")
    d.para(run("Scope line.", italic=True))
    d.h2("1. First step")               # no manual blank - spacing is automatic
    d.bullet("plain point")
    d.bullet(run("key term", bold=True), " then ", run("works", color=GREEN), ".", indent=1)
    d.svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#1a1a1a"/></svg>')
    d.quote(run("Line one.", color=GREEN))
    d.quote(run("Line two.", color=CORAL))    # consecutive quotes stay tight
    d.para("Footer after the quote group.")   # a blank line must separate this
    ops = d.delta()["ops"]
    assert ops[0] == {"insert": "Example mechanic"}
    assert ops[1] == {"insert": "\n", "attributes": {"header": 1}}
    assert {"insert": "works", "attributes": {"color": GREEN}} in ops
    assert {"insert": "\n", "attributes": {"list": "bullet", "indent": 1}} in ops
    img = next(o for o in ops if isinstance(o["insert"], dict))
    assert img["insert"]["image"].startswith("data:image/svg+xml;base64,")
    assert base64.b64decode(img["insert"]["image"].split(",", 1)[1]).startswith(b"<svg")
    # auto-spacing: a blank line before the h2, and a blank line each side of the image
    lines = _lines(ops)
    assert lines[0][0] == "h" and lines[1] == ("para", False)  # title, subtitle, no leading blank
    h_idx = [i for i, l in enumerate(lines) if l[0] == "h"]
    h2_i = h_idx[1]                                             # the second heading, not the title
    assert lines[h2_i - 1] == ("para", True), "expected a blank line before the h2"
    img_i = next(i for i, l in enumerate(lines) if l[0] == "img")
    assert lines[img_i - 1][1] and lines[img_i + 1][1], "expected a blank line each side of the image"
    # quote group: blank line before the first quote and after the last, none between
    q = [i for i, l in enumerate(lines) if l[0] == "quote"]
    assert lines[q[0] - 1][1], "expected a blank line before the quote group"
    assert lines[q[0] + 1] == ("quote", False), "consecutive quotes should stay tight"
    assert lines[q[-1] + 1][1], "expected a blank line after the quote group"
    json.loads(json.dumps(d.delta()))
    print("delta.py self-check OK")


if __name__ == "__main__":
    if "--demo" in sys.argv:
        _demo()
    else:
        print("usage: python3 delta.py [--demo]\n" + __doc__)
