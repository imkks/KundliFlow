package com.kundliflow.app.ui.time

import android.graphics.BitmapFactory
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.kundliflow.app.data.mapper.LifeReading
import com.kundliflow.app.data.mapper.LifeReadings
import com.kundliflow.app.data.mapper.LifeTimeline
import com.kundliflow.app.data.mapper.ProfileMeta
import com.kundliflow.app.ui.theme.KundliColors
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.coroutines.delay
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

private val night = Color(0xff060b16)
private val muted = Color(0xffb9c9e3)
internal val starlight = Color(0xfff3d49b)
private val pill = RoundedCornerShape(40.dp)
private typealias FetchStars = suspend (String, String, Int) -> LifeReadings?

@Composable
fun LifePreview() {
    var open by rememberSaveable { mutableStateOf(false) }
    TextButton(onClick = { open = true }) {
        Text("Try Life in stars", color = KundliColors.Teal)
    }
    if (open) Dialog(onDismissRequest = { open = false },
        properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxSize().background(night).safeDrawingPadding()) {
            TextButton(onClick = { open = false }) { Text("Close example", color = starlight) }
            StarView()
        }
    }
}

@Composable
fun LifeScreen(
    profile: ProfileMeta,
    timeline: LifeTimeline,
    fetch: FetchStars,
    onSettings: () -> Unit,
) {
    val range = remember(profile, timeline) {
        val birth = runCatching { LocalDate.parse(profile.birthDate) }.getOrNull()
        val last = timeline.chapters.lastOrNull()?.endExclusive?.minusDays(1)
        if (birth == null || last == null || birth > last || profile.timeCertainty == "unknown") null
        else birth.quarterIndex()..last.quarterIndex()
    }
    if (range == null) {
        StarView(onSettings = onSettings)
    } else {
        val zone = runCatching { ZoneId.of(profile.tzId) }.getOrDefault(ZoneId.systemDefault())
        StarView(range, LocalDate.now(zone).quarterIndex(), profile, fetch)
    }
}

@Composable
private fun sampleReading(scale: StarScale, year: Int, key: Int): LifeReading {
    val context = LocalContext.current
    val examples = remember(context) {
        val json = context.assets.open("life-example.json").bufferedReader().use { it.readText() }
        Json.parseToJsonElement(json).jsonObject
    }
    val prefix = when (scale) {
        StarScale.DECADES -> "d"
        StarScale.YEARS -> "y"
        StarScale.QUARTERS -> if (year == 2027) "2027q" else "q"
    }
    val sample = examples.getValue(prefix + key).jsonObject
    return LifeReading("Career", sample.getValue("title").jsonPrimitive.content, sample.getValue("text").jsonPrimitive.content)
}

@Composable
private fun StarView(
    range: IntRange = 2000 * 4 until 2050 * 4,
    start: Int = 2027 * 4 + 1,
    profile: ProfileMeta? = null,
    fetch: FetchStars? = null,
    onSettings: (() -> Unit)? = null,
) {
    val sample = profile == null
    var level by rememberSaveable { mutableIntStateOf(0) }
    var focus by rememberSaveable { mutableIntStateOf(start.coerceIn(range)) }
    val scale = StarScale.entries[level]
    val group = remember(scale, focus, range) { starGroup(scale, focus.coerceIn(range), range) }
    val year = group.requestYear
    val key = scale to year
    val cache = remember(profile) { mutableMapOf<Pair<StarScale, Int>, LifeReadings>() }
    var result by remember(profile, key) { mutableStateOf(cache[key]) }
    var failed by remember(profile, key) { mutableStateOf(false) }
    var retry by remember(key) { mutableIntStateOf(0) }
    if (profile != null && fetch != null) {
        LaunchedEffect(profile, key, retry) {
            if (result != null) return@LaunchedEffect
            delay(180)
            val data = fetch(profile.id, scale.name.lowercase(), year)
            if (data != null) cache[key] = data
            result = data
            failed = data == null
        }
    }
    val reading = if (sample) sampleReading(scale, year, group.selected.key) else result?.stars?.get(group.selected.key)
    fun zoom(delta: Int) { level = (level + delta).coerceIn(0, 2) }
    fun move(delta: Int) { group.stars.getOrNull(group.index + delta)?.let { focus = it.target } }

    Column(Modifier.fillMaxSize().background(night).verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally) {
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            val context = LocalContext.current
            val compact = maxWidth < 700.dp
            val art = remember(context, compact) {
                val asset = if (compact) "horizon-phone.webp" else "horizon.webp"
                context.assets.open(asset).use { BitmapFactory.decodeStream(it).asImageBitmap() }
            }
            Image(art, null, Modifier.matchParentSize(), contentScale = ContentScale.FillBounds)
            Box(Modifier.matchParentSize().background(Brush.verticalGradient(
                .87f to Color.Transparent, 1f to night)))
            Column(Modifier.fillMaxWidth().padding(top = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Surface(shape = pill, color = Color(0x9913203a), border = BorderStroke(1.dp, Color(0x4094bbfd))) {
                    Row(Modifier.padding(4.dp)) {
                        StarScale.entries.forEachIndexed { i, option ->
                            Box(Modifier.clip(pill)
                                .background(if (level == i) Color(0xff2d4165) else Color.Transparent)
                                .selectable(level == i, role = Role.Tab) { level = i }
                                .heightIn(min = 42.dp).padding(horizontal = if (compact) 14.dp else 24.dp),
                                contentAlignment = Alignment.Center) {
                                Text(option.title, color = if (level == i) Color.White else muted, fontSize = 13.sp)
                            }
                        }
                    }
                }
                Spacer(Modifier.height(18.dp))
                Text(group.heading, fontSize = if (compact) 30.sp else 38.sp,
                    fontFamily = FontFamily.Serif, color = Color.White)
                Text(if (sample) "Fictional example" else scale.caption, color = muted, fontSize = 14.sp)
                StarPath(scale, group, if (sample) null else start,
                    onSelect = { if (it == group.selected) zoom(1) else focus = it.target },
                    onZoom = { zoom(it) }, onMove = { move(it) })
                Text(if (level == 2) "Choose a quarter to read its theme" else "Swipe to explore · Tap the gold star to zoom",
                    color = muted, fontSize = 12.sp, modifier = Modifier.padding(bottom = 18.dp))
            }
        }
        Column(Modifier.widthIn(max = 760.dp).fillMaxWidth().padding(horizontal = 18.dp)) {
            Surface(color = Color(0xff111c31), shape = RoundedCornerShape(24.dp),
                border = BorderStroke(1.dp, Color(0x4094bbfd))) {
                Column(Modifier.fillMaxWidth().padding(18.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                    Text((group.selected.period + (reading?.let { "  ·  " + it.area } ?: "")).uppercase(),
                        color = starlight, fontSize = 11.sp, letterSpacing = 1.sp, fontWeight = FontWeight.Medium)
                    Column(Modifier.semantics { liveRegion = LiveRegionMode.Polite }) {
                        if (reading != null) {
                            Text(reading.title, color = Color.White, fontFamily = FontFamily.Serif, fontSize = 24.sp)
                            Spacer(Modifier.height(8.dp))
                            Text(reading.text, color = muted, lineHeight = 22.sp, fontSize = 15.sp)
                        } else if (failed || result != null) {
                            Text("Reading unavailable.", color = muted)
                            TextButton(onClick = { cache.remove(key); failed = false; result = null; retry++ }) {
                                Text("Try again", color = starlight)
                            }
                        } else Text("Reading this period…", color = muted)
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically) {
                        if (level < 2) Button(onClick = { zoom(1) },
                            colors = ButtonDefaults.buttonColors(containerColor = starlight, contentColor = night),
                            contentPadding = PaddingValues(horizontal = 12.dp)) {
                            Text(if (level == 0) "Explore years  →" else "Explore quarters  →", fontSize = 13.sp)
                        }
                        if (level > 0) TextButton(onClick = { zoom(-1) }) {
                            Text(if (level == 1) "←  All decades" else "←  Back to years", fontSize = 13.sp, color = muted)
                        }
                    }
                }
            }
            Row(Modifier.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(when {
                        onSettings != null -> "Personal readings need a known birth time."
                        sample -> "Sample readings"
                        profile.timeCertainty == "approx" -> "Approximate birth time · Themes may shift"
                        else -> "Astrological themes · Outcomes can vary"
                    }, color = muted, fontSize = 11.sp, lineHeight = 16.sp)
                    if (onSettings != null) TextButton(onClick = onSettings) {
                        Text("Birth details", color = starlight)
                    }
                }
                TextButton(onClick = { focus = start.coerceIn(range); level = 0 }) {
                    Text(if (sample || start !in range) "Start over" else "Now", color = muted)
                }
                IconButton(onClick = { move(-1) }, enabled = group.index > 0,
                    colors = IconButtonDefaults.iconButtonColors(contentColor = muted, disabledContentColor = muted.copy(.35f))) {
                    Icon(Icons.Rounded.ChevronLeft, "Previous period")
                }
                IconButton(onClick = { move(1) }, enabled = group.index < group.stars.lastIndex,
                    colors = IconButtonDefaults.iconButtonColors(contentColor = muted, disabledContentColor = muted.copy(.35f))) {
                    Icon(Icons.Rounded.ChevronRight, "Next period")
                }
            }
        }
    }
}
