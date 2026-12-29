package com.kundliflow.app.ui.journal

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.History
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kundliflow.app.ui.theme.KundliColors
import com.kundliflow.app.ui.theme.MonoCitationStyle
import com.kundliflow.app.ui.theme.TelemetryNumberStyle
import com.kundliflow.app.ui.time.TimeTabState
import com.kundliflow.app.ui.today.SkyBand
import com.kundliflow.app.ui.today.TodaySkyState
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.util.Locale

private fun humanDateHeader(isoDate: String): String = runCatching {
    val d = LocalDate.parse(isoDate.take(10))
    val today = LocalDate.now()
    when (d) {
        today -> "TODAY"
        today.minusDays(1) -> "YESTERDAY"
        else -> d.format(DateTimeFormatter.ofPattern("EEE d MMM", Locale.getDefault())).uppercase()
    }
}.getOrDefault(isoDate)

private fun format24hTime(createdAtMillis: Long): String = runCatching {
    if (createdAtMillis <= 0L) "" else {
        val lt = Instant.ofEpochMilli(createdAtMillis).atZone(ZoneId.systemDefault()).toLocalTime()
        String.format(Locale.US, "%02d:%02d", lt.hour, lt.minute)
    }
}.getOrDefault("")

@Composable
fun JournalScreen(
    entries: List<JournalEntryUi>,
    milestones: List<MilestoneUi>,
    daysLoggedThisWeek: Set<Int>,
    weeklyGoal: Int,
    onTapSkySnapshot: (FrozenSkySnapshot) -> Unit,
    onSubmitCheckIn: (mood: Int, energy: Int, kind: String, tags: List<String>, note: String) -> Unit,
    timeState: TimeTabState? = null,
    isCalendarLoading: Boolean = false,
    onChangeCalendarMonth: (year: Int, month: Int) -> Unit = { _, _ -> },
    initialTabIndex: Int? = null,
    onInitialTabConsumed: () -> Unit = {},
    externalOpenComposer: Boolean = false,
    onExternalComposerHandled: () -> Unit = {},
    // v2 Journal Studio enhancements
    todaySky: TodaySkyState? = null,
    onOpenTimeMachine: () -> Unit = {},
    onAskMilestone: (MilestoneUi) -> Unit = {},
) {
    val ciPct = remember(entries.size) { ((entries.size.coerceAtMost(30) * 100) / 30) }
    val tabs = listOf("Journal · $ciPct% CI", "Almanac")
    val pagerState = rememberPagerState(pageCount = { tabs.size })
    val scope = rememberCoroutineScope()

    var activeFilter by remember { mutableStateOf(JournalFilter.ALL) }
    var selectedTag by remember { mutableStateOf<String?>(null) }
    var showComposer by remember { mutableStateOf(false) }

    LaunchedEffect(initialTabIndex) {
        if (initialTabIndex != null && initialTabIndex in tabs.indices) {
            pagerState.animateScrollToPage(initialTabIndex)
            onInitialTabConsumed()
        }
    }

    if (externalOpenComposer && !showComposer) {
        showComposer = true
        onExternalComposerHandled()
    }

    val patternStage = remember(entries) { JournalPatternsCalculator.computeCalibrationStage(entries) }
    val bandAverages = remember(entries) {
        SkyBand.entries.map { band ->
            val matching = entries.filter { it.sky.band == band }
            val avg = if (matching.isEmpty()) 0f else matching.map { it.mood }.average().toFloat()
            Triple(band, avg, matching.size)
        }
    }
    var expandPatterns by remember { mutableStateOf(false) }
    var showPatternMath by remember { mutableStateOf(false) }

    val filteredEntries = remember(entries, activeFilter, selectedTag) {
        if (activeFilter == JournalFilter.MILESTONES) emptyList()
        else entries.filter { selectedTag == null || it.tags.contains(selectedTag) }
    }
    val groupedEntries = remember(filteredEntries) {
        filteredEntries.groupBy { humanDateHeader(it.timestampLabel) }
    }
    val filteredMilestones = remember(milestones, activeFilter) {
        if (activeFilter == JournalFilter.ENTRIES) emptyList() else milestones
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(KundliColors.BgInk),
    ) {
        // Obsidian Segmented Switcher: Journal · XX% CI | Almanac
        Surface(
            color = KundliColors.Surface,
            border = BorderStroke(1.dp, KundliColors.SubtleDivider),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
        ) {
            Row(modifier = Modifier.padding(3.dp)) {
                tabs.forEachIndexed { idx, label ->
                    val active = pagerState.currentPage == idx
                    Surface(
                        color = if (active) KundliColors.SurfaceAlt else Color.Transparent,
                        border = if (active) BorderStroke(1.dp, KundliColors.GoldHairline) else null,
                        shape = RoundedCornerShape(9.dp),
                        modifier = Modifier
                            .weight(1f)
                            .clickable { scope.launch { pagerState.animateScrollToPage(idx) } },
                    ) {
                        Box(
                            modifier = Modifier.padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelMedium,
                                color = if (active) KundliColors.Gold else KundliColors.TextMuted,
                                maxLines = 1,
                            )
                        }
                    }
                }
            }
        }

        HorizontalPager(
            state = pagerState,
            modifier = Modifier.weight(1f).fillMaxWidth(),
        ) { page ->
            if (page == 1 && timeState != null) {
                JournalAlmanacSubPage(
                    state = timeState,
                    isCalendarLoading = isCalendarLoading,
                    onChangeCalendarMonth = onChangeCalendarMonth,
                    onAddDateNote = { showComposer = true },
                )
            } else {
                Box(modifier = Modifier.fillMaxSize()) {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 92.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                    ) {
                        // 1. Calibration Insight Ring Banner (7d -> 14d -> 30d milestones)
                        item(key = "calibration_ring_card") {
                            Surface(
                                color = KundliColors.Surface,
                                border = BorderStroke(1.dp, KundliColors.GoldHairline),
                                shape = RoundedCornerShape(20.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { expandPatterns = !expandPatterns },
                            ) {
                                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(14.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        // Circular Calibration Ring (64dp)
                                        Box(modifier = Modifier.size(64.dp), contentAlignment = Alignment.Center) {
                                            val frac = (entries.size.toFloat() / 30f).coerceIn(0.05f, 1f)
                                            Canvas(modifier = Modifier.fillMaxSize()) {
                                                val stroke = 4.5.dp.toPx()
                                                val inset = stroke / 2f
                                                val arcSize = Size(size.width - stroke, size.height - stroke)
                                                drawArc(
                                                    color = KundliColors.SurfaceRecessed,
                                                    startAngle = 0f,
                                                    sweepAngle = 360f,
                                                    useCenter = false,
                                                    topLeft = Offset(inset, inset),
                                                    size = arcSize,
                                                    style = Stroke(stroke),
                                                )
                                                drawArc(
                                                    color = if (entries.size >= 30) KundliColors.Teal else KundliColors.Gold,
                                                    startAngle = -90f,
                                                    sweepAngle = 360f * frac,
                                                    useCenter = false,
                                                    topLeft = Offset(inset, inset),
                                                    size = arcSize,
                                                    style = Stroke(stroke, cap = StrokeCap.Round),
                                                )
                                            }
                                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                                Text(
                                                    text = "${entries.size}",
                                                    style = TelemetryNumberStyle.copy(fontSize = 15.sp, fontWeight = FontWeight.Bold),
                                                    color = KundliColors.TextMain,
                                                )
                                                Text("/30", style = MonoCitationStyle.copy(fontSize = 9.sp), color = KundliColors.TextDim)
                                            }
                                        }

                                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                            Text(patternStage.headline, style = MaterialTheme.typography.titleMedium, color = KundliColors.TextMain)
                                            Text(
                                                text = patternStage.body,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = KundliColors.TextMuted,
                                                maxLines = if (expandPatterns) 6 else 2,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                        }
                                    }

                                    // Early milestone chips (7d Hora | 14d Lunar | 30d CI)
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        listOf(
                                            (entries.size >= 7) to "7d Hora",
                                            (entries.size >= 14) to "14d Lunar",
                                            (entries.size >= 30) to "30d 95% CI",
                                        ).forEach { (unlocked, lbl) ->
                                            Surface(
                                                color = if (unlocked) KundliColors.Teal.copy(alpha = 0.14f) else KundliColors.SurfaceRecessed,
                                                border = BorderStroke(1.dp, if (unlocked) KundliColors.Teal.copy(alpha = 0.4f) else KundliColors.SubtleDivider),
                                                shape = RoundedCornerShape(999.dp),
                                                modifier = Modifier.weight(1f),
                                            ) {
                                                Box(modifier = Modifier.padding(vertical = 5.dp), contentAlignment = Alignment.Center) {
                                                    Text(
                                                        text = if (unlocked) "✓ $lbl" else lbl,
                                                        style = MonoCitationStyle.copy(fontSize = 10.sp),
                                                        color = if (unlocked) KundliColors.Teal else KundliColors.TextDim,
                                                        maxLines = 1,
                                                    )
                                                }
                                            }
                                        }
                                    }

                                    AnimatedVisibility(visible = expandPatterns) {
                                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                            Surface(
                                                color = KundliColors.SurfaceRecessed,
                                                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                                                shape = RoundedCornerShape(14.dp),
                                                modifier = Modifier.fillMaxWidth(),
                                            ) {
                                                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                                    bandAverages.forEach { (band, avg, count) ->
                                                        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                                            Row(
                                                                modifier = Modifier.fillMaxWidth(),
                                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                            ) {
                                                                Text("● ${band.label}", style = MaterialTheme.typography.labelSmall, color = band.color)
                                                                Text(
                                                                    text = if (count > 0) "${String.format(Locale.US, "%.1f", avg)} / 5" else "—",
                                                                    style = TelemetryNumberStyle,
                                                                    color = KundliColors.TextMain,
                                                                )
                                                            }
                                                            LinearProgressIndicator(
                                                                progress = { if (count > 0) (avg / 5f).coerceIn(0.06f, 1f) else 0.04f },
                                                                modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(4.dp)),
                                                                color = if (count > 0) band.color else KundliColors.SubtleDivider,
                                                                trackColor = KundliColors.Surface,
                                                            )
                                                        }
                                                    }
                                                }
                                            }
                                            if (patternStage.mathDetail != null) {
                                                Text(
                                                    text = if (showPatternMath) patternStage.mathDetail else "Tap to inspect Bootstrap CI stats ▾",
                                                    style = MonoCitationStyle,
                                                    color = KundliColors.Periwinkle,
                                                    modifier = Modifier.clickable { showPatternMath = !showPatternMath },
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        // 2. Filter Rail (`All · Daily Logs · ★ Milestones · Manage milestones`)
                        item(key = "journal_filters") {
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                items(JournalFilter.entries) { filter ->
                                    val active = activeFilter == filter
                                    Surface(
                                        color = if (active) KundliColors.Gold.copy(alpha = 0.16f) else KundliColors.Surface,
                                        border = BorderStroke(1.dp, if (active) KundliColors.Gold else KundliColors.SubtleDivider),
                                        shape = RoundedCornerShape(999.dp),
                                        modifier = Modifier.clickable { activeFilter = filter },
                                    ) {
                                        Text(
                                            text = if (filter == JournalFilter.MILESTONES) "★ ${filter.label}" else filter.label,
                                            style = MaterialTheme.typography.labelMedium,
                                            color = if (active) KundliColors.Gold else KundliColors.TextMuted,
                                            modifier = Modifier.padding(horizontal = 13.dp, vertical = 7.dp),
                                        )
                                    }
                                }
                                item {
                                    Surface(
                                        color = KundliColors.Surface,
                                        border = BorderStroke(1.dp, KundliColors.Periwinkle.copy(alpha = 0.4f)),
                                        shape = RoundedCornerShape(999.dp),
                                        modifier = Modifier.clickable(onClick = onOpenTimeMachine),
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                                        ) {
                                            Icon(Icons.Rounded.History, contentDescription = null, tint = KundliColors.Periwinkle, modifier = Modifier.size(14.dp))
                                            Text("Manage milestones", style = MaterialTheme.typography.labelMedium, color = KundliColors.Periwinkle)
                                        }
                                    }
                                }
                                if (selectedTag != null) {
                                    item {
                                        Surface(
                                            color = KundliColors.Teal.copy(alpha = 0.14f),
                                            border = BorderStroke(1.dp, KundliColors.Teal.copy(alpha = 0.45f)),
                                            shape = RoundedCornerShape(999.dp),
                                            modifier = Modifier.clickable { selectedTag = null },
                                        ) {
                                            Text(
                                                text = "#$selectedTag ×",
                                                style = MaterialTheme.typography.labelMedium,
                                                color = KundliColors.Teal,
                                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        // 3. Empty State or Chronological Feed
                        if (filteredEntries.isEmpty() && filteredMilestones.isEmpty()) {
                            item(key = "empty_journal") {
                                Surface(
                                    color = KundliColors.Surface,
                                    border = BorderStroke(1.dp, KundliColors.GoldHairline),
                                    shape = RoundedCornerShape(18.dp),
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Column(
                                        modifier = Modifier.padding(22.dp),
                                        verticalArrangement = Arrangement.spacedBy(12.dp),
                                    ) {
                                        Text(
                                            text = "Every entry freezes today’s exact sky.",
                                            style = MaterialTheme.typography.headlineSmall,
                                            color = KundliColors.TextMain,
                                        )
                                        Text(
                                            text = "Log how a day feels alongside its immutable Moon sign, Hora ruler, and SAV bindus to discover which cycles truly fit you.",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = KundliColors.TextMuted,
                                        )
                                        Button(
                                            onClick = { showComposer = true },
                                            colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
                                        ) {
                                            Text("Log First Reflection")
                                        }
                                    }
                                }
                            }
                        } else {
                            items(filteredMilestones, key = { "ms_${it.id}" }) { milestone ->
                                Surface(
                                    color = KundliColors.Surface,
                                    border = BorderStroke(1.dp, KundliColors.GoldHairline),
                                    shape = RoundedCornerShape(18.dp),
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Box(modifier = Modifier.width(3.5.dp).fillMaxHeight().background(KundliColors.Gold))
                                        Column(
                                            modifier = Modifier.weight(1f).padding(15.dp),
                                            verticalArrangement = Arrangement.spacedBy(6.dp),
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically,
                                            ) {
                                                Text("★ ${milestone.eventDate} · ${milestone.category.uppercase()}", style = MonoCitationStyle, color = KundliColors.Gold)
                                                Surface(
                                                    color = KundliColors.SurfaceRecessed,
                                                    border = BorderStroke(1.dp, KundliColors.GoldHairline),
                                                    shape = RoundedCornerShape(999.dp),
                                                    modifier = Modifier.clickable { onAskMilestone(milestone) },
                                                ) {
                                                    Row(
                                                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                                                    ) {
                                                        Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = KundliColors.Gold, modifier = Modifier.size(12.dp))
                                                        Text("Ask AI", style = MaterialTheme.typography.labelSmall, color = KundliColors.Gold)
                                                    }
                                                }
                                            }
                                            Text(milestone.title, style = MaterialTheme.typography.titleMedium, color = KundliColors.TextMain)
                                        }
                                    }
                                }
                            }

                            groupedEntries.forEach { (dateHeader, dayEntries) ->
                                item(key = "hdr_$dateHeader") {
                                    Row(
                                        modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(dateHeader, style = MonoCitationStyle, color = KundliColors.Gold)
                                        Text("${dayEntries.size} log${if (dayEntries.size == 1) "" else "s"}", style = MonoCitationStyle, color = KundliColors.TextDim)
                                    }
                                }
                                items(dayEntries, key = { it.id }) { entry ->
                                    JournalEntryCard(
                                        entry = entry,
                                        onTapSky = { onTapSkySnapshot(entry.sky) },
                                        onTapTag = { selectedTag = it },
                                    )
                                }
                            }
                        }
                    }

                    // Burnished Brass Extended FAB (cleanly anchored above grounded dock)
                    ExtendedFloatingActionButton(
                        onClick = { showComposer = true },
                        containerColor = KundliColors.Gold,
                        contentColor = KundliColors.OrbInk,
                        icon = { Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp)) },
                        text = { Text("Log Reflection", style = MaterialTheme.typography.labelLarge) },
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(16.dp),
                    )
                }
            }
        }
    }

    if (showComposer) {
        ProgressiveComposerSheet(
            todaySky = todaySky,
            onSubmit = { mood, energy, kind, tags, note ->
                showComposer = false
                onSubmitCheckIn(mood, energy, kind, tags, note)
            },
            onDismiss = { showComposer = false },
        )
    }
}

@Composable
fun JournalAlmanacSubPage(
    state: TimeTabState,
    isCalendarLoading: Boolean,
    onChangeCalendarMonth: (year: Int, month: Int) -> Unit,
    onAddDateNote: (dayOfMonth: Int) -> Unit,
) {
    var selectedPurpose by remember { mutableStateOf("All") }
    var selectedDay by remember(state.calendarYear, state.calendarMonth, state.monthDays) {
        val today = LocalDate.now()
        val defaultCell = if (today.year == state.calendarYear && today.monthValue == state.calendarMonth) {
            state.monthDays.firstOrNull { it.dayOfMonth == today.dayOfMonth }
        } else null
        mutableStateOf(defaultCell ?: state.monthDays.firstOrNull())
    }
    val currentYm = YearMonth.of(state.calendarYear, state.calendarMonth)
    val nearbyMonths = remember(state.calendarYear, state.calendarMonth) {
        (-2L..3L).map { currentYm.plusMonths(it) }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp)
            .padding(bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            items(nearbyMonths) { ym ->
                val active = ym.year == state.calendarYear && ym.monthValue == state.calendarMonth
                Surface(
                    color = if (active) KundliColors.Gold.copy(alpha = 0.16f) else KundliColors.Surface,
                    border = BorderStroke(1.dp, if (active) KundliColors.Gold else KundliColors.SubtleDivider),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.clickable { onChangeCalendarMonth(ym.year, ym.monthValue) },
                ) {
                    Text(
                        text = "${ym.month.getDisplayName(TextStyle.SHORT, Locale.getDefault())} ${ym.year}",
                        style = MaterialTheme.typography.labelMedium,
                        color = if (active) KundliColors.Gold else KundliColors.TextMuted,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                    )
                }
            }
        }

        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            items(listOf("All", "Career", "Travel", "Finance", "Rest")) { purpose ->
                val active = selectedPurpose == purpose
                Surface(
                    color = if (active) KundliColors.Teal.copy(alpha = 0.14f) else KundliColors.SurfaceRecessed,
                    border = BorderStroke(1.dp, if (active) KundliColors.Teal.copy(alpha = 0.5f) else KundliColors.SubtleDivider),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.clickable { selectedPurpose = purpose },
                ) {
                    Text(
                        text = purpose,
                        style = MaterialTheme.typography.labelSmall,
                        color = if (active) KundliColors.Teal else KundliColors.TextMuted,
                        modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp),
                    )
                }
            }
        }

        Surface(
            color = KundliColors.Surface,
            border = BorderStroke(1.dp, KundliColors.GoldHairline),
            shape = RoundedCornerShape(20.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(onClick = {
                        val prev = currentYm.minusMonths(1)
                        onChangeCalendarMonth(prev.year, prev.monthValue)
                    }) {
                        Icon(Icons.AutoMirrored.Rounded.KeyboardArrowLeft, contentDescription = "Previous month", tint = KundliColors.Gold)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(state.monthTitle, style = MaterialTheme.typography.titleLarge, color = KundliColors.TextMain)
                        if (isCalendarLoading) {
                            CircularProgressIndicator(modifier = Modifier.size(14.dp), strokeWidth = 2.dp, color = KundliColors.Gold)
                        }
                    }
                    IconButton(onClick = {
                        val next = currentYm.plusMonths(1)
                        onChangeCalendarMonth(next.year, next.monthValue)
                    }) {
                        Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, contentDescription = "Next month", tint = KundliColors.Gold)
                    }
                }

                state.monthDays.chunked(7).forEach { week ->
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        week.forEach { day ->
                            val matches = selectedPurpose == "All" || day.purposes.contains(selectedPurpose)
                            val isSelected = selectedDay?.dayOfMonth == day.dayOfMonth
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .aspectRatio(1f)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(
                                        if (matches) day.band.color.copy(alpha = if (isSelected) 0.30f else 0.13f)
                                        else KundliColors.SurfaceRecessed,
                                    )
                                    .border(
                                        width = if (isSelected) 1.5.dp else 1.dp,
                                        color = if (isSelected) KundliColors.Gold else if (matches) day.band.color.copy(alpha = 0.32f) else KundliColors.SubtleDivider,
                                        shape = RoundedCornerShape(10.dp),
                                    )
                                    .clickable { selectedDay = day },
                                contentAlignment = Alignment.Center,
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text(
                                        text = "${day.dayOfMonth}",
                                        style = TelemetryNumberStyle,
                                        color = if (matches) KundliColors.TextMain else KundliColors.TextDim,
                                    )
                                    if (day.hasNoteOrMilestone) {
                                        Box(modifier = Modifier.size(4.dp).clip(CircleShape).background(KundliColors.Gold))
                                    }
                                }
                            }
                        }
                        repeat(7 - week.size) { Spacer(Modifier.weight(1f)) }
                    }
                }

                selectedDay?.let { day ->
                    Surface(
                        color = KundliColors.SurfaceRecessed,
                        border = BorderStroke(1.dp, KundliColors.GoldHairline),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text("Day ${day.dayOfMonth} · ${day.band.label}", style = MaterialTheme.typography.titleSmall, color = day.band.color)
                                Text(day.summary, style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted)
                            }
                            Surface(
                                color = KundliColors.Gold.copy(alpha = 0.14f),
                                border = BorderStroke(1.dp, KundliColors.GoldHairline),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.clickable { onAddDateNote(day.dayOfMonth) },
                            ) {
                                Text(
                                    text = "+ Note",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = KundliColors.Gold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun JournalEntryCard(
    entry: JournalEntryUi,
    onTapSky: () -> Unit,
    onTapTag: (String) -> Unit,
) {
    Surface(
        color = KundliColors.Surface,
        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(15.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    val timeLabel = format24hTime(entry.createdAtMillis).ifBlank { entry.timestampLabel }
                    Text(timeLabel, style = TelemetryNumberStyle, color = KundliColors.TextMain)
                    Surface(
                        color = KundliColors.SurfaceRecessed,
                        border = BorderStroke(1.dp, KundliColors.GoldHairline),
                        shape = RoundedCornerShape(999.dp),
                    ) {
                        Text(
                            text = "${entry.mood}/5",
                            style = MonoCitationStyle,
                            color = KundliColors.Gold,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                        )
                    }
                }
                Text("Frozen Sky ›", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextDim, modifier = Modifier.clickable(onClick = onTapSky))
            }

            Surface(
                color = entry.sky.band.color.copy(alpha = 0.14f),
                border = BorderStroke(1.dp, entry.sky.band.color.copy(alpha = 0.4f)),
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.clickable(onClick = onTapSky),
            ) {
                Text(
                    text = "● ${entry.sky.band.label} · ${entry.sky.moonSign} ☽ · ${entry.sky.horaRuler.displayName} Hora · SAV ${entry.sky.savBindus}",
                    style = MonoCitationStyle,
                    color = entry.sky.band.color,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                )
            }

            if (entry.note.isNotBlank()) {
                Text(entry.note, style = MaterialTheme.typography.bodyMedium, color = KundliColors.TextMain)
            }
            if (entry.tags.isNotEmpty()) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    entry.tags.forEach { tag ->
                        Text(
                            text = "#$tag",
                            style = MaterialTheme.typography.labelMedium,
                            color = KundliColors.Periwinkle,
                            modifier = Modifier.clickable { onTapTag(tag) },
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
private fun ProgressiveComposerSheet(
    todaySky: TodaySkyState?,
    onSubmit: (mood: Int, energy: Int, kind: String, tags: List<String>, note: String) -> Unit,
    onDismiss: () -> Unit,
) {
    var mood by remember { mutableIntStateOf(3) }
    val selectedTags = remember { mutableStateListOf<String>() }
    var note by remember { mutableStateOf("") }

    val moodLabels = listOf(1 to "Depleted", 2 to "Heavy", 3 to "Steady", 4 to "Clear", 5 to "Radiant")
    val availableTags = listOf("work", "focus", "creative", "meditation", "family", "health", "travel", "study")

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = KundliColors.Surface,
        contentColor = KundliColors.TextMain,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text("Log Reflection", style = MaterialTheme.typography.headlineSmall, color = KundliColors.TextMain)

            // Live Immutable Frozen Sky Preview Stamp
            if (todaySky != null) {
                Surface(
                    color = KundliColors.SurfaceRecessed,
                    border = BorderStroke(1.dp, todaySky.currentBand.color.copy(alpha = 0.4f)),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Text("IMMUTABLE SKY SNAPSHOT ATTACHED", style = MonoCitationStyle, color = KundliColors.TextDim)
                        Text(
                            text = "● ${todaySky.currentBand.label} · ${todaySky.currentHora.ruler.displayName} Hora · ${todaySky.panchang?.nakshatra?.substringBefore("·")?.trim().orEmpty()}",
                            style = MonoCitationStyle,
                            color = todaySky.currentBand.color,
                        )
                    }
                }
            }

            Text("How do you feel?", style = MaterialTheme.typography.labelMedium, color = KundliColors.TextMuted)
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                moodLabels.forEach { (value, label) ->
                    val sel = mood == value
                    Surface(
                        color = if (sel) KundliColors.Gold else KundliColors.SurfaceRecessed,
                        border = BorderStroke(1.dp, if (sel) KundliColors.Gold else KundliColors.SubtleDivider),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.weight(1f).clickable { mood = value },
                    ) {
                        Column(
                            modifier = Modifier.padding(vertical = 8.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Text("$value", style = TelemetryNumberStyle, color = if (sel) KundliColors.OrbInk else KundliColors.TextMain)
                            Text(label, style = MaterialTheme.typography.labelSmall.copy(fontSize = 8.sp), color = if (sel) KundliColors.OrbInk else KundliColors.TextMuted, maxLines = 1)
                        }
                    }
                }
            }

            Text("Tags (optional)", style = MaterialTheme.typography.labelMedium, color = KundliColors.TextMuted)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                availableTags.forEach { tag ->
                    val active = selectedTags.contains(tag)
                    FilterChip(
                        selected = active,
                        onClick = { if (active) selectedTags.remove(tag) else selectedTags.add(tag) },
                        label = { Text(tag) },
                    )
                }
            }

            OutlinedTextField(
                value = note,
                onValueChange = { note = it },
                label = { Text("Reflection note (optional)") },
                modifier = Modifier.fillMaxWidth(),
                minLines = 2,
            )

            Button(
                onClick = { onSubmit(mood, mood, "checkin", selectedTags.toList(), note) },
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
            ) {
                Text("Freeze Sky & Save", style = MaterialTheme.typography.labelLarge)
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}
