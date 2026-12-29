# MyAstro product and AI roadmap

**First release goal** — Give a useful answer to “Will I change jobs in Q2 2027?” Show which chart factors apply, where the methods disagree, which dates the engine actually evaluated and which source supports each interpretation. Let the user save the forecast and report the outcome later.

The design sections describe the starting point at `98f9929`. The implementation log covers the first career and source-library release. Other roadmap items remain proposals. See the [Astra repo map](ASTRA_REPO_MAP.md) for the calculation path and the [engine roadmap](ACCURACY_AND_ENGINES_ROADMAP.md) for individual Jyotish systems.

**Start here** — [Multi-system reasoning](#5-p0-multi-system-reasoning) · [Classical library](#6-verified-classical-astrology-library) · [Checkpoint order](#7-delivery-order-and-release-checks)

## Implementation status

The [Life view](LIFE_VIEW.md) ships date navigation, topic evidence, manual comparisons and optional confirmed memories on web and Android. Forecast tracking and empirical evaluation remain open.

Development started at `5274ae9`. The new assessment is enabled for career questions. Other topics keep their existing scoring. To compare with the previous career calculation, set `ASTRO_CAREER_REASONING=legacy` on the API and restart it. Direct callers can pass `careerReasoning: false`. This switch leaves the source review controls and existing history intact.

| Checkpoint | Commit | What changed |
| --- | --- | --- |
| R1 | `e16794e` | Shared H10, H6, H11 scoring contract with H2 and H7 as context. |
| L1 | `58e93bf` | Repeatable source inventory and per-record flags. |
| R2 | `25a01dc` | Grouped inputs and a planet-specific cancellation check. |
| R3 | `1bf2a28` | Activity, balance, eligibility and agreement for each dated window. |
| L2 | `70daff2` | Revision-bound review records and public field selection. |
| L3 | `950bb0e` | Approved-link index, cache revision and deployment files. |
| L4 | `c89ea5d` | Two narrower career interpretations and four pending links. |
| R4 | `d124a4f` | Verification of timing and evidence, critic checks and deterministic fallback. |
| L5 | `7009b5a` | Separate knowledge and chart evidence, with references resolved by the server. |
| R5 | `d69dd06` | Career explanation in the live and saved reading cards. |
| L6 | `3a541da` | Public reference view, saved-answer revalidation and offline behavior. |
| Follow-up | `3764e5c` | Quarter boundaries, changes within a window, missing transits and exact fired-rule links. |

Use `git show --stat <commit>` for the affected files. The compact [Astra map](ASTRA_REPO_MAP.md) lists the entry points for each behavior.

**What was tested.** With the Jamshedpur fixture and a reference date of 2026-11-18, the R3 comparison kept all four sampled phases Conditional. The assessment reported activity in all four, with three mixed and one limited. The Q2 2027 regression in `packages/agent/test/accuracy-eval.test.ts` exercises the real chart engine and an offline model. It checks the April–June range, ties the observation to `finding.lord.10.in.12`, and withholds dates when transits or birth time are unavailable. These checks establish internal consistency. Prediction accuracy still requires observed outcomes. Live model quality, cost and latency have not been benchmarked.

**Release checks at `3764e5c`.** All 197 tests across 29 files passed. The agent and API TypeScript checks and both production builds passed. The web assets contained zero WASM files. The web TypeScript check reported the same 24 diagnostics in five legacy files as the pre-edit baseline. Card checks used server-rendered React markup.

**Source status.** The [catalog](../packages/content/references/catalog.yaml) has four pending links and zero published passages. The fourth-edition Charak scan gives two commentary leads. The two BPHS leads still need an edition and locator. Both revised house-lord rules await editorial review. Automated tests use fictional approved sources. The reference panel stays hidden on a fresh answer without an eligible link.

### Reviewing a source

1. Run `corepack pnpm sources:inventory` for totals or add `--json` for individual records. The current inventory covers 555 rules and 443 knowledge entries. The historical counts in section 6 predate the two rule edits.
2. Check one proposition against its exact edition in context. Record the edition, passage, conditions, exceptions, relationship and paraphrase in the catalog. The target is the fired finding ID including `finding.` or the exact knowledge item ID.
3. Once the editor has checked the target wording and conditions, set the target's editorial review flag. Set edition permission to `paraphrase` only when that use is permitted. Keep restricted editions `internal_only`.
4. Run `corepack pnpm sources:review` to validate links and obtain their current revisions. A human reviewer records the decision by appending a review with `state`, `reviewer`, quoted ISO `date`, `revision` and `note` to the link's `reviews` list. Use `approved` or `withdrawn`. Preserve earlier decisions. Changed inputs require a fresh review.
5. Rerun the review command and the KB and agent tests. Restart the API to resync SQLite. Saved readings resolve against current approvals when reopened. Withdrawn or changed links lose their badges. Offline copies keep the answer text and omit source details.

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

## 6. Verified classical astrology library

**What “verified” means here.** A reviewer located a passage in an identified edition and checked that it supports the displayed interpretation under the stated conditions. This label applies to that attribution alone. The chart engine checks whether the conditions hold for this person. Forecast outcomes are evaluated separately under section 4.

### Audit the current path

Inventory of the tracked YAML at `98f9929`, counted by distinct ID using the production file selection. The rule loader skips `sample_*`. The source counts use the literal text of each nonempty source field.

| Content | Files | Distinct IDs | Marked reviewed | Distinct source strings |
| --- | ---: | ---: | ---: | ---: |
| [Production rules](../packages/content/rules/) | 7 | 555 | 479 | 26 |
| [KB entries](../packages/content/kb/) | 16 | 443 | 443 | 343 |

**First audit target** — 432 of 555 rules use four labels that each name both BPHS and K. S. Charak. The four groups cover house lords (144), planets in houses (108), planets in signs (108) and aspects on the Moon (72). Resolve the bibliographic identity of each work once, then review each distinct proposition. Never bulk-approve a group. Five KB entries use the type `classical_ref`. Neither that type nor the review counts establish how many passages have been verified.

- [Rule schema](../packages/rules/src/schema.ts) requires a free-text `source` and a boolean `reviewed`. The [evaluator](../packages/rules/src/evaluator.ts) produces a finding with a rule ID, facts and school. Its numeric `confidence` currently depends on the review flag. Keep that legacy field out of event likelihood and bibliographic verification.
- [KB schema](../packages/kb/src/schema.ts) permits a source string and a numeric review flag. The [SQLite store](../packages/kb/src/store.ts) already filters search results to `reviewed = 1`. Preserve that editorial filter. Add a separate check for edition, passage and interpretation.
- [runShastraLibrarian](../packages/agent/src/subordinates.ts) retrieves material for the question and matching chart conditions. [ToolServer.search_knowledge](../packages/tools/src/server.ts) provides another retrieval path. Both need the same source rules. A relevant search result alone cannot establish an attribution.

### Start with a real rule

Open [lord_in_house.yaml](../packages/content/rules/lord_in_house.yaml) and find `lord.10.in.10`. Its current source field names BPHS and a work by K. S. Charak together. It also makes a strong claim about professional success. Audit each source independently before attributing that specific claim to either work.

| What the user opens | What the app may show | How to check it |
| --- | --- | --- |
| Chart detail | “The 10th lord occupies the 10th house in D1.” | Resolve `lord.house10` and check `placedHouseLagna === 10` for this chart. |
| Rule application | “The app's career rule fired.” | Resolve `finding.lord.10.in.10`, its recorded evidence and the active rule version. |
| Interpretation | “Professional responsibility is a theme worth exploring.” | Label as an editorial interpretation until the exact proposition has a reviewed source link. |
| Classical source | Show edition, locator, school and approved paraphrase only if a reviewer confirmed each link. | A chapter label copied from the legacy string remains a research lead. |
| Event prediction | “Will I receive a promotion by June?” | Return to section 5 for dated chart evidence. A text citation cannot establish a personal outcome. |

**Candidate reading list.** Begin with *Brihat Parashara Hora Shastra*, *Brihat Jataka*, *Phaladeepika* and *Saravali*. Then consider *Jataka Parijata*, *Uttara Kalamrita*, *Jaimini Sutras* and *Prashna Marga*. Track each edition and translation separately. Identify modern commentaries and internal summaries explicitly. This list proposes research targets. No new passage has been authenticated by this document.

### Records and review workflow

Keep a versioned catalog under a proposed `packages/content/references/` directory. The current KB loader expects concept-shaped YAML in `packages/content/kb/`. Use a separate parser for the catalog and link it to existing rules and KB items by ID.

| Record | Essential fields |
| --- | --- |
| Work and edition | Stable IDs, title variants, attributed author, school, language, editor or translator, publisher, year, edition identifier, access location and permitted uses. |
| Passage | Edition ID, chapter or section, verse range where available, page or scan locator, locator scheme, reviewer-accessible evidence and content revision. |
| Interpretation | One proposition, editorial paraphrase, school, required conditions, exceptions, conflicting interpretations and supported scope. |
| Link | Rule ID or KB item ID, interpretation ID, passage ID and relationship such as supports, qualifies or disagrees. Keep distinct links for separate works. |
| Review | State, reviewer, date, reviewed revision, decision notes, allowed display mode and any superseding review. |

Example migration record for one **unverified candidate**. The nulls are intentional. This record must never produce a verified citation.

```yaml
id: candidate.career.lord10.bphs
ruleId: lord.10.in.10
workHint: BPHS
editionId: null
passageId: null
proposition: Career responsibility is emphasized.
relationship: supports
state: candidate
display: internal_only
```

1. **Inventory.** Split legacy source strings into candidate links. Flag missing locators, duplicate IDs and bundled claims. Preserve the existing text and its review status for comparison.
2. **Locate.** Identify the exact edition and passage. Record any differences in numbering. Keep the item pending if no reviewer can inspect the edition. Record permission for indexing, excerpts and display separately.
3. **Review.** A human reviewer checks the passage in context, the translation, the scope of the claim and exceptions. Approve only the supported wording. Record disagreements between editions or schools. An AI-suggested citation stays pending until reviewed.
4. **Publish.** Require a complete link, matching reviewed revision and permitted display mode. Give a user-facing label such as **Verified passage**, **Modern commentary** or **Editorial explanation**. Keep pending material out of the published reference list.
5. **Revise or withdraw.** A material change to the passage, interpretation, rule condition or link invalidates its prior approval. Keep the audit trail, rebuild the index and remove outdated badges from cached answers. Show a withdrawal notice on saved readings when appropriate.

### Retrieval and answer contract

- Prefer approved links for the exact fired rule. Then search for applicable exceptions and disagreements in the same school. Use FTS for discovery and general explanations. Consider embeddings only after measuring missed relevant items on a fixed query set.
- Return at most three short reference summaries initially. Reserve space for an applicable exception. Pass stable source IDs to the AI and resolve display text on the server. Never let model-generated chapter numbers, quotations or URLs become citation metadata.
- Keep the existing `because[].evidenceIds` for chart facts, findings and windows. Propose separate optional `referenceIds` on a claim plus a server-resolved `references` collection. General educational answers may cite sources without implying anything about the user's chart.
- Validate each link against the observed sources, the claim, the current review revision and the applicable conditions. If a personal claim has only a book citation, request a correction or use the grounded fallback. If the chart fact holds but the passage cannot be verified, keep the fact and omit the attribution.
- In **Why this reading?**, show the computed observation, the interpretation, its source and the strongest exception in separate rows. Preserve old answer payloads that lack references. Do not expose internal notes, private scans or reviewer contact details.

### Proposed Git checkpoints for the library

| ID and proposed commit | Scope and completion check |
| --- | --- |
| L1 · Inventory rule and knowledge sources | Turn the inventory above into a repeatable read-only report of missing, combined and incomplete attributions. Include `lord.10.in.10` and `concept.house10`. No automatic approvals. |
| L2 · Add edition, passage and review records | Add schemas, migration and linting. Reject dangling IDs, duplicate IDs, incomplete approvals and reviews tied to an earlier revision. Legacy YAML still loads. |
| L3 · Index approved references and exceptions | Extend `KB_SCHEMA_VERSION`, `computeContentFingerprint` and `syncContentDirectory` to include the new catalog and linked rule revisions. Pass the catalog location from [API startup](../apps/api/src/server.ts). A changed review must refresh the SQLite index and [conceptual cache](../apps/api/src/routes/chat.ts). |
| L4 · Review the first career references | Review `lord.10.in.10` and `lord.10.in.6` separately. Include one qualifying or conflicting interpretation if supported. Record unresolved cases explicitly. A source remains unpublished when an inspectable edition is unavailable. |
| L5 · Separate text references from chart evidence | Apply one publication policy in the librarian, search tool, answer schema and verifier. Reject a book-only personal claim, a fabricated locator and a valid passage linked to the wrong rule. |
| L6 · Show sources and corrections in saved readings | Add the reference detail view, permission checks and withdrawal handling. Verify that old responses still render, withdrawn entries lose their badges and private material never reaches the client. |

## 7. Delivery order and release checks

**Start with R1 and L1.** They can be committed independently and preserve today's reading behavior. Follow with R2–R3 and L2–L3. Review the career sources in L4 while developing R4 and L5 against clearly fictional fixtures. Connect R5 and L6 only after both contracts are stable. A missing source must leave the chart calculation usable.

Each checkpoint should be one independently reviewable commit. Record the starting revision, affected files, checks run, sample output changes and unresolved assumptions. Keep the previous scoring path selectable until the comparison is reviewed. Roll back the presentation or scoring change separately from saved histories and review records.

| Release check | Evidence to collect |
| --- | --- |
| Calculation and reasoning | Fixed career cases, duplicates, opposing indications, unknown birth times, period boundaries, a transit outage and a follow-up that changes topic. |
| Source integrity | Test entries with incomplete editions, conflicting translations, unsupported claims, a withdrawn review, changed rule text and a stale cache. |
| AI and fallback parity | Compare the answer, headline, dates and source IDs for normal generation, critic revision and an unavailable model. No invented dates, chart facts or verified badges in these cases. |
| Product impact | Compare unsupported-claim count, user-rated usefulness, fallback frequency, latency and token usage against the same questions on the baseline revision. Record trade-offs before rollout. |

Suggested commands for implementation checkpoints, from the repository root.

```sh
corepack pnpm exec vitest run packages/tools/test packages/agent/test
corepack pnpm exec vitest run packages/kb/test packages/rules/test
corepack pnpm --filter @astro/api build
corepack pnpm --filter @astro/web build
```

Run the relevant subset for each commit. For a web release, check the existing zero-WASM requirement in [AGENTS.md](../AGENTS.md). See [implementation status](#implementation-status) for the completed checkpoints and outstanding evaluations.
