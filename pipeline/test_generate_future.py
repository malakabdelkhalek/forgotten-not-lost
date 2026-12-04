"""Tests for the future pipeline (WP8). Run:  python pipeline/test_generate_future.py
No AI and no key needed: uses the mock engine, pasted answers and a fake LLM client."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import generate_future as gf  # noqa: E402

ok = 0


def check(cond, msg):
    global ok
    if not cond:
        raise AssertionError(msg)
    ok += 1


def ev(i, y, dom="computing", kind="invention", t="x"):
    return {"id": i, "year": y, "domain": dom, "kind": kind, "title_en": t, "summary_en": t, "fictional": y > 2026}


# --- timing model: learns only from REAL gaps, per domain, with fallbacks
events = [ev("a", 2006), ev("b", 2010), ev("c", 2012), ev("d", 2018), ev("h", 2008, "health"), ev("f", 2030)]
edges = [{"from": "a", "to": "b"}, {"from": "b", "to": "c"}, {"from": "c", "to": "d"}, {"from": "d", "to": "f"}]
tm = gf.TimingModel(events, edges)
check(tm.gaps["computing"] == [4, 2, 6], f"real gaps only (future edge ignored): {tm.gaps['computing']}")
s = tm.stats("computing")
check(s["median"] == 4 and s["n"] == 3 and s["source"] == "computing", s)
check(tm.stats("space")["source"] == "all domains", "falls back to all domains")
year, yr, conf, rule = tm.predict([2026], "computing", 1)
check(year == 2030 and yr[0] <= 2030 <= yr[1] and 2027 <= yr[0] and yr[1] <= 2046, (year, yr))
check(0.05 <= conf <= 0.95, conf)
_, _, conf2, _ = tm.predict([2026], "computing", 3)
check(conf2 < conf, "confidence decays with generation")
y3, yr3, _, _ = tm.predict([2045], "computing", 1)
check(y3 == 2046 and yr3[1] <= 2046, "clamped to 2046")
y4, _, _, _ = tm.predict([2006], "computing", 1)
check(y4 >= 2027, "a past dead end jumps into the future")
check(gf.TimingModel([], []).stats("health")["source"] == "default", "default gap with no data")

# --- TF-IDF merge detection
tips = [ev("t1", 2026, t="solar microgrids for village schools energy"),
        ev("t2", 2025, t="community solar energy cooperatives"),
        ev("t3", 2024, t="protein folding prediction")]
m = gf.merge_candidates(tips)
check(len(m) == 1 and {p["id"] for p in m[0]["parents"]} == {"t1", "t2"}, m)

# --- answer parsing (raw JSON, fenced, garbage, bad enum)
good = {"kind": "invention", "domain": "energy", "edge_type": "led_to", "title_fr": "a", "title_en": "b",
        "summary_fr": "c", "summary_en": "d"}
check(gf.parse_answer(json.dumps(good))["domain"] == "energy", "raw json")
check(gf.parse_answer("```json\n" + json.dumps(good) + "\n```")["kind"] == "invention", "fenced json")
for bad in ("no json here", json.dumps({**good, "domain": "magic"}), json.dumps({**good, "title_fr": ""})):
    try:
        gf.parse_answer(bad)
        check(False, f"should reject {bad[:30]}")
    except (ValueError, json.JSONDecodeError):
        check(True, "")

# --- fake LLM client: LLM engine path without a network call
class FakeMsg:
    def __init__(self, text):
        self.content = [type("B", (), {"type": "text", "text": text})()]
        self.stop_reason = "end_turn"


class FakeClient:
    def __init__(self):
        self.messages = self
        self.n = 0
        self.last = None

    def create(self, **kw):
        self.n += 1
        self.last = kw
        return FakeMsg("oops not json" if self.n == 1 else json.dumps(good))


llm = gf.LLM.__new__(gf.LLM)
llm.client, llm.calls = FakeClient(), 0
ans = llm.ask("branch…")
check(ans["title_en"] == "b" and llm.calls == 2, "retries once after a bad answer")
check("temperature" not in llm.client.last, "no temperature (not accepted by the SDK)")
check(llm.client.last["model"] == "claude-haiku-5-5" and llm.client.last["max_tokens"] <= 2000, "model + token cap")

# --- end-to-end on a temp copy of the real data: mock generate → apply → validator
repo_data = HERE.parent / "src" / "data"
with tempfile.TemporaryDirectory() as tmp:
    for f in ("events.json", "edges.json"):
        shutil.copy(repo_data / f, Path(tmp) / f)
    env = {**os.environ, "MUSEUM_DATA_DIR": tmp, "MUSEUM_OUT_DIR": str(Path(tmp) / "out")}
    run = lambda *a: subprocess.run([sys.executable, str(HERE / "generate_future.py"), *a], env=env,
                                    capture_output=True, text=True, encoding="utf-8")
    r = run("generate", "--mode", "mock", "--target", "6")
    check(r.returncode == 0, r.stderr)
    cand = json.loads((Path(tmp) / "out" / "candidates.json").read_text(encoding="utf-8"))
    check(0 < len(cand["events"]) <= 6, len(cand["events"]))
    check(all(e["fictional"] and 2027 <= e["year"] <= 2046 for e in cand["events"]), "future + fictional")
    check(all(e["year_range"][0] <= e["year"] <= e["year_range"][1] for e in cand["events"]), "year inside range")
    # approve only the first candidate (and nothing that depends on unapproved ones)
    cand["events"][0]["_review"]["approved"] = True
    (Path(tmp) / "out" / "candidates.json").write_text(json.dumps(cand), encoding="utf-8")
    r = run("apply")
    check(r.returncode == 0 and "added 1 future" in r.stdout, r.stdout + r.stderr)
    data = json.loads((Path(tmp) / "events.json").read_text(encoding="utf-8"))
    check(not any(k.startswith("_") for e in data for k in e), "review fields stripped")
    check((Path(tmp) / "future_timing.json").exists(), "timing rules exported for Data Detective")

    # offline: prompts file, then answers
    r = run("generate", "--mode", "offline")
    check(r.returncode == 0 and (Path(tmp) / "out" / "prompts.txt").exists(), r.stderr)
    (Path(tmp) / "out" / "answers.json").write_text(json.dumps([good]), encoding="utf-8")
    r = run("generate", "--mode", "offline", "--answers", str(Path(tmp) / "out" / "answers.json"))
    check(r.returncode == 0 and "future candidates" in r.stdout, r.stdout + r.stderr)

# --- --reject approves everything else; short notes
with tempfile.TemporaryDirectory() as tmp:
    for f in ("events.json", "edges.json"):
        shutil.copy(repo_data / f, Path(tmp) / f)
    env = {**os.environ, "MUSEUM_DATA_DIR": tmp, "MUSEUM_OUT_DIR": str(Path(tmp) / "out")}
    run = lambda *a: subprocess.run([sys.executable, str(HERE / "generate_future.py"), *a], env=env,
                                    capture_output=True, text=True, encoding="utf-8")
    run("generate", "--mode", "mock", "--target", "5", "--prefer-domains", "climate,energy")
    cand = json.loads((Path(tmp) / "out" / "candidates.json").read_text(encoding="utf-8"))
    leaf = [e["id"] for e in cand["events"] if not any(ed["from"] == e["id"] for ed in cand["edges"])][0]
    r = run("apply", "--reject", leaf)
    check(r.returncode == 0 and f"added {len(cand['events']) - 1} future" in r.stdout, r.stdout + r.stderr)
    r = run("apply", "--reject", "e2099_nope")
    check(r.returncode != 0 and "unknown ids" in (r.stdout + r.stderr), "unknown reject id refused")
check(gf.short_note("x" * 300).endswith("…") is False or len(gf.short_note("a " * 200)) <= 221, "short note")
check(gf.short_note("First sentence is long enough to keep here for sure ok. " * 6).endswith("."), "cut at sentence")
check("Dakar" not in gf.SYSTEM, "no fixed place in the prompt")

print(f"✓ {ok} checks passed")
