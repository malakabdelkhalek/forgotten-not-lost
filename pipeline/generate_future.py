#!/usr/bin/env python3
"""Future-memory pipeline (owner: Malak, WP8) — "AI-assisted extrapolation grounded in a curated graph".

We do NOT train a model that predicts the future. We:
  1. find the open branch tips of the real past graph (2006–2026),
  2. ask an LLM to imagine the NEXT achievement for each tip, grounded only in that branch,
  3. date it with a statistical TIMING MODEL (median gap between linked events, per domain),
  4. detect branches that could MERGE (TF-IDF cosine similarity between tips),
  5. write everything to a REVIEW file; only events the team approves go into src/data.

Usage (from the repo root):
  python pipeline/generate_future.py generate --mode mock          # no AI, template events (for testing)
  python pipeline/generate_future.py generate --mode llm           # Claude Haiku (needs ANTHROPIC_API_KEY in .env)
  python pipeline/generate_future.py generate --mode offline       # writes prompts to paste into any chat AI
  python pipeline/generate_future.py generate --mode offline --answers pipeline/out/answers.json
  python pipeline/generate_future.py apply                         # adds approved candidates to src/data + validates

Options: --target 22 (number of future events) · --per-round 6 (smaller = longer chains) · --max-rounds 8 · --seed 7
"""
import argparse
import json
import math
import os
import random
import re
import statistics
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = Path(os.environ.get("MUSEUM_DATA_DIR", ROOT / "src" / "data"))   # env overrides are for tests
OUT = Path(os.environ.get("MUSEUM_OUT_DIR", ROOT / "pipeline" / "out"))
FIRST_FUTURE, LAST_YEAR, LAST_PAST = 2027, 2046, 2026
KINDS = ["discovery", "invention", "human", "crisis"]
DOMAINS = ["health", "energy", "climate", "computing", "space", "society", "biology", "transport", "culture"]
EDGE_TYPES = ["led_to", "solved_by", "caused"]
MODEL = "claude-haiku-5-5"
MAX_TOKENS = 1500  # room for the JSON even if the model writes a little before it
DEFAULT_GAP = 4.0  # years, used when a domain has no linked examples yet

for stream in (sys.stdout, sys.stderr):  # Windows terminals: print ✓ ✗ correctly
    try:
        stream.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass


# ----------------------------------------------------------------------------- data
def load_graph():
    events = json.loads((DATA / "events.json").read_text(encoding="utf-8"))
    edges = json.loads((DATA / "edges.json").read_text(encoding="utf-8"))
    return events, edges


def index(events, edges):
    by_id = {e["id"]: e for e in events}
    parents, children = defaultdict(list), defaultdict(list)
    for ed in edges:
        if ed["from"] in by_id and ed["to"] in by_id:
            children[ed["from"]].append(ed["to"])
            parents[ed["to"]].append(ed["from"])
    return by_id, parents, children


def ancestors(eid, parents, by_id, limit=6):
    """Closest ancestors first (BFS), at most `limit`."""
    seen, queue, out = {eid}, list(parents[eid]), []
    while queue and len(out) < limit:
        p = queue.pop(0)
        if p in seen:
            continue
        seen.add(p)
        out.append(by_id[p])
        queue.extend(parents[p])
    return out


# ----------------------------------------------------------------------- timing model
class TimingModel:
    """Gap (in years) between linked events, grouped by the domain of the later event.

    year       = parent year + median gap of the domain (fallback: global median, then DEFAULT_GAP)
    year_range = year ± spread  (spread = half the interquartile range, at least 1)
    confidence = more examples and a tighter spread → higher; each generation step away from
                 real (past) data multiplies it by 0.85, because errors compound.
    """

    def __init__(self, events, edges):
        by_id = {e["id"]: e for e in events}
        self.gaps = defaultdict(list)
        for ed in edges:
            a, b = by_id.get(ed["from"]), by_id.get(ed["to"])
            if a and b and b["year"] > a["year"] and a["year"] <= LAST_PAST and b["year"] <= LAST_PAST:
                self.gaps[b["domain"]].append(b["year"] - a["year"])  # only REAL gaps feed the model
        self.all_gaps = [g for gs in self.gaps.values() for g in gs]

    def stats(self, domain):
        gs = self.gaps.get(domain) or self.all_gaps
        source = domain if self.gaps.get(domain) else ("all domains" if self.all_gaps else "default")
        if not gs:
            return {"median": DEFAULT_GAP, "spread": 2.0, "n": 0, "source": source}
        med = statistics.median(gs)
        if len(gs) >= 4:
            q = statistics.quantiles(gs, n=4)
            spread = max(1.0, (q[2] - q[0]) / 2)
        else:
            spread = max(1.0, (max(gs) - min(gs)) / 2) if len(gs) > 1 else 2.0
        return {"median": med, "spread": spread, "n": len(gs), "source": source}

    def predict(self, parent_years, domain, generation):
        s = self.stats(domain)
        base = max(parent_years)
        year = round(base + s["median"])
        year = min(LAST_YEAR, max(FIRST_FUTURE, year, base + 1))
        lo = max(FIRST_FUTURE, math.floor(year - s["spread"]))
        hi = min(LAST_YEAR, math.ceil(year + s["spread"]))
        lo, hi = min(lo, year), max(hi, year)
        sample = 1 - 1 / math.sqrt(s["n"] + 1)          # 0 with no data → ~0.7 with 10 examples
        tight = 1 / (1 + s["spread"] / 3)                 # 1 when spread 0 → 0.5 when spread 3 yrs
        conf = (0.25 + 0.55 * sample * tight + 0.2 * tight) * (0.85 ** max(0, generation - 1))
        rule = {"parent_years": sorted(parent_years), "domain": domain, "median_gap": s["median"],
                "spread": s["spread"], "examples": s["n"], "gap_source": s["source"]}
        return year, [lo, hi], round(min(0.95, max(0.05, conf)), 2), rule


# ------------------------------------------------------------------------- TF-IDF merges
WORD = re.compile(r"[a-zà-ÿ]{3,}")
STOP = set("the and for with from that this into over their they them its are was were has have been more than "
           "les des une pour avec dans sur par qui que est sont aux plus".split())


def tfidf_vectors(docs):
    toks = [[w for w in WORD.findall(d.lower()) if w not in STOP] for d in docs]
    df = Counter(w for t in toks for w in set(t))
    n = len(docs)
    vecs = []
    for t in toks:
        tf = Counter(t)
        v = {w: (c / len(t)) * (math.log((1 + n) / (1 + df[w])) + 1) for w, c in tf.items()} if t else {}
        norm = math.sqrt(sum(x * x for x in v.values())) or 1
        vecs.append({w: x / norm for w, x in v.items()})
    return vecs


def cosine(a, b):
    return sum(x * b.get(w, 0) for w, x in a.items())


def merge_candidates(tips, threshold=0.18, limit=3):
    """Pairs of tips from DIFFERENT branches whose texts are similar → could merge into one event."""
    if len(tips) < 2:
        return []
    docs = [f'{e["title_en"]} {e["summary_en"]} {e["domain"]}' for e in tips]
    vecs = tfidf_vectors(docs)
    pairs = []
    for i in range(len(tips)):
        for j in range(i + 1, len(tips)):
            s = cosine(vecs[i], vecs[j])
            if s >= threshold:
                pairs.append((round(s, 3), tips[i], tips[j]))
    pairs.sort(key=lambda p: -p[0])
    used, out = set(), []
    for s, a, b in pairs:
        if a["id"] in used or b["id"] in used:
            continue
        used |= {a["id"], b["id"]}
        out.append({"similarity": s, "parents": [a, b]})
        if len(out) >= limit:
            break
    return out


# --------------------------------------------------------------------------- prompting
SYSTEM = f"""You help build a museum website of humanity's successes from 2006 to 2046 (French student hackathon).
Real history stops in 2026. You imagine ONE plausible, hopeful-but-honest NEXT achievement (2027–2046) that
follows directly from the given branch of real events. Rules:
- Ground it only in the given events. Small, concrete, believable step — not magic, no dystopia.
- Never name real companies, brands or living people as the future actors. Use generic actors
  ("an open-source collective", "a rural nursing team", "a public research lab", "a farmers' cooperative").
- Vary places and themes across the museum: do NOT reuse a city, region or topic already used (list below).
- Keep the parent's domain unless the next step clearly belongs to another one.
- It may be a 'crisis' that a later event solves, but keep the overall tone hopeful.
- Do not give a year; the dating is done by our statistical model.
- French first (natural French, not a literal translation), then English. Summaries: 2–3 short sentences.
Answer with ONLY a JSON object:
{{"kind": one of {KINDS}, "domain": one of {DOMAINS}, "edge_type": one of {EDGE_TYPES},
 "title_fr": "...", "title_en": "...", "summary_fr": "...", "summary_en": "...",
 "note": "one line: why it follows from the parent(s)"}}
edge_type describes parent → new event: led_to (made it possible), caused (created a new problem),
solved_by (only if the parent is a crisis and the new event solves it)."""


def describe(e):
    tag = "FICTION (future memory)" if e.get("fictional") else "REAL"
    return f'- {e["year"]} [{tag}] [{e["kind"]}/{e["domain"]}] {e["title_en"]}: {e["summary_en"]}'


def build_prompt(job, by_id, parents, avoid=()):
    lines = []
    if job["type"] == "merge":
        lines.append("Two branches seem related. Imagine ONE achievement that combines them.")
    lines.append("Branch (most recent first):")
    for p in job["parents"]:
        lines.append(describe(p))
        for a in ancestors(p["id"], parents, by_id, limit=4):
            lines.append("  " + describe(a))
    if avoid:
        lines.append("\nAlready imagined elsewhere in the museum (do not repeat their places or themes):")
        lines.extend(f"- {t}" for t in list(avoid)[-15:])
    lines.append("\nWhat came next? JSON only.")
    return "\n".join(lines)


def parse_answer(text):
    m = re.search(r"\{.*\}", text, re.S)
    if not m:
        raise ValueError("no JSON object in answer")
    obj = json.loads(m.group(0))
    for k in ("kind", "domain", "edge_type", "title_fr", "title_en", "summary_fr", "summary_en"):
        if not isinstance(obj.get(k), str) or not obj[k].strip():
            raise ValueError(f"missing {k}")
    if obj["kind"] not in KINDS or obj["domain"] not in DOMAINS or obj["edge_type"] not in EDGE_TYPES:
        raise ValueError(f"bad enum: {obj['kind']}/{obj['domain']}/{obj['edge_type']}")
    return obj


def load_dotenv():
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8-sig").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


class LLM:
    def __init__(self):
        load_dotenv()
        if not os.environ.get("ANTHROPIC_API_KEY"):
            sys.exit("✗ ANTHROPIC_API_KEY not set. Put it in a .env file at the repo root (git ignores it) "
                     "or use --mode offline / --mode mock.")
        try:
            import anthropic
        except ImportError:
            sys.exit("✗ Python package missing: pip install anthropic")
        self.client = anthropic.Anthropic()
        self.calls = 0

    def ask(self, prompt):
        for attempt in range(2):
            self.calls += 1
            msg = self.client.messages.create(
                model=MODEL, max_tokens=MAX_TOKENS, system=SYSTEM,
                messages=[{"role": "user", "content": prompt}],
            )
            text = "".join(getattr(b, "text", "") or "" for b in msg.content if getattr(b, "type", "") == "text")
            try:
                return parse_answer(text)
            except (ValueError, json.JSONDecodeError) as err:
                kinds = ",".join(getattr(b, "type", "?") for b in msg.content)
                print(f"  ⚠ unusable answer ({err}) · stop_reason={getattr(msg, 'stop_reason', '?')} · blocks=[{kinds}] "
                      f"· text starts: {text[:120]!r}")
                if attempt == 1:
                    print("  ✗ skipped")
        return None


class Mock:
    """Deterministic placeholder events: lets us test the whole pipeline with no AI and no key."""
    def __init__(self, seed):
        self.rng = random.Random(seed)
        self.calls = 0

    def ask(self, prompt):
        self.calls += 1
        first = re.search(r"\[\w+/\w+\] (.+?):", prompt)
        topic = first.group(1) if first else "this branch"
        dom = re.search(r"\[\w+/(\w+)\]", prompt)
        return {"kind": self.rng.choice(["invention", "discovery", "human"]),
                "domain": dom.group(1) if dom else self.rng.choice(DOMAINS),
                "edge_type": "led_to",
                "title_fr": f"[MOCK] Suite de « {topic} »", "title_en": f"[MOCK] Next step after '{topic}'",
                "summary_fr": "Événement factice généré sans IA, pour tester le pipeline.",
                "summary_en": "Placeholder event generated without AI, to test the pipeline.",
                "note": "mock"}


class Offline:
    """Writes prompts to a file; later reads answers pasted from any chat AI."""
    def __init__(self, answers_path):
        self.answers = json.loads(Path(answers_path).read_text(encoding="utf-8")) if answers_path else None
        self.prompts = []
        self.calls = 0

    def ask(self, prompt):
        self.calls += 1
        i = len(self.prompts)
        self.prompts.append({"n": i, "prompt": prompt})
        if self.answers is None or i >= len(self.answers):
            return None
        a = self.answers[i]
        try:
            return parse_answer(a if isinstance(a, str) else json.dumps(a))
        except (ValueError, json.JSONDecodeError) as err:
            print(f"  ✗ answer #{i} unusable ({err})")
            return None


# --------------------------------------------------------------------------- generation
def short_note(text, limit=220):
    """One readable line: whole sentence if it fits, else cut at a word and add an ellipsis."""
    text = " ".join(str(text).split())
    if len(text) <= limit and (not text or text[-1] in ".!?…»)\""):
        return text
    if len(text) <= limit:  # already cut mid-sentence (older candidates files): end it cleanly
        return text[: text.rfind(" ")].rstrip(",;:") + "…" if " " in text else text
    cut = text[:limit]
    end = cut.rfind(". ")
    return cut[: end + 1] if end > 80 else cut[: cut.rfind(" ")] + "…"


def pick_tips(tips, budget, prefer=()):
    """Choose which open tips to extend this round, so the future grows in CHAINS up to 2046
    instead of 20 one-step branches stuck in the early 2030s:
    1. future tips first (extend what we just imagined → deeper branches),
    2. then past tips, round-robin across domains (variety), most recent first."""
    future = sorted([t for t in tips if t["year"] > LAST_PAST], key=lambda t: t["year"])
    past = [t for t in tips if t["year"] <= LAST_PAST]
    by_dom = defaultdict(list)
    for t in sorted(past, key=lambda t: -t["year"]):
        by_dom[t["domain"]].append(t)
    mixed = []
    while any(by_dom.values()):
        for d in sorted(by_dom, key=lambda d: -len(by_dom[d])):
            if by_dom[d]:
                mixed.append(by_dom[d].pop(0))
    if prefer:  # e.g. --prefer-domains climate,energy: start with past tips of those domains
        mixed.sort(key=lambda t: t["domain"] not in prefer)
        future.sort(key=lambda t: t["domain"] not in prefer)
    return (future + mixed)[:budget]


def slug(text):
    s = re.sub(r"[^a-z0-9]+", "_", text.lower().replace("[mock]", "")).strip("_")
    return "_".join(s.split("_")[:4]) or "memory"


def generate(args):
    events, edges = load_graph()
    past = [e for e in events if e["year"] <= LAST_PAST]
    timing = TimingModel(events, edges)
    engine = {"mock": lambda: Mock(args.seed), "llm": LLM, "offline": lambda: Offline(args.answers)}[args.mode]()

    pool = list(events)                       # real events + accepted candidates of earlier rounds
    new_events, new_edges = [], []
    # generation 0 = real data; a future event already in the museum keeps its real depth
    # (bug found by Data Detective: future tips already in the museum used to count as 0 → over-confident).
    gen_of = {}
    def depth(eid, seen=()):
        if eid in gen_of:
            return gen_of[eid]
        e = next((x for x in events if x["id"] == eid), None)
        if not e or not e.get("fictional") or eid in seen:
            gen_of.setdefault(eid, 0)
            return 0
        ps = [ed["from"] for ed in edges if ed["to"] == eid]
        gen_of[eid] = 1 + max([depth(p, seen + (eid,)) for p in ps] or [0])
        return gen_of[eid]
    for e in events:
        depth(e["id"])
    ids = {e["id"] for e in events}

    for rnd in range(1, args.max_rounds + 1):
        by_id, parents, children = index(pool, edges + new_edges)
        # Open tips: no children yet and still room before 2046. Past dead ends are tips too (brief §2.2).
        tips = [e for e in pool if not children[e["id"]] and e["year"] < LAST_YEAR - 1]
        if not tips:
            break
        tips = pick_tips(tips, args.per_round, args.prefer_domains)
        jobs = []
        for m in merge_candidates(tips):
            jobs.append({"type": "merge", "parents": m["parents"], "similarity": m["similarity"]})
        merged = {p["id"] for j in jobs for p in j["parents"]}
        jobs += [{"type": "extend", "parents": [t]} for t in tips if t["id"] not in merged]
        print(f"Round {rnd}: {len(tips)} open tips → {len(jobs)} jobs "
              f"({sum(j['type'] == 'merge' for j in jobs)} merges)")

        produced = 0
        for job in jobs:
            if len(new_events) >= args.target:
                break
            ans = engine.ask(build_prompt(job, by_id, parents, avoid=[e["title_en"] for e in pool if e["year"] > LAST_PAST]))
            if ans is None:
                continue
            gen = 1 + max(gen_of[p["id"]] for p in job["parents"])
            year, yr, conf, rule = timing.predict([p["year"] for p in job["parents"]], ans["domain"], gen)
            if any(p["year"] >= year for p in job["parents"]):
                continue  # no room left in this branch before 2046
            eid = f"e{year}_{slug(ans['title_en'])}"
            while eid in ids:
                eid += "_b"
            ids.add(eid)
            ev = {"id": eid, "year": year, "era": "future", "kind": ans["kind"], "domain": ans["domain"],
                  "title_fr": ans["title_fr"].strip(), "title_en": ans["title_en"].strip(),
                  "summary_fr": ans["summary_fr"].strip(), "summary_en": ans["summary_en"].strip(),
                  "sources": [], "image": None, "model": None, "fictional": True, "year_range": yr, "confidence": conf}
            new_events.append(ev)
            pool.append(ev)
            gen_of[eid] = gen
            for p in job["parents"]:
                etype = ans["edge_type"] if (ans["edge_type"] != "solved_by" or p["kind"] == "crisis") else "led_to"
                new_edges.append({"from": p["id"], "to": eid, "type": etype, "note": short_note(ans.get("note", ""))})
            ev["_review"] = {"approved": None, "job": job["type"], "generation": gen,
                             "similarity": job.get("similarity"), "timing_rule": rule,
                             "parents": [p["id"] for p in job["parents"]]}
            produced += 1
        if not produced or len(new_events) >= args.target:
            break

    OUT.mkdir(parents=True, exist_ok=True)
    if isinstance(engine, Offline) and engine.answers is None:
        blocks = [f"===== PROMPT {p['n']} — paste everything below into a chat AI =====\n\n{SYSTEM}\n\n{p['prompt']}\n"
                  for p in engine.prompts]
        (OUT / "prompts.txt").write_text("\n".join(blocks), encoding="utf-8")
        (OUT / "answers.json").write_text("[\n]\n", encoding="utf-8") if not (OUT / "answers.json").exists() else None
        print(f"✓ {len(engine.prompts)} prompts → {OUT / 'prompts.txt'} (round 1). Paste each into a chat AI, put the JSON "
              f"answers, in order, in the list in {OUT / 'answers.json'}, then rerun with --answers {OUT / 'answers.json'}")
        return 0

    review = {"model": MODEL if args.mode == "llm" else args.mode, "calls": engine.calls,
              "timing_model": {d: timing.stats(d) for d in DOMAINS},
              "events": new_events, "edges": new_edges}
    path = OUT / "candidates.json"
    path.write_text(json.dumps(review, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"✓ {len(new_events)} future candidates, {len(new_edges)} links, {engine.calls} AI calls → {path}")
    print('  Review: set "_review": {"approved": true} (or false) on each event, then run:  python pipeline/generate_future.py apply')
    return 0


# ------------------------------------------------------------------------------- apply
def apply(args):
    path = OUT / "candidates.json"
    if not path.exists():
        sys.exit("✗ no pipeline/out/candidates.json — run generate first")
    review = json.loads(path.read_text(encoding="utf-8"))
    events, edges = load_graph()
    have = {e["id"] for e in events}
    rejected = set(args.reject or [])
    unknown = rejected - {e["id"] for e in review["events"]}
    if unknown:
        sys.exit(f"✗ unknown ids in --reject: {', '.join(sorted(unknown))}")
    if args.reject is not None:   # --reject id1,id2 → approve every other candidate
        approved = [e for e in review["events"] if e["id"] not in rejected]
    else:
        approved = [e for e in review["events"] if (e.get("_review") or {}).get("approved") is True or args.all]
    approved = [e for e in approved if e["id"] not in have]
    ok_ids = have | {e["id"] for e in approved}
    # Keep an edge only if both ends exist (an unapproved parent drops its link).
    new_edges = [ed for ed in review["edges"] if ed["from"] in ok_ids and ed["to"] in ok_ids
                 and ed["to"] in {e["id"] for e in approved}]
    # Drop events left without any parent (they could never be revealed), repeat until stable.
    while True:
        orphans = [e["id"] for e in approved if not any(ed["to"] == e["id"] for ed in new_edges)]
        if not orphans:
            break
        print(f"⚠ skipped (no approved parent, could never be revealed): {', '.join(orphans)}")
        approved = [e for e in approved if e["id"] not in orphans]
        keep = have | {e["id"] for e in approved}
        new_edges = [ed for ed in new_edges if ed["from"] in keep and ed["to"] in keep]
    for ed in new_edges:
        ed["note"] = short_note(ed.get("note", ""))
    clean = [{k: v for k, v in e.items() if not k.startswith("_")} for e in approved]
    if not clean:
        sys.exit("✗ nothing approved")

    backup = (DATA / "events.json").read_text(encoding="utf-8"), (DATA / "edges.json").read_text(encoding="utf-8")
    (DATA / "events.json").write_text(json.dumps(events + clean, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (DATA / "edges.json").write_text(json.dumps(edges + new_edges, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    res = subprocess.run([sys.executable, str(ROOT / "pipeline" / "validate_graph.py"), "--data", str(DATA)])
    if res.returncode != 0:
        (DATA / "events.json").write_text(backup[0], encoding="utf-8")
        (DATA / "edges.json").write_text(backup[1], encoding="utf-8")
        sys.exit("✗ validator failed → data restored, nothing changed")
    # Keep the timing explanation for Data Detective (WP12) / the "How we remembered" page.
    # Merge with earlier runs (bug found by Data Detective: each apply used to overwrite the file).
    tpath = DATA / "future_timing.json"
    expl = json.loads(tpath.read_text(encoding="utf-8")) if tpath.exists() else {}
    expl.update({e["id"]: e["_review"]["timing_rule"] for e in approved})
    (DATA / "future_timing.json").write_text(json.dumps(expl, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"✓ added {len(clean)} future events + {len(new_edges)} links to src/data (timing rules → src/data/future_timing.json)")
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("generate")
    g.add_argument("--mode", choices=["mock", "llm", "offline"], default="mock")
    g.add_argument("--target", type=int, default=22)
    g.add_argument("--max-rounds", type=int, default=8)
    g.add_argument("--per-round", type=int, default=6, help="tips extended per round (smaller = deeper chains)")
    g.add_argument("--seed", type=int, default=7)
    g.add_argument("--answers", default=None, help="offline mode: JSON list of answers")
    g.add_argument("--prefer-domains", default="", type=lambda s: [d for d in s.split(",") if d],
                   help="comma list, e.g. climate,energy,transport,culture: extend those branches first")
    a = sub.add_parser("apply")
    a.add_argument("--all", action="store_true", help="approve every candidate (testing only)")
    a.add_argument("--reject", default=None, type=lambda s: [x for x in s.split(",") if x],
                   help="comma list of candidate ids to reject; every other candidate is approved")
    args = ap.parse_args()
    return generate(args) if args.cmd == "generate" else apply(args)


if __name__ == "__main__":
    sys.exit(main())
