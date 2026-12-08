# KundliFlow (MyAstro) — Vedic Accuracy Audit & Engines / AI Roadmap

> Comprehensive engineering & Jyotish audit of `@astro/engine`, `@astro/tools`, `@astro/facts`, `@astro/rules`, `@astro/kb`, `@astro/agent`, and `apps/api`, detailing verified P0 calculation fixes, core new predictive compute engines, AI accuracy upgrades, and future empirical milestones.

---

## Executive Summary

KundliFlow already provides a strong deterministic and neuro-symbolic foundation:
- **Level 1 (`@astro/engine`)**: Swiss Ephemeris WASM (`Moshier`) + `astronomy-engine` fallback, 20 divisional charts (`D1`–`D60`), Shadbala/Bhavabala, Ashtakvarga (BAV/SAV/Prastara/Shodhana), Vimshottari/Yogini/Chara/Sudarshana Dashas, Sripati Chalit, Panchang, Varshaphal + 36 Sahams, Arudha Padas, Upagrahas, Special Lagnas, Navatara, Gochara Vedha, Kakshya transits, and Three-Pair Ayurdaya.
- **Level 2 (`@astro/facts` + `@astro/rules`)**: In-memory SQLite `ChartWorkspace` graph + 537 YAML rules.
- **Level 3 (`@astro/tools` + `@astro/agent`)**: Narayana/Sudasa/Drigdasa/Shoola/Kalachakra/Ashtottari Dashas, Dual-School Tajaka (PVR + Neelakantha PVB, Tri-Pataki, Maasa Pravesh, 60-Hr), Sarvatobhadra Chakra, K.N. Rao checklists, 4-Layer Convergence Matrix + 18-month Forward Timeline, Relational Verifier, and Adversarial Critic.

However, deep inspection uncovered **silent calculation bugs** in existing engines, **missing high-precision Jyotish systems** (complete KP Placidus + ABCD + CSL, Bhrigu Nandi Nadi, Exact Degree Transit/Station/Eclipse hits, Graha Yuddha/Yogi/Avayogi/Dagdha/Mrityu Bhaga), and **7 neuro-symbolic AI bottlenecks** (stale transits in `/api/ask`, missing Rahu/Ketu agency in convergence, flat additive scoring without promise ceiling, single-lens compound prefetch, cross-perspective verifier loopholes, unused `kb_embedding`, and disconnected calibration).

---

## Implementation Status Tracker

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 1 (P0 Fixes)** | Live transits in `/api/ask`, D60 sign fix + 60 deities, Ingress-based Murthi Nirnaya, BPHS Shadbala + Ishta/Kashta Phala, unified Ashtakvarga Shodhana (`Virgo = 5`), true-Ascendant Gulika/Mandi, Vish/Chandra Grahan/Neecha Bhanga/Chara/Arudha/Varshaphal/Vipareeta Vedha fixes | **Completed** |
| **Phase 2 (Core New Engines)** | Complete KP Engine (Placidus cusps, 4-level ABCD, Untenanted, Node agency, CSL promise, Ruling Planets), Bhrigu Nandi Nadi + Bhrigu Bindu, Exact Degree Transit/Nodal/Station/Eclipse Engine, Micro-Conditions Engine (Graha Yuddha, Yogi/Avayogi/Sahayogi/Dagdha, Mrityu Bhaga, 64th Navamsha) | **Completed** |
| **Phase 3 (AI Precision)** | Rahu/Ketu Node Agency + Nakshatra Lord + Hierarchical Promise Ceiling in `convergence-engine.ts`, Compound multi-lens parallel prefetch + Top-5 rule findings in `loop.ts`, Perspective-scoped + Active Dasha + Dignity verifier in `verifier.ts`, Internal `synthesis_plan` scratchpad, Journal Bootstrap CI integration | **Completed** |
| **Phase 4 (Empirical Mastery)** | Birth Time Rectification (BTR) Multi-Event Solver, Dasha Pravesha Chakra + BPHS Ch. 46 Conditional Dashas + 8-Karaka + Level 5 Prana Dasha, Prashna (Horary) + Full Multi-Chart Synastry, Hybrid Dense+FTS5 RAG (`kb_embedding`) + Pattern KB, Chart-DNA Calibration + 50–100 Public-Chart Historical Benchmark | **Planned** |

---

## Phase 1 — P0 Accuracy Bugs & Classical Fixes

| # | Bug / Approximation | Root Cause & File | Exact Classical Fix |
| :--- | :--- | :--- | :--- |
| 1.1 | **Stale Transits in AI Q&A** | `apps/api/src/routes/chat.ts` reused `snap.level1.transits` frozen at profile creation time. | Recompute live `transits` on every `POST /api/ask` using server ephemeris + `natal.ayanamsa.id` and inject live `transits` + `ephemeris` into `ChartWorkspace` and `EngineSession`. |
| 1.2 | **Ayanamsa & Node Overrides** | `packages/engine/src/transits/index.ts` and `packages/tools/src/engine-session.ts` hardcoded `'lahiri'` and `meanNode`. | Accept `settings?: { ayanamsa?: AyanamsaId; nodeType?: 'mean' \| 'true' }` in `computeTransits` and propagate `this.natal.ayanamsa.id` in `EngineSession`. |
| 1.3 | **D60 Shashtiamsha Sign Error** | `packages/engine/src/vargas/index.ts` computed `part % 12` from Aries instead of natal sign. | Compute `(signIndex + part) % 12` (BPHS Ch. 6 v. 33–34) and export all 60 `SHASHTIAMSHA_DEITIES` + `getShashtiamshaDeity(lon)` (reversing in even signs). |
| 1.4 | **Ingress-Based Murthi Nirnaya** | `packages/tools/src/sbc-and-family.ts` used *today's* Moon instead of Moon at slow-planet sign ingress. | Binary-search exact ingress JD per slow planet (`jupiter`, `saturn`, `rahu`, `ketu`, `mars`) in `EngineSession.getSlowPlanetIngressMurthis()`, compute Moon sign at ingress JD, and classify Swarna (`1,6,11`), Rajata (`2,5,9`), Taamra (`3,7,10`), or Loha (`4,8,12`). |
| 1.5 | **BPHS Shadbala & Ishta/Kashta Phala** | `packages/engine/src/shadbala/index.ts` omitted Panchadha Maitri in Saptavargaja, Drekkana Bala, D9 Ojhayugma, continuous Natonnata, Tribhaga, Abda/Masa/Vara/Hora, exact Declination Ayana Bala, Chesta Kendra speed curve, and Ishta/Kashta Phala. | Implement authentic BPHS Ch. 27–39 sub-components using `computePanchadhaFriendship`, exact equatorial declination ($\sin\delta = \sin\beta\cos\varepsilon + \cos\beta\sin\varepsilon\sin\lambda$), continuous Natonnata/Paksha/Tribhaga/Abda-Masa-Vara-Hora, Chesta curve, and Ishta/Kashta Phala ($\sqrt{\text{Uchcha} \times \text{Chesta}}$), preserving golden fixture ratios. |
| 1.6 | **Ashtakvarga Virgo Gunakara & Shodhana Split** | `ashtakvarga/index.ts` had Virgo = `6` (`shodhana.ts` had `5`) and duplicated Trikona/Ekadhipatya reduction logic with differing zero-bindu rules. | Standardize Virgo Rashi Gunakara = `5` and unify `ashtakvarga/index.ts` to delegate directly to `shodhana.ts`. |
| 1.7 | **True-Ascendant Gulika & Mandi** | `packages/engine/src/natal/upagrahas.ts` used `sunLon + minutes * 0.25` linear approx and put Mandi at midpoint of Gulika's 1/8th slot. | Compute exact segment timestamps (1/8th for Gulika; 30-ghati weekday offsets `[26,22,18,14,10,6,2]` day / `[10,6,2,26,22,18,14]` night for Mandi) and solve true sidereal Ascendant via `eph.angles(jd, lat, lon)` when `eph` is supplied. |
| 1.8 | **Vish Yoga Inverted Aspect** | `packages/engine/src/natal/yogas.ts` computed `houseFrom(saturn, moon)` instead of `houseFrom(moon, saturn)`. | Measure `houseFrom(moon.signIndex, saturn.signIndex)` so Saturn's 3rd and 10th aspects cast forward from Saturn onto Moon. |
| 1.9 | **Chandra Grahan Cross-Sign** | `packages/engine/src/natal/yogas.ts` used `moon.signIndex === rahu.signIndex` after matching `sep <= 12°`, mislabeling Ketu eclipses near sign cusps. | Select node by `sepMoonRahu <= sepMoonKetu ? 'Rahu' : 'Ketu'`. |
| 1.10 | **Neecha Bhanga Exaltation Lord** | `packages/engine/src/natal/yogas.ts` mapped Scorpio (`7`) exaltation lord to `'moon'` (Moon is debilitated in Scorpio). | Map each debilitated planet to the lord of its true exaltation sign (`sun->mars`, `moon->venus`, `mars->saturn`, `mercury->mercury`, `jupiter->moon`, `venus->jupiter`, `saturn->venus`) and also check D9 exaltation. |
| 1.11 | **Chara Dasha AD Direction & Cycle 2** | `packages/engine/src/dasha/chara.ts` used `DIRECT_SIGNS.has(signIdx)` instead of 9th-from-MD-sign for Antardasha direction, and ended at 12 signs. | Use `DIRECT_SIGNS.has((signIdx + 8) % 12)` for AD direction and support optional Cycle 2 (`12 - yrs`) in `EngineSession.getChara()`. |
| 1.12 | **Arudha Dual-Lord & Varshaphal Vara Pati & Vipareeta Vedha** | `arudha.ts` hardcoded Mars/Saturn for Sc/Aq; `varshaphal.ts` used civil midnight weekday; `vedha.ts` lacked Vipareeta Vedha. | Resolve Sc/Aq stronger co-lord in `arudha.ts`; compute sunrise-to-sunrise `varaPati` in `varshaphal.ts`; add `vipareetaVedha` mitigation check in `vedha.ts`. |

---

## Phase 2 — Core Missing Compute Engines

### 2.1 Complete Krishnamurti Paddhati (KP) Engine (`packages/engine/src/kp/significators.ts`)
- **Placidus House Cusps (`C1..C12`)**: Iterative semi-arc trisection from `(ARMC, obliquity, latitude, ayanamsa)` with Sripati fallback above `±65°` latitude, attaching Sign Lord, Star Lord, Sub-Lord, and Sub-Sub-Lord to every cusp.
- **4-Level Significators (A, B, C, D)**:
  - **Level A**: Planets in the Star (Nakshatra) of occupants of house `H`.
  - **Level B**: Occupants of house `H`.
  - **Level C**: Planets in the Star of the owner of house `H`.
  - **Level D**: Owner of house `H`.
  - Tracks **Untenanted Planets** (no other planet occupies their Nakshatras -> strong direct house delivery) and **Rahu/Ketu KP Agency** (conjunction, aspect, star lord, sign lord).
- **Cuspal Sub-Lord (CSL) Domain Promise**: Deterministic evaluation for `career`, `marriage`, `wealth`, `property`, `children`, `education`, `foreign`, `health`, and `litigation`.
- **KP Ruling Planets (RP)**: Query-time Day Lord (sunrise-to-sunrise) + Lagna Sign/Star/Sub + Moon Sign/Star/Sub.

### 2.2 Bhrigu Nandi Nadi (BNN) & Bhrigu Bindu (`packages/engine/src/natal/bnn.ts`)
- **Bhrigu Bindu**: Exact midpoint from Rahu to Moon (`norm360(rahuLon + norm360(moonLon - rahuLon) / 2)`) + trine/opposition sensitivity points.
- **Directional Karaka Flow Graph**: For `saturn` (Karma), `jupiter` (Jeeva), `venus` (Spouse/Wealth), `mars` (Partner/Drive), and `mercury` (Intellect/Trade):
  - **1-5-9 Trines** ordered by ascending degree in sign (early-to-late life manifestation sequence),
  - **2nd** (next phase), **12th** (behind/hidden support), **7th** (opposition), **3-11** links, and **Retrograde previous-sign linkage**.
  - **Transit Trigger Overlay**: Transiting slow planets hitting BNN Karaka trines or `±3°` of Bhrigu Bindu.

### 2.3 Exact Degree Transit, Nodal Ingress, Station & Eclipse Engine (`packages/engine/src/transits/precision.ts`)
- Scans `[fromIso, toIso]` (up to 36 months) to 1-day resolution using `natal.ayanamsa.id`:
  1. **Slow-Mover Sign Ingresses** for **Jupiter, Saturn, Rahu, and Ketu**.
  2. **Exact Degree Conjunction & Parashari Aspect Passes (`≤ 2.5°` orb)** of transiting Jupiter, Saturn, Rahu, Ketu, and Mars over natal planets, Lagna degree, and Bhrigu Bindu.
  3. **Planetary Stations (Stambhana)** when Jupiter, Saturn, or Mars turns retrograde/direct (flagged when within `3°` of natal points).
  4. **Solar & Lunar Eclipse Activation Hits** (`±5°` of natal Lagna, Sun, Moon, or planets during Syzygy near the nodal axis).

### 2.4 Micro-Conditions Engine (`packages/engine/src/natal/micro-conditions.ts`)
- **Graha Yuddha (Planetary War)**: Pairs among Mars–Saturn `< 1°` apart; victor determined by northernmost **equatorial declination** $\delta$.
- **Yogi / Avayogi / Sahayogi / Dagdha Rashi**: Seshadri Iyer point `Sun + Moon + 93°20'`, Yogi, Duplicate Yogi, Avayogi (6th Vimshottari planet), Sahayogi, plus Tithi-based **Dagdha (Burnt) Signs** and afflicted natal planets/houses.
- **Mrityu Bhaga**: Classical sign-specific sensitive degrees (`±1°`) for all 9 grahas + Lagna.
- **64th Navamsha (Khara)**: 8th-from-Lagna / 8th-from-Moon in D9 (4th sign from Moon/Lagna in D9).

---

## Phase 3 — AI Prediction Accuracy Upgrades

1. **Rahu/Ketu Node Agency & Nakshatra Lord Activation (`packages/tools/src/convergence-engine.ts`)**:
   - `resolveEffectivePlanetHouses(natal, p)` resolves Rahu/Ketu via occupied house + conjoined planets + sign dispositor, plus Nakshatra Lord secondary activation across all timing windows.
2. **Multi-Factor Natal Promise + Hierarchical Promise Ceiling (`packages/tools/src/convergence-engine.ts`)**:
   - Domain Promise integrates house lord, occupants, aspects, KP Cuspal Sub-Lord verdict, BNN Karaka trine flow, Shadbala Ishta/Kashta Phala, and Micro-Conditions (Dagdha/Mrityu Bhaga/Graha Yuddha/Yogi).
   - Weak Natal Promise (`< 40`) imposes a mathematical ceiling (`score <= 58`, blocks `'Peak Window'`, caps conviction at `'Conditional'`).
   - `buildForwardTimeline` merges BAV bindus, Rahu/Ketu/Nakshatra agency, and `getPrecisionTransitEvents()` exact degree hits.
3. **Compound Multi-Lens Parallel Prefetch & Top Rule Findings (`packages/agent/src/loop.ts`)**:
   - Compound queries prefetch convergence matrices for both primary and secondary domain skills in parallel, and inject micro-conditions plus top 5 domain YAML rule findings directly into Turn-1 context.
4. **Perspective-Scoped Verifier + Active Dasha & Dignity Checkers (`packages/agent/src/verifier.ts`)**:
   - Prevents cross-perspective house conflation (`"in your natal/D1 chart, Saturn is in H4"` verified strictly against D1, while explicit D9/Chalit/Moon/Transit perspectives validate against their respective perspectives).
   - Validates active Mahadasha claims against `dasha.current.maha`, D1 exaltation/debilitation claims against actual D1 sign, and enforces `birth_time_certainty` disclosure when `timeCertainty` is `'approx'` or `'unknown'`.
5. **Internal `synthesis_plan` Scratchpad (`packages/agent/src/types.ts`, `llm.ts`, `loop.ts`)**:
   - Forces structured Engine/Brake, D1/Varga/KP/BNN reconciliation before emitting JSON, stripped cleanly before returning `AskResult`.
6. **Personal Journal Bootstrap Calibration Wiring (`packages/tools/src/server.ts`)**:
   - `inspect_journal_insights()` runs `runCalibrationAnalysis()` when sufficient journal logs exist (`>= 3` entries) and surfaces bootstrap mood/energy patterns.

---

## Verification Summary (Phases 1–3)

- **Monorepo Vitest Suite**: `23` test files passed, `147` tests passed (`0` failures, `0` skipped), including `packages/engine/test/accuracy_upgrades.test.ts` (11 tests) and `packages/agent/test/accuracy-eval.test.ts` (19 tests).
- **TypeScript (`tsc --noEmit`)**: `0` errors in `packages/engine`, `packages/tools`, and `packages/agent`; `apps/web` matches the exact `24` pre-existing legacy baseline errors (`0` new errors).
- **Bundles**: `apps/api/dist/index.js` built cleanly (`esbuild`); `apps/web/dist/` built cleanly (`vite build`) with `0` `.wasm` files in `apps/web/dist/assets/`.

---

## Phase 4 — Future Roadmap Milestone (Planned)

The following high-impact capabilities are scoped for the next engineering milestone:

1. **Birth Time Rectification (BTR) Multi-Event Grid Solver**:
   - Sweep `±20 min` around recorded birth time in 15–30s increments, scoring candidate birth times simultaneously against Pranapada-Lagna trine/opposition, Kunda, Varga Lagna flips (`D9`/`D10`/`D7`/`D4`/`D12`), Vimshottari/Varga Narayana Dasha alignment with dated `life_events`, and KP Cuspal Sub-Lords.
2. **Dasha Pravesha Chakra & BPHS Ch. 46 Conditional Dashas**:
   - Cast exact entry charts when Mahadashas and Antardashas commence; implement automatic applicability checks & calculations for *Shodashottari*, *Dwadashottari*, *Panchottari*, *Shatabdika*, *Chaturashiti Sama*, *Dwisaptati Sama*, and *Shashtihayani* Dashas, Lagna Vimshottari, Level 5 Prana Dasha, and Jaimini 8-Karaka Scheme.
3. **Prashna (Horary) & Multi-Chart Synastry / Composite Timing**:
   - Dedicated Horary endpoint combining KP 1–249 + Ruling Planets + Tajika Ithasala + Prashna Marga Trisphuta.
   - Multi-profile synastry comparing D9-to-D1 overlays, Manglik cross-cancellation, mutual Ashtakvarga bindus, and synchronized marriage/progeny/career Dasha windows across partners.
4. **Hybrid Dense+FTS5 RAG (`kb_embedding`) & Multi-Factor Pattern KB**:
   - Populate `kb_embedding` in `packages/kb/src/store.ts` with dense embeddings and Reciprocal Rank Fusion (`BM25 + Cosine`), plus a classical multi-factor signature index (e.g., `10L_in_8H + D10_strong + Saturn_aspect`).
5. **Chart-DNA System Calibration & 50–100 Chart Historical Backtest Benchmark**:
   - Persist per-profile system reliability weights from retrospective `life_events` across all timing engines, log prediction outcomes for post-window calibration, and establish a Rodden AA/A 50–100 chart backtest harness measuring top-window hit-rate and Brier calibration score.
