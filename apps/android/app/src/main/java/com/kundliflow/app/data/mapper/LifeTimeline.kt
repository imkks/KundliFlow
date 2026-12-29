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

data class LifeDay(
    val almanac: String,
    val horas: List<String>,
    val summary: String?,
    val evidence: List<String>,
    val reflection: String?,
) {
    companion object {
        fun parse(raw: String, date: String, topic: String): LifeDay? = runCatching {
            val obj = Json.parseToJsonElement(raw).jsonObject
            if (obj.value("date") != date || obj.value("topic") != topic) return null
            val limited = obj.value("limited") != "false"
            val periods = obj["periods"] as? JsonObject
            val hours = (obj["horas"] as? JsonArray).orEmpty().mapNotNull { h ->
                val row = h as? JsonObject ?: return@mapNotNull null
                val lord = row.value("lord") ?: return@mapNotNull null
                "${row.value("start")} – ${row.value("end")}   ${lord.replaceFirstChar { it.uppercase() }}"
            }
            val summary = when (obj.value("activity")) {
                "reinforced" -> "Several timing methods highlight this theme."
                "active" -> "The running periods connect to this theme."
                "indirect" -> "There is little direct connection to this theme."
                else -> "Timing evidence is incomplete."
            }
            val evidence = listOfNotNull(
                obj.value("balance")?.let { "Evidence · $it" },
                periods?.let { "${it.value("aligned")} of ${it.value("evaluated")} period methods align · ${it.value("missing")} unavailable" },
                obj.value("house")?.let { "House $it · " + listOfNotNull(obj.value("houseLord"), obj.value("division")).joinToString(" · ") },
                obj.value("yogini")?.let { "Yogini · $it" },
                obj.value("chara")?.let { "Chara · $it" },
                obj.value("jupiter")?.let { "Jupiter · $it   Saturn · ${obj.value("saturn")}" },
                obj.value("transit"), obj.value("cancellation"),
            )
            LifeDay(
                listOfNotNull(obj.value("tithi"), obj.value("yoga")).joinToString(" · "),
                hours, if (limited) null else listOfNotNull(summary, obj.value("limitation")).joinToString(" "),
                if (limited) emptyList() else evidence, obj.value("reflection"),
            )
        }.getOrNull()
    }
}
