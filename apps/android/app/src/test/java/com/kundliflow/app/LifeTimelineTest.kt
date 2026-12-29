package com.kundliflow.app

import com.kundliflow.app.data.mapper.LifeReadings
import com.kundliflow.app.ui.time.StarScale
import com.kundliflow.app.ui.time.quarterIndex
import com.kundliflow.app.ui.time.starGroup
import com.kundliflow.app.data.mapper.LifeTimeline
import com.kundliflow.app.data.mapper.BundleMappers
import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test

class LifeTimelineTest {
    private val chart = """
        {"dashas":{"periods":[
          {"lord":"mercury","startDateIso":"2010-02-23","endDateIso":"2027-02-23","subPeriods":[
            {"lord":"mercury","startDateIso":"2009-01-01","endDateIso":"2010-01-01"},
            {"lord":"saturn","startDateIso":"2024-01-01","endDateIso":"2027-02-23"}
          ]},
          {"lord":"ketu","startDateIso":"2027-02-23","endDateIso":"2034-02-23","subPeriods":[
            {"lord":"ketu","startDateIso":"2027-02-23","endDateIso":"2027-07-22","subPeriods":[
              {"lord":"ketu","startDateIso":"2027-02-23","endDateIso":"2027-03-04"}
            ]},
            {"lord":"venus","startDateIso":"2027-07-22","endDateIso":"2028-09-22"}
          ]}
        ]}}
    """.trimIndent()

    @Test fun transitionDateBelongsToNewPeriod() {
        val tree = LifeTimeline.parse(chart)
        val change = LocalDate.parse("2027-02-23")
        assertEquals(listOf("Mercury", "Saturn"), tree.active(change.minusDays(1)).map { it.lord })
        assertEquals(listOf("Ketu", "Ketu", "Ketu"), tree.active(change).map { it.lord })
        assertEquals(1, tree.changes.count { it.start == change })
        assertEquals(1, tree.changes.single { it.start == change }.level)
        assertTrue(tree.changes.none { it.start.year < 2010 })
        assertTrue(tree.active(LocalDate.parse("2034-02-23")).isEmpty())
        val year = BundleMappers.lookupDashaForYear(chart, 2027).orEmpty()
        assertTrue(year.contains("Mercury Mahadasha") && year.contains("Ketu Mahadasha") && year.contains("Venus Antardasha"))
    }

    @Test fun unknownBirthTimeAndStaleResponsesHidePersonalDetails() {
        val limitedChart = chart.replaceFirst("{", """{"natal":{"time":{"timeCertainty":"unknown"}},""")
        assertTrue(LifeTimeline.parse(limitedChart).chapters.isEmpty())
        assertTrue(LifeTimeline.parse("{}").chapters.isEmpty())
        val raw = """{"scale":"quarters","limited":false,"stars":[{"key":3,"area":"Home","title":"Title","text":"Reading"}]}"""
        assertNull(LifeReadings.parse(raw, "years"))
        assertNull(LifeReadings.parse(raw.replace("false", "true"), "quarters"))
        assertNull(LifeReadings.parse("{}", "quarters"))
        val group = LifeReadings.parse(raw, "quarters")!!
        assertEquals("Reading", group.stars[3]?.text)
        assertNull(group.stars[2])
    }

    @Test fun partialDecadesKeepTheirValidYearsAndQuarters() {
        val birth = LocalDate.parse("1998-09-07").quarterIndex()
        val last = LocalDate.parse("2101-03-31").quarterIndex()
        val range = birth..last
        val decades = starGroup(StarScale.DECADES, birth, range)
        assertEquals(1990, decades.selected.key)
        assertEquals(1998, decades.requestYear)
        val years = starGroup(StarScale.YEARS, birth, range)
        assertEquals(listOf(1998, 1999), years.stars.map { it.key })
        assertEquals(1998, years.requestYear)
        assertEquals(listOf(3, 4), starGroup(StarScale.QUARTERS, birth, range).stars.map { it.key })
        assertEquals(1, starGroup(StarScale.QUARTERS, last, range).stars.size)
    }

    @Test fun preservesFocusAndLoadsOneGroupAcrossPhoneSizes() {
        val range = 2000 * 4 until 2050 * 4
        for (year in 2020..2029) {
            val focus = year * 4 + 1
            val years = starGroup(StarScale.YEARS, focus, range)
            assertEquals(2020, years.requestYear)
            assertEquals(4, years.visible(StarScale.YEARS, 320).size)
            assertTrue(years.selected in years.visible(StarScale.YEARS, 320))
            assertEquals(10, years.visible(StarScale.YEARS, 1000).size)
            val quarters = starGroup(StarScale.QUARTERS, years.selected.target, range)
            assertEquals("April – June $year", quarters.selected.period)
            assertEquals(year, quarters.requestYear)
        }
    }
}
