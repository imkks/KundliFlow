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
