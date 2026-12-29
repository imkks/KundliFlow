# Life view

Life is the fifth destination alongside Today, Ask AI, Kundli and Journal. On the web, open `#/life`. Older `#/timing` links also open Life. Detailed dasha and transit tools remain available in Kundli. Android uses the phone dock or tablet navigation rail.

## First visit

The optional sample uses fictional dates. Tapping a chapter changes the example without saving a chart. The personal form starts with no date, time or city selected. Choose a resolved birthplace so the calculation has coordinates and a time zone. A new profile normally opens Life at today's date in the chart's time zone. The web app respects an explicit entry link.

- An exact time enables all five scales.
- An approximate time displays a warning because the house positions and period boundaries can shift.
- An unknown time uses a noon placeholder in the existing calculation pipeline. Life hides personal periods, house interpretations and the AI shortcut. Year, month, local almanac and optional memories remain available. On the web the app opens this limited view until the birth details are updated.

## Exploring a chart

| Scale | What appears | What to try |
| --- | --- | --- |
| Life | Major Vimshottari periods from birth, the current chapter and memory markers | Open a chapter |
| Chapter | Antardashas within the selected major period | Open a subperiod or step between chapters |
| Year | Twelve months and dated changes down to Pratyantardasha | Choose a month or jump to a change |
| Month | Monday-first calendar, change markers and confirmed memories | Pick a day |
| Day | Sunrise tithi and yoga, twelve daylight horas and twelve night horas | Inspect the sequence through the following sunrise |

The web layout pairs the timeline with a selected-day panel and stacks them on narrow screens. Android uses a date picker, scrollable controls and stacked panels. Pin a date, move to another date and compare the period lords at the same level. Swap dates to review the other day's evidence. A matching lord alone does not predict a repeated event.

Career, relationships, wealth, home and family, learning and growth each use their existing domain contract. Career has additional agreement and limiting evidence when available. Other topics show links to the relevant houses. The topic prompt is a reflection. It is never stored as an event. The AI shortcut prepares a question containing the selected dates and topic. The user decides whether to send it through Ask AI.

## Calculation path

1. The server computes the static chart once. Both clients browse the nested `level1.dashas.periods` in the existing bundle. Every node includes its start date and excludes its end date. On a shared boundary the largest period change gets the marker. Subperiods before birth are excluded.
2. The engine defaults to 365.25 days per Vimshottari year. Calendars using different year lengths or rounding can disagree by days. The last boundary is the end of the computed sequence. It has no bearing on lifespan.
3. Saving or switching charts changes which bundle and memories are used. A selected-day request carries a civil date and topic. The API obtains the local sunrise at the natal location, calculates horas and runs the date-specific transit and domain checks. The transit sample uses 12 UTC. The selected-day route never invokes an LLM.
4. Navigation can use a chart already loaded even when a day request fails. The UI offers a retry and withholds the missing evidence. A guest web session needs the API to recreate the chart after a full reload.

| Entry point | Responsibility |
| --- | --- |
| `packages/engine/src/dasha/vimshottari.ts` | `vimshottariAt` selects the period chain |
| `packages/engine/src/scoring/builders.ts` | Day and month scoring select the period lords for each date |
| `apps/api/src/routes/life.ts` | `GET /api/profiles/:id/life?date=2027-04-03&topic=career` checks profile access, then reads the snapshot |
| `apps/api/src/routes/publicTools.ts` | `POST /api/public/life` accepts the same query plus guest birth details in JSON. It uses a bounded memory cache without writing a profile to SQLite |
| `apps/web/src/tabs/LifeTab.tsx`, `apps/web/src/utils/lifeTimeline.ts` | Zoom, selection, calendar and evidence |
| Android `ui/time/LifeScreen.kt`, `data/mapper/LifeTimeline.kt` | Compose UI, Room bundle mapping and legacy date fields |

## Memories and privacy

Birth details alone create the timeline. A user can choose a past date, write their recollection, choose **No significant change**, or skip. Only explicit confirmation saves a memory. A skipped question creates no record. Both confirmed changes and unchanged periods can be reviewed in the Journal.

Web guest memories stay on the device. Older browser entries in `astro_life_events_v1` have no profile ID. Use **Assign earlier entries** to move them individually. Signed-in profiles exchange confirmed events through `POST /api/sync`. The web client retries pending changes when connectivity returns. Android reads Room first and refreshes confirmed memories and deletions when activating a signed-in profile. Sync is asynchronous.

This release provides deterministic chart calculations and an interpretation interface. Tests verify calculations and navigation. They do not measure real-world predictive accuracy. Forecast tracking and automatic learning from a history of outcomes remain separate roadmap items.

## Verification

- Run `corepack pnpm test` and build both `@astro/api` and `@astro/web`. Verify zero WASM files in the web assets.
- Run Gradle tasks `:app:testDebugUnitTest` and `:app:assembleDebug` under `apps/android`.
- In a clean browser, try the example, enter the Jamshedpur fixture, open Life, pin a date, select a different year, then swap. For 3 April 2027 the default calculation gives Ketu › Ketu › Sun.
- Test an unknown time, skip a memory, save **No significant change**, switch profiles, and check that memories stay with the selected chart.
- Deploy the API alongside the clients so both Life routes are available.
