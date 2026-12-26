# MyAstro product and AI roadmap

**First release goal** — Give a useful answer to “Will I change jobs in Q2 2027?” Show which chart factors apply, where the methods disagree, which dates the engine actually evaluated and which source supports each interpretation. Let the user save the forecast and report the outcome later.

This is a design and delivery plan. The code references describe the starting point at `98f9929`. Proposed features and commit titles are future work. See the [Astra repo map](ASTRA_REPO_MAP.md) for the calculation path and the [engine roadmap](ACCURACY_AND_ENGINES_ROADMAP.md) for individual Jyotish systems.

## 1. Product direction

Build a Vedic astrology companion that remembers the user's circumstances with permission, explains its reasoning and keeps a record of both successful and unsuccessful forecasts.

Three product references inform this direction. [AstroSage](https://www.astrosage.com/) offers a broad set of Vedic tools and regional languages. [Cosmic Insights](https://blog.cosmicinsights.net/top-10-most-used-features-of-the-cosmic-insights-app/) describes configurable chart views and activity-specific Muhurta. [The Pattern](https://www.thepattern.com/app-features) connects relationship readings, life cycles and conversational questions. These are feature references. Their product pages do not establish prediction accuracy.

## 2. Priorities

P0 covers the work needed to trust and evaluate readings. P1 turns that foundation into experiences users can return to. P2 broadens the product once the first areas are measurable. Effort estimates are relative to this repo.

| Priority | Feature | First useful release | Effort |
| --- | --- | --- | --- |
| P0 | Multi-system reasoning | Compare supporting, limiting and missing evidence for a career question. Explain one plausible alternative. | Medium |
| P0 | Personal life patterns | Compare a confirmed milestone with a later period. Include similar periods where the user confirms no event occurred. | Medium |
| P0 | Forecast tracking | Save the original wording, outcome definition, dates and model version. Ask for an outcome after the window closes. | Medium |
| P0 | Birth-time sensitivity and rectification | Show which conclusions survive the user's stated time range. Later compare candidate times against held-out milestones. | High |
| P0 | Answer quality benchmark | Run fixed chart questions, adversarial examples and independent reviews before changing scoring. | Medium |
| P1 | Classical reference library | Trace one rule to a reviewed edition, passage and exception. Build the citation safeguards alongside P0. | Medium |
| P1 | Interactive timeline | Zoom from lifetime to day. Compare two periods with Dasha changes, transits and dated milestones side by side. | Medium |
| P1 | Relationship analysis | With both people's permission, extend Ashtakoota with D1/D9 overlays, cross-chart exceptions, overlapping periods and conversation prompts. | High |
| P1 | Personalized Muhurta | Rank feasible local time slots by activity. Explain Panchang, Tara Bala, Chandra Bala, Hora and exclusion rules. Export selected slots. | Medium |
| P1 | Decision comparison | Compare two options on the same practical criteria, timing and uncertainty. Ask one clarifying question if the answer depends on it. | Medium |
| P2 | Prashna and KP horary | Store the question, moment, place and method separately from the natal profile. | High |
| P2 | Relocation | Compare candidate cities with explicit time zones, location-dependent factors and the user's constraints. | High |
| P2 | Multilingual voice and briefings | Start with English, Hindi and Hinglish. Keep dates and citations consistent across text, speech and weekly summaries. | Medium |

### Additional calculation work

Audit existing modules before adding a system. Prioritize Dasha Pravesha entry charts, applicability checks for conditional Dashas, Tithi Pravesha, configurable Jaimini Karakas, regional Panchang conventions and transit recurrence. Review existing Sudarshana Chakra and Nadi calculations before adding new interpretations. Every new method needs a named convention, a reference fixture and a way to report when it does not apply.

## 3. What a good answer looks like

1. Answer the user's question in the first sentence. If “career improvement” could mean a promotion, a job change or business growth, clarify the goal when it changes the reading.
2. Connect one observed chart detail to a possible real-life pattern. Identify the strongest counterpoint and explain what it changes.
3. Offer dates only for computed windows in the requested period. Describe an observable sign and one action within the user's control.
4. Put technical detail behind **Why this reading?** Separate chart facts, traditional interpretations and personal history. Keep important uncertainty visible in the main answer.

**Illustrative career answer, with fictional inputs**

> Your chart gives a clearer indication of changing responsibilities than of changing employers. The career period is active, but the supporting transit signals are mixed. A larger assignment in your current team could fit the same pattern. If you're weighing a move, compare the responsibilities in writing and watch for interview invitations before assuming an external offer is likely.

## 4. Measuring improvement

| Question | Measurement | Main safeguard |
| --- | --- | --- |
| Were the calculations correct? | Compare positions, periods and time boundaries with independent fixtures under the same conventions. | Record the time zone, ayanamsa, node choice, ephemeris and tolerance. |
| Was the answer grounded? | Count wrong placements, invented dates, unsupported citations, missing caveats and unnecessary fallbacks separately. | Include questions with missing inputs, conflicting methods and stale chat history. |
| Was the reading useful? | Ask reviewers to compare two anonymized answers for specificity, relevance and practical value. | Keep the same question and chart for both answers. Hide model identity. |
| Did the forecast occur? | Track outcomes by event type and window length against a preselected baseline. Report misses, false alarms, coverage and response rate. | Freeze the forecast before the event. Keep unknown outcomes separate. |

**Forecast record.** Save a user-approved, timestamped snapshot of the event definition, period, wording, evidence IDs, chart version, rule version, prompt and model. For example, “accepted an offer from a different employer” excludes an internal promotion or an interview. Allow confirmed, partial, missed, outside window, unknown and declined responses. Preserve revisions separately and support deletion.

**Evaluation boundary.** Use only information known at the forecast date. Hold out later events and entire profiles when tuning methods. Compare with equally long windows and account for how much of the year the forecast covers. A missing journal entry is unknown. Record sample sizes and avoid optimizing weights on a handful of anecdotes. Agreement between chart methods measures internal consistency. Real-world predictive performance needs separate prospective evidence.

## 5. P0 multi-system reasoning

**Design decision.** Evaluate a specific claim for a specific time window. “Career activity”, “more responsibility”, “a promotion” and “a different employer” are four different claims. Evidence for the first alone cannot select among the others. The engine should return the narrowest defensible interpretation and the strongest competing explanation.

### Where to start

| Current code | What to preserve | What to change |
| --- | --- | --- |
| [Domain contracts and convergence](../packages/tools/src/convergence-engine.ts) | `computeDomainConvergenceMatrix` combines natal indications, current periods, transit conditions, annual analysis and disclosures. | Track which methods ran, the facts each used and what each supports. The current three-system denominator can include a missing period. |
| [Forward timeline](../packages/tools/src/convergence-engine.ts) | `buildForwardTimeline` computes date-specific slices and applies a limit for weak natal indications. | Collect individual contributions before adding points. A shared period lord, its star lord and a rule about that lord can all describe overlapping information. |
| [Skills](../packages/agent/src/skills/registry.ts) and [topic evidence](../packages/agent/src/reading-context.ts) | The career skill can investigate H10, H6, H2, H11 and H7. Its scoring contract uses H10, H6 and H11 with D10. | Make the difference between supporting context and scored houses explicit. Define each domain once and check the two consumers for drift. |
| [Tools](../packages/tools/src/server.ts), [agent](../packages/agent/src/loop.ts) and [verifier](../packages/agent/src/verifier.ts) | Observed IDs, dated windows, retry, critic review and deterministic fallback. | Keep one structured assessment across all answer paths. Expose the evidence for each claim and enforce its limits after revisions. |

### Decide what each method can establish

| Evidence | Question it helps answer | Limit |
| --- | --- | --- |
| D1, house lords, strengths, Yogas and cancellations | Which themes have a natal basis? | A single strong placement cannot date an event. |
| D10 for career, D9 for partnerships, D2 for wealth, D4 for property | How does the relevant divisional chart qualify the theme? | Drop a conclusion that depends on an unstable ascendant. Keep stable sign observations. |
| Vimshottari main and sub-periods, domain-specific Rashi Dasha, Sudarshana | Is the theme active on the reference date? | Distinguish a missing period from a period with no topic link. |
| Yogini, Chara, Rashi periods and Vimshottari in a future slice | Which periods overlap the requested dates? | Evaluate at the slice dates. An active period today cannot supply a future date. Split or flag slices spanning material transitions. |
| KP significators, star lords and node representatives | Which houses are reached indirectly? | Show the path to the house. Merge repeated paths to the same underlying fact. |
| Jupiter and Saturn, SAV/BAV, exact passes and annual charts | Which conditions reinforce or limit a window? | Record the transit sample date. An exact contact can mark emphasis without specifying a favorable result. |
| Confirmed milestones and journal entries | Has the user described comparable circumstances? | Use them for context. Keep them out of confidence calculations and preserve counterexamples. |

These assignments are proposed product conventions. Track the school behind each rule. The methods share birth data, and agreement does not establish statistical independence.

### Proposed engine contract

Add an optional `assessment` to `DomainConvergenceReport` and each relevant `ForwardTimelinePhase`. Keep existing response fields readable during rollout. Store the following data server-side and send the model a compact selection.

| Field | Required meaning |
| --- | --- |
| `claimId`, `skillId`, `scope` | Stable claim and topic, scoped to natal, current or one computed window ID. |
| `method`, `family`, `perspective` | Method, grouping for duplicate control, and chart plus reference point, such as D10 from its own Lagna. |
| `status`, `direction` | Status is evaluated, unavailable, inapplicable or unstable. Only evaluated rows receive support, limit or neutral. |
| `factIds`, `findingIds`, `dependsOn` | Trace to the computed inputs and fired rules. Derived claims list their dependencies. |
| `reasonCode`, `exceptionIds`, `referenceIds` | Machine-readable explanation, applied exceptions and optional library links from section 6. |
| `asOf`, `windowId`, `policyVersion` | Date used, applicable timing window and reproducible decision policy. |

### How to combine evidence

1. **Scope the question.** For Q2 2027 use April 1 through June 30 in the profile time zone. Generate a broad career claim and separate candidate outcomes. Evaluate every method against the same claim and applicable dates.
2. **Check eligibility.** Exclude unsuitable methods before counting. Record unavailable results and why. Report “one aligned, one neutral, one unavailable” when only two of three methods could run. Unknown birth time suppresses house-dependent conclusions and precise timing.
3. **Trace and group.** Expand derived findings to underlying facts. For the same claim, window, perspective and method family, count matching inputs once. Keep all source IDs for inspection. Treat closely related signals as one family contribution. A second text repeating a principle contributes no extra weight.
4. **Apply exceptions.** A fully satisfied cancellation removes only the affected rule's contribution. An unresolved exception limits that rule. Preserve the reason and the original observation. Opposing evidence from different methods remains visible.
5. **Separate activity from direction.** Rank how strongly a topic is activated separately from whether the evidence suggests support, friction or a mixed picture. Use the existing score for ordering during comparison. Never infer success from a high activity score.
6. **Decide the level of detail.** If the evidence fits both an internal assignment and an external move, describe the broader career theme. Explain what real-world information would distinguish them. Omit exact event dates and unsupported probability claims.
7. **Compose and verify.** Supply the strongest supporting fact, the strongest material counterpoint, any mandatory caveats and up to two useful windows. Require the claim's own IDs and dates. Apply the same checks to the headline, timing summaries, critic rewrite and fallback.

### Proposed confidence policy for timing questions

Apply the most restrictive applicable row. These labels describe agreement among the inputs for the stated claim. They are initial policy choices to review against the benchmark.

| Condition | Result |
| --- | --- |
| No reliable natal basis, no applicable timed evidence or unknown birth time for a house-dependent question | Withhold the specific forecast. Explain what can still be assessed. |
| Weak natal indications, missing required transit data, material unresolved conflict or a decisive placement changes within the birth-time range | At most **Conditional**. Identify the limitation and avoid a narrow event claim. |
| Stable natal theme with a relevant period but incomplete corroboration, or approximate birth time with stable inputs | At most **Moderate**. Give the broader theme and an alternative. |
| Stable natal and divisional support, an active period and date-specific transit support, with no material unresolved exception | **High** is eligible for the supported theme only. Apply existing stricter limits. |

### Worked example and counterexamples

Use the fictional Q2 career question from section 3. The D1 lord and a fired YAML finding both point to H10. D10 supports professional responsibility. The active sub-period reaches H10 through two paths. Jupiter supports the theme and Saturn adds friction. No input distinguishes a different employer.

| Change to the example | Expected behavior |
| --- | --- |
| Baseline | Report a mixed career period. Explain the possible increase in responsibility. Withhold an employer-change prediction. |
| Duplicate the YAML finding or add a second commentary | The grade, ordering and selected outcome stay the same. Both references remain available. |
| Remove the transit snapshot | Mark transit unavailable. Avoid a peak label or narrow timing claim. |
| Shift birth time enough to flip D10 Lagna | Retain stable D1 observations. Explain which career conclusion depends on the uncertain time. |
| Add a prior job switch, then a similar period without one | Mention both as context. The confidence grade stays the same. |
| Ask about marriage in a follow-up | Recompute for `marriage_relationships` with D9. Exclude earlier career windows. |

### Proposed Git checkpoints

| ID and proposed commit | Scope and completion check |
| --- | --- |
| R1 · Capture career evidence by claim and date | Add a pure assessment module in `packages/tools/src/` and populate it alongside the current career report. Preserve existing scores and output by default. A fixed chart produces reproducible evidence IDs and dates. |
| R2 · Group dependent signals and resolve exceptions | Add the grouping and cancellation policy. Duplicate and reordered inputs produce identical decisions. Missing and conflicting inputs remain distinguishable. |
| R3 · Compare topic activity with outcome support | Add the policy above to timeline phases. Compare old and new results on the same fixtures without changing user-visible answers. Record disagreements for review. |
| R4 · Enforce claim-specific evidence in AI answers | Update tool output, agent context, verifier and fallback together. Reject cross-topic dates, mismatched evidence and overstated confidence. Keep old stored messages readable. |
| R5 · Show support and limitations in the reading card | Add an expandable explanation in [AiReadingCard](../apps/web/src/components/AiReadingCard.tsx). Roll out career first. Repeat the evaluation before enabling marriage, finances and property. |
