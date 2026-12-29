package com.kundliflow.app.data.mapper

import java.time.LocalDate
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject

data class LifePeriod(
    val lord: String,
    val start: LocalDate,
    val endExclusive: LocalDate,
    val level: Int,
    val children: List<LifePeriod>,
) {
    operator fun contains(date: LocalDate) = date >= start && date < endExclusive
    val label get() = when (level) {
        1 -> "Mahadasha"
        2 -> "Antardasha"
        else -> "Pratyantardasha"
    }
}

data class LifeTimeline(val chapters: List<LifePeriod>) {
    fun active(date: LocalDate): List<LifePeriod> = buildList {
        var current = chapters
        while (true) {
            val period = current.firstOrNull { date in it } ?: break
            add(period)
            current = period.children
        }
    }

    // Simultaneous changes have one marker, showing the largest change.
    val changes = chapters.flatMap { major ->
        listOf(major) + major.children.flatMap { listOf(it) + it.children }
    }.distinctBy { it.start }.drop(1)

    fun yearSummary(year: Int): String? {
        val start = LocalDate.of(year, 1, 1)
        val dates = (listOf(start) + changes.filter { it.level <= 2 }.map { it.start } +
            chapters.map { it.start }).filter { it.year == year }.distinct().sorted()
        val phases = dates.mapNotNull { date ->
            val active = active(date).take(2)
            if (active.isEmpty()) null else active.joinToString(" · ") { it.lord + " " + it.label }
        }.distinct()
        return if (phases.isEmpty()) null else "$year: " + phases.joinToString(" → ")
    }

    companion object {
        fun parse(raw: String): LifeTimeline = runCatching {
            val root = Json.parseToJsonElement(raw).jsonObject
            val tree = root["dashas"] as? JsonObject
            val time = (root["natal"] as? JsonObject)?.get("time") as? JsonObject
            if (tree == null || time?.value("timeCertainty") == "unknown") LifeTimeline(emptyList())
            else LifeTimeline(nodes(tree, 1, null, null))
        }.getOrDefault(LifeTimeline(emptyList()))

        private fun nodes(parent: JsonObject, level: Int, min: LocalDate?, max: LocalDate?): List<LifePeriod> {
            if (level > 3) return emptyList()
            val primary = if (level == 1) "periods" else "subPeriods"
            val legacy = listOf("mahadashas", "antardashas", "pratyantardashas")[level - 1]
            val arr = parent[primary] as? JsonArray ?: parent[legacy] as? JsonArray ?: return emptyList()
            return arr.mapNotNull { element ->
                val obj = element as? JsonObject ?: return@mapNotNull null
                val lord = obj.value("lord")?.replaceFirstChar { it.uppercase() } ?: return@mapNotNull null
                val from = obj.date("start") ?: return@mapNotNull null
                val to = obj.date("end") ?: return@mapNotNull null
                val start = maxOf(min ?: from, from)
                val end = minOf(max ?: to, to)
                if (start >= end) null else LifePeriod(lord, start, end, level, nodes(obj, level + 1, start, end))
            }.sortedBy { it.start }
        }

        private fun JsonObject.date(key: String): LocalDate? {
            val raw = value(key + "DateIso") ?: value(key + "Utc") ?: value(key) ?: return null
            return runCatching { LocalDate.parse(raw.take(10)) }.getOrNull()
        }
    }
}

private fun JsonObject.value(key: String) = (this[key] as? JsonPrimitive)?.contentOrNull

data class LifeReading(val area: String, val title: String, val text: String)

data class LifeReadings(val stars: Map<Int, LifeReading>) {
    companion object {
        fun parse(raw: String, scale: String): LifeReadings? = runCatching {
            val obj = Json.parseToJsonElement(raw).jsonObject
            if (obj.value("scale") != scale || obj.value("limited") != "false") return null
            val rows = obj["stars"] as? JsonArray ?: return null
            val stars = rows.associate { row ->
                val star = row.jsonObject
                val key = star.value("key")?.toIntOrNull() ?: return null
                key to LifeReading(
                    star.value("area") ?: return null,
                    star.value("title") ?: return null,
                    star.value("text") ?: return null,
                )
            }
            if (stars.isEmpty() || stars.size != rows.size) null else LifeReadings(stars)
        }.getOrNull()
    }
}
