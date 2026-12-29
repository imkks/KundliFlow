# Prediction review

Reviewed 29 December 2026 against revision `96c0ab8`. The goal was to answer the question a person actually asked, keep the dates consistent and give them a useful next step.

## Reproducing the findings

Use the [Jamshedpur fixture](../../fixtures/sample-1998-09-07-jamshedpur/birth.json) with Lahiri, mean nodes and Swiss Ephemeris. The test chart uses 7 September 1998 at 23:20:34 local time, 22.8° N, 86.166667° E and `Asia/Kolkata`. Use 29 December 2026 as the reference date for questions. Run `corepack pnpm test` from the repository root.

| Priority | Reproduction and original result | Change and expected result |
| --- | --- | --- |
| High | Ask “When will I get married?” with the language model unavailable. The word “will” matched “ill” and produced a health portrait. | Match words and prioritize subjects over timing words. This question and “Meri shaadi kab hogi?” route to relationship timing. “Naukri kab milegi?” routes to career timing. |
| High | Ask about changing jobs “by March 2027” and “between March and May 2027”. The first could expand to the year and the second could narrow to May alone. | Preserve the explicit range even when the planner only extracts a year. The first ends on 31 March. The second runs from 1 March to 31 May. Reject windows that extend outside the request. |
| High | Compare the daily band and suggested intervals from Today and Ask for January 2027. They differed on 21 of 31 days. The calendar band differed from Today on 10 days. | Compute the same hourly scores with the same birth chart, active periods, Ashtakvarga and selected location. Derive the calendar from those scores. The three views agreed on all 31 days. |
| High | Save the chart and request 30 July 2027 in both saved and guest mode. Today could return Mercury, Saturn and Jupiter from the saved reading. | Resolve each period on the requested day. Both return Ketu, Venus and Venus. In the July to September forecast, the change on 22 July splits the window. |
| High | Request a chart with unknown birth time. A generated reading could put every planet in house 1. In New York, a nonexistent 02:30 on 10 March 2024 was silently normalized and the repeated 01:30 on 3 November was treated as unique. | Suppress personal house and timing readings for unknown times. Reject skipped and ambiguous birth times and report the two possible offsets for a repeated time. |
| High | Compare the sunrise tithi on 14 August 2027. Public Panchang returned 13 and Today returned 12. On 2 January, 07:00 also appeared in a suggested interval during Gulika. | Use UT for sunrise and sunset, carry the previous night’s horas through sunrise and exclude full clock hours that overlap any of the three caution intervals. Both sunrise readings return 12. |
| Medium | Check all 372 public sign readings in January. Rounding made the less favorable career and relationship text unreachable. | Keep the published score calculation and use the underlying Moon, Mercury, Venus and Jupiter indicators to select guidance. These are general sign readings. |
| Medium | Display a 1–4 April window or open a month beginning on Friday. A four-day range looked like a full month and the first calendar cell always landed under Sunday. | Show both date boundaries, use local calendar dates and align dates to their weekdays. |
| Medium | Parse the documented angle `27.40.54` or a negative angle with minutes. | Parse dotted fields and apply the sign to the whole angle, including values between −1° and 0°. |

## What changed for readers

- **Ask AI** offers three, six and twelve month starting points. A promotion question suggests checking review criteria. A job security question points to confirmed staffing decisions. A marriage question distinguishes readiness for commitment from a guaranteed wedding date. Each has a different action and observable sign. The offline path uses the same computed evidence and can withhold a window.
- **Today** offers Focus, Talk and Plan. The server ranks clear, flowing hours from 06:00 through 22:00 by activity match, then score, then time. Focus favors Saturn, Mercury or Mars. Talk favors Mercury, Venus or the Moon. Plan favors Jupiter, the Sun or Saturn. This ordering is an editorial choice. A general opening is labeled separately. The app says when no current or future suggestion remains.
- **Life** keeps the overview and adds career, relationships and money on web. It explains the longest uninterrupted house connection within the selected decade, year or quarter. The dates identify a theme and the text suggests one action. If there is no link, the reading leaves timing open. See [Life in stars](../LIFE_VIEW.md) for the selection rules.

## Verification and limits

The [agent tests](../../packages/agent/test/accuracy-eval.test.ts) exercise offline answers, planner overrides and daily consistency. [API tests](../../apps/api/test/public-tools.test.ts) compare guest, saved, calendar and public results. [Engine tests](../../packages/engine/test/scoring.m4.test.ts) check time conversion, hourly boundaries and performance. [Web tests](../../apps/web/test/reading.test.ts) check date labels, time zones and immutable updates across reading depths.

A separate January sweep for Jamshedpur, Delhi, New York and Sydney found zero differences over 124 city-days. The comparison used the same place and ephemeris provider on each path. Browser checks used a temporary local profile, the built-in test login and disabled language model credentials.

- **KP New remains an alias.** Both ephemeris providers currently use the KP Original calculation. The Swiss result differs from the fixture’s KP New value by about 30 arcseconds. The web selector identifies the shared calculation. A distinct implementation needs an agreed definition and reference charts across multiple dates.
- **Birth time matters.** Low-level chart records still have numeric house placeholders when the ascendant is missing. Consumers should check the ascendant and time certainty. Repeated civil hours still share one index in the 24-hour daily display. Locations without a sunrise or sunset cannot receive hora suggestions for those dates.
- **Scores and windows are interpretive.** The checks measure routing, calculations and consistency. They do not measure whether future events occur. No live model responses or real users’ outcomes were evaluated.

To evaluate usefulness, invite readers to mark whether the answer addressed their decision, used the right dates and offered a practical action. Track these three answers separately from voluntary later reports of what happened. Review missed questions by topic and language before adding more templates.
