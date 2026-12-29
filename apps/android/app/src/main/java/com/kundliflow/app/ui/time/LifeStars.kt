package com.kundliflow.app.ui.time

import java.time.LocalDate

// Quarter indices keep the same point in time selected through all three levels.
internal fun LocalDate.quarterIndex() = year * 4 + (monthValue - 1) / 3

internal enum class StarScale(val title: String, val caption: String, val unit: Int) {
    DECADES("Decades", "Follow a thread across the decades", 40),
    YEARS("Years", "One star for each year", 4),
    QUARTERS("Quarters", "How the year unfolds", 1),
}

internal data class LifeStar(
    val key: Int,
    val range: IntRange,
    val target: Int,
    val label: String,
    val period: String,
)

internal data class StarGroup(
    val heading: String,
    val requestYear: Int,
    val stars: List<LifeStar>,
    val index: Int,
) {
    val selected get() = stars[index]

    fun visible(scale: StarScale, width: Int): List<LifeStar> {
        val size = minOf(stars.size, when (scale) {
            StarScale.DECADES -> 5
            StarScale.YEARS -> maxOf(4, width / 77)
            StarScale.QUARTERS -> 4
        })
        val start = (index - size / 2).coerceIn(0, stars.size - size)
        return stars.subList(start, start + size)
    }
}

private val shortLabels = listOf("Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec")
private val periods = listOf("January – March", "April – June", "July – September", "October – December")

internal fun starGroup(scale: StarScale, focus: Int, range: IntRange): StarGroup {
    val year = focus / 4
    val decade = year / 10 * 10
    val bases = when (scale) {
        StarScale.DECADES -> (range.first / 40 * 40)..range.last step 40
        StarScale.YEARS -> (decade * 4) until (decade + 10) * 4 step 4
        StarScale.QUARTERS -> (year * 4) until (year + 1) * 4
    }
    val stars = bases.mapNotNull { base ->
        val span = base until (base + scale.unit)
        if (span.first > range.last || span.last < range.first) return@mapNotNull null
        val target = (base + focus % scale.unit).coerceIn(range)
        val y = base / 4
        val q = base % 4
        when (scale) {
            StarScale.DECADES -> LifeStar(y, span, target, "${y}s", "$y – ${y + 9}")
            StarScale.YEARS -> LifeStar(y, span, target, "$y", "$y")
            StarScale.QUARTERS -> LifeStar(q + 1, span, target, shortLabels[q], "${periods[q]} $year")
        }
    }
    val heading = when (scale) {
        StarScale.DECADES -> "Your life in stars"
        StarScale.YEARS -> "The ${decade}s"
        StarScale.QUARTERS -> "$year"
    }
    // The API needs an in-range year, even for the partial decade of birth.
    val requestYear = maxOf(range.first, stars.first().range.first) / 4
    return StarGroup(heading, requestYear, stars, stars.indexOfFirst { focus in it.range })
}
