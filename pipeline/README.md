# pipeline/ — how we "remember" the future (owner: Malak, WP8)

**AI-assisted extrapolation grounded in our curated graph of real events — not a model that predicts the future.**

1. **Open tips**: every event with no successor yet (incl. past dead ends).
2. **LLM step** (`claude-haiku-5-5`, 1 call per new event, max 500 tokens): given one branch (the tip + up to 4 ancestors), imagine the *next* achievement. Generic actors only, hopeful but honest, FR + EN. The LLM does **not** choose the year.
3. **Timing model** (statistics, not AI): gap between linked *real* events per domain → `year = parent year + median gap`, `year_range = ± half the interquartile range`, `confidence` from sample size and spread, ×0.85 per generation away from real data.
4. **Merges**: TF-IDF cosine similarity between tips of different branches (≥ 0.18) → one event with two parents.
5. **Human review**: every candidate lands in `pipeline/out/candidates.json` with `"_review": {"approved": null}`. Only `true` ones are added. The validator runs; on failure the data is restored.
6. `apply` also writes `src/data/future_timing.json` (the rule behind each predicted year) for Data Detective and the "How we remembered the future" page.

## Commands (repo root)
```
pip install -r pipeline/requirements.txt          # only for --mode llm
python pipeline/generate_future.py generate --mode mock      # test run, no AI
python pipeline/generate_future.py generate --mode llm       # needs ANTHROPIC_API_KEY in .env (git-ignored)
python pipeline/generate_future.py generate --mode offline   # writes pipeline/out/prompts.txt to paste in any chat AI
python pipeline/generate_future.py generate --mode offline --answers pipeline/out/answers.json
python pipeline/generate_future.py apply                     # adds the approved ones to src/data
python pipeline/test_generate_future.py                      # 26 checks, no AI needed
python pipeline/network_report.py --past                    # events per year/domain/kind, orphans, open tips (read-only)
```
`pipeline/out/` is git-ignored (drafts). Options: `--target 22`, `--max-rounds 6`, `--seed 7`.
