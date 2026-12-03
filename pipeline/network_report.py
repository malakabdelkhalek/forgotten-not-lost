#!/usr/bin/env python3
"""Print stats on the event network: events per year / domain / kind, edges per type, orphans, crises.

Usage:  python pipeline/network_report.py            (from the repo root)
        python pipeline/network_report.py --past     (past events only, 2006–2026)
        python pipeline/network_report.py --markdown (tables, to paste in docs)
Read-only: it never changes the data. Run validate_graph.py for errors.
"""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path

LAST_PAST_YEAR, MAX_EXHIBITS = 2026, 10        # src/state/graph.js, src/world/layout.js
WALL, FLOOR = {"discovery", "crisis"}, {"invention", "human"}

for stream in (sys.stdout, sys.stderr):
    try:
        stream.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(Path(__file__).resolve().parent.parent / "src" / "data"))
    ap.add_argument("--past", action="store_true", help="only past events (≤ 2026)")
    ap.add_argument("--markdown", action="store_true", help="print markdown tables")
    args = ap.parse_args()
    data = Path(args.data)
    events = json.loads((data / "events.json").read_text(encoding="utf-8"))
    edges = json.loads((data / "edges.json").read_text(encoding="utf-8"))
    if args.past:
        events = [e for e in events if e["year"] <= LAST_PAST_YEAR]
    ids = {e["id"] for e in events}
    by_id = {e["id"]: e for e in events}
    deg = Counter()
    for ed in edges:
        for k in ("from", "to"):
            deg[ed[k]] += 1
    md = args.markdown

    def table(title, head, rows):
        print(f"\n### {title}" if md else f"\n== {title} ==")
        if md:
            print("| " + " | ".join(head) + " |")
            print("|" + "---|" * len(head))
            for r in rows:
                print("| " + " | ".join(str(x) for x in r) + " |")
        else:
            for r in rows:
                print("  " + "  ".join(str(x).ljust(12) for x in r))

    years = sorted({e["year"] for e in events})
    span = range(min(years), max(years) + 1) if years else []
    rows = []
    for y in span:
        evs = [e for e in events if e["year"] == y]
        w = sum(e["kind"] in WALL for e in evs)
        flag = "EMPTY" if not evs else ("OVER 10" if len(evs) > MAX_EXHIBITS else ("" if w and len(evs) - w else "no mix"))
        rows.append((y, len(evs), w, len(evs) - w, flag))
    table("Events per year", ["year", "events", "wall (discovery/crisis)", "floor (invention/human)", "note"], rows)
    table("Events per domain", ["domain", "events"], Counter(e["domain"] for e in events).most_common())
    table("Events per kind", ["kind", "events"], Counter(e["kind"] for e in events).most_common())
    inner = [ed for ed in edges if ed["from"] in ids or ed["to"] in ids]
    table("Edges per type", ["type", "edges"], Counter(ed["type"] for ed in inner).most_common())

    orphans = sorted(i for i in ids if not deg[i])
    solved = {ed["from"] for ed in edges if ed["type"] == "solved_by"}
    crises = sorted(e["id"] for e in events if e["kind"] == "crisis")
    tips = sorted(i for i in ids if by_id[i]["year"] <= LAST_PAST_YEAR and not any(ed["from"] == i for ed in edges))
    print(f"\nTotal: {len(events)} events, {len(inner)} edges touching them.")
    print(f"Orphans (no edge at all): {len(orphans)}" + (" → " + ", ".join(orphans) if orphans else ""))
    print(f"Crises: {len(crises)} — solved: {', '.join(c for c in crises if c in solved) or '-'}"
          f" — unresolved (hooks for the future): {', '.join(c for c in crises if c not in solved) or '-'}")
    print(f"Past open tips (no successor yet — generate_future.py extends these): {len(tips)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
