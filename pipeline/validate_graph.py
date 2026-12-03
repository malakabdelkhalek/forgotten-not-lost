#!/usr/bin/env python3
"""Validate src/data/events.json and src/data/edges.json against PROJECT_BRIEF §3.

Usage:  python pipeline/validate_graph.py            (from the repo root)
        python pipeline/validate_graph.py --data DIR  (custom data folder)
Exit code 0 = OK, 1 = errors found. Warnings never fail the run.
"""
import argparse
import json
import re
import sys
from pathlib import Path

KINDS = {"discovery", "invention", "human", "crisis"}
DOMAINS = {"health", "energy", "climate", "computing", "space", "society", "biology", "transport", "culture"}
EDGE_TYPES = {"led_to", "solved_by", "caused"}
ERAS = {"past", "future"}
FIRST_YEAR, LAST_PAST_YEAR, LAST_YEAR = 2006, 2026, 2046
REQUIRED_EVENT = ["id", "year", "era", "kind", "domain", "title_fr", "title_en", "summary_fr", "summary_en",
                  "sources", "fictional", "year_range", "confidence"]
ID_RE = re.compile(r"^e(\d{4})_[a-z0-9_]+$")


def load(path: Path):
    try:
        with path.open(encoding="utf-8") as f:
            data = json.load(f)
    except FileNotFoundError:
        sys.exit(f"✗ {path} not found")
    except json.JSONDecodeError as e:
        sys.exit(f"✗ {path} is not valid JSON: line {e.lineno} col {e.colno}: {e.msg}")
    if not isinstance(data, list):
        sys.exit(f"✗ {path} must contain a JSON array")
    return data


def main() -> int:
    # Windows terminals default to cp1252 and cannot print ✓ ✗ ⚠: force UTF-8 output.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(Path(__file__).resolve().parent.parent / "src" / "data"))
    args = ap.parse_args()
    data_dir = Path(args.data)
    events = load(data_dir / "events.json")
    edges = load(data_dir / "edges.json")

    errors, warnings = [], []
    err = lambda where, msg: errors.append(f"✗ {where}: {msg}")
    warn = lambda where, msg: warnings.append(f"⚠ {where}: {msg}")

    # ---------- events ----------
    by_id = {}
    for i, e in enumerate(events):
        where = f"events[{i}] ({e.get('id', '?')})" if isinstance(e, dict) else f"events[{i}]"
        if not isinstance(e, dict):
            err(where, "must be an object"); continue
        missing = [k for k in REQUIRED_EVENT if k not in e]
        if missing:
            err(where, f"missing fields: {', '.join(missing)}")
        eid, year = e.get("id"), e.get("year")

        if not isinstance(eid, str) or not ID_RE.match(eid):
            err(where, 'id must look like "e<year>_<slug>" (lowercase, digits, underscores)')
        elif eid in by_id:
            err(where, "duplicate id")
        if not isinstance(year, int) or isinstance(year, bool) or not FIRST_YEAR <= year <= LAST_YEAR:
            err(where, f"year must be an integer {FIRST_YEAR}–{LAST_YEAR}")
            continue
        m = ID_RE.match(eid) if isinstance(eid, str) else None
        if m and int(m.group(1)) != year:
            err(where, f"id year ({m.group(1)}) ≠ year ({year})")
        if isinstance(eid, str):
            by_id[eid] = e

        if e.get("kind") not in KINDS:
            err(where, f"kind must be one of {sorted(KINDS)}")
        if e.get("domain") not in DOMAINS:
            err(where, f"domain must be one of {sorted(DOMAINS)} (new domain = SCHEMA CHANGE PR)")
        if e.get("era") not in ERAS:
            err(where, 'era must be "past" or "future"')

        for k in ("title_fr", "summary_fr"):
            if not isinstance(e.get(k), str) or not e.get(k).strip():
                err(where, f"{k} is required and must be non-empty")
        for k in ("title_en", "summary_en"):
            if k in e and not isinstance(e[k], str):
                err(where, f'{k} must be a string ("" allowed)')
            elif isinstance(e.get(k), str) and not e[k].strip():
                warn(where, f"{k} is empty (OK only if we ship French only)")

        future = year > LAST_PAST_YEAR
        if future:
            if e.get("era") != "future": err(where, 'year ≥ 2027 ⇒ era must be "future"')
            if e.get("fictional") is not True: err(where, "year ≥ 2027 ⇒ fictional must be true")
            yr, conf = e.get("year_range"), e.get("confidence")
            if not (isinstance(yr, list) and len(yr) == 2 and all(isinstance(x, int) for x in yr) and yr[0] <= year <= yr[1]):
                err(where, "future event needs year_range [min, max] containing year")
            elif yr[0] <= LAST_PAST_YEAR or yr[1] > LAST_YEAR:
                err(where, f"year_range must stay within {LAST_PAST_YEAR + 1}–{LAST_YEAR}")
            if not (isinstance(conf, (int, float)) and not isinstance(conf, bool) and 0 <= conf <= 1):
                err(where, "future event needs confidence between 0 and 1")
        else:
            if e.get("era") != "past": err(where, 'year ≤ 2026 ⇒ era must be "past"')
            if e.get("fictional") is not False: err(where, "year ≤ 2026 ⇒ fictional must be false")
            src = e.get("sources")
            if not (isinstance(src, list) and src and all(isinstance(s, str) and s.startswith(("http://", "https://")) for s in src)):
                err(where, "past event needs at least one source URL (http/https) — never invent facts")
            if e.get("year_range") is not None or e.get("confidence") is not None:
                warn(where, "past event: year_range / confidence should be null")
        if not isinstance(e.get("sources"), list):
            err(where, "sources must be a list")
        # Optional: the event's own 3D object (GLB in public/models/), null until it is made in Blender.
        mdl = e.get("model")
        if mdl is not None and not (isinstance(mdl, str) and mdl.endswith(".glb")):
            err(where, 'model must be null or a path to a .glb file (e.g. "/models/e2007_iphone.glb")')

    # ---------- edges ----------
    seen_edges = set()
    children = {eid: [] for eid in by_id}
    for i, ed in enumerate(edges):
        where = f"edges[{i}] ({ed.get('from', '?')} → {ed.get('to', '?')})" if isinstance(ed, dict) else f"edges[{i}]"
        if not isinstance(ed, dict):
            err(where, "must be an object"); continue
        a, b, t = ed.get("from"), ed.get("to"), ed.get("type")
        if a not in by_id: err(where, f'unknown "from" id: {a}')
        if b not in by_id: err(where, f'unknown "to" id: {b}')
        if t not in EDGE_TYPES: err(where, f"type must be one of {sorted(EDGE_TYPES)}")
        if a == b: err(where, "an event cannot link to itself")
        if (a, b) in seen_edges: err(where, "duplicate edge (same from → to)")
        seen_edges.add((a, b))
        if a in by_id and b in by_id:
            ya, yb = by_id[a]["year"], by_id[b]["year"]
            if ya > yb: err(where, f"year(from)={ya} > year(to)={yb}: edges go earlier → later")
            children[a].append(b)
            if t == "solved_by" and by_id[a].get("kind") != "crisis":
                warn(where, '"solved_by" usually starts from a crisis')
            if t == "caused" and by_id[b].get("kind") != "crisis":
                warn(where, '"caused" usually points to a crisis')
        if "note" in ed and not isinstance(ed["note"], str):
            err(where, "note must be a string")

    # ---------- graph-level checks ----------
    # Cycle check (possible only between same-year events).
    state = {}
    def dfs(n, path):
        state[n] = 1
        for c in children.get(n, []):
            if state.get(c) == 1:
                err("graph", "cycle: " + " → ".join(path + [n, c]))
            elif not state.get(c):
                dfs(c, path + [n])
        state[n] = 2
    for n in by_id:
        if not state.get(n): dfs(n, [])

    parents = {eid: 0 for eid in by_id}
    for (_, b) in seen_edges:
        if b in parents: parents[b] += 1
    for eid, e in by_id.items():
        if e["year"] > LAST_PAST_YEAR and parents[eid] == 0:
            warn(eid, "future event with no parent: it can never be revealed")

    # ---------- report ----------
    for w in warnings: print(w)
    if errors:
        print("\n".join(errors))
        print(f"\n{len(errors)} error(s), {len(warnings)} warning(s).")
        return 1
    past = sum(1 for e in by_id.values() if e["year"] <= LAST_PAST_YEAR)
    print(f"✓ graph OK — {len(by_id)} events ({past} past, {len(by_id) - past} future), {len(seen_edges)} edges, {len(warnings)} warning(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
