# Data Detective — « Peut-on faire confiance à ce résultat ? »

Défi BGH Experts & Conseils · owner: Malak (WP12)

## The result we check
The **predicted year of a future memory** (2027–2046), shown on its exhibit panel with its range and confidence.

**Where:** open any future memory (hologram) → exhibit panel → **« 🔎 Comment le sait-on ? »**.

## 1. Source data and calculation rule
The panel re-runs the pipeline's rule (`pipeline/generate_future.py` → `TimingModel`) **in the browser, from the museum's own data** (`src/ui/DataDetective/detective.js`), and shows every step:

1. **Parents**: the memories it continues, and the latest parent year.
2. **Real examples**: every link between two real 2006–2026 events whose later event is in the same domain. The full table of causes, consequences and gaps is available under « Voir les liens réels ».
3. **Median gap** and spread (half the interquartile range).
4. **Computation**: latest parent year + median gap → year; year ± spread → range.
5. **Confidence**: falls ×0.85 for each step away from the real past.

A test (`detective.test.js`) checks that the browser recomputes **exactly** the year and range of all 22 pipeline-made memories. It uses Python's rounding (half to even) and quartiles.

## 2. Controls: real anomalies + one replay
| Control | Type | Real or replay | What it found in our data |
|---|---|---|---|
| Stored date = computed date? | inconsistent | **real** | `e2031_offline_assistant` was dated **by hand** (2031). The rule gives **2034** (2030–2038). |
| Confidence counted from the real past? | inconsistent | **real** | **10 memories** that continue a future memory already in the museum restarted their step count at 1, so they were **over-confident**. Example: maternity wards 2042 is at 47 %; the correct value is 34 %. |
| Enough real examples? | missing data | **real** | The culture rule rests on **1** real link only (school textbooks 2036). Correction: use all real links. The year stays 2036; the range widens to 2033–2039. |
| What if a record were duplicated? | duplicate | **replay** (simulation) | Duplicates the real link that would move the result most, and shows « with the error » vs « after cleaning ». A duplicate makes the prediction look **more certain** than it is (narrower range). |

Each control shows **before → after**, side by side.

## 3. Decision and traceability
For every anomaly, the visitor chooses **« Accepter la correction »** or **« Laisser signalé »**. A **reason is required** (at least 3 characters).
- The decision is stored in the **decision log**, with date, control, choice, reason, and before/after values. It is persisted in `localStorage` (store `decisionLog`) and listed at the bottom of the panel.
- **Shown effect:** an accepted correction on a real anomaly changes the **displayed result**. For example, the exhibit panel then shows « Corrigé par vous : 2034 ». The latest decision wins, so flagging again restores the stored value. A decision on the replay is logged but never changes the result, and the panel says so.
- The museum data itself is never rewritten by a visitor.

## 4. What we fixed in the pipeline (found by this tool)
- **Step count:** a new run now counts each memory's real distance from the past.
- **`future_timing.json`:** this file used to be overwritten by each `apply` (only the last batch was kept). It is now merged.

The existing memories keep their stored values on purpose, so the anomalies stay visible and the team (or the jury) decides.

## How to test (2 minutes)
1. Open 2031 « Un assistant IA hors-ligne dans chaque école » → « 🔎 Comment le sait-on ? ».
2. Read the rule and the parents, then open the table of real links.
3. « Date enregistrée = date calculée ? »: 2031 → 2034. Write a reason, then click **Accepter la correction**. The result becomes 2034 and the log shows your decision.
4. Close the panel: it shows « Corrigé par vous : 2034 ». Reopen, click **Laisser signalé** with a reason: back to 2031, and both decisions stay in the log.
5. Try « Et si une donnée était en double ? » to see the replay effect.
