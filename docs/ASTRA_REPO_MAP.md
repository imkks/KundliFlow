# MyAstro repository map for Astra

Start with the row for the symptom. Paths are relative to the repository root. Read the closest `AGENTS.md` for subsystem conventions.

For the career rollout, source review procedure and rollback switch, see [implementation status](ASTRO_AI_ROADMAP.md#implementation-status).

## Trace a personal AI answer

| Symptom | First files and functions to inspect |
| --- | --- |
| Wrong profile, stale facts or old dates | `apps/api/src/routes/chat.ts` handles `POST /api/ask`, profile version, local date, live transit cache, workspace, confirmed events and saved messages. |
| Wrong topic, follow-up or forecast range | `packages/agent/src/layer0-router.ts` handles `routeLayer0` and planner refinement. `calendar-dates.ts` parses dates for both routing and verification. |
| Generic advice or missing context | `packages/agent/src/loop.ts` orchestrates `runAgentQuery`. `reading-context.ts` selects fired rules and links the relevant house lord to its divisional placement. `llm.ts` sets writing instructions. |
| Life in stars or first visit | [Life view](LIFE_VIEW.md) maps decade, year and quarter readings, grouped requests, the fictional example and both clients. Milestones live in Journal. |
| Wrong period, strength or past comparison | `packages/tools/src/convergence-engine.ts` contains `computeDomainConvergenceMatrix`, `buildForwardTimeline` and `evaluateLifeEventsCalibration`. Check the skill's houses and varga in `SKILL_DOMAIN_CONTRACTS`. |
| Career agreement or mixed evidence | `packages/tools/src/career-assessment.ts` defines the shared domain, grouping, availability and caps. Trace `report.assessment` and the selected `phase.assessment` into `packages/agent/src/presentation.ts`. |
| Pending or incorrect source | `packages/content/references/catalog.yaml` holds candidates. Run `corepack pnpm sources:review`. Check `packages/kb/src/references.ts`, `kb.referencesFor`, `ToolServer.referenceContext` and `apps/api/src/savedReferences.ts`. |
| Missing tool results | `packages/tools/src/server.ts` exposes `inspect_convergence`, `inspect_dashas`, `window_scan` and observed IDs. `engine-session.ts` caches calculated charts per session. |
| Wrong citation, confidence or fallback | `packages/agent/src/verifier.ts` checks claims and windows. `loop.ts` retries, rechecks critic edits and calls `buildLevel2Fallback`. `types.ts` defines `ComposedAnswerSchema`. |
| UI differs from the saved answer | `apps/web/src/components/AiReadingCard.tsx` displays the answer, reasons, timing and caveats. Compare the structured API response with live and restored messages in `apps/web/src/services/askStream.ts`. |

**Example** — For “Will I change jobs in Q2 2027?”, trace `career_vocation` and April 1 through June 30. Check the 10th house and its lord, D10 placement, periods and transit evidence. Look for conflicting signals. A prior confirmed job change can illustrate a comparison. Treat the timing as conditional and keep the event outcome open.

## Trace a chart calculation

1. `apps/api/src/routes/profiles.ts` accepts `POST /api/profiles`. `apps/api/src/server.ts` builds the chart, then `db.ts` stores the profile bundle. Web profile edits force recomputation and invalidate local caches through `apps/web/src/services/apiClient.ts`.
2. `packages/engine/src/` owns `time/{resolve,julian}.ts`, `ephemeris/`, `natal/positions.ts`, `sidereal.ts`, `vargas/`, `dasha/`, `shadbala/`, `ashtakvarga/`, `transits/`, `kp/` and `muhurta/`. The API loads Swiss Ephemeris with an Astronomy Engine fallback. Keep WASM out of the web bundle.
3. `packages/facts/src/emitters.ts` creates facts and periods for `ChartWorkspace`. `packages/rules/src/{evaluator,renderer}.ts` apply `packages/content/rules/` and render Level 2 readings. `apps/api/src/level2Extras.ts` adds summaries. `packages/kb` supplies topic definitions and reference material.

## Accuracy checks

- Read houses from `graha.houses.houseFromLagna` and `houseFromMoon`. Use string IDs such as `'D9'` in `calculateVargaSign`. With unknown birth time the AI can discuss tentative signs. Placeholder houses are unreliable.
- Vimshottari end dates are exclusive. AI timing cards use inclusive calendar days. Relative dates use the profile time zone. Calendar weeks start Monday.
- The double-transit threshold of 25 uses the sign total in `sarva`. Individual planet scores in `bhinna` range from 0 to 8.
- Check chart facts against `fixtures/sample-1998-09-07-jamshedpur/`. For conventions see `docs/VEDIC_ASTROLOGY_MATHEMATICAL_SPECIFICATIONS.md`. For AI behavior start in `packages/agent/test/accuracy-eval.test.ts`. Agreement with a chart fixture and real-world forecast accuracy require separate evaluations.

```sh
corepack pnpm exec vitest run packages/agent/test
corepack pnpm test
corepack pnpm --filter @astro/api build
```
