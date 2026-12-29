# Life in stars

Open **Life** on web (`#/life`, also `#/timing`) or Android. The selected star is gold. Each star has a time label, a theme and a short reading. The line connects periods in order. Its height is decorative and carries no score.

| Level | Stars in a group | Reading |
| --- | --- | --- |
| Decades | Calendar decades overlapping the calculated chart | A broad theme from the prevailing Mahadasha |
| Years | Up to ten years in the chosen decade | A possible development from the prevailing Antardasha |
| Quarters | Up to four quarters of the chosen year | A reflection from the prevailing Pratyantardasha, with a slow-transit check |

The view starts in the current decade in the birth chart's time zone. Choose a star to focus it, then choose the gold star again to zoom. **Quarters is the closest view.** Zooming out preserves the year and quarter. Now returns to the current decade. Phones show a moving window of stars. Use the arrows or swipe for more. Both clients support pinch and direct level selection. Web also supports the wheel, left and right arrow keys, and plus and minus while focused inside Life.

On web, choose **Career**, **Relationships** or **Money** for a focused reading. The selection carries through all three levels. **Overview** returns to the general reading. The sample and Android continue to use the overview.

## First visit and privacy

- Onboarding offers a clearly labeled fictional example that works before entering birth details. It uses local artwork and text and never makes a reading request.
- A chart with a known time can use Life immediately. An approximate time shows a caution. With an unknown time, users see the example and a way to update their birth details. A failed request for a personal reading offers a retry.
- The timeline uses no journal history. Memories stay in Journal. Web users can assign older unscoped entries to a chart individually. Android users can open **Manage milestones** from Journal. Existing sync remains in place.
- Detailed astrology tools stay in Kundli. Life has no date picker, day calendar, event form or technical evidence panel.

## How a reading is made

1. The server reuses the chart and its nested Vimshottari periods. Durations count civil days, including the start and excluding the end. Each span is clipped to its parent and to the part of the requested period between birth and the chart's final boundary. That boundary is a calculation limit with no meaning for lifespan.
2. At the relevant level, add up every overlapping span for each lord. The longest combined duration wins, with the earlier lord first on ties. Gaps or overlaps in the primary sequence suppress that reading.
3. Look up the lord's natal `houses.houseFromLagna`. The house selects a life area. Each level uses different editorial wording. For decades and years, compare the prevailing inner periods in the two halves. A distinct later house can add a second theme.
4. For quarters, sample Jupiter and Saturn at weekly intervals. Weight the final partial week by its length. A double transit or a double hit blocked by the Sarvashtakavarga check must cover over half of the quarter to affect the wording. Otherwise, use a short reflection associated with the period lord.

For a focused reading the server looks for the longest uninterrupted inner period whose lord occupies or rules a relevant natal house. Decades use Antardashas. Years and quarters use Pratyantardashas. The house groups are 10, 6 and 11 for career, 7, 2 and 11 for relationships, and 2, 11 and 9 for money. These are editorial choices. Dates end on the last included day and show the timing of a theme. A quarter checks transits over the matching span. A reading without a direct link states the main area and leaves timing open.

The text is deterministic and uses no model call. These are interpretive choices. The tests check duration, navigation and consistency. They do not establish real-world predictive accuracy.

## API and implementation map

Use `GET /api/profiles/:id/life?scale=years&year=2027` for a saved profile. Web guests use `POST /api/public/life` with the same query and birth inputs in the JSON body. The guest route uses a bounded memory cache and creates no saved profile. Supply an in-range year, including for the partial decade of birth.

Add the optional parameter `topic=career`, `topic=relationships` or `topic=wealth` to either grouped request. The cache separates topics. Omitting the parameter returns the overview.

The response contains `scale`, `limited` and `stars`. Each star has `key`, `area`, `title` and `text`. Keys are the decade's first year, the calendar year or the quarter number from 1 to 4. A limited chart returns an empty list. The older date and topic API remains available for existing clients.

Both clients wait 180 ms after a group change before requesting it. Selecting another star within the same group reuses that response. Switching profiles isolates cached readings. The server cache separates chart revisions, zoom levels and enclosing periods.

| Change | Start here |
| --- | --- |
| Reading rules and writing | [life-reading.ts](../packages/tools/src/life-reading.ts) |
| Saved and guest routes | [life.ts](../apps/api/src/routes/life.ts) and [publicTools.ts](../apps/api/src/routes/publicTools.ts) |
| Web presentation and gestures | [LifeTab.tsx](../apps/web/src/tabs/LifeTab.tsx), [life.css](../apps/web/src/tabs/life.css), [lifeTimeline.ts](../apps/web/src/utils/lifeTimeline.ts) |
| Android presentation and gestures | [LifeScreen.kt](../apps/android/app/src/main/java/com/kundliflow/app/ui/time/LifeScreen.kt), [StarPath.kt](../apps/android/app/src/main/java/com/kundliflow/app/ui/time/StarPath.kt), [LifeStars.kt](../apps/android/app/src/main/java/com/kundliflow/app/ui/time/LifeStars.kt) |
| Shared sky artwork and fictional readings | [packages/content/life](../packages/content/life/) |

## Quick verification

Run `corepack pnpm test` and both production builds. Check that `apps/web/dist/assets` contains no WASM files. In `apps/android`, run the Gradle tasks `:app:testDebugUnitTest :app:assembleDebug`.

On each client, zoom from the 2020s to 2027 and select April–June. Swipe twice to reach October–December, then back once to July–September. Confirm the year stays 2027 and zooming out preserves the selection. Check that a September birth starts in Q3 and that a new profile never displays a previous chart's text.
