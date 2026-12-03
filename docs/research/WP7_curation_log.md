# WP7 — Curation log: past events 2006–2026 and their branch network

*WP7 · input: Ahmed's WP2 research (batches 1–4, 80 candidates) + the 4 past sample events already in `src/data/events.json`.
Output: `src/data/events.json` (53 past events, FR + EN) and `src/data/edges.json` (38 edges). Re-run the stats with `python pipeline/network_report.py --past`.*

## Rules used for the cut
1. **Theme first**: "le musée des réussites de l'Humanité". Each event must show something people achieved, or a crisis that people answered.
2. **Crises**: kept when the dataset holds the response (`solved_by`). Two or three stay unresolved on purpose, as hooks for the future rooms. War and pure natural disasters with no achievement angle are dropped.
3. **AI thread**: cut from 20 candidates to **7 milestones**: AlexNet 2012, AlphaGo 2016, Transformer 2017, ChatGPT 2022, Nobel Physics 2024, EU AI Act 2024, IMO gold 2025. AlphaFold 2020 and the 2024 chemistry Nobel stay too, filed under `biology`.
4. **Connections**: an event that could not be linked to anything was dropped, unless it is a key exhibit for its year. Those few stay as *open tips* that the future pipeline extends (5 orphans, listed below).
5. **Facts**: every past event has a source that was opened during WP7 (status **lu**). The 9 "lien" sources from WP2 were all checked, and some were replaced by better primary sources (table below). No number was kept that the source does not show.
6. **Kinds**: science Nobel prizes are filed as `discovery` (the exhibit is the discovery being honoured: a frame). Peace Nobel prizes stay `human` (the exhibit is a person or group: a statue).
7. **Domains** (batch 3's extra column): `economy` → `society` (M-Pesa, Lehman) or `computing` (Bitcoin); `agriculture` → `biology` (lab burger, golden rice, locusts); `engineering` → `transport` (Gotthard). None of these needs a schema change.
8. **Schema**: every event now has `model: null`, an optional path to the event's own Blender GLB. `validate_graph.py` accepts `null` or a `.glb` path, and `generate_future.py` writes `model: null` on new events.

## The 9 "lien" sources from WP2 (verified on 4 Dec 2026)
| event | WP2 source | result |
|---|---|---|
| e2006_ips_cells | Wikipedia iPS | replaced by the **Nobel 2012 press release** ("Yamanaka discovered… in 2006…"). Wikipedia rate-limited us and is a secondary source. |
| e2006_grameen | nobelprize.org Yunus | **verified** (Nobel Peace Prize 2006, founder of Grameen Bank). Moved to the `/facts/` page. |
| e2007_iphone | Wikipedia iPhone 1st gen | **verified** (announced 9 Jan 2007, released 29 Jun 2007). |
| e2012_crispr | Wikipedia CRISPR gene editing | replaced by the **Nobel Chemistry 2020 press release** ("since Charpentier and Doudna discovered the CRISPR/Cas9 genetic scissors in 2012"). |
| e2015_paris_agreement | UNFCCC PDF + Wikipedia | replaced by **un.org Paris Agreement** (12 Dec 2015, well below 2 °C, 1.5 °C). Kept the official UNFCCC PDF as the second source. |
| e2017_transformer | arXiv 1706.03762 | **verified** (submitted 12 Jun 2017). |
| e2020_alphafold | Nature 2021 DOI | **verified**, and the Evoformer "attention-based" blocks are confirmed for the Transformer edge. |
| e2024_nobel_chemistry | nobelprize.org press release | **verified** (Baker; Hassabis and Jumper for AlphaFold2, presented in 2020). |
| e2025_renewables | science.org (403, never opened) | replaced by the **AAAS/EurekAlert release of 18 Dec 2025** ("Breakthrough of the Year: renewable energy begins to eclipse fossil fuel-based sources"), plus the AAAS article. The fact also changed: the event is now "renewables overtake coal for electricity", which is what the source says. |

Other WP2 to-dos closed: Rinderpest (the unsourced "vaccination campaigns" phrase is removed). Artemis II (the crew is not named in full, only "four astronauts", which the source supports). Bitcoin (the Bitcoin wiki genesis-block page and the white paper are now the sources; Ledger is removed). LIGO (kept in 2016, the year of the announcement). Golden rice / pig heart (both dropped, so the vitamin A and outcome questions are moot). Ukraine (dropped).

## New events added to fill gaps and tie branches (all sourced, all **lu**)
| id | why |
|---|---|
| e2010_nissan_leaf | 2010 had no connectable event. The LEAF was the first mass-market EV and leads to `e2023_electric_cars`. Source: Nissan Global, "world's first mass-market electric vehicle… December 2010" (a maker's claim; the AP called it "among the first"). |
| e2013_crispr_human_cells | 2013 had a single orphan candidate. Cong et al. and Mali et al. (Science 2013, on PMC) link CRISPR 2012 and iPS 2006 to Casgevy 2023. |
| e2018_school_strike | 2018 had no climate or youth event. Thunberg's strike demanded Paris-aligned cuts. Source: Britannica (confirmed through search; britannica.com blocks scripted fetches). |
| e2022_artemis1 | Gives Artemis II 2026 a real parent. Source: NASA Artemis I page (16 Nov 2022, 25.5 days). |
| e2023_r21_malaria | Gives the 2021 malaria vaccine a follow-up. Source: WHO, 2 Oct 2023 ("second malaria vaccine… following RTS,S"). |

## Decision for every research entry
Status: **kept** · **kept (edited)** · **merged** · **renamed** · **dropped**.

### Sample data already in events.json (4)
| id | decision | why |
|---|---|---|
| e2006_aws_cloud | kept (edited) | Absorbs `e2006_aws_s3`: S3 date and price, from the AWS blog source. |
| e2007_iphone | kept (edited) | Merged with the batch 1 duplicate. Dates added. |
| e2012_alexnet | kept (edited) | Merged with the batch 4 duplicate. Batch 4's numbers (15.3 % vs 26.2 %) and the NeurIPS source were used. |
| e2026_nuit20 | kept | — |

### Batch 1 (15)
| id | decision | why |
|---|---|---|
| e2006_ips_cells | kept (source replaced) | Parent of the CRISPR human-cell edits. |
| e2006_grameen | kept | Parent of M-Pesa. |
| e2007_iphone | merged → existing e2007_iphone | duplicate |
| e2010_chile_miners | kept (orphan) | A key "humanité" exhibit. No defensible link, so it is an open tip. |
| e2012_crispr | kept (source replaced) | Root of the CRISPR branch. |
| e2014_ebola | kept | Crisis → `solved_by` Ervebo. |
| e2015_paris_agreement | kept (source replaced) | Climate hub. |
| e2015_falcon9_landing | kept | → DART. |
| e2016_ligo | kept (orphan) | A major discovery and the only `wall` kind in 2016. Nothing in the dataset follows from it yet. |
| e2017_transformer | kept | AI hub. |
| e2019_ervebo | kept | Response to Ebola. Guinea trial confirmed on the EMA page, so Ahmed's "à confirmer" is closed. |
| e2020_covid19 | kept | Crisis → `solved_by` mRNA. |
| e2020_mrna_vaccine | kept | — |
| e2020_alphafold | kept | — |
| e2022_nif_ignition | dropped | No link to anything in the dataset, and 2022 was full. A good seed for the future pipeline if Malak wants one (re-add with its LLNL source). |

### Batch 2 (21)
| id | decision | why |
|---|---|---|
| e2008_seed_vault | kept (orphan) | Gives 2008 a positive exhibit next to the crisis. Open tip. |
| e2009_kepler | kept | → Webb. |
| e2011_rinderpest | kept (edited, orphan) | Only the second disease ever eradicated. The unsourced "vaccination" phrase is removed. |
| e2014_philae | dropped | No link, and space already has 8 events. |
| e2014_ice_bucket | dropped | No link. The NEK1 discovery year is unconfirmed. |
| e2016_kigali | kept | Paris → Kigali → ozone. |
| e2018_tham_luang | dropped | No link. The Chile rescue already tells the "rescue" story. |
| e2019_notre_dame_fire | kept (edited) | Crisis → `solved_by` reopening. "Spire destroyed" added from the source. |
| e2021_ingenuity | kept (edited) | Smartphone chip fact added (Qualcomm/JPL source) → edge from the iPhone. |
| e2021_malaria_vaccine | kept | → R21 (2023). |
| e2022_jwst | kept (edited) | Exoplanet WASP-96 b added (NASA source) to support the Kepler edge. |
| e2022_dart | kept | — |
| e2022_gbf | dropped | No defensible edge: the CBD press release does not mention Paris, so a Paris → GBF link would be a guess. Climate already has 5 events. |
| e2023_casgevy | kept (edited) | "Own stem cells edited in the lab" from the MHRA page. |
| e2023_ozone | kept, **kind crisis → discovery** | It is a success story: a scientific assessment shows the healing. Linked from Kigali (the assessment counts Kigali's 0.3–0.5 °C). |
| e2023_electric_cars | kept | ← Nissan LEAF. |
| e2024_notre_dame_reopen | kept | — |
| e2024_lenacapavir | dropped | No link in the dataset, and 2024 has 4 strong events. A good future seed (HIV prevention). |
| e2024_nobel_chemistry | kept, kind human → discovery | Nobel rule (see rules). |
| e2025_renewables | kept, **renamed** "Le soleil et le vent dépassent le charbon", kind invention → human | Source changed (see above). A worldwide shift is a collective achievement. |
| e2026_artemis2 | kept (edited) | Crew not named in full. ← Artemis I. |

### Batch 3 (29)
| id | decision | why |
|---|---|---|
| e2006_aws_s3 | merged → e2006_aws_cloud | duplicate |
| e2007_mpesa | kept, domain economy → society | ← Grameen (M-Pesa began as a microfinance repayment pilot). |
| e2008_lehman_crisis | kept, domain economy → society | **Unresolved crisis hook** (financial fragility). Its only follow-up is Bitcoin, a protest, not a fix. |
| e2009_bitcoin | kept, domain computing | Source replaced (Ledger → Bitcoin wiki + white paper). |
| e2009_h1n1 | dropped | Its response is not in the dataset. COVID already carries the pandemic story. |
| e2010_synthetic_cell | dropped | No defensible link. |
| e2010_deepwater_horizon | dropped | A disaster with no response event in the dataset. |
| e2010_haiti_earthquake | dropped | A pure natural disaster. |
| e2011_tunisian_revolution | kept | → Quartet (the team is Tunisian too). |
| e2011_fukushima | dropped | Disaster. Its energy consequences are not sourced in the dataset. |
| e2013_cultivated_burger | dropped | No link (Post used muscle stem cells, not iPS). 2013 now holds the CRISPR human-cell exhibit. A good future seed. |
| e2014_malala | kept | → future `e2031_offline_assistant` (fiction edge: education). |
| e2015_sdgs | dropped | No causal edge we could source. 2015 was society-heavy. |
| e2015_tunisia_quartet | kept | — |
| e2016_alphago | kept | AI thread. |
| e2016_gotthard | dropped (engineering → transport if re-added) | No link. Transport is covered by LEAF → EVs. |
| e2017_car_t | dropped | Its only link (to Casgevy, both ex-vivo cell therapies) was too thin. |
| e2017_wannacry | kept | **Unresolved crisis hook** (cybersecurity). Bitcoin `caused` it (the ransom was paid in bitcoin, per CISA). |
| e2018_gdpr | kept | → EU AI Act. |
| e2020_locust_upsurge | dropped (agriculture → biology if re-added) | The response is inside the event itself. No link. |
| e2020_black_summer | dropped | Disaster. |
| e2020_solar_cheapest | kept | → renewables 2025. |
| e2021_golden_rice | dropped (agriculture → biology if re-added) | No link, and the vitamin A claim was unsourced. |
| e2022_ukraine_war | dropped | War, as the brief requires. |
| e2022_chatgpt | kept | AI thread. |
| e2022_pig_heart | dropped | We could not source a CRISPR link, so it would be an orphan. 2022 was full. |
| e2023_hottest_year | kept (orphan) | **Unresolved crisis hook** (climate). Kept as an open tip on purpose. |
| e2023_turkey_syria_quake | dropped | A pure natural disaster. |
| e2024_paris_olympics | dropped | No link. Culture keeps Notre-Dame. |

### Batch 4 — AI growth (15)
| id | decision | why |
|---|---|---|
| e2006_deep_belief_nets | dropped | AI cut. Hinton's role is carried by the AlexNet → Nobel Physics edge. |
| e2011_watson | dropped | AI cut |
| e2011_siri | dropped | AI cut |
| e2012_alexnet | merged → existing e2012_alexnet | duplicate (batch 4 numbers kept) |
| e2014_gan | dropped | AI cut |
| e2015_resnet | dropped | AI cut |
| e2018_bert | dropped | AI cut |
| e2019_gpt2 | dropped | AI cut |
| e2020_gpt3 | dropped | AI cut |
| e2022_stable_diffusion | dropped | AI cut |
| e2023_gpt4 | dropped | AI cut |
| e2024_nobel_physics | kept, kind human → discovery | Nobel rule. ← AlexNet. |
| e2024_eu_ai_act | kept | ← ChatGPT, GDPR. |
| e2025_deepseek_r1 | dropped | AI cut |
| e2025_imo_gold | kept | ← Transformer, AlphaGo. |

Batch 4's growth tables (B1–B4) are not events, so they are untouched. The Stanford AI Index figures still need the official source before they are shown.

## Crises (15 in WP2 → 6 kept)
- **Solved** (`solved_by`): Ebola → Ervebo · COVID-19 → mRNA vaccine · Notre-Dame fire → reopening.
- **Unresolved hooks for the future rooms**: Lehman 2008 (finance), WannaCry 2017 (cyber), hottest year 2023 (climate).
- **Reclassified**: ozone → `discovery`.
- **Dropped**: Ukraine (war), Haiti and Türkiye–Syria earthquakes and Black Summer (natural disasters), Deepwater Horizon, Fukushima, H1N1 and locusts (no response event in the dataset).

## Edges (38)
`led_to` = "a mené à" · `solved_by` = "résolu par" · `caused` = "a causé". Edges 1–3 already existed. Edges into `e2031_offline_assistant` are fiction links into the future rooms.

| # | from | type | to | reason |
|---|---|---|---|---|
| 1 | e2007_iphone | led_to | e2031_offline_assistant | A computer in every pocket: the device the offline assistant runs on. |
| 2 | e2012_alexnet | led_to | e2031_offline_assistant | Deep learning is the technique behind today's AI assistants. |
| 3 | e2026_nuit20 | led_to | e2031_offline_assistant | Fiction: Nuitudiants of 2026 among the builders. |
| 4 | e2006_grameen | led_to | e2007_mpesa | M-Pesa began in 2005 as a pilot to let microfinance borrowers (Faulu Kenya) repay small loans by phone: microcredit's bet on the unbanked, moved onto the phone. |
| 5 | e2007_iphone | led_to | e2021_ingenuity | Ingenuity's flight computer is a Qualcomm Snapdragon 801, a smartphone chip: the smartphone boom made light, powerful processors cheap enough to fly on Mars. |
| 6 | e2006_aws_cloud | led_to | e2022_chatgpt | ChatGPT is served to millions from rented cloud data centres (Microsoft Azure): the on-demand cloud model that AWS opened in 2006. |
| 7 | e2008_lehman_crisis | led_to | e2009_bitcoin | Bitcoin's first block embeds The Times headline of 3 Jan 2009, "Chancellor on brink of second bailout for banks": a response to the 2008 banking crisis. |
| 8 | e2009_bitcoin | caused | e2017_wannacry | WannaCry demanded its ransom in bitcoin (about $300 each): cryptocurrency made hard-to-trace ransom payments possible at scale. |
| 9 | e2009_kepler | led_to | e2022_jwst | Kepler showed that planets around other stars are common; reading their atmospheres became a Webb goal, and its first release included exoplanet WASP-96 b's atmosphere. |
| 10 | e2015_falcon9_landing | led_to | e2022_dart | DART was launched on a Falcon 9, the rocket family whose first stage learned to land back for reuse in 2015. |
| 11 | e2022_artemis1 | led_to | e2026_artemis2 | Artemis I flew the SLS rocket and Orion capsule around the Moon without crew; Artemis II flies the same system with four astronauts on board. |
| 12 | e2010_nissan_leaf | led_to | e2023_electric_cars | The LEAF, sold from December 2010 as a mass-market electric car, opened the market that reached about 14 million electric car sales in 2023. |
| 13 | e2011_tunisian_revolution | led_to | e2015_tunisia_quartet | The Nobel committee honours the Quartet for building a pluralistic democracy in Tunisia after the 2011 revolution. |
| 14 | e2012_crispr | led_to | e2013_crispr_human_cells | The 2012 programmable Cas9 'scissors' were adapted within months to edit the genome of human cells. |
| 15 | e2006_ips_cells | led_to | e2013_crispr_human_cells | Among the first human cells edited with CRISPR were iPS cells (Mali et al., 2013): Yamanaka's reprogrammed cells became a test bed for gene editing. |
| 16 | e2013_crispr_human_cells | led_to | e2023_casgevy | Casgevy edits the patient's own blood stem cells with CRISPR-Cas9 in the lab: the human-cell editing first shown in 2013. |
| 17 | e2012_crispr | led_to | e2023_casgevy | UK regulator MHRA: Casgevy is the first licensed medicine that uses CRISPR, whose inventors won the 2020 Nobel Prize. |
| 18 | e2012_alexnet | led_to | e2016_alphago | AlphaGo's policy and value networks are deep convolutional networks; its Nature paper cites AlexNet. |
| 19 | e2012_alexnet | led_to | e2024_nobel_physics | Geoffrey Hinton, 2024 physics laureate, co-authored AlexNet, the 2012 result that proved his neural-network ideas at scale. |
| 20 | e2016_alphago | led_to | e2020_alphafold | DeepMind started its protein-folding project in 2016, right after the AlphaGo match, with the same leadership. |
| 21 | e2016_alphago | led_to | e2025_imo_gold | DeepMind's maths line grew from AlphaGo: AlphaProof (built on AlphaZero, AlphaGo's successor) reached IMO silver in 2024 before Gemini Deep Think reached gold in 2025. |
| 22 | e2017_transformer | led_to | e2020_alphafold | AlphaFold 2's core 'Evoformer' blocks are built largely on attention, the mechanism the Transformer introduced. |
| 23 | e2017_transformer | led_to | e2022_chatgpt | GPT stands for Generative Pre-trained Transformer: ChatGPT is built on the 2017 architecture. |
| 24 | e2017_transformer | led_to | e2025_imo_gold | Gemini models 'build on top of Transformer decoders' (Gemini technical report, citing Vaswani et al. 2017). |
| 25 | e2020_alphafold | led_to | e2024_nobel_chemistry | Hassabis and Jumper share the 2024 chemistry Nobel for AlphaFold 2, presented in 2020. |
| 26 | e2022_chatgpt | led_to | e2024_eu_ai_act | After ChatGPT, the European Parliament added rules for general-purpose AI models (June 2023 position), which are in the final AI Act. |
| 27 | e2018_gdpr | led_to | e2024_eu_ai_act | The AI Act follows the GDPR model of EU-wide rules with fines, and is designed to apply alongside it. |
| 28 | e2014_ebola | solved_by | e2019_ervebo | Ervebo was tested during the 2014�2016 West African outbreak (notably in Guinea) and recommended in 2019 (EMA). |
| 29 | e2020_covid19 | solved_by | e2020_mrna_vaccine | The first mRNA vaccine was authorised less than a year after the pandemic was declared. |
| 30 | e2021_malaria_vaccine | led_to | e2023_r21_malaria | WHO: R21 is the second malaria vaccine it recommends, following RTS,S (2021), to meet demand that far exceeds RTS,S supply. |
| 31 | e2019_notre_dame_fire | solved_by | e2024_notre_dame_reopen | Five years of work by craftspeople, funded by donations from all over the world, reopened the cathedral on 7 Dec 2024. |
| 32 | e2015_paris_agreement | led_to | e2016_kigali | UNEP called Kigali the largest climate breakthrough since Paris: the single biggest step towards the well-below-2 �C target agreed there. |
| 33 | e2015_paris_agreement | led_to | e2018_school_strike | Greta Thunberg's school strike demanded that Sweden cut its emissions in line with the Paris Agreement. |
| 34 | e2016_kigali | led_to | e2023_ozone | Kigali amended the Montreal Protocol; the 2023 UN assessment of that protocol confirms the ozone recovery and counts Kigali's expected 0.3�0.5 �C of avoided warming. |
| 35 | e2020_solar_cheapest | led_to | e2025_renewables | Science credits falling prices that made solar and wind the cheapest power in much of the world for the 2025 renewables surge. |
| 36 | e2007_mpesa | led_to | e2031_offline_assistant | Fiction: M-Pesa proved basic phones can deliver services to people with no infrastructure; the offline assistant does the same for school. |
| 37 | e2014_malala | led_to | e2031_offline_assistant | Fiction: Malala's fight for girls' education is the goal the offline school assistant serves. |
| 38 | e2022_chatgpt | led_to | e2031_offline_assistant | Fiction: ChatGPT made talking with an AI assistant ordinary; the 2031 assistant is a small one that needs no Internet. |

## Stats (output of `python pipeline/network_report.py --past --markdown`)

### Events per year
| year | events | wall (discovery/crisis) | floor (invention/human) | note |
|---|---|---|---|---|
| 2006 | 3 | 1 | 2 |  |
| 2007 | 2 | 0 | 2 | no mix |
| 2008 | 2 | 1 | 1 |  |
| 2009 | 2 | 1 | 1 |  |
| 2010 | 2 | 0 | 2 | no mix |
| 2011 | 2 | 0 | 2 | no mix |
| 2012 | 2 | 2 | 0 | no mix |
| 2013 | 1 | 1 | 0 | no mix |
| 2014 | 2 | 1 | 1 |  |
| 2015 | 3 | 0 | 3 | no mix |
| 2016 | 3 | 1 | 2 |  |
| 2017 | 2 | 1 | 1 |  |
| 2018 | 2 | 0 | 2 | no mix |
| 2019 | 2 | 1 | 1 |  |
| 2020 | 4 | 2 | 2 |  |
| 2021 | 2 | 0 | 2 | no mix |
| 2022 | 4 | 1 | 3 |  |
| 2023 | 5 | 2 | 3 |  |
| 2024 | 4 | 2 | 2 |  |
| 2025 | 2 | 1 | 1 |  |
| 2026 | 2 | 0 | 2 | no mix |

### Events per domain
| domain | events |
|---|---|
| computing | 10 |
| society | 10 |
| space | 8 |
| biology | 7 |
| health | 7 |
| climate | 5 |
| transport | 2 |
| culture | 2 |
| energy | 2 |

### Events per kind
| kind | events |
|---|---|
| invention | 19 |
| human | 16 |
| discovery | 12 |
| crisis | 6 |

### Edges per type
| type | edges |
|---|---|
| led_to | 34 |
| solved_by | 3 |
| caused | 1 |

Total: 53 events, 38 edges touching them.
Orphans (no edge at all): 5 → e2008_seed_vault, e2010_chile_miners, e2011_rinderpest, e2016_ligo, e2023_hottest_year
Crises: 6 — solved: e2014_ebola, e2019_notre_dame_fire, e2020_covid19 — unresolved (hooks for the future): e2008_lehman_crisis, e2017_wannacry, e2023_hottest_year
Past open tips (no successor yet — generate_future.py extends these): 24

Future rooms are not counted here. `e2031_offline_assistant` has 6 past parents (iPhone, AlexNet, Nuit de l'Info, M-Pesa, Malala, ChatGPT). The 24 past open tips, including the 3 unresolved crises, are what `generate_future.py` extends.
