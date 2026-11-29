# KundliFlow Android — UI Alignment, Side Drawer & Low-Touch Scroll Audit (v6)

> **Date:** 2026-11-29  
> **Scope:** Native Jetpack Compose Android App (`apps/android/`) on compact phone viewports (`360–412 dp` width)  
> **Core Goal:** Fix congested/misaligned narrow-screen layouts (starting with the hamburger Side Drawer) by adopting a **"Data Below Title"** vertical stacking standard with generous spacing, and **gradually reduce taps-to-information** via spacious, continuous vertical scrolls across the 4 primary tabs (`Today`, `Chart`, `Time`, `Journal`) without dumping everything onto a single screen at once.

---

## 1. Root-Cause Diagnosis: Why Screens & the Side Drawer Feel Congested

On typical Android phones (`360 dp` logical width, often with `1.10×–1.25×` system font scale):
- The left `ModalDrawerSheet` is currently `310 dp` wide (`KundliFlowShell.kt:155`). After `16 dp` horizontal padding (`278 dp` usable) and `14 dp` inner card padding, cards inside the drawer have only **`250 dp`** of horizontal space.
- Trying to render **Cinzel uppercase titles + inline status pills + right-aligned action buttons/metrics** on a single horizontal `Row` inside `250–320 dp` causes:
  1. **Crushed/wrapped badges** (e.g., `● Flowing` wrapping onto two tall lines beside long profile names).
  2. **Truncated titles & jagged badge alignment** (inline badges after variable-length titles never line up vertically).
  3. **Flat vertical rhythm** (`Arrangement.spacedBy(12.dp)` everywhere in the drawer removes Gestalt grouping between sections).
  4. **Excessive touch depth (2–4 taps)** because related information (Yogas, full Shadbala, 9-Graha table, Bhava Chalit, full Gochar, Year Scrub) is hidden behind drawer links, sub-tabs, and mode toggles instead of unfolding naturally on vertical scroll.

---

## 2. Detailed Side Drawer Audit (`KundliFlowShell.kt`)

| # | Location | Current Issue | Concrete Fix ("Data Below Title" + Apt Space) |
| :--- | :--- | :--- | :--- |
| **D1** | Active Profile Card ([KundliFlowShell.kt:209-288](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/shell/KundliFlowShell.kt#L209-L288)) | Packs **3 items on 1 horizontal row** (`activeProfileName` in Cinzel `titleLarge` + `● Band` pill + `Edit >` pill) inside `250 dp` without `weight(1f, fill = false)` on the name. Names ≥ 8 chars crush the band pill and misalign `Edit >`. Subtitles clip at `maxLines = 1`. | **Stack vertically:** Row 1 = Profile Name (`weight(1f)`) + compact `Edit` icon/pill. Row 2 (below title) = Sky Band pill (`● Flowing`) + Lagna/Moon summary (`maxLines = 2`). Row 3 = Active chapter subtitle with `6 dp` vertical spacing. |
| **D2** | Flat Section Spacing ([KundliFlowShell.kt:157-165](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/shell/KundliFlowShell.kt#L157-L165)) | Every block uses identical `12 dp` spacing, so section headers (`YOUR ORBIT`, `READING DEPTH`, `EXPLORE & SPECIALIST STUDIOS`) sit just as close to the previous section as to their own content. | Widen sheet to `widthIn(min = 304.dp, max = 328.dp)` (`fillMaxWidth(0.86f)`), use **`20 dp` horizontal padding**, **`22 dp` inter-section gaps**, and **`8 dp` label-to-control gaps** inside grouped containers. |
| **D3** | `DrawerPageItem` Rows ([KundliFlowShell.kt:637-708](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/shell/KundliFlowShell.kt#L637-L708)) | Puts `title` + `badgeText` (`12/24`, `Synced`, `8`) + `>` on **one `~204 dp` row**. Long titles (`Discovery Constellation`, `Settings & Data Vault`) truncate to `"Discovery Con..."` and badges sit at jagged horizontal positions. Row vertical padding (`7 dp`) feels tight. | Give **`title` the full width** on line 1 (`maxLines = 1`). Stack **data/badge + short subtitle cleanly below the title** on line 2 (e.g., `[12/24 lit] · Chart Journey`). Increase vertical padding to **`12 dp`** (`>= 56 dp` touch height) and group items inside clean elevated/recessed cards with subtle dividers. |
| **D4** | Section Label Crowding ([KundliFlowShell.kt:291-302, 379-394](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/shell/KundliFlowShell.kt#L291-L302)) | `YOUR ORBIT` + `3 charts cached` and `READING DEPTH` + `BALANCED (L2)` sit opposite each other on a single narrow row, crowding under font scaling. | Put the section heading on its own clean line and show the brief helper/status line directly underneath (or rely on the active segmented pill without redundant right-hand text). |
| **D5** | Overloaded & Stale Studio List ([KundliFlowShell.kt:464-525](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/shell/KundliFlowShell.kt#L464-L525)) | 8 separate full-screen links live in the drawer; `"Today's Wave & Almanac"` still claims Almanac even though Almanac moved to `Journal` and the button only opens `DayWaveSheet`. | Fix stale copy immediately (`24-Hora Wave Scrubber`), and gradually trim the drawer down to **4–5 true utility/reference destinations** as core data moves inline into the main tab vertical scrolls. |
| **D6** | `TopHeaderBar` Crowding ([KundliFlowShell.kt:722-838](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/shell/KundliFlowShell.kt#L722-L838)) | When `showBackToTodayPill` is visible on `Chart` (`NATAL BLUEPRINT`) or `Journal` (`JOURNAL & RHYTHMS`), Hamburger + Title + `[← Today]` + Search + Avatar collide on one `360 dp` bar. | Give the title `Column` `Modifier.weight(1f)` with `maxLines = 1, overflow = TextOverflow.Ellipsis`, and render `← Back to Today` as a clean compact sub-bar when active rather than squeezing the top bar. |

---

## 3. Cross-Screen Alignment Hotspots ("Data Below Title" Audit)

All narrow-screen single-line collisions found across primary tabs and secondary pages:

| File & Lines | Current Crowded Row | Fix |
| :--- | :--- | :--- |
| [ChartScreen.kt:207-232](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/chart/ChartScreen.kt#L207-L232) | `"Aquarius rising · Moon in Pisces"` + `[Options]` clipped at `maxLines = 1`. | Stack Lagna & Moon cleanly on 2 compact lines beside `[Options]`, or allow `maxLines = 2`. |
| [ChartScreen.kt:586-598](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/chart/ChartScreen.kt#L586-L598) | `4-STEP PATTERN CHAIN` + `SEQUENTIAL SYNTHESIS` on 1 row with **no `weight(1f)`**. | Stack eyebrow `SEQUENTIAL SYNTHESIS` **above** or **below** `4-STEP PATTERN CHAIN` (zero collision). |
| [ChartScreen.kt:652-664](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/chart/ChartScreen.kt#L652-L664) | `KEY YOGAS & STRENGTHS` + `ACTIVE ALIGNMENTS →` on 1 row with **no `weight(1f)`**. | Left `Column(weight(1f))`: Title + count subtitle; right: compact `All →` pill. |
| [TimeScreen.kt:331-349](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/time/TimeScreen.kt#L331-L349) | `UPCOMING ANTARDASHAS` + `Saturn Maha` pill with **no `weight(1f)`**. | Stack `Saturn Mahadasha Sub-Periods` subtitle below `UPCOMING ANTARDASHAS`. |
| [TimeScreen.kt:445-464](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/time/TimeScreen.kt#L445-L464) | `TRANSITS & SKY MOVERS` + `LIVE GOCHAR` pill with **no `weight(1f)`**. | Stack `Live Gochar · Planetary Transits` below `TRANSITS & SKY MOVERS` + compact pill. |
| [TimeScreen.kt:701-707](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/time/TimeScreen.kt#L701-L707) | `● Saturn (2019–2038)` + `Total span: 120 Years` without `weight(1f)`. | Stack or give `weight(1f)` + single-line ellipsize. |
| [TimeScreen.kt:741-772](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/time/TimeScreen.kt#L741-L772) | `TransitsSubPage`: `"Jupiter in Gemini"` + `"H10 Lagna · H4 Moon"` on 1 row without `weight(1f)`, plus raw Material `FilterChip`s. | Stack `H10 from Lagna · H4 from Moon` **below** `Jupiter in Gemini` as a crisp Gold telemetry subtitle; replace raw `FilterChip`s with Stitch rounded pills. |
| [JournalScreen.kt:362-381](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/journal/JournalScreen.kt#L362-L381) | Non-scrollable `Row` of raw Material `FilterChip`s (clips when `#tag ×` is active). | Convert to Stitch-styled `LazyRow` pills. |
| [TimeMachinePage.kt:124-132, 172-176](file:///Users/krish/Developer/MyAstro/apps/android/app/src/main/java/com/kundliflow/app/ui/pages/TimeMachinePage.kt#L124-L132) | Raw `FilterChip` year strip; `m.title` + `m.eventDate` on 1 row without `weight(1f)`. | Replace with Stitch year pills; stack `m.eventDate · m.category` below `m.title`. |

---

## 4. Touch-Count Audit: Where Users Click Too Much Today

Current interaction cost to view key astrological information (starting from app launch on `Today`):

| Astrological Information | Current Path | Current Taps | Target Path (Gradual Vertical Scroll) | Target Taps |
| :--- | :--- | :---: | :--- | :---: |
| **Today's Score Factors ("Why now feels like this")** | Today → Tap Hero or `Scrub 24h` → Sheet | **1–2** | Unfolds directly in `Today` scroll right below the Hero / Check-In | **0** *(scroll)* |
| **All 9 Planet Placements, Degrees & Dignities** | Chart (1) → Tap `Table` toggle (2) → Tap planet (3) | **2–3** | Scroll down `Chart` → Inline 9-Graha Table always visible below Pattern Chain | **1** *(tab + scroll)* |
| **All Active Yogas & Dosha Bhangas** | Chart (1) → Scroll → Tap `Active Alignments` (2) *(or Drawer → Strengths)* | **2–3** | Scroll down `Chart` → Full Active Yogas + Dosha Bhanga list unfolds inline | **1** *(tab + scroll)* |
| **All 7 Shadbala Bars + 337 SAV Grid** | Chart (1) → Tap Strengths (2) → Tap `Power & SAV` tab (3) | **3** | Scroll down `Chart` → Full 7-Planet Shadbala bars + 6×2 SAV grid inline | **1** *(tab + scroll)* |
| **Bhava Chalit Shifts & Avakahada Summary** | Chart (1) → Tap Workbench (2) → Switch tab (3–4) | **3–4** | Scroll down `Chart` → Compact Chalit Shifts + Avakahada summary card inline; deep KP/Varshaphal 1 tap away | **1** *(tab + scroll)* |
| **All 9 Live Transits (Gochar) + Sade Sati** | Time (1) → Tap `Transits` sub-tab (2) | **2** | Scroll down `Time` → Full 9-Planet Gochar + Sade Sati directly in the unified `Time` scroll | **1** *(tab + scroll)* |
| **Check Any Year's Dasha (1950–2060)** | Time (1) → Scroll → Tap `Time-Machine` (2) → Pick year (3) | **3** | Scroll down `Time` → Inline Year Scrubber card right inside `Time` | **1–2** *(no page push)* |
| **Monthly Almanac & Date Notes** | Journal (1) → Tap `Almanac` tab (2) | **2** | Stays cleanly in `Journal` (`Reflections \| Almanac`), with quick inline calendar preview | **1–2** |

---

## 5. Mobile Layout & Spacing Standard ("Data Below Title" Rule)

To ensure zero alignment regressions on `360 dp` screens going forward, every new and refactored component follows these 5 rules:

1. **Data Below Title (Default on Mobile):** Never place a variable-length title AND a variable-length data readout/status badge on the same horizontal `Row` unless the trailing element is strictly a fixed-width icon (`<= 24 dp`) or a short compact chevron (`›`). Put metrics, date ranges, houses, and status badges on a **dedicated line directly beneath the title**.
2. **Mandatory `weight(1f)` on Any Remaining Split Row:** Whenever a `Row` contains a title on the left and a compact fixed pill on the right, the left `Column`/`Text` **must** carry `Modifier.weight(1f)` and `maxLines = 1..2, overflow = TextOverflow.Ellipsis`, and the right pill must carry `softWrap = false, maxLines = 1`.
3. **Clear Section Breathing Space (Gestalt Rhythm):**
   - Outer screen horizontal margin: `20 dp`.
   - Between major vertical sections/cards: **`22–24 dp`** (Drawer: **`20–22 dp`**).
   - Between section header and its card: **`8–10 dp`**.
   - Inside cards: `16–18 dp` padding, `10–12 dp` between stacked elements.
   - Interactive list rows: minimum **`52–56 dp`** touch height (`vertical = 11–12 dp`).
4. **Zero Default Material `FilterChip`s:** All filter rails use unified Stitch rounded `Surface` pills (`#14122B` / `#1E1B38` + `#E3AD46` Gold / `#5FC2B3` Teal active stroke) inside horizontally scrollable `LazyRow`s.
5. **Gradual Progressive Unfolding (Not Kitchen-Sink):** Each of the 4 tabs keeps a calm above-the-fold hero (`1` primary focal point) and unfolds deeper rings sequentially as the user scrolls vertically. Deep interactive calculators (36-Saham Varshaphal, 249-sub KP matrix, 24-star Constellation Canvas, Glossary, Settings/Vault) stay in clean dedicated pages reachable in 1 tap from context or the slimmed Side Drawer.

---

## 6. Architecture Shift: High-Touch Pages → Gradual Vertical Scroll Feed

```mermaid
flowchart TD
    subgraph Before["Before: High-Touch Multi-Screen Labyrinth (2-4 Taps)"]
        B_Drawer["Congested Drawer\n(8 Studio Links + Crushed Header)"]
        B_Chart["Chart Tab\n(Only 2 Yogas, 3 Shadbala,\nTable hidden behind toggle)"]
        B_Time["Time Tab\n(Split Sub-Tabs + Separate\nTime-Machine Page)"]
        B_Pages["Separate Full Pages\n(Strengths, Tools, Time-Machine)"]
        B_Drawer --> B_Pages
        B_Chart --> B_Pages
        B_Time --> B_Pages
    end

    subgraph After["After: Gradual Scroll-to-Discover Architecture (0-1 Taps)"]
        A_Drawer["Airy Side Drawer\n(Stacked Profile Card, Orbit,\nDepth/Style, 5 Utility Links)"]
        A_Today["Today Scroll\n(Hero -> Check-In -> Sky Today ->\nFactors -> Panchang -> 24h Wave -> Movers)"]
        A_Chart["Chart Scroll\n(Kundli -> Inspector -> Pattern Chain ->\nAll 9 Planets -> All Yogas & Doshas ->\nAll 7 Shadbala & SAV -> Chalit & Avakahada)"]
        A_Time["Time Scroll\n(Active Dasha -> Next Shift -> Upcoming ->\n120y Ribbon -> Inline Year Scrubber ->\nFull 9-Planet Gochar & Sade Sati)"]
        A_Journal["Journal\n(Reflections + Almanac)"]
        A_Deep["True Deep Studios (1 Tap)\n(KP/Varshaphal/Quant · Constellation ·\nGlossary · Settings & Vault)"]
        A_Drawer --> A_Deep
        A_Chart --> A_Deep
    end
```

---

## 7. Phased Gradual Rollout Plan

We execute **one phase at a time**, verifying build + layout on device between phases so the app stays calm, balanced, and never overwhelming:

| Phase | Focus | Files Touched | Outcome |
| :--- | :--- | :--- | :--- |
| **Phase 1** | **Side Drawer Redesign & Global Mobile Alignment Sweep** | `KundliFlowShell.kt`, `ChartScreen.kt`, `TimeScreen.kt`, `JournalScreen.kt`, `TimeMachinePage.kt` | Airy, perfectly aligned hamburger drawer (data below titles, grouped cards, generous `20–22 dp` section gaps, fixed stale Almanac label); zero horizontal collisions or raw `FilterChip`s across all tabs. |
| **Phase 2** | **Chart Tab — Continuous Vertical Scroll Unfolding** | `ChartScreen.kt` (optional `MainActivity.kt` wiring for `ToolsStudioData`) | Scroll right down `Chart` to see: Kundli → Inspector → Pattern Chain → **All 9 Planets** → **All Active Yogas & Dosha Bhangas** → **Full 7-Planet Shadbala & SAV** → **Chalit Shifts & Avakahada Summary**. Cuts Chart taps from 3–4 → 0–1 while keeping deep KP/Varshaphal/Quant 1 tap away. |
| **Phase 3** | **Time Tab — Unified Temporal Scroll** | `TimeScreen.kt`, `MainActivity.kt` | Merge `Chapters` + `Transits` + **Inline Year Scrubber (1950–2060)** into one smooth vertical timeline (with quick sticky/top jump pills `Dashas · Year Scrub · Gochar` so users can either scroll continuously OR jump straight down in 1 tap!). |
| **Phase 4** | **Today & Journal Polish + Slimmed Utility Drawer** | `TodayScreen.kt`, `JournalScreen.kt`, `KundliFlowShell.kt` | Add inline "Why Now Feels This Way" factor drivers on `Today`; add compact weekly/monthly Almanac preview strip on `Journal`; slim the Side Drawer down to only true utilities (`Deep Tables`, `Constellation`, `Glossary`, `Share`, `Settings & Vault`, `24/7 Support`). |

---

## 8. Google Stitch v6 Redesigned Flow Reference

Updated [DESIGN.md](file:///Users/krish/Developer/MyAstro/docs/DESIGN.md) to **`KundliFlow Nocturnal Almanac (v6)`** (removed all "Codex" copy, encoded **"Data Below Title"** and **`22–24dp` spacing** invariants) and registered it on Stitch Project [`3385925134413927688`](https://stitch.google.com/projects/3385925134413927688) as Design System **`assets/203d03fb34cd447e99f981b1f6d6e3cb`**.

| Redesigned Flow Screen | Stitch Screen ID | Key Visual & UX Upgrades Captured | Compose Implementation Notes |
| :--- | :--- | :--- | :--- |
| **Left Navigation Side Drawer (v6)** | `61d618c912b747e9be2e4109d096c78f` | Stacked Active Profile card (`PRIYA` + `Edit >` on row 1; `● Flowing` pill below on row 2; Lagna/Moon & Dasha below); `22dp` section gaps; `YOUR ORBIT` + `3 charts saved locally` stacked; clean `READING DEPTH` & `CHART STYLE` tracks; slimmed 5-row grouped `UTILITIES & STUDIOS` card; pinned Teal Support card. | Exact blueprint for **Phase 1** (`KundliFlowShell.kt`). |
| **Chart (v6 Continuous Scroll)** | `6fe57c4fa8b94c73a4fe6cf40f833d23` | Single seamless scroll: Kundli → Inspector & Pattern Chain → **Inline All 9 Planets** (planet name + dignity badge on row 1, sign/deg/house/nakshatra on row 2) → **Inline All Active Yogas & Bhanga** (category pill cleanly *below* title) → **All 7 Shadbala Bars + 6×2 SAV Grid** → **Chalit & Avakahada Snapshot** + 1-tap `Deep Calculation Tables` CTA. | Exact blueprint for **Phase 2** (`ChartScreen.kt`). |
| **Time (v6 Continuous Scroll)** | `5994c8a4efcf45e3a7ff49ed7cc9be3c` | Unified vertical timeline with top quick-jump pills (`● Dashas` · `Year Scrub` · `Live Gochar`): Active Chapter → Next Shift → Upcoming Antardashas (date pills *below* titles) → 120y Ribbon → **Inline Year Scrubber (1950–2060)** + Milestones → **Full 9-Planet Live Gochar & Sade Sati** (houses stacked *below* planet-in-sign title). | Exact blueprint for **Phase 3** (`TimeScreen.kt`). **Note:** Omit the stray legacy top text bar above the quick-jump pills; Almanac remains in `Journal`. |
| **Journal & Almanac (v6)** | `cd2c5bf0757c48569e91515948047641` | Clean `● Reflections \| Almanac` toggle; stacked `YOUR SKY PATTERNS` header (`12 of 30 entries` below title); `THIS WEEK'S RHYTHM` dots; inline **7-day `MONTHLY ALMANAC` preview strip** with purpose filter pills + selected day card + `+ Note`; horizontally scrollable Stitch timeline filter pills; clean entry cards + Milestone corroboration card. | Exact blueprint for **Phase 4** (`JournalScreen.kt`). |

