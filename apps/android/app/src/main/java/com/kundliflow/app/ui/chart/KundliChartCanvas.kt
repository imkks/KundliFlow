package com.kundliflow.app.ui.chart

import android.provider.Settings
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.kundliflow.app.ui.theme.KundliColors
import com.kundliflow.app.ui.theme.MonoTelemetryFamily

/**
 * Architectural Obsidian Observatory 1:1 Kundli Canvas supporting North & South Indian layouts.
 *
 * Key Android ergonomics hardened for v2:
 * - Strict `dp`-clamped font sizing (immune to 1.3x–2.0x system font scale clipping inside diamonds)
 * - Compact mini-chart mode (`compact = true`) for sticky headers & inline Ask AI evidence cards
 * - Burnished Brass selected house glow + House->Lord vector + Periwinkle Drishti rays + Celadon Moon pulse
 * - Long-press Drishti & house callback for quick meanings
 */
@Composable
fun KundliChartCanvas(
    chart: ChartUiState,
    style: ChartStyle,
    selectedHouse: Int?,
    highlightedHouses: Set<Int> = emptySet(),
    showAspectsForSelectedHouse: Boolean = false,
    onSelectHouse: (Int) -> Unit,
    modifier: Modifier = Modifier,
    compact: Boolean = false,
    vargaBadge: String = "D1",
    onLongPressHouse: ((Int) -> Unit)? = null,
) {
    val context = LocalContext.current
    val density = LocalDensity.current
    val reducedMotion = remember(context) {
        runCatching {
            Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
        }.getOrDefault(false)
    }
    val haptics = LocalHapticFeedback.current
    val textMeasurer = rememberTextMeasurer()
    var drishtiOriginHouse by remember { mutableStateOf<Int?>(null) }

    val pulseTransition = rememberInfiniteTransition(label = "moon_pulse")
    val animatedPulse by pulseTransition.animateFloat(
        initialValue = 0.85f,
        targetValue = 1.25f,
        animationSpec = infiniteRepeatable(tween(1400), RepeatMode.Reverse),
        label = "moon_pulse_scale",
    )
    val moonPulseScale = if (reducedMotion || compact) 1.0f else animatedPulse
    val cornerRadius = if (compact) 12.dp else 18.dp

    Canvas(
        modifier = modifier
            .aspectRatio(1f)
            .clip(RoundedCornerShape(cornerRadius))
            .background(KundliColors.SurfaceRecessed)
            .border(
                width = 1.dp,
                color = if (compact) KundliColors.GoldHairline else KundliColors.SubtleDivider,
                shape = RoundedCornerShape(cornerRadius),
            )
            .semantics {
                contentDescription = "${style.label} $vargaBadge chart. ${chart.ascendantSign} rising, Moon in ${chart.moonSign}. Tap any house to inspect."
            }
            .then(
                if (compact) {
                    Modifier
                } else {
                    Modifier.pointerInput(style, chart.houses) {
                        detectTapGestures(
                            onTap = { pos ->
                                drishtiOriginHouse = null
                                val nx = (pos.x / size.width).coerceIn(0f, 1f)
                                val ny = (pos.y / size.height).coerceIn(0f, 1f)
                                val hitHouse = when (style) {
                                    ChartStyle.NORTH -> DrishtiCalculator.hitTestNorthIndianHouse(nx, ny)
                                    ChartStyle.SOUTH -> {
                                        val sign = DrishtiCalculator.hitTestSouthIndianSign(nx, ny)
                                        chart.houses.firstOrNull { it.signIndex == sign }?.number
                                    }
                                }
                                if (hitHouse != null) {
                                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    onSelectHouse(hitHouse)
                                }
                            },
                            onLongPress = { pos ->
                                val nx = (pos.x / size.width).coerceIn(0f, 1f)
                                val ny = (pos.y / size.height).coerceIn(0f, 1f)
                                val hitHouse = when (style) {
                                    ChartStyle.NORTH -> DrishtiCalculator.hitTestNorthIndianHouse(nx, ny)
                                    ChartStyle.SOUTH -> {
                                        val sign = DrishtiCalculator.hitTestSouthIndianSign(nx, ny)
                                        chart.houses.firstOrNull { it.signIndex == sign }?.number
                                    }
                                }
                                if (hitHouse != null) {
                                    haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                                    drishtiOriginHouse = hitHouse
                                    onSelectHouse(hitHouse)
                                    onLongPressHouse?.invoke(hitHouse)
                                }
                            },
                        )
                    }
                },
            ),
    ) {
        val effectiveDrishtiOrigin = if (compact) null else drishtiOriginHouse ?: if (showAspectsForSelectedHouse) selectedHouse else null
        if (style == ChartStyle.NORTH) {
            drawNorthIndianChart(
                chart = chart,
                selectedHouse = selectedHouse,
                highlightedHouses = highlightedHouses,
                drishtiOriginHouse = effectiveDrishtiOrigin,
                moonPulseScale = moonPulseScale,
                textMeasurer = textMeasurer,
                density = density,
                compact = compact,
            )
        } else {
            drawSouthIndianChart(
                chart = chart,
                selectedHouse = selectedHouse,
                highlightedHouses = highlightedHouses,
                drishtiOriginHouse = effectiveDrishtiOrigin,
                moonPulseScale = moonPulseScale,
                textMeasurer = textMeasurer,
                density = density,
                compact = compact,
                vargaBadge = vargaBadge,
            )
        }
    }
}

/** Converts desired pixel height to font-scale-immune Sp so Android accessibility font scaling never breaks canvas geometry. */
private fun Density.clampedDpFontSp(pxSize: Float) =
    (pxSize / (this.density * this.fontScale)).let { androidx.compose.ui.unit.TextUnit(it, androidx.compose.ui.unit.TextUnitType.Sp) }

private fun DrawScope.drawNorthIndianChart(
    chart: ChartUiState,
    selectedHouse: Int?,
    highlightedHouses: Set<Int>,
    drishtiOriginHouse: Int?,
    moonPulseScale: Float,
    textMeasurer: TextMeasurer,
    density: Density,
    compact: Boolean,
) {
    val w = size.width
    val h = size.height
    val pad = if (compact) 4.dp.toPx() else 10.dp.toPx()
    val iw = w - pad * 2
    val ih = h - pad * 2

    // 1. Highlight selected & Life-Area houses
    chart.houses.forEach { house ->
        val poly = northHousePolygon(house.number, pad, iw, ih)
        when {
            house.number == selectedHouse -> drawPath(poly, KundliColors.Gold.copy(alpha = if (compact) 0.28f else 0.18f))
            highlightedHouses.contains(house.number) -> drawPath(poly, KundliColors.Periwinkle.copy(alpha = 0.11f))
        }
    }

    // 2. Crisp architectural hairlines
    val lineStroke = if (compact) 0.9.dp.toPx() else 1.1.dp.toPx()
    val lineColor = if (compact) {
        KundliColors.ChartLine
    } else {
        KundliColors.ChartLine.copy(alpha = if (KundliColors.isLight) 0.92f else 0.72f)
    }
    drawRect(lineColor, topLeft = Offset(pad, pad), size = Size(iw, ih), style = Stroke(lineStroke))
    drawLine(lineColor, Offset(pad, pad), Offset(pad + iw, pad + ih), lineStroke)
    drawLine(lineColor, Offset(pad + iw, pad), Offset(pad, pad + ih), lineStroke)
    val diamond = Path().apply {
        moveTo(pad + iw / 2f, pad)
        lineTo(pad + iw, pad + ih / 2f)
        lineTo(pad + iw / 2f, pad + ih)
        lineTo(pad, pad + ih / 2f)
        close()
    }
    drawPath(diamond, lineColor, style = Stroke(lineStroke))

    // Accent border on selected house polygon
    if (selectedHouse != null) {
        val selPoly = northHousePolygon(selectedHouse, pad, iw, ih)
        drawPath(selPoly, KundliColors.Gold.copy(alpha = 0.78f), style = Stroke(if (compact) 1.2.dp.toPx() else 1.6.dp.toPx()))
    }

    // 3. House -> Lord dashed brass vector (full size only)
    val selData = chart.houses.firstOrNull { it.number == selectedHouse }
    if (!compact && selData != null && selData.lordHouse != selData.number) {
        val fromPt = northHouseCenter(selData.number, pad, iw, ih)
        val toPt = northHouseCenter(selData.lordHouse, pad, iw, ih)
        drawLine(
            color = KundliColors.Gold.copy(alpha = 0.72f),
            start = fromPt,
            end = toPt,
            strokeWidth = 1.6.dp.toPx(),
            pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 8f)),
        )
        drawCircle(color = KundliColors.Gold, radius = 3.dp.toPx(), center = toPt)
    }

    // 4. Drishti Threads (Periwinkle dashed rays)
    if (drishtiOriginHouse != null) {
        val originHouse = chart.houses.firstOrNull { it.number == drishtiOriginHouse }
        if (originHouse != null) {
            val targets = DrishtiCalculator.aspectHouses(
                fromHouse = originHouse.number,
                planetsInHouse = originHouse.planets.map { it.id },
            )
            val fromPt = northHouseCenter(originHouse.number, pad, iw, ih)
            targets.forEach { targetHouse ->
                val toPt = northHouseCenter(targetHouse, pad, iw, ih)
                drawLine(
                    color = KundliColors.Periwinkle.copy(alpha = 0.85f),
                    start = fromPt,
                    end = toPt,
                    strokeWidth = 1.6.dp.toPx(),
                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(7f, 6f)),
                )
            }
        }
    }

    // 5. dp-clamped House Numbers, 2-letter Planet Codes & Live Transit Moon Pulse
    val minDim = size.minDimension
    val signPx = (minDim * 0.032f).coerceIn(8.dp.toPx(), 11.dp.toPx())
    val planetPx = (minDim * 0.039f).coerceIn(9.dp.toPx(), 12.5.dp.toPx())
    val signFontSize = with(density) { clampedDpFontSp(signPx) }
    val planetFontSize = with(density) { clampedDpFontSp(planetPx) }

    chart.houses.forEach { house ->
        val center = northHouseCenter(house.number, pad, iw, ih)
        if (compact) {
            // In tiny mini-charts (<120dp), render minimal planet dots or single glyph for high legibility
            if (house.planets.isNotEmpty() && minDim >= 88.dp.toPx()) {
                val miniGlyphs = house.planets.take(2).joinToString("") { it.shortGlyph.take(2) }
                val miniPx = (minDim * 0.072f).coerceIn(6.5.dp.toPx(), 9.dp.toPx())
                drawCenteredText(
                    textMeasurer = textMeasurer,
                    text = miniGlyphs,
                    center = center,
                    style = TextStyle(
                        fontFamily = MonoTelemetryFamily,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = with(density) { clampedDpFontSp(miniPx) },
                        color = if (house.number == selectedHouse) KundliColors.Gold else KundliColors.TextMain.copy(alpha = 0.85f),
                    ),
                )
            } else if (house.planets.isNotEmpty()) {
                drawCircle(
                    color = if (house.number == selectedHouse) KundliColors.Gold else KundliColors.TextMuted,
                    radius = 2.dp.toPx(),
                    center = center,
                )
            }
            return@forEach
        }

        val signText = "${house.signIndex + 1}"
        val isSel = house.number == selectedHouse
        drawCenteredText(
            textMeasurer = textMeasurer,
            text = signText,
            center = Offset(center.x, center.y - (minDim * 0.036f)),
            style = TextStyle(
                fontFamily = MonoTelemetryFamily,
                fontWeight = if (isSel) FontWeight.SemiBold else FontWeight.Normal,
                fontSize = signFontSize,
                color = if (isSel) KundliColors.Gold else KundliColors.TextDim,
            ),
        )
        if (house.planets.isNotEmpty()) {
            val codes = house.planets.map { it.shortGlyph }
            // Wrap cleanly onto 2 lines if 4+ planets share a single house
            val formatted = if (codes.size <= 3) {
                codes.joinToString(" ")
            } else {
                codes.chunked(2).joinToString("\n") { it.joinToString(" ") }
            }
            drawCenteredText(
                textMeasurer = textMeasurer,
                text = formatted,
                center = Offset(center.x, center.y + (minDim * 0.022f)),
                style = TextStyle(
                    fontFamily = MonoTelemetryFamily,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = planetFontSize,
                    lineHeight = with(density) { clampedDpFontSp(planetPx * 1.18f) },
                    color = if (isSel) KundliColors.TextMain else KundliColors.TextMain.copy(alpha = 0.92f),
                ),
            )
        }
        if (house.number == chart.liveTransitMoonHouse) {
            val moonOffset = Offset(center.x + (minDim * 0.056f), center.y - (minDim * 0.038f))
            drawCircle(
                color = KundliColors.Teal.copy(alpha = 0.24f),
                radius = 7.dp.toPx() * moonPulseScale,
                center = moonOffset,
            )
            drawCircle(
                color = KundliColors.Teal,
                radius = 3.2.dp.toPx(),
                center = moonOffset,
            )
        }
    }
}

private fun DrawScope.drawSouthIndianChart(
    chart: ChartUiState,
    selectedHouse: Int?,
    highlightedHouses: Set<Int>,
    drishtiOriginHouse: Int?,
    moonPulseScale: Float,
    textMeasurer: TextMeasurer,
    density: Density,
    compact: Boolean,
    vargaBadge: String,
) {
    val pad = if (compact) 4.dp.toPx() else 10.dp.toPx()
    val cellW = (size.width - pad * 2) / 4f
    val cellH = (size.height - pad * 2) / 4f
    val lineColor = if (compact) {
        KundliColors.ChartLine
    } else {
        KundliColors.ChartLine.copy(alpha = if (KundliColors.isLight) 0.92f else 0.72f)
    }
    val stroke = if (compact) 0.9.dp.toPx() else 1.1.dp.toPx()
    val minDim = size.minDimension

    val housePx = (minDim * 0.030f).coerceIn(7.5.dp.toPx(), 10.dp.toPx())
    val planetPx = (minDim * 0.036f).coerceIn(8.5.dp.toPx(), 11.5.dp.toPx())
    val centerPx = (minDim * 0.042f).coerceIn(10.dp.toPx(), 13.dp.toPx())

    for (row in 0..3) {
        for (col in 0..3) {
            val sign = DrishtiCalculator.southCellToSign(row, col) ?: continue
            val house = chart.houses.firstOrNull { it.signIndex == sign }
            val topLeft = Offset(pad + col * cellW, pad + row * cellH)
            val isSel = house != null && house.number == selectedHouse
            if (house != null) {
                when {
                    isSel -> drawRect(KundliColors.Gold.copy(alpha = if (compact) 0.28f else 0.18f), topLeft, Size(cellW, cellH))
                    highlightedHouses.contains(house.number) -> drawRect(KundliColors.Periwinkle.copy(alpha = 0.11f), topLeft, Size(cellW, cellH))
                }
            }
            drawRect(
                color = if (isSel) KundliColors.Gold.copy(alpha = 0.78f) else lineColor,
                topLeft = topLeft,
                size = Size(cellW, cellH),
                style = Stroke(if (isSel) stroke * 1.4f else stroke),
            )

            if (house != null && !compact) {
                val center = Offset(topLeft.x + cellW / 2f, topLeft.y + cellH / 2f)
                drawCenteredText(
                    textMeasurer = textMeasurer,
                    text = if (house.number == 1) "As" else "H${house.number}",
                    center = Offset(center.x, center.y - cellH * 0.24f),
                    style = TextStyle(
                        fontFamily = MonoTelemetryFamily,
                        fontSize = with(density) { clampedDpFontSp(housePx) },
                        color = if (house.number == 1 || isSel) KundliColors.Gold else KundliColors.TextDim,
                    ),
                )
                if (house.planets.isNotEmpty()) {
                    val codes = house.planets.map { it.shortGlyph }
                    val formatted = if (codes.size <= 3) codes.joinToString(" ") else codes.chunked(2).joinToString("\n") { it.joinToString(" ") }
                    drawCenteredText(
                        textMeasurer = textMeasurer,
                        text = formatted,
                        center = Offset(center.x, center.y + cellH * 0.10f),
                        style = TextStyle(
                            fontFamily = MonoTelemetryFamily,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = with(density) { clampedDpFontSp(planetPx) },
                            color = KundliColors.TextMain,
                        ),
                    )
                }
                if (house.number == chart.liveTransitMoonHouse) {
                    val moonCenter = Offset(topLeft.x + cellW - 10.dp.toPx(), topLeft.y + 10.dp.toPx())
                    drawCircle(color = KundliColors.Teal.copy(alpha = 0.24f), radius = 6.dp.toPx() * moonPulseScale, center = moonCenter)
                    drawCircle(color = KundliColors.Teal, radius = 3.dp.toPx(), center = moonCenter)
                }
            }
        }
    }

    // Center 2x2 observatory label
    if (!compact) {
        drawCenteredText(
            textMeasurer = textMeasurer,
            text = "${chart.ascendantSign}\n$vargaBadge",
            center = Offset(size.width / 2f, size.height / 2f),
            style = TextStyle(
                fontFamily = MonoTelemetryFamily,
                fontWeight = FontWeight.Medium,
                fontSize = with(density) { clampedDpFontSp(centerPx) },
                color = KundliColors.TextMuted,
            ),
        )
    }

    if (drishtiOriginHouse != null) {
        val origin = chart.houses.firstOrNull { it.number == drishtiOriginHouse }
        val fromPt = origin?.let { southHouseCenter(it.signIndex, pad, cellW, cellH) }
        if (origin != null && fromPt != null) {
            DrishtiCalculator.aspectHouses(origin.number, origin.planets.map { it.id }).forEach { targetNum ->
                val targetSign = chart.houses.firstOrNull { it.number == targetNum }?.signIndex ?: return@forEach
                val toPt = southHouseCenter(targetSign, pad, cellW, cellH) ?: return@forEach
                drawLine(
                    color = KundliColors.Periwinkle.copy(alpha = 0.85f),
                    start = fromPt,
                    end = toPt,
                    strokeWidth = 1.6.dp.toPx(),
                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(7f, 6f)),
                )
            }
        }
    }
}

private fun DrawScope.drawCenteredText(
    textMeasurer: TextMeasurer,
    text: String,
    center: Offset,
    style: TextStyle,
) {
    val result = textMeasurer.measure(text, style)
    drawText(
        textLayoutResult = result,
        topLeft = Offset(center.x - result.size.width / 2f, center.y - result.size.height / 2f),
    )
}

private fun southHouseCenter(signIndex: Int, pad: Float, cellW: Float, cellH: Float): Offset? {
    for (r in 0..3) {
        for (c in 0..3) {
            if (DrishtiCalculator.southCellToSign(r, c) == signIndex) {
                return Offset(pad + c * cellW + cellW / 2f, pad + r * cellH + cellH / 2f)
            }
        }
    }
    return null
}

private fun northHouseCenter(house: Int, pad: Float, w: Float, h: Float): Offset = when (house) {
    1 -> Offset(pad + w * 0.50f, pad + h * 0.25f)
    2 -> Offset(pad + w * 0.25f, pad + h * 0.11f)
    3 -> Offset(pad + w * 0.11f, pad + h * 0.25f)
    4 -> Offset(pad + w * 0.25f, pad + h * 0.50f)
    5 -> Offset(pad + w * 0.11f, pad + h * 0.75f)
    6 -> Offset(pad + w * 0.25f, pad + h * 0.89f)
    7 -> Offset(pad + w * 0.50f, pad + h * 0.75f)
    8 -> Offset(pad + w * 0.75f, pad + h * 0.89f)
    9 -> Offset(pad + w * 0.89f, pad + h * 0.75f)
    10 -> Offset(pad + w * 0.75f, pad + h * 0.50f)
    11 -> Offset(pad + w * 0.89f, pad + h * 0.25f)
    else -> Offset(pad + w * 0.75f, pad + h * 0.11f)
}

private fun northHousePolygon(house: Int, pad: Float, w: Float, h: Float): Path {
    val cx = pad + w * 0.5f
    val cy = pad + h * 0.5f
    val q1x = pad + w * 0.25f
    val q3x = pad + w * 0.75f
    val q1y = pad + h * 0.25f
    val q3y = pad + h * 0.75f
    val pts = when (house) {
        1 -> listOf(Offset(cx, pad), Offset(q3x, q1y), Offset(cx, cy), Offset(q1x, q1y))
        2 -> listOf(Offset(pad, pad), Offset(cx, pad), Offset(q1x, q1y))
        3 -> listOf(Offset(pad, pad), Offset(q1x, q1y), Offset(pad, cy))
        4 -> listOf(Offset(pad, cy), Offset(q1x, q1y), Offset(cx, cy), Offset(q1x, q3y))
        5 -> listOf(Offset(pad, cy), Offset(q1x, q3y), Offset(pad, pad + h))
        6 -> listOf(Offset(pad, pad + h), Offset(q1x, q3y), Offset(cx, pad + h))
        7 -> listOf(Offset(cx, cy), Offset(q3x, q3y), Offset(cx, pad + h), Offset(q1x, q3y))
        8 -> listOf(Offset(cx, pad + h), Offset(q3x, q3y), Offset(pad + w, pad + h))
        9 -> listOf(Offset(pad + w, cy), Offset(pad + w, pad + h), Offset(q3x, q3y))
        10 -> listOf(Offset(cx, cy), Offset(q3x, q1y), Offset(pad + w, cy), Offset(q3x, q3y))
        11 -> listOf(Offset(pad + w, pad), Offset(pad + w, cy), Offset(q3x, q1y))
        else -> listOf(Offset(cx, pad), Offset(pad + w, pad), Offset(q3x, q1y))
    }
    return Path().apply {
        moveTo(pts.first().x, pts.first().y)
        pts.drop(1).forEach { lineTo(it.x, it.y) }
        close()
    }
}
