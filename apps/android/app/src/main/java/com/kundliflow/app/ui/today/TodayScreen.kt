package com.kundliflow.app.ui.today

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Bedtime
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kundliflow.app.ui.theme.KundliColors
import com.kundliflow.app.ui.theme.MonoCitationStyle
import com.kundliflow.app.ui.theme.TelemetryNumberStyle
import com.kundliflow.app.ui.time.SkyMoverItem
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.TextStyle
import java.util.Locale
import kotlin.math.roundToInt

/**
 * KundliFlow v2 "Today" — 60-Second Obsidian Editorial Morning Ritual.
 *
 * Designed for low scroll fatigue and high daily habit return:
 * 1. 7-day horizontal dot strip + city selector
 * 2. Editorial daily headline + Quality Index ring + inline threshold-haptic 24h spline
 * 3. Equal-height 2-col Action Windows (Golden vs Rahu Kalam)
 * 4. Slim Active Mahadasha strip linking directly to Kundli -> Timeline
 * 5. Thumb-zone 1-tap 5-state Mood Check-in + 7d/14d/30d Calibration milestone bar
 * 6. Single Dynamic Slot + compact collapsible 5-limb Panchang
 * 7. Tomorrow Teaser card
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TodayScreen(
    sky: TodaySkyState,
    personalHookLine: String,
    activeSlot: TodayDynamicSlot,
    hasLoggedAtLeastOnce: Boolean,
    latestCheckInMoodThisHour: Int? = null,
    discoveryLitCount: Int = 0,
    discoveryTotalCount: Int = 24,
    isEveningAfter19: Boolean,
    showConstructiveRedirect: Boolean,
    isRefreshing: Boolean = false,
    onRefresh: () -> Unit = {},
    onTapHeroPeek: () -> Unit,
    onQuickCheckIn: (mood: Int) -> Unit,
    onEditCheckInMood: (mood: Int) -> Unit = {},
    onUndoCheckIn: () -> Unit = {},
    onAddTagToLastCheckIn: (String) -> Unit,
    onOpenFullComposer: () -> Unit,
    onTapSlotAction: (TodayDynamicSlot) -> Unit,
    onDismissSlot: (TodayDynamicSlot) -> Unit,
    onOpenDiscoveryMap: () -> Unit = {},
    onTapExploreTopic: (String) -> Unit,
    onTapCitySwitcher: () -> Unit,
    skyMovers: List<SkyMoverItem> = emptyList(),
    onJumpToTransits: () -> Unit = {},
    externalOpenWave: Boolean = false,
    onExternalWaveHandled: () -> Unit = {},
    // v2 retention & navigation links
    totalJournalEntries: Int = 0,
    daysLoggedThisWeek: Set<Int> = emptySet(),
    activeDashaSummary: String? = null,
    activeDashaProgress: Float = 0.5f,
    onOpenTimeline: () -> Unit = onJumpToTransits,
    onAskToday: (String) -> Unit = {},
) {
    var waveSheetInitialHour by remember { mutableStateOf<Int?>(null) }
    var editingCheckIn by remember { mutableStateOf(false) }
    var expandPanchang by remember { mutableStateOf(false) }

    LaunchedEffect(externalOpenWave) {
        if (externalOpenWave) {
            waveSheetInitialHour = LocalTime.now().hour
            onExternalWaveHandled()
        }
    }

    PullToRefreshBox(
        isRefreshing = isRefreshing,
        onRefresh = onRefresh,
        modifier = Modifier.fillMaxSize(),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(top = 6.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            // 1. 7-Day Horizontal Rhythm Strip + City Pill
            SevenDayDotStrip(
                cityName = sky.cityName,
                currentBand = sky.currentBand,
                daysLoggedThisWeek = daysLoggedThisWeek,
                onTapCity = onTapCitySwitcher,
            )

            // 2. Editorial Daily Pulse Card (Headline + Quality Index Ring + Threshold-Haptic 24h Spline)
            DailyPulseEditorialCard(
                sky = sky,
                personalHookLine = personalHookLine,
                showConstructiveRedirect = showConstructiveRedirect,
                nextDiscoveryTitle = (activeSlot as? TodayDynamicSlot.CuriosityNode)?.title ?: "your chart",
                onTapHeroPeek = onTapHeroPeek,
                onTapRedirect = { onTapSlotAction(activeSlot) },
                onOpenFullWave = { hr -> waveSheetInitialHour = hr },
            )

            // 3. 2-Column Action Windows (Golden vs Caution/Rahu Kalam)
            TwoColumnActionWindows(
                bestWindow = sky.bestWindowLabel,
                rahuKalam = sky.rahuKalamLabel,
                onTapWindows = { waveSheetInitialHour = LocalTime.now().hour },
            )

            // 4. Slim Active Mahadasha Strip -> Explicit Kundli Timeline Bridge
            val dashaLine = activeDashaSummary ?: sky.currentChapterSubtitle
            if (!dashaLine.isNullOrBlank()) {
                ActiveMahadashaStrip(
                    label = dashaLine,
                    progress = activeDashaProgress,
                    onClick = onOpenTimeline,
                )
            }

            // 5. Thumb-Zone 1-Tap 5-State Mood Attunement + 7d/14d/30d Calibration Progress
            MoodAttunementCard(
                sky = sky,
                loggedMood = latestCheckInMoodThisHour,
                totalJournalEntries = totalJournalEntries,
                isEditing = editingCheckIn,
                onSelectMood = { mood ->
                    if (latestCheckInMoodThisHour != null) onEditCheckInMood(mood) else onQuickCheckIn(mood)
                    editingCheckIn = false
                },
                onRequestEdit = { editingCheckIn = true },
                onUndo = {
                    editingCheckIn = false
                    onUndoCheckIn()
                },
                onTapTag = onAddTagToLastCheckIn,
                onTapAddNote = onOpenFullComposer,
            )

            // 6. Single Dynamic Priority Slot (P0–P7 Arbiter)
            CompactDynamicSlotCard(
                slot = activeSlot,
                discoveryLitCount = discoveryLitCount,
                discoveryTotalCount = discoveryTotalCount,
                onTap = { onTapSlotAction(activeSlot) },
                onDismiss = { onDismissSlot(activeSlot) },
                onOpenDiscoveryMap = onOpenDiscoveryMap,
            )

            // 7. Compact Collapsible 5-Limb Panchang Row (avoids scroll fatigue)
            sky.panchang?.let { p ->
                CollapsiblePanchangCard(
                    panchang = p,
                    cityName = sky.cityName,
                    expanded = expandPanchang,
                    onToggle = { expandPanchang = !expandPanchang },
                    onTapCity = onTapCitySwitcher,
                )
            }

            // 8. Tomorrow Teaser Card (Evening / Retention Hook)
            TomorrowTeaserCard(
                summary = sky.tomorrowOpeningSummary
                    ?: "Next shift at ${sky.nextShiftTime} · ${sky.nextShiftHora.displayName} Hora opens ${sky.nextShiftBand.label}.",
                isEvening = isEveningAfter19,
                onAskTomorrow = {
                    onAskToday("How should I pace tomorrow based on my Moon transit and active Dasha?")
                },
            )
        }
    }

    val startHour = waveSheetInitialHour
    if (startHour != null) {
        DayWaveSheet(
            sky = sky,
            initialHour = startHour,
            onTapCitySwitcher = onTapCitySwitcher,
            onOpenFullMath = {
                waveSheetInitialHour = null
                onTapHeroPeek()
            },
            onDismiss = { waveSheetInitialHour = null },
        )
    }
}

@Composable
private fun SevenDayDotStrip(
    cityName: String,
    currentBand: SkyBand,
    daysLoggedThisWeek: Set<Int>,
    onTapCity: () -> Unit,
) {
    val today = remember { LocalDate.now() }
    val monday = remember(today) { today.minusDays((today.dayOfWeek.value - 1).toLong()) }
    val todayIdx = today.dayOfWeek.value - 1

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = today.dayOfWeek.getDisplayName(TextStyle.FULL, Locale.getDefault()) +
                    ", " + today.month.getDisplayName(TextStyle.SHORT, Locale.getDefault()) + " " + today.dayOfMonth,
                style = MonoCitationStyle,
                color = KundliColors.TextMuted,
            )
            Surface(
                color = KundliColors.Surface,
                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.clickable(onClick = onTapCity),
            ) {
                Text(
                    text = "$cityName ▾",
                    style = MonoCitationStyle,
                    color = KundliColors.Gold,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            (0..6).forEach { idx ->
                val date = monday.plusDays(idx.toLong())
                val isToday = idx == todayIdx
                val logged = daysLoggedThisWeek.contains(idx)
                val dotColor = when {
                    isToday -> currentBand.color
                    logged -> KundliColors.Teal
                    else -> KundliColors.TextDim.copy(alpha = 0.45f)
                }
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (isToday) KundliColors.Surface else Color.Transparent)
                        .border(
                            width = 1.dp,
                            color = if (isToday) KundliColors.GoldHairline else Color.Transparent,
                            shape = RoundedCornerShape(12.dp),
                        )
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                ) {
                    Text(
                        text = date.dayOfWeek.getDisplayName(TextStyle.NARROW, Locale.getDefault()),
                        style = MaterialTheme.typography.labelSmall,
                        color = if (isToday) KundliColors.Gold else KundliColors.TextDim,
                    )
                    Text(
                        text = "${date.dayOfMonth}",
                        style = TelemetryNumberStyle.copy(fontWeight = if (isToday) FontWeight.Bold else FontWeight.Medium),
                        color = if (isToday) KundliColors.TextMain else KundliColors.TextMuted,
                    )
                    Box(
                        modifier = Modifier
                            .size(5.dp)
                            .clip(CircleShape)
                            .background(dotColor),
                    )
                }
            }
        }
    }
}

@Composable
private fun DailyPulseEditorialCard(
    sky: TodaySkyState,
    personalHookLine: String,
    showConstructiveRedirect: Boolean,
    nextDiscoveryTitle: String,
    onTapHeroPeek: () -> Unit,
    onTapRedirect: () -> Unit,
    onOpenFullWave: (Int) -> Unit,
) {
    val haptics = LocalHapticFeedback.current
    val currentHour = remember { LocalTime.now().hour.coerceIn(0, (sky.hourlyWave.size - 1).coerceAtLeast(0)) }
    var scrubbedHour by remember(sky.hourlyWave.size) { mutableIntStateOf(currentHour) }
    val activePoint = sky.hourlyWave.getOrNull(scrubbedHour)
    val displayBand = activePoint?.band ?: sky.currentBand
    val displayScore = activePoint?.score ?: sky.currentScore
    val qualityIndex = ((displayScore + 7) * 100 / 14).coerceIn(18, 96)
    val bandColor = displayBand.color

    Surface(
        color = KundliColors.Surface,
        border = BorderStroke(1.dp, KundliColors.GoldHairline),
        shape = RoundedCornerShape(22.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = if (showConstructiveRedirect) onTapRedirect else onTapHeroPeek),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .drawBehind { drawRect(KundliColors.cosmicHeroRadial(size.width, size.height)) }
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // Top Editorial Headline + Quality Index Ring
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(14.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Text(
                        text = buildString {
                            append(sky.greeting)
                            sky.panchang?.nakshatra?.takeIf { it.isNotBlank() }?.let {
                                append(" · ")
                                append(it.substringBefore("·").trim())
                            }
                        },
                        style = MonoCitationStyle,
                        color = KundliColors.TextMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = if (showConstructiveRedirect) {
                            "Sky holds steady — explore $nextDiscoveryTitle while waiting for ${sky.nextShiftTime}."
                        } else {
                            personalHookLine.ifBlank { "${displayBand.label} rhythm under ${sky.currentHora.ruler.displayName} Hora." }
                        },
                        style = MaterialTheme.typography.headlineSmall,
                        color = KundliColors.TextMain,
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Surface(
                            color = bandColor.copy(alpha = 0.14f),
                            border = BorderStroke(1.dp, bandColor.copy(alpha = 0.4f)),
                            shape = RoundedCornerShape(999.dp),
                        ) {
                            Text(
                                text = "● ${displayBand.label}",
                                style = MonoCitationStyle,
                                color = bandColor,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                            )
                        }
                        Text(
                            text = "${(activePoint?.horaRuler ?: sky.currentHora.ruler).displayName} Hora",
                            style = MonoCitationStyle,
                            color = KundliColors.Periwinkle,
                            maxLines = 1,
                        )
                    }
                }

                // Compact Quality Index Ring (76dp)
                Box(
                    modifier = Modifier.size(76.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val stroke = 5.dp.toPx()
                        val inset = stroke / 2f
                        val arcSize = Size(size.width - stroke, size.height - stroke)
                        drawArc(
                            color = KundliColors.SurfaceRecessed,
                            startAngle = 0f,
                            sweepAngle = 360f,
                            useCenter = false,
                            topLeft = Offset(inset, inset),
                            size = arcSize,
                            style = Stroke(width = stroke),
                        )
                        drawArc(
                            color = bandColor,
                            startAngle = -90f,
                            sweepAngle = 360f * (qualityIndex / 100f),
                            useCenter = false,
                            topLeft = Offset(inset, inset),
                            size = arcSize,
                            style = Stroke(width = stroke, cap = StrokeCap.Round),
                        )
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = "$qualityIndex",
                            style = TelemetryNumberStyle.copy(fontSize = 19.sp, fontWeight = FontWeight.SemiBold),
                            color = KundliColors.TextMain,
                        )
                        Text(
                            text = "INDEX",
                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 8.sp),
                            color = KundliColors.TextDim,
                        )
                    }
                }
            }

            // Inline Haptic-Scrubbable 24h Energy Spline (Threshold-Only Haptics!)
            Surface(
                color = KundliColors.SurfaceRecessed,
                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        val hrLabel = if (scrubbedHour == currentHour) {
                            "NOW · ${scrubbedHour.toString().padStart(2, '0')}:00"
                        } else {
                            "SCRUB · ${scrubbedHour.toString().padStart(2, '0')}:00"
                        }
                        Text(hrLabel, style = MonoCitationStyle, color = KundliColors.Gold)
                        Text(
                            text = "24h Detail ›",
                            style = MaterialTheme.typography.labelSmall,
                            color = KundliColors.Teal,
                            modifier = Modifier.clickable { onOpenFullWave(scrubbedHour) },
                        )
                    }

                    Canvas(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(66.dp)
                            .semantics { contentDescription = "Scrubbable 24-hour energy rhythm spline" }
                            .pointerInput(sky.hourlyWave) {
                                detectHorizontalDragGestures { change, _ ->
                                    change.consume()
                                    val pts = sky.hourlyWave
                                    if (pts.size < 2) return@detectHorizontalDragGestures
                                    val frac = (change.position.x / size.width).coerceIn(0f, 1f)
                                    val nextHour = (frac * (pts.size - 1)).roundToInt().coerceIn(0, pts.lastIndex)
                                    if (nextHour != scrubbedHour) {
                                        val prevBand = pts.getOrNull(scrubbedHour)?.band
                                        val nextBand = pts.getOrNull(nextHour)?.band
                                        scrubbedHour = nextHour
                                        // Threshold-only haptics: vibrate ONLY when crossing a SkyBand boundary
                                        if (prevBand != nextBand) {
                                            haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        }
                                    }
                                }
                            },
                    ) {
                        val pts = sky.hourlyWave
                        if (pts.size >= 2) {
                            val stepX = size.width / (pts.size - 1)
                            val linePath = Path()
                            val fillPath = Path()
                            pts.forEachIndexed { idx, pt ->
                                val x = idx * stepX
                                val normY = 1f - ((pt.score + 7f) / 14f).coerceIn(0f, 1f)
                                val y = 10f + normY * (size.height - 20f)
                                if (idx == 0) {
                                    linePath.moveTo(x, y)
                                    fillPath.moveTo(x, size.height)
                                    fillPath.lineTo(x, y)
                                } else {
                                    linePath.lineTo(x, y)
                                    fillPath.lineTo(x, y)
                                }
                            }
                            fillPath.lineTo(size.width, size.height)
                            fillPath.close()

                            drawPath(
                                path = fillPath,
                                brush = Brush.verticalGradient(
                                    colors = listOf(bandColor.copy(alpha = 0.22f), Color.Transparent),
                                ),
                            )
                            drawPath(
                                path = linePath,
                                color = KundliColors.Gold,
                                style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round),
                            )

                            val sel = pts[scrubbedHour.coerceIn(0, pts.lastIndex)]
                            val sx = scrubbedHour * stepX
                            val sy = 10f + (1f - ((sel.score + 7f) / 14f).coerceIn(0f, 1f)) * (size.height - 20f)
                            drawLine(
                                color = sel.band.color.copy(alpha = 0.45f),
                                start = Offset(sx, 0f),
                                end = Offset(sx, size.height),
                                strokeWidth = 1.2.dp.toPx(),
                            )
                            drawCircle(color = sel.band.color.copy(alpha = 0.28f), radius = 9.dp.toPx(), center = Offset(sx, sy))
                            drawCircle(color = sel.band.color, radius = 4.5.dp.toPx(), center = Offset(sx, sy))
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        listOf("00:00", "06:00", "12:00", "18:00", "23:00").forEach { tick ->
                            Text(tick, style = MonoCitationStyle.copy(fontSize = 9.sp), color = KundliColors.TextDim)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TwoColumnActionWindows(
    bestWindow: String,
    rahuKalam: String,
    onTapWindows: () -> Unit,
) {
    val cleanRahu = rahuKalam.replace("Rahu Kalam", "", ignoreCase = true).replace(" to ", "–").trim().ifBlank { "—" }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(IntrinsicSize.Min),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Surface(
            color = KundliColors.Surface,
            border = BorderStroke(1.dp, KundliColors.Teal.copy(alpha = 0.35f)),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .clickable(onClick = onTapWindows),
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text("● GOLDEN WINDOW", style = MonoCitationStyle, color = KundliColors.Teal)
                Text(
                    text = bestWindow.ifBlank { "Abhijit / Benefic Hora" },
                    style = TelemetryNumberStyle,
                    color = KundliColors.TextMain,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Text("Best for deep work & decisions", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
            }
        }

        Surface(
            color = KundliColors.Surface,
            border = BorderStroke(1.dp, KundliColors.Amber.copy(alpha = 0.38f)),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .clickable(onClick = onTapWindows),
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Icon(Icons.Rounded.WarningAmber, contentDescription = null, tint = KundliColors.Amber, modifier = Modifier.size(12.dp))
                    Text("RAHU KALAM", style = MonoCitationStyle, color = KundliColors.Amber)
                }
                Text(
                    text = cleanRahu,
                    style = TelemetryNumberStyle,
                    color = KundliColors.TextMain,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Text("Go gently · avoid fresh starts", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
            }
        }
    }
}

@Composable
private fun ActiveMahadashaStrip(
    label: String,
    progress: Float,
    onClick: () -> Unit,
) {
    Surface(
        color = KundliColors.Surface,
        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
    ) {
        Column(modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    modifier = Modifier.weight(1f),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(Icons.Rounded.Schedule, contentDescription = null, tint = KundliColors.Gold, modifier = Modifier.size(16.dp))
                    Text(
                        text = label,
                        style = MaterialTheme.typography.titleSmall,
                        color = KundliColors.TextMain,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Text("Timeline ›", style = MaterialTheme.typography.labelSmall, color = KundliColors.Gold)
            }
            LinearProgressIndicator(
                progress = { progress.coerceIn(0.05f, 1f) },
                modifier = Modifier.fillMaxWidth().height(4.dp).clip(RoundedCornerShape(4.dp)),
                color = KundliColors.Gold,
                trackColor = KundliColors.SurfaceRecessed,
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun MoodAttunementCard(
    sky: TodaySkyState,
    loggedMood: Int?,
    totalJournalEntries: Int,
    isEditing: Boolean,
    onSelectMood: (Int) -> Unit,
    onRequestEdit: () -> Unit,
    onUndo: () -> Unit,
    onTapTag: (String) -> Unit,
    onTapAddNote: () -> Unit,
) {
    val haptics = LocalHapticFeedback.current
    val moods = listOf(1 to "Depleted", 2 to "Heavy", 3 to "Steady", 4 to "Clear", 5 to "Radiant")
    val quickTags = listOf("work", "focus", "calm", "rest", "clarity")

    // Early tangible milestone unlocks: 7d -> 14d -> 30d
    val (milestoneTarget, milestoneLabel) = when {
        totalJournalEntries < 7 -> 7 to "Unlock Hora Fingerprint"
        totalJournalEntries < 14 -> 14 to "Unlock Lunar Pattern"
        else -> 30 to "95% Bootstrap CI Calibration"
    }

    Surface(
        color = KundliColors.Surface,
        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
        shape = RoundedCornerShape(20.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("How does now feel?", style = MaterialTheme.typography.titleMedium, color = KundliColors.TextMain)
                Text("${sky.currentHora.ruler.displayName} Hora", style = MonoCitationStyle, color = KundliColors.TextMuted)
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                moods.forEach { (moodVal, label) ->
                    val isSelected = loggedMood == moodVal && !isEditing
                    Surface(
                        color = if (isSelected) KundliColors.Gold else KundliColors.SurfaceRecessed,
                        border = BorderStroke(1.dp, if (isSelected) KundliColors.Gold else KundliColors.SubtleDivider),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .weight(1f)
                            .clickable {
                                haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                onSelectMood(moodVal)
                            },
                    ) {
                        Column(
                            modifier = Modifier.padding(vertical = 10.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(2.dp),
                        ) {
                            Text(
                                text = "$moodVal",
                                style = TelemetryNumberStyle.copy(fontWeight = FontWeight.Bold),
                                color = if (isSelected) KundliColors.OrbInk else KundliColors.TextMain,
                            )
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp, letterSpacing = 0.sp),
                                color = if (isSelected) KundliColors.OrbInk.copy(alpha = 0.85f) else KundliColors.TextMuted,
                                maxLines = 1,
                                softWrap = false,
                                overflow = TextOverflow.Clip,
                            )
                        }
                    }
                }
            }

            if (loggedMood != null) {
                Surface(
                    color = KundliColors.SurfaceRecessed,
                    border = BorderStroke(1.dp, KundliColors.Teal.copy(alpha = 0.3f)),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "✓ Saved $loggedMood/5 · Frozen Sky attached",
                            style = MaterialTheme.typography.labelMedium,
                            color = KundliColors.Teal,
                            modifier = Modifier.weight(1f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Text("Edit", style = MaterialTheme.typography.labelSmall, color = KundliColors.Gold, modifier = Modifier.clickable(onClick = onRequestEdit))
                            Text("Undo", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted, modifier = Modifier.clickable(onClick = onUndo))
                        }
                    }
                }

                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    quickTags.forEach { tag ->
                        Surface(
                            color = KundliColors.SurfaceRecessed,
                            border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.clickable { onTapTag(tag) },
                        ) {
                            Text(
                                text = "#$tag",
                                style = MaterialTheme.typography.labelSmall,
                                color = KundliColors.TextMuted,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                            )
                        }
                    }
                }
            }

            // Early Calibration Milestone Bar (7d -> 14d -> 30d)
            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "${totalJournalEntries.coerceAtMost(milestoneTarget)} of $milestoneTarget logs → $milestoneLabel",
                        style = MaterialTheme.typography.labelSmall,
                        color = KundliColors.Periwinkle,
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        modifier = Modifier.clickable(onClick = onTapAddNote),
                    ) {
                        Icon(Icons.Rounded.EditNote, contentDescription = null, tint = KundliColors.Gold, modifier = Modifier.size(14.dp))
                        Text("+ Note", style = MaterialTheme.typography.labelSmall, color = KundliColors.Gold)
                    }
                }
                LinearProgressIndicator(
                    progress = { (totalJournalEntries.toFloat() / milestoneTarget.toFloat()).coerceIn(0.05f, 1f) },
                    modifier = Modifier.fillMaxWidth().height(4.dp).clip(RoundedCornerShape(4.dp)),
                    color = KundliColors.Periwinkle,
                    trackColor = KundliColors.SurfaceRecessed,
                )
            }
        }
    }
}

@Composable
private fun CompactDynamicSlotCard(
    slot: TodayDynamicSlot,
    discoveryLitCount: Int,
    discoveryTotalCount: Int,
    onTap: () -> Unit,
    onDismiss: () -> Unit,
    onOpenDiscoveryMap: () -> Unit,
) {
    if (slot is TodayDynamicSlot.DistressOverride) return
    val (eyebrow, title, body, accent) = when (slot) {
        is TodayDynamicSlot.WelcomeBackDigest -> Quadruple("WELCOME BACK · ${slot.daysAway}D", "What shifted while away", slot.shiftSummary, KundliColors.Gold)
        is TodayDynamicSlot.AhaMomentComparison -> Quadruple("PATTERN SIGNAL", slot.headline, slot.detail, KundliColors.Teal)
        is TodayDynamicSlot.SundayWeeklyReview -> Quadruple("WEEKLY REVIEW", slot.patternHeadline, "Review how your energy tracked this week's planetary hours.", KundliColors.Teal)
        is TodayDynamicSlot.LiveSkyEvent -> Quadruple("IN THE SKY TODAY", slot.title, slot.detail, KundliColors.Gold)
        is TodayDynamicSlot.FirstWeekNudge -> Quadruple("DAY ${slot.dayNumber} GUIDE", slot.title, slot.body, KundliColors.Gold)
        is TodayDynamicSlot.CuriosityNode -> Quadruple("CONSTELLATION · $discoveryLitCount/$discoveryTotalCount", slot.title, slot.hookLine, KundliColors.Periwinkle)
        is TodayDynamicSlot.ActTwoCycle -> Quadruple(slot.cycleKind.uppercase(), slot.title, slot.body, KundliColors.Gold)
        TodayDynamicSlot.DistressOverride -> return
    }

    Surface(
        color = KundliColors.Surface,
        border = BorderStroke(1.dp, accent.copy(alpha = 0.3f)),
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onTap),
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("✦ $eyebrow", style = MonoCitationStyle, color = accent)
                if (slot !is TodayDynamicSlot.CuriosityNode && slot !is TodayDynamicSlot.ActTwoCycle) {
                    Text("Dismiss", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted, modifier = Modifier.clickable(onClick = onDismiss))
                } else {
                    Text("Map ›", style = MaterialTheme.typography.labelSmall, color = KundliColors.Gold, modifier = Modifier.clickable(onClick = onOpenDiscoveryMap))
                }
            }
            Text(title, style = MaterialTheme.typography.titleMedium, color = KundliColors.TextMain)
            Text(body, style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted, maxLines = 3, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun CollapsiblePanchangCard(
    panchang: PanchangSummary,
    cityName: String,
    expanded: Boolean,
    onToggle: () -> Unit,
    onTapCity: () -> Unit,
) {
    Surface(
        color = KundliColors.Surface,
        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onToggle),
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text("5-LIMB PANCHANG · ${cityName.uppercase()}", style = MonoCitationStyle, color = KundliColors.TextDim)
                    Text(
                        text = "${panchang.tithi} · ${panchang.nakshatra.substringBefore("·").trim()}",
                        style = MaterialTheme.typography.titleSmall,
                        color = KundliColors.TextMain,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Icon(
                    imageVector = if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                    contentDescription = "Expand Panchang",
                    tint = KundliColors.TextMuted,
                    modifier = Modifier.size(20.dp),
                )
            }
            AnimatedVisibility(visible = expanded) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    HorizontalDivider(color = KundliColors.SubtleDivider)
                    Text("Yoga: ${panchang.yoga}  ·  Karana: ${panchang.karana}", style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text("Sunrise ${panchang.sunrise} · Sunset ${panchang.sunset}", style = TelemetryNumberStyle, color = KundliColors.Gold)
                        Text("Change city", style = MaterialTheme.typography.labelSmall, color = KundliColors.Teal, modifier = Modifier.clickable(onClick = onTapCity))
                    }
                }
            }
        }
    }
}

@Composable
private fun TomorrowTeaserCard(
    summary: String,
    isEvening: Boolean,
    onAskTomorrow: () -> Unit,
) {
    Surface(
        color = KundliColors.Surface,
        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onAskTomorrow),
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Surface(
                color = KundliColors.SurfaceRecessed,
                border = BorderStroke(1.dp, KundliColors.GoldHairline),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.size(38.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = if (isEvening) Icons.Rounded.Bedtime else Icons.Rounded.AutoAwesome,
                        contentDescription = null,
                        tint = KundliColors.Gold,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(if (isEvening) "TOMORROW PREVIEW" else "NEXT HORIZON", style = MonoCitationStyle, color = KundliColors.Gold)
                Text(summary, style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            Text("Ask ›", style = MaterialTheme.typography.labelMedium, color = KundliColors.Gold)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DayWaveSheet(
    sky: TodaySkyState,
    initialHour: Int,
    onTapCitySwitcher: () -> Unit,
    onOpenFullMath: () -> Unit,
    onDismiss: () -> Unit,
) {
    val haptics = LocalHapticFeedback.current
    val maxIdx = (sky.hourlyWave.size - 1).coerceAtLeast(0)
    var selectedHour by remember(initialHour) { mutableIntStateOf(initialHour.coerceIn(0, maxIdx)) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = KundliColors.Surface,
        contentColor = KundliColors.TextMain,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("24-Hour Sky Wave", style = MaterialTheme.typography.headlineSmall)
                OutlinedButton(onClick = onTapCitySwitcher, contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)) {
                    Text(sky.cityName, color = KundliColors.Gold, style = MaterialTheme.typography.labelMedium)
                }
            }

            val selected = sky.hourlyWave.getOrNull(selectedHour)
            if (selected != null) {
                Surface(
                    color = KundliColors.SurfaceAlt,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text(
                                text = "${selected.hour.toString().padStart(2, '0')}:00 · ${selected.horaRuler.displayName} Hora",
                                style = MaterialTheme.typography.titleMedium,
                                color = KundliColors.TextMain,
                            )
                            Text(
                                text = "Rahu Kalam: ${sky.rahuKalamLabel}",
                                style = MaterialTheme.typography.labelMedium,
                                color = KundliColors.TextMuted,
                            )
                        }
                        Text(
                            text = "${selected.band.label} (${if (selected.score > 0) "+${selected.score}" else "${selected.score}"})",
                            style = TelemetryNumberStyle,
                            color = selected.band.color,
                        )
                    }
                }
            }

            Canvas(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(136.dp)
                    .semantics { contentDescription = "Scrubbable 24-hour energy wave" }
                    .pointerInput(sky.hourlyWave.size) {
                        detectHorizontalDragGestures { change, _ ->
                            change.consume()
                            val count = sky.hourlyWave.size.coerceAtLeast(1)
                            val frac = (change.position.x / size.width).coerceIn(0f, 1f)
                            val nextHour = (frac * (count - 1)).roundToInt().coerceIn(0, count - 1)
                            if (nextHour != selectedHour) {
                                val prevBand = sky.hourlyWave.getOrNull(selectedHour)?.band
                                val nextBand = sky.hourlyWave.getOrNull(nextHour)?.band
                                selectedHour = nextHour
                                if (prevBand != nextBand) {
                                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                }
                            }
                        }
                    },
            ) {
                val points = sky.hourlyWave
                if (points.size >= 2) {
                    val stepX = size.width / (points.size - 1)
                    val path = Path()
                    points.forEachIndexed { idx, pt ->
                        val x = idx * stepX
                        val normY = 1f - ((pt.score + 7f) / 14f).coerceIn(0f, 1f)
                        val y = 16f + normY * (size.height - 32f)
                        if (idx == 0) path.moveTo(x, y) else path.lineTo(x, y)
                    }
                    drawPath(path = path, color = KundliColors.Gold, style = Stroke(width = 2.6.dp.toPx(), cap = StrokeCap.Round))
                    val sel = points[selectedHour]
                    val sx = selectedHour * stepX
                    val sy = 16f + (1f - ((sel.score + 7f) / 14f).coerceIn(0f, 1f)) * (size.height - 32f)
                    drawLine(color = sel.band.color.copy(alpha = 0.45f), start = Offset(sx, 0f), end = Offset(sx, size.height), strokeWidth = 1.4.dp.toPx())
                    drawCircle(color = sel.band.color, radius = 6.5.dp.toPx(), center = Offset(sx, sy))
                }
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                TextButton(onClick = { if (selectedHour > 0) selectedHour-- }) { Text("← Prev hour", color = KundliColors.TextMuted) }
                TextButton(onClick = { if (selectedHour < maxIdx) selectedHour++ }) { Text("Next hour →", color = KundliColors.TextMuted) }
            }

            TextButton(onClick = onOpenFullMath, modifier = Modifier.align(Alignment.End)) {
                Text("Inspect scoring math →", color = KundliColors.Teal)
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}

private data class Quadruple<A, B, C, D>(val first: A, val second: B, val third: C, val fourth: D)
