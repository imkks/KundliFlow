package com.kundliflow.app.ui.time

import android.app.DatePickerDialog
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.kundliflow.app.data.mapper.LifeDay
import com.kundliflow.app.data.mapper.LifePeriod
import com.kundliflow.app.data.mapper.LifeTimeline
import com.kundliflow.app.data.mapper.ProfileMeta
import com.kundliflow.app.ui.journal.MilestoneUi
import com.kundliflow.app.ui.theme.KundliColors
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.delay

private val topics = linkedMapOf("career" to "Career", "relationships" to "Relationships",
    "wealth" to "Wealth", "family" to "Home & family", "education" to "Learning", "growth" to "Growth")
private val scales = listOf("Life", "Chapter", "Year", "Month", "Day")
private val dateFormat = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)
private val monthFormat = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH)
private fun LocalDate.label() = format(dateFormat)
private fun LifeTimeline.chain(date: LocalDate) = active(date).joinToString(" › ") { it.lord }

@Composable
private fun Caption(text: String) {
    Text(text, style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted)
}

@Composable
private fun Panel(content: @Composable ColumnScope.() -> Unit) {
    Surface(color = KundliColors.Surface, shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.dp, KundliColors.SubtleDivider), modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp), content = content)
    }
}

@Composable
private fun Choice(text: String, active: Boolean = false, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Text(text, modifier.clip(RoundedCornerShape(10.dp))
        .background(if (active) KundliColors.Teal else KundliColors.SurfaceAlt)
        .semantics { selected = active }.clickable(onClick = onClick)
        .padding(horizontal = 10.dp, vertical = 12.dp),
        style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold,
        textAlign = TextAlign.Center, color = if (active) KundliColors.OrbInk else KundliColors.TextMain)
}

@Composable
private fun Rail(content: @Composable RowScope.() -> Unit) {
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp), content = content)
}

@Composable
fun LifePreview() {
    var open by rememberSaveable { mutableStateOf(false) }
    var selected by rememberSaveable { mutableIntStateOf(1) }
    TextButton(onClick = { open = !open }) {
        Text(if (open) "Close example" else "Try a sample Life timeline", color = KundliColors.Teal)
    }
    if (open) Panel {
        Caption("Fictional example · Pick a chapter. Nothing here is saved.")
        Rail {
            listOf("Saturn", "Mercury", "Ketu").forEachIndexed { i, name ->
                Choice(name, selected == i) { selected = i }
            }
        }
        Caption(listOf("1991 – 2010 · Saturn › Venus", "2010 – 2027 · Mercury › Saturn",
            "2027 – 2034 · Ketu › Moon")[selected])
        Caption("Birth details unlock your timeline. Memories are optional. An unknown time gives a local calendar.")
    }
}

@Composable
fun LifeScreen(
    profile: ProfileMeta,
    timeline: LifeTimeline,
    milestones: List<MilestoneUi>,
    fetch: suspend (String, String, String) -> LifeDay?,
    onAdd: (String, String, String) -> Unit,
    onAsk: (String) -> Unit,
    onTools: () -> Unit,
    onJournal: () -> Unit,
    onYearBrowser: () -> Unit,
) {
    val context = LocalContext.current
    val today = LocalDate.now(runCatching { ZoneId.of(profile.tzId) }.getOrDefault(ZoneId.systemDefault()))
    val birth = LocalDate.parse(profile.birthDate)
    val end = timeline.chapters.lastOrNull()?.endExclusive?.minusDays(1) ?: birth.plusYears(120)
    val limited = profile.timeCertainty == "unknown" || timeline.chapters.isEmpty()
    val tree = if (limited) LifeTimeline(emptyList()) else timeline
    var selectedDate by rememberSaveable { mutableStateOf(today.coerceIn(birth, end).toString()) }
    var scale by rememberSaveable(limited) { mutableStateOf(if (limited) "Month" else "Life") }
    var topic by rememberSaveable { mutableStateOf("career") }
    var pin by rememberSaveable { mutableStateOf<String?>(null) }
    val date = LocalDate.parse(selectedDate).coerceIn(birth, end)
    val month = YearMonth.from(date)
    val major = tree.active(date).firstOrNull()
    val next = tree.changes.firstOrNull { it.start > date && it.level < 3 }
    val changes = tree.changes.filter { it.start.year == date.year && (scale == "Year" || YearMonth.from(it.start) == month) }
    val dates = remember(milestones) { milestones.mapNotNull { runCatching { LocalDate.parse(it.eventDate) }.getOrNull() }.toSet() }

    fun go(target: LocalDate, newScale: String = scale) {
        selectedDate = target.coerceIn(birth, end).toString()
        scale = newScale
    }
    fun step(n: Long): LocalDate = when (scale) {
        "Year" -> date.plusYears(n)
        "Month" -> date.plusMonths(n)
        "Chapter" -> if (n < 0) major?.start?.minusDays(1) ?: birth else major?.endExclusive ?: end
        else -> date.plusDays(n)
    }
    var retry by remember { mutableIntStateOf(0) }
    var day by remember(profile.id, date, topic, retry) { mutableStateOf<LifeDay?>(null) }
    var failed by remember(profile.id, date, topic, retry) { mutableStateOf(false) }
    LaunchedEffect(profile.id, date, topic, retry) {
        delay(180)
        day = fetch(profile.id, date.toString(), topic)
        failed = day == null
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Your timeline", color = KundliColors.TextMain, style = MaterialTheme.typography.headlineMedium)
        Caption("Life · ${profile.tzId}")
        Rail {
            Choice(date.label(), true) {
                DatePickerDialog(context, { _, y, m, d -> go(LocalDate.of(y, m + 1, d)) },
                    date.year, date.monthValue - 1, date.dayOfMonth).apply {
                    datePicker.minDate = birth.atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
                    datePicker.maxDate = end.atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
                }.show()
            }
            Choice("Today") { go(today) }
            if (!limited) Choice("Dasha tools ↗", onClick = onTools)
            if (today.minusYears(1) >= birth) Choice("A year ago") { go(today.minusYears(1), "Year") }
            if (today.plusYears(1) <= end) Choice("In a year") { go(today.plusYears(1), "Year") }
        }
        if (limited) Caption("Personal timing requires a known birth time and calculated periods. Explore your calendar or add memories.")
        else if (profile.timeCertainty == "approx") Caption("Approximate birth time · Period dates and house positions may shift.")
        Rail { topics.forEach { (id, text) -> Choice(text, topic == id) { topic = id } } }
        Panel {
            Text(if (limited) day?.almanac.orEmpty() else tree.chain(date),
                color = KundliColors.Gold, style = MaterialTheme.typography.titleLarge)
            if (next != null) {
                Choice("Next ${next.label} · ${next.start.label()} →") { go(next.start, "Year") }
            }
            if (failed) Choice("Day unavailable · Retry") { retry++ }
            else if (day == null) Caption("Checking the local calendar…")
            day?.let { d ->
                if (!limited) {
                    d.summary?.let { Caption(it) }
                    if (d.evidence.isNotEmpty()) {
                        var expand by remember { mutableStateOf(false) }
                        Choice(if (expand) "Hide evidence" else "Why this reading?") { expand = !expand }
                        if (expand) d.evidence.forEach { Caption(it) }
                    }
                }
                d.reflection?.let { Caption(it) }
            }
            pin?.let { pinned ->
                val other = LocalDate.parse(pinned)
                Caption("Pinned · ${other.label()}  ${tree.chain(other)}")
                if (other != date && !limited) {
                    val shared = tree.active(other).zip(tree.active(date)).filter { (a, b) -> a.lord == b.lord }
                    Caption(if (shared.isEmpty()) "All period lords differ." else "Same lord · " +
                        shared.joinToString { (a, _) -> a.label + " (" + a.lord + ")" })
                }
                milestones.filter { it.eventDate == pinned }.forEach { Caption("◆ ${it.title}") }
            }
            Rail {
                Choice(if (pin == null) "Pin to compare" else "Unpin") { pin = if (pin == null) date.toString() else null }
                if (pin != null && pin != date.toString()) Choice("Swap") {
                    val other = LocalDate.parse(pin)
                    pin = date.toString()
                    go(other)
                }
                if (!limited) Choice("Ask AI ↗") {
                    val compare = pin?.takeIf { it != date.toString() }?.let { " compared with $it" }.orEmpty()
                    onAsk("Explain ${topics[topic]} on $date$compare. Use the periods on each date and explain conflicts and limits. Do not assume events happened.")
                }
            }
        }
        Rail {
            scales.drop(if (limited) 2 else 0).forEach { z -> Choice(z, z == scale) { scale = z } }
        }
        Panel {
            val heading = when (scale) {
                "Life" -> "Your chapters"
                "Chapter" -> "${major?.lord.orEmpty()} chapter"
                "Year" -> date.year.toString()
                "Month" -> month.format(monthFormat)
                else -> date.label()
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(heading, Modifier.weight(1f), color = KundliColors.TextMain, style = MaterialTheme.typography.titleLarge)
                if (scale != "Life") {
                    if (step(-1).coerceAtLeast(birth) < date && (scale != "Chapter" || major?.start != birth)) Choice("←") { go(step(-1)) }
                    Spacer(Modifier.width(6.dp))
                    if (date < end) Choice("→") { go(step(1)) }
                }
            }
            when (scale) {
                "Life", "Chapter" -> {
                    Caption(if (scale == "Life") "Choose a major period to see its subperiods." else "Pick a subperiod to open its year.")
                    val periods = if (scale == "Life") tree.chapters else major?.children.orEmpty()
                    periods.forEach { p ->
                        val marker = if (today in p) " · Now" else ""
                        val hasNote = if (dates.any { it in p }) " ◆" else ""
                        Choice("${p.lord}$marker$hasNote   ${p.start.label()} – ${p.endExclusive.minusDays(1).label()}",
                            date in p, Modifier.fillMaxWidth()) {
                            go(if (date in p) date else p.start, if (scale == "Life") "Chapter" else "Year")
                        }
                    }
                    Caption("Vimshottari · The end of this calculation is unrelated to lifespan. Calendar conventions may shift dates.")
                }
                "Year" -> {
                    repeat(4) { row ->
                        Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                            repeat(3) { col ->
                                val m = YearMonth.of(date.year, 1 + row * 3 + col)
                                val count = changes.count { it.start.month == m.month }
                                val marker = if (dates.any { YearMonth.from(it) == m }) " ◆" else ""
                                val name = m.month.name.take(3) + marker + if (count > 0) "\n● $count" else ""
                                if (m.atEndOfMonth() < birth || m.atDay(1) > end) Spacer(Modifier.weight(1f))
                                else Choice(name, m == month, Modifier.weight(1f)) { go(if (m == month) date else m.atDay(1), "Month") }
                            }
                        }
                    }
                }
                "Month" -> MonthGrid(date, birth, end, changes, dates) { go(it, "Day") }
                "Day" -> day?.let { d ->
                    Caption("At sunrise · ${d.almanac}")
                    var night by remember { mutableStateOf(false) }
                    Rail {
                        Choice("Daylight horas", !night) { night = false }
                        Choice("Night horas", night) { night = true }
                    }
                    if (night) Caption("Sunset to the following sunrise")
                    d.horas.drop(if (night) 12 else 0).take(12).forEach { Caption(it) }
                }
            }
            if (scale == "Month" || scale == "Year") {
                Caption(if (limited) "◆ Your memory" else "● Period change · ◆ Your memory")
                changes.forEach { p -> Choice("${p.start.label()} · ${p.lord} ${p.label}") { go(p.start, "Day") } }
            }
        }
        Panel {
            Text("Your memories", style = MaterialTheme.typography.titleMedium, color = KundliColors.TextMain)
            if (milestones.isEmpty()) Caption("Birth details are enough. You can add a memory for any past date.")
            milestones.filter { it.eventDate == date.toString() }.forEach { Caption("◆ ${it.title}") }
            if (date <= today) key(date, topic) { MemoryForm(date, topic, onAdd) }
            if (milestones.isNotEmpty()) {
                var show by remember { mutableStateOf(false) }
                Choice(if (show) "Hide memories" else "All memories (${milestones.size})") { show = !show }
                if (show) milestones.forEach { event ->
                    val whenSaved = runCatching { LocalDate.parse(event.eventDate) }.getOrNull()
                    if (whenSaved != null && whenSaved in birth..end) Choice("${whenSaved.label()} · ${event.title}") {
                        go(whenSaved, "Day")
                    }
                }
            }
            Rail {
                Choice("Journal ↗", onClick = onJournal)
                if (!limited) Choice("Year browser ↗", onClick = onYearBrowser)
            }
        }
        Spacer(Modifier.height(16.dp))
    }
}

@Composable
private fun ColumnScope.MonthGrid(date: LocalDate, birth: LocalDate, end: LocalDate, changes: List<LifePeriod>,
    memories: Set<LocalDate>, go: (LocalDate) -> Unit) {
    val month = YearMonth.from(date)
    val offset = month.atDay(1).dayOfWeek.value - 1
    Row { "MTWTFSS".forEach { Text(it.toString(), Modifier.weight(1f), color = KundliColors.TextMuted, textAlign = TextAlign.Center) } }
    repeat((offset + month.lengthOfMonth() + 6) / 7) { week ->
        Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
            repeat(7) { col ->
                val n = week * 7 + col + 1 - offset
                val d = month.atDay(1).plusDays(n - 1L)
                if (YearMonth.from(d) != month || d !in birth..end) Spacer(Modifier.weight(1f))
                else {
                    val marker = (if (changes.any { it.start == d }) "●" else "") + if (d in memories) "◆" else ""
                    Text("$n\n$marker", Modifier.weight(1f).clip(RoundedCornerShape(8.dp))
                        .background(if (date == d) KundliColors.Teal else KundliColors.SurfaceAlt)
                        .clickable { go(d) }.padding(vertical = 6.dp),
                        style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center,
                        color = if (date == d) KundliColors.OrbInk else KundliColors.TextMain)
                }
            }
        }
    }
}

@Composable
private fun MemoryForm(date: LocalDate, topic: String, onAdd: (String, String, String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    var title by remember { mutableStateOf("") }
    if (!open) Choice("Add a memory · ${date.label()}") { open = true }
    else {
        Caption("What do you remember about ${date.label()}?")
        OutlinedTextField(value = title, onValueChange = { title = it.take(140) }, singleLine = true,
            label = { Text("In your own words") }, modifier = Modifier.fillMaxWidth())
        val options = if (topic == "career") listOf("New job", "Promotion", "Different responsibilities", "Setback") else emptyList()
        Rail { (options + listOf("No significant change", "Other")).forEach { s ->
            Choice(s, title == s) { title = if (s == "Other") "" else s }
        } }
        Rail {
            if (title.isNotBlank()) Choice("Confirm memory", true) {
                val category = when (topic) { "family" -> "move"; "relationships" -> "relationship"; else -> topic }
                onAdd(title.trim(), date.toString(), category)
                title = ""
                open = false
            }
            Choice("Skip") { title = ""; open = false }
        }
    }
}
