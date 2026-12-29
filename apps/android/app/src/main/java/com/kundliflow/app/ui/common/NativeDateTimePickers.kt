package com.kundliflow.app.ui.common

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.snapping.rememberSnapFlingBehavior
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.kundliflow.app.ui.theme.KundliColors
import com.kundliflow.app.ui.theme.MonoCitationStyle
import com.kundliflow.app.ui.theme.TelemetryNumberStyle
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs

private val MONTH_NAMES = listOf(
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
)
private val MONTH_FULL_NAMES = listOf(
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
)
private val DECADE_JUMPS = listOf(1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020)

private fun formatReadableDate(iso: String): String = runCatching {
    LocalDate.parse(iso.take(10)).format(DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.US))
}.getOrDefault(iso)

private fun formatReadableTime(hms: String, showSeconds: Boolean): String {
    val tokens = hms.split(":")
    val h24 = (tokens.getOrNull(0)?.toIntOrNull() ?: 12).coerceIn(0, 23)
    val m = (tokens.getOrNull(1)?.toIntOrNull() ?: 0).coerceIn(0, 59)
    val s = (tokens.getOrNull(2)?.toIntOrNull() ?: 0).coerceIn(0, 59)
    val amPm = if (h24 < 12) "AM" else "PM"
    val h12 = when {
        h24 == 0 -> 12
        h24 > 12 -> h24 - 12
        else -> h24
    }
    return if (showSeconds && s != 0) {
        String.format(Locale.US, "%02d:%02d:%02d %s", h12, m, s, amPm)
    } else {
        String.format(Locale.US, "%02d:%02d %s", h12, m, amPm)
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BirthDatePickerField(
    birthDateIso: String,
    onDateSelected: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    var showSheet by remember { mutableStateOf(false) }

    Surface(
        color = KundliColors.SurfaceRecessed,
        border = BorderStroke(1.dp, if (showSheet) KundliColors.Gold else KundliColors.SubtleDivider),
        shape = RoundedCornerShape(14.dp),
        modifier = modifier
            .fillMaxWidth()
            .clickable { showSheet = true },
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("BIRTH DATE", style = MonoCitationStyle, color = KundliColors.Gold)
                Icon(
                    imageVector = Icons.Rounded.CalendarMonth,
                    contentDescription = "Select birth date",
                    tint = KundliColors.Gold.copy(alpha = 0.85f),
                    modifier = Modifier.size(15.dp),
                )
            }
            Text(
                text = if (birthDateIso.isEmpty()) "Pick date" else formatReadableDate(birthDateIso),
                style = TelemetryNumberStyle.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold),
                color = KundliColors.TextMain,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = "Tap to dial",
                style = MaterialTheme.typography.labelSmall,
                color = KundliColors.Teal,
            )
        }
    }

    if (showSheet) {
        ObservatoryDateWheelSheet(
            initialIso = birthDateIso,
            onConfirm = { pickedIso ->
                onDateSelected(pickedIso)
                showSheet = false
            },
            onDismiss = { showSheet = false },
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BirthTimePickerField(
    birthTimeHms: String,
    allowSeconds: Boolean,
    onTimeSelected: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    var showSheet by remember { mutableStateOf(false) }

    Surface(
        color = KundliColors.SurfaceRecessed,
        border = BorderStroke(1.dp, if (showSheet) KundliColors.Gold else KundliColors.SubtleDivider),
        shape = RoundedCornerShape(14.dp),
        modifier = modifier
            .fillMaxWidth()
            .clickable { showSheet = true },
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("BIRTH TIME", style = MonoCitationStyle, color = KundliColors.Gold)
                Icon(
                    imageVector = Icons.Rounded.Schedule,
                    contentDescription = "Select birth time",
                    tint = KundliColors.Gold.copy(alpha = 0.85f),
                    modifier = Modifier.size(15.dp),
                )
            }
            Text(
                text = if (birthTimeHms.isEmpty()) "Pick time" else formatReadableTime(birthTimeHms, allowSeconds),
                style = TelemetryNumberStyle.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold),
                color = KundliColors.TextMain,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = if (allowSeconds) "Exact · HH:MM:SS" else "Approx · ±15m",
                style = MaterialTheme.typography.labelSmall,
                color = KundliColors.TextMuted,
                maxLines = 1,
            )
        }
    }

    if (showSheet) {
        ObservatoryTimeWheelSheet(
            initialHms = birthTimeHms,
            allowSeconds = allowSeconds,
            onConfirm = { formatted ->
                onTimeSelected(formatted)
                showSheet = false
            },
            onDismiss = { showSheet = false },
        )
    }
}

/**
 * Bespoke Obsidian Observatory 3-Column Snapping Drum Date Picker (`Day | Month | Year`)
 * with quick decade jump pills and tactile haptic clicks.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ObservatoryDateWheelSheet(
    initialIso: String,
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val parsed = remember(initialIso) {
        runCatching { LocalDate.parse(initialIso.take(10)) }.getOrElse { LocalDate.of(1998, 9, 7) }
    }
    val years = remember { (1920..2035).toList() }
    var selectedYear by remember { mutableIntStateOf(parsed.year.coerceIn(1920, 2035)) }
    var selectedMonth by remember { mutableIntStateOf(parsed.monthValue.coerceIn(1, 12)) }
    var selectedDay by remember { mutableIntStateOf(parsed.dayOfMonth) }

    val maxDays = remember(selectedYear, selectedMonth) {
        YearMonth.of(selectedYear, selectedMonth).lengthOfMonth()
    }
    if (selectedDay > maxDays) {
        selectedDay = maxDays
    }
    val days = remember(maxDays) { (1..maxDays).map { String.format(Locale.US, "%02d", it) } }
    val yearLabels = remember(years) { years.map { it.toString() } }
    val currentDate = remember(selectedYear, selectedMonth, selectedDay) {
        LocalDate.of(selectedYear, selectedMonth, selectedDay.coerceAtMost(maxDays))
    }
    val activeDecade = (selectedYear / 10) * 10

    var externalYearJumpTick by remember { mutableIntStateOf(0) }
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = KundliColors.Surface,
        contentColor = KundliColors.TextMain,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 12.dp, bottom = 6.dp)
                    .size(width = 36.dp, height = 4.dp)
                    .clip(CircleShape)
                    .background(KundliColors.SubtleDivider.copy(alpha = 0.45f)),
            )
        },
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text("SELECT BIRTH DATE", style = MonoCitationStyle, color = KundliColors.Gold)
                    Text(
                        text = currentDate.format(DateTimeFormatter.ofPattern("EEE · dd MMMM yyyy", Locale.US)),
                        style = MaterialTheme.typography.headlineSmall,
                        color = KundliColors.TextMain,
                    )
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(34.dp)) {
                    Icon(Icons.Rounded.Close, contentDescription = "Close", tint = KundliColors.TextMuted, modifier = Modifier.size(18.dp))
                }
            }

            // Quick Decade Jump Rail
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(DECADE_JUMPS) { dec ->
                    val active = activeDecade == dec
                    Surface(
                        color = if (active) KundliColors.Gold else KundliColors.SurfaceRecessed,
                        border = BorderStroke(1.dp, if (active) KundliColors.Gold else KundliColors.SubtleDivider),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.clickable {
                            selectedYear = (dec + 5).coerceIn(1920, 2035)
                            externalYearJumpTick++
                        },
                    ) {
                        Text(
                            text = "${dec}s",
                            style = MonoCitationStyle.copy(fontWeight = if (active) FontWeight.Bold else FontWeight.Medium),
                            color = if (active) KundliColors.OrbInk else KundliColors.TextMuted,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        )
                    }
                }
            }

            // Sunken Obsidian 3-Column Snapping Drum Cylinder
            Surface(
                color = KundliColors.SurfaceRecessed,
                border = BorderStroke(1.dp, KundliColors.GoldHairline),
                shape = RoundedCornerShape(18.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Box(modifier = Modifier.fillMaxWidth().height(200.dp)) {
                    // Center Brass Selection Band
                    Box(
                        modifier = Modifier
                            .align(Alignment.Center)
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp)
                            .height(42.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(KundliColors.Gold.copy(alpha = 0.08f)),
                    ) {
                        HorizontalDivider(color = KundliColors.Gold.copy(alpha = 0.45f), modifier = Modifier.align(Alignment.TopCenter))
                        HorizontalDivider(color = KundliColors.Gold.copy(alpha = 0.45f), modifier = Modifier.align(Alignment.BottomCenter))
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        ObservatoryWheelColumn(
                            items = days,
                            selectedIndex = (selectedDay - 1).coerceIn(0, days.lastIndex),
                            onSelectedIndexChange = { selectedDay = it + 1 },
                            modifier = Modifier.weight(0.24f),
                        )
                        ObservatoryWheelColumn(
                            items = MONTH_FULL_NAMES,
                            selectedIndex = (selectedMonth - 1).coerceIn(0, 11),
                            onSelectedIndexChange = { selectedMonth = it + 1 },
                            modifier = Modifier.weight(0.46f),
                            useEditorialSerif = true,
                        )
                        ObservatoryWheelColumn(
                            items = yearLabels,
                            selectedIndex = years.indexOf(selectedYear).coerceAtLeast(0),
                            externalScrollTick = externalYearJumpTick,
                            onSelectedIndexChange = { idx -> years.getOrNull(idx)?.let { selectedYear = it } },
                            modifier = Modifier.weight(0.30f),
                        )
                    }

                    // Top & Bottom Obsidian Fade Masks
                    Box(
                        modifier = Modifier
                            .align(Alignment.TopCenter)
                            .fillMaxWidth()
                            .height(54.dp)
                            .background(Brush.verticalGradient(listOf(KundliColors.SurfaceRecessed, Color.Transparent))),
                    )
                    Box(
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .fillMaxWidth()
                            .height(54.dp)
                            .background(Brush.verticalGradient(listOf(Color.Transparent, KundliColors.SurfaceRecessed))),
                    )
                }
            }

            Button(
                onClick = { onConfirm(currentDate.toString()) },
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
                modifier = Modifier.fillMaxWidth().height(50.dp),
            ) {
                Text("Confirm Date →", style = MaterialTheme.typography.labelLarge)
            }
        }
    }
}

/**
 * Bespoke Obsidian Observatory Snapping Drum Time Picker (`Hour | Min | [Sec] | AM/PM`).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ObservatoryTimeWheelSheet(
    initialHms: String,
    allowSeconds: Boolean,
    onConfirm: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val parsed = remember(initialHms) {
        val tokens = initialHms.split(":")
        Triple(
            (tokens.getOrNull(0)?.toIntOrNull() ?: 12).coerceIn(0, 23),
            (tokens.getOrNull(1)?.toIntOrNull() ?: 0).coerceIn(0, 59),
            (tokens.getOrNull(2)?.toIntOrNull() ?: 0).coerceIn(0, 59),
        )
    }

    var is24Hour by remember { mutableStateOf(false) }
    var selectedHour24 by remember { mutableIntStateOf(parsed.first) }
    var selectedMinute by remember { mutableIntStateOf(parsed.second) }
    var selectedSecond by remember { mutableIntStateOf(parsed.third) }
    var showSecondsDrum by remember { mutableStateOf(allowSeconds && parsed.third != 0) }
    var formatSwitchTick by remember { mutableIntStateOf(0) }

    val hours12 = remember { (1..12).map { String.format(Locale.US, "%02d", it) } }
    val hours24 = remember { (0..23).map { String.format(Locale.US, "%02d", it) } }
    val sixty = remember { (0..59).map { String.format(Locale.US, "%02d", it) } }
    val amPmItems = remember { listOf("AM", "PM") }

    val isPm = selectedHour24 >= 12
    val hour12Index = remember(selectedHour24) {
        val h12 = when {
            selectedHour24 == 0 -> 12
            selectedHour24 > 12 -> selectedHour24 - 12
            else -> selectedHour24
        }
        (h12 - 1).coerceIn(0, 11)
    }

    val formattedHms = String.format(
        Locale.US,
        "%02d:%02d:%02d",
        selectedHour24,
        selectedMinute,
        if (allowSeconds) selectedSecond else 0,
    )
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = KundliColors.Surface,
        contentColor = KundliColors.TextMain,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 12.dp, bottom = 6.dp)
                    .size(width = 36.dp, height = 4.dp)
                    .clip(CircleShape)
                    .background(KundliColors.SubtleDivider.copy(alpha = 0.45f)),
            )
        },
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text("SELECT BIRTH TIME", style = MonoCitationStyle, color = KundliColors.Gold)
                    Text(
                        text = if (is24Hour) formattedHms else formatReadableTime(formattedHms, allowSeconds && showSecondsDrum),
                        style = MaterialTheme.typography.headlineSmall,
                        color = KundliColors.TextMain,
                    )
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Surface(
                        color = KundliColors.SurfaceRecessed,
                        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.clickable {
                            is24Hour = !is24Hour
                            formatSwitchTick++
                        },
                    ) {
                        Text(
                            text = if (is24Hour) "24h" else "12h",
                            style = MonoCitationStyle,
                            color = KundliColors.Gold,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                        )
                    }
                    if (allowSeconds) {
                        Surface(
                            color = if (showSecondsDrum) KundliColors.Teal.copy(alpha = 0.16f) else KundliColors.SurfaceRecessed,
                            border = BorderStroke(1.dp, if (showSecondsDrum) KundliColors.Teal else KundliColors.SubtleDivider),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.clickable { showSecondsDrum = !showSecondsDrum },
                        ) {
                            Text(
                                text = "Sec",
                                style = MonoCitationStyle,
                                color = if (showSecondsDrum) KundliColors.Teal else KundliColors.TextMuted,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                            )
                        }
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                        Icon(Icons.Rounded.Close, contentDescription = "Close", tint = KundliColors.TextMuted, modifier = Modifier.size(18.dp))
                    }
                }
            }

            // Sunken Obsidian Snapping Time Drum Cylinder
            Surface(
                color = KundliColors.SurfaceRecessed,
                border = BorderStroke(1.dp, KundliColors.GoldHairline),
                shape = RoundedCornerShape(18.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Box(modifier = Modifier.fillMaxWidth().height(200.dp)) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.Center)
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp)
                            .height(42.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(KundliColors.Gold.copy(alpha = 0.08f)),
                    ) {
                        HorizontalDivider(color = KundliColors.Gold.copy(alpha = 0.45f), modifier = Modifier.align(Alignment.TopCenter))
                        HorizontalDivider(color = KundliColors.Gold.copy(alpha = 0.45f), modifier = Modifier.align(Alignment.BottomCenter))
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (is24Hour) {
                            ObservatoryWheelColumn(
                                items = hours24,
                                selectedIndex = selectedHour24,
                                externalScrollTick = formatSwitchTick,
                                onSelectedIndexChange = { selectedHour24 = it },
                                modifier = Modifier.weight(1f),
                            )
                        } else {
                            ObservatoryWheelColumn(
                                items = hours12,
                                selectedIndex = hour12Index,
                                externalScrollTick = formatSwitchTick,
                                onSelectedIndexChange = { idx ->
                                    val h12 = idx + 1
                                    selectedHour24 = when {
                                        isPm && h12 == 12 -> 12
                                        isPm -> h12 + 12
                                        h12 == 12 -> 0
                                        else -> h12
                                    }
                                },
                                modifier = Modifier.weight(1f),
                            )
                        }
                        Text(":", style = TelemetryNumberStyle.copy(fontSize = 18.sp), color = KundliColors.Gold)
                        ObservatoryWheelColumn(
                            items = sixty,
                            selectedIndex = selectedMinute,
                            onSelectedIndexChange = { selectedMinute = it },
                            modifier = Modifier.weight(1f),
                        )
                        if (allowSeconds && showSecondsDrum) {
                            Text(":", style = TelemetryNumberStyle.copy(fontSize = 18.sp), color = KundliColors.Gold)
                            ObservatoryWheelColumn(
                                items = sixty,
                                selectedIndex = selectedSecond,
                                onSelectedIndexChange = { selectedSecond = it },
                                modifier = Modifier.weight(1f),
                            )
                        }
                        if (!is24Hour) {
                            Spacer(Modifier.width(8.dp))
                            ObservatoryWheelColumn(
                                items = amPmItems,
                                selectedIndex = if (isPm) 1 else 0,
                                onSelectedIndexChange = { idx ->
                                    val wantPm = idx == 1
                                    if (wantPm && selectedHour24 < 12) selectedHour24 += 12
                                    else if (!wantPm && selectedHour24 >= 12) selectedHour24 -= 12
                                },
                                modifier = Modifier.weight(0.85f),
                            )
                        }
                    }

                    Box(
                        modifier = Modifier
                            .align(Alignment.TopCenter)
                            .fillMaxWidth()
                            .height(54.dp)
                            .background(Brush.verticalGradient(listOf(KundliColors.SurfaceRecessed, Color.Transparent))),
                    )
                    Box(
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .fillMaxWidth()
                            .height(54.dp)
                            .background(Brush.verticalGradient(listOf(Color.Transparent, KundliColors.SurfaceRecessed))),
                    )
                }
            }

            Button(
                onClick = { onConfirm(formattedHms) },
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
                modifier = Modifier.fillMaxWidth().height(50.dp),
            ) {
                Text("Confirm Time →", style = MaterialTheme.typography.labelLarge)
            }
        }
    }
}

/**
 * Reusable single vertical snapping drum wheel column with haptic ticks & perspective fade.
 */
@Composable
private fun ObservatoryWheelColumn(
    items: List<String>,
    selectedIndex: Int,
    onSelectedIndexChange: (Int) -> Unit,
    modifier: Modifier = Modifier,
    externalScrollTick: Int = 0,
    useEditorialSerif: Boolean = false,
) {
    val itemHeight = 40.dp
    val safeInitial = selectedIndex.coerceIn(0, (items.size - 1).coerceAtLeast(0))
    val listState = rememberLazyListState(initialFirstVisibleItemIndex = safeInitial)
    val flingBehavior = rememberSnapFlingBehavior(lazyListState = listState)
    val haptics = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()

    LaunchedEffect(externalScrollTick) {
        if (externalScrollTick > 0) {
            val target = selectedIndex.coerceIn(0, (items.size - 1).coerceAtLeast(0))
            listState.animateScrollToItem(target)
        }
    }

    val centeredIndex by remember {
        derivedStateOf {
            val layoutInfo = listState.layoutInfo
            val viewportCenter = (layoutInfo.viewportStartOffset + layoutInfo.viewportEndOffset) / 2
            layoutInfo.visibleItemsInfo.minByOrNull { info ->
                abs((info.offset + info.size / 2) - viewportCenter)
            }?.index ?: listState.firstVisibleItemIndex
        }
    }

    var lastReported by remember { mutableIntStateOf(safeInitial) }
    LaunchedEffect(centeredIndex, items.size) {
        val clamped = centeredIndex.coerceIn(0, (items.size - 1).coerceAtLeast(0))
        if (clamped != lastReported) {
            lastReported = clamped
            haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
            onSelectedIndexChange(clamped)
        }
    }

    LazyColumn(
        state = listState,
        flingBehavior = flingBehavior,
        contentPadding = PaddingValues(vertical = itemHeight * 2),
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = modifier.height(itemHeight * 5),
    ) {
        itemsIndexed(items) { idx, label ->
            val distance = abs(idx - centeredIndex)
            val isSelected = distance == 0
            val alpha = when (distance) {
                0 -> 1f
                1 -> 0.52f
                else -> 0.24f
            }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(itemHeight)
                    .clickable {
                        scope.launch { listState.animateScrollToItem(idx) }
                    },
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = label,
                    style = if (useEditorialSerif) {
                        MaterialTheme.typography.titleMedium.copy(
                            fontSize = if (isSelected) 16.sp else 14.sp,
                            fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Normal,
                        )
                    } else {
                        TelemetryNumberStyle.copy(
                            fontSize = if (isSelected) 17.sp else 14.sp,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                        )
                    },
                    color = if (isSelected) KundliColors.Gold else KundliColors.TextMain,
                    textAlign = TextAlign.Center,
                    maxLines = 1,
                    modifier = Modifier.alpha(alpha),
                )
            }
        }
    }
}
