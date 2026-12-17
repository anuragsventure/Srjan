#!/usr/bin/env python3
"""Proves the social renderer refuses any picture that is not public domain or CC0, and that every work in the calendar passes.
Run from the repository root:  python3 _work/social/test_gate.py"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import render
t = open(os.path.join(HERE, "..", "..", "js", "images.js"), encoding="utf-8").read()
M = json.loads(t[t.index("{"):t.rindex("}") + 1])
fail = 0
for k, e in M.items():
    if not k.startswith("p:"): continue
    try:
        render.fetch_art({"title": k[2:]}); used = True
    except RuntimeError:
        used = False
    want = e["lic"] in ("Public domain", "CC0")
    if used != want: print("WRONG", k, e["lic"], used); fail += 1
print("checked", sum(1 for k in M if k.startswith("p:")), "works,", fail, "wrong")
cal = json.load(open(os.path.join(HERE, "calendar", "3-day.json")))
titles = set()
def walk(o):
    if isinstance(o, dict):
        if "note" in o and "title" in o and "subtitle" not in o: titles.add(o["title"])
        for v in o.values(): walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
walk(cal)
for t in sorted(titles):
    try: render.fetch_art({"title": t})
    except RuntimeError as ex: print("calendar problem:", ex); fail += 1
sys.exit(1 if fail else 0)
