package com.kundliflow.app

import com.kundliflow.app.data.mapper.LifeDay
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
        val raw = """{"date":"2027-02-23","topic":"career","limited":true,"tithi":"Ashtami","house":10,"activity":"active"}"""
        assertNull(LifeDay.parse(raw, "2027-02-24", "career"))
        assertNull(LifeDay.parse(raw, "2027-02-23", "family"))
        val day = LifeDay.parse(raw, "2027-02-23", "career")!!
        assertEquals("Ashtami", day.almanac)
        assertNull(day.summary)
        assertTrue(day.evidence.isEmpty())
    }
}
