---
name: KundliFlow Nocturnal Almanac (v6)
colors:
  background: '#121028'
  surface: '#1E1B38'
  surface-recessed: '#14122B'
  surface-alt: '#29264B'
  glass-dock: '#1C1936'
  on-surface: '#F3EEE2'
  on-surface-variant: '#A6A0BA'
  primary: '#E3AD46'
  on-primary: '#121026'
  secondary: '#5FC2B3'
  on-secondary: '#121026'
  tertiary: '#D97736'
  outline-gold: '#3BE3AD46'
  outline-subtle: '#1CF3EEE2'
  alert-destructive: '#F87171'
typography:
  display-small:
    fontFamily: Cinzel
    fontSize: 30px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: 1.2px
  headline-medium:
    fontFamily: Cinzel
    fontSize: 22px
    fontWeight: '500'
    lineHeight: 28px
    letterSpacing: 0.9px
  headline-small:
    fontFamily: Cinzel
    fontSize: 19px
    fontWeight: '500'
    lineHeight: 25px
    letterSpacing: 0.8px
  title-large:
    fontFamily: Cinzel
    fontSize: 17px
    fontWeight: '500'
    lineHeight: 23px
    letterSpacing: 0.6px
  title-medium:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 22px
  title-small:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  body-medium:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 21px
  body-small:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 19px
  label-medium:
    fontFamily: Plus Jakarta Sans
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.6px
  label-small:
    fontFamily: Plus Jakarta Sans
    fontSize: 10px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.7px
  telemetry:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '600'
    fontVariantNumeric: tabular-nums
rounded:
  sm: 10px
  md: 14px
  lg: 18px
  xl: 22px
  pill: 999px
spacing:
  margin: 20px
  section-gap: 24px
  card-padding: 18px
  inner-gap: 12px
  dock-clearance: 116px
---

# KundliFlow — Nocturnal Vedic Almanac Design System (v6 · Mobile-First Low-Touch Flow)

## Brand & Emotional Philosophy
KundliFlow is a quiet, contemplative, editorial Vedic astrology almanac and personal rhythm companion. It feels like an illuminated nocturnal astronomical manuscript—never a noisy horoscope feed, gamified wellness app, or cramped multi-menu utility. **Never use the word "Codex" anywhere in UI copy.**

### Non-Negotiable UX & Mobile Alignment Invariants (v6)
1. **Data Below Title (Narrow-Screen Clarity):** Phone screens are narrow (`360–412px`). Never crowd a title, a status pill, and a right-aligned metric onto one single horizontal line. Give titles full breathable width on line 1, and stack status badges, house placements, counts, and date spans cleanly **below the title** on line 2 with `4–6px` spacing.
2. **Apt Breathing Space (Gestalt Rhythm):** Use generous **`22–24px` vertical gaps between distinct sections**, `8–10px` between section headings and their cards, `18px` card padding, `20px` outer screen padding, and `>= 54px` touch row height inside drawers and lists.
3. **Low-Touch Vertical Scroll Architecture:** Users prefer continuous vertical scrolling over deep button/menu labyrinths. Keep each of the 4 primary tabs (`Today`, `Chart`, `Time`, `Journal`) calm above the fold and unfold rich information sequentially as the user scrolls down (reducing taps from 3–4 down to 0–1). Keep only true utilities & deep calculators in the slimmed Side Drawer.
4. **Never use red for astrological states:** Challenging or cautious periods use **Warm Amber (`#D97736`)** ("Go gently"). Crimson (`#F87171`) is strictly reserved for destructive data-delete actions or network errors.
5. **No streak-loss guilt copy:** Journal tracking uses calm Monday-reset weekly dots ("4 of 7 days logged · No deadline").
6. **Authentic tabular telemetry:** Planetary degrees (`DMS`), Ashtakavarga SAV bindus, Shadbala ratios, and timers use `tabular-nums` alignment.
7. **Local-first privacy + compassionate safety:** Private journal badges, encrypted local vault messaging, and always-reachable 24/7 support helplines.

---

## Color Architecture & Tonal Layering
Depth is conveyed through **three distinct nocturnal indigo tiers** and **delicate 1px hairline borders**, never muddy drop shadows:
- **Canvas (`BgInk`):** `#121028` — deep nocturnal space backdrop.
- **Primary Almanac Card (`Surface`):** `#1E1B38` — main rounded containers (`18px–22px` radius) with `1px` subtle border (`#1CF3EEE2`) or `1px` Antique Gold hairline (`#3BE3AD46`) for hero/focal cards.
- **Recessed Inner Telemetry Tile (`SurfaceRecessed`):** `#14122B` — nested dark boxes inside cards for Panchang cells, Shadbala cards, Diff rows, Band comparison meters, and 38px icon tiles.
- **Elevated Active Surface (`SurfaceAlt`):** `#29264B` — active segment fills, active Hora card, highlighted SAV house.
- **Semantic Accents:**
  - **Antique Gold (`#E3AD46`):** Steady band, primary solid CTA fills (`#121026` ink text), active navigation tab, section accents, editorial quote left-bars (`3px–4px`).
  - **Celestial Teal (`#5FC2B3`):** Flowing band, live transit/Gochar pills, verified Bhanga cancellations, calibration progress, Ask AI sparkle orb gradient.
  - **Warm Amber (`#D97736`):** Go gently band, Rahu Kalam warning tiles (`14%` amber fill + `55%` amber hairline).
  - **Warm Parchment (`#F3EEE2`):** Primary readable ink.
  - **Muted Lavender-Grey (`#A6A0BA`):** Eyebrows, secondary descriptions, timestamps.

---

## Typography
- **Display & Section Headers:** **Cinzel** (`Medium` / `SemiBold`), **UPPERCASE** with subtle letter-spacing (`0.6px–1.2px`) for authoritative editorial calm (`GOOD MORNING`, `TODAY'S PANCHANG & SKY`, `NATAL BLUEPRINT`, `ASTROLOGICAL POTENCY & CLASSICAL YOGAS`).
- **Body, Controls & Telemetry:** **Plus Jakarta Sans** (`Regular`, `Medium`, `SemiBold`) with `font-variant-numeric: tabular-nums` on all numeric readings (`+5.8`, `1.34x`, `33 / 337`, `18°42'`).

---

## Signature Component Grammar
1. **Top App Bar (`56px`):** Flat on `#121028` with `☰` drawer icon (or `←` back arrow on secondary pages), Cinzel uppercase title or profile pill, Search icon, and a `34px` Gold-bordered circular profile badge.
2. **Floating Bottom Capsule Dock (`72px` height, `36px` radius):** Translucent `#1C1936` (`94%` alpha) with `1px` Antique Gold hairline (`#3BE3AD46`), 4 tabs (`Today`, `Chart`, `Time`, `Journal`), and a raised central `52px` Teal-to-Gold glowing **Ask AI** orb.
3. **Unified Segmented Tracks:** Single recessed `#14122B` container (`12px–14px` radius, `3px–4px` inner padding) where the active segment elevates to `#29264B` with a `1px` gold or teal hairline border.
4. **Stacked Section Headers (Data Below Title):** `10px` uppercase muted eyebrow above `17px–19px` Cinzel title, with descriptive metadata or counts cleanly below—never colliding horizontally on narrow screens.
5. **Airy Stacked List Rows (`DrawerPageItem` & Workbench Rows):** `38px` rounded `#14122B` icon tile (`10px` radius, tinted `1px` border) + full-width title on line 1 + data badge & muted subtitle cleanly stacked on line 2 + subtle `›` chevron.
6. **Editorial Accent Cards:** Full-width `#1E1B38` cards with a `3px–4px` solid Gold left vertical accent bar for key quotes, milestones, and major Mahadasha transitions.
7. **Primary & Secondary Action Buttons:** Full-width `48px` height, `14px` radius—Primary uses solid Antique Gold (`#E3AD46`) fill with `#121026` ink text; Secondary uses transparent/recessed fill with `1px` subtle outline.
