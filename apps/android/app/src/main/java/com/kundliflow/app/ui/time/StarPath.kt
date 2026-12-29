package com.kundliflow.app.ui.time

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.abs

@Composable
internal fun StarPath(
    scale: StarScale,
    group: StarGroup,
    now: Int?,
    onSelect: (LifeStar) -> Unit,
    onZoom: (Int) -> Unit,
    onMove: (Int) -> Unit,
) {
    val progress = remember(scale) { Animatable(0f) }
    LaunchedEffect(scale) { progress.animateTo(1f, tween(400)) }
    BoxWithConstraints(Modifier.fillMaxWidth().heightIn(min = 211.dp, max = 300.dp)
        .aspectRatio(1.9f).pointerInput(scale, group.selected) {
            awaitEachGesture {
                awaitFirstDown(requireUnconsumed = false)
                var pan = Offset.Zero
                var spread = 1f
                var pinching = false
                do {
                    val event = awaitPointerEvent()
                    if (event.changes.size > 1) pinching = true
                    spread *= event.calculateZoom()
                    pan += event.calculatePan()
                    when {
                        spread > 1.18f -> onZoom(1)
                        spread < .85f -> onZoom(-1)
                        !pinching && abs(pan.x) > 38.dp.toPx() && abs(pan.x) > abs(pan.y) ->
                            onMove(if (pan.x < 0) 1 else -1)
                        else -> continue
                    }
                    event.changes.forEach { it.consume() }
                    break
                } while (event.changes.any { it.pressed })
            }
        }) {
        val stars = group.visible(scale, maxWidth.value.toInt())
        val heights = when (scale) {
            StarScale.DECADES -> listOf(.58f, .33f, .50f, .28f, .52f)
            StarScale.YEARS -> listOf(.52f, .41f, .56f, .62f, .49f, .36f, .49f, .33f, .43f, .59f)
            StarScale.QUARTERS -> listOf(.54f, .32f, .51f, .38f)
        }
        val span = if (stars.size <= 4) .72f else .78f
        val gap = if (stars.size == 1) .55f else span / (stars.size - 1)
        val points = stars.indices.map { i ->
            if (stars.size == 1) Offset(.5f, .47f) else Offset(.5f - span / 2 + gap * i, heights[i])
        }
        val active = points[stars.indexOf(group.selected)]
        val width = maxWidth
        val height = maxHeight
        Box(Modifier.fillMaxSize().graphicsLayer {
            alpha = progress.value
            scaleX = .45f + .55f * progress.value
            scaleY = scaleX
            transformOrigin = TransformOrigin(active.x, active.y)
        }) {
            Canvas(Modifier.matchParentSize()) {
                val nodes = (listOf(Offset(points.first().x - gap, .63f)) + points +
                    Offset(points.last().x + gap, .41f)).map { Offset(it.x * size.width, it.y * size.height) }
                val path = Path().apply {
                    moveTo(nodes.first().x, nodes.first().y)
                    val step = gap * size.width / 3
                    for (i in 1..nodes.lastIndex) {
                        val p = nodes[i - 1]
                        val q = nodes[i]
                        val a = p.y + (q.y - (nodes.getOrNull(i - 2) ?: p).y) / 6
                        val b = q.y - ((nodes.getOrNull(i + 1) ?: q).y - p.y) / 6
                        cubicTo(p.x + step, a, q.x - step, b, q.x, q.y)
                    }
                }
                drawPath(path, starlight.copy(.12f), style = Stroke(6.dp.toPx()))
                drawPath(path, starlight.copy(.9f), style = Stroke(1.2.dp.toPx()))
            }
            stars.forEachIndexed { i, star ->
                val lit = star == group.selected
                val current = now != null && now in star.range
                val mark = when {
                    current -> "NOW"
                    !lit -> ""
                    scale == StarScale.DECADES -> "DECADE"
                    scale == StarScale.YEARS -> "YEAR"
                    else -> "Q${star.key}"
                }
                val slot = minOf(100.dp, width / stars.size)
                Box(Modifier.absoluteOffset(width * points[i].x - slot / 2, height * points[i].y - 54.dp)
                    .size(slot, 108.dp)
                    .clickable(role = Role.Button) { onSelect(star) }
                    .semantics(mergeDescendants = true) {
                        selected = lit
                        contentDescription = star.period + if (current) ", now" else ""
                    }, contentAlignment = Alignment.Center) {
                    if (mark.isNotEmpty()) Text(mark, Modifier.align(Alignment.TopCenter).clearAndSetSemantics {},
                        color = starlight, fontSize = 10.sp, letterSpacing = 1.sp)
                    StarLight(lit)
                    Text(star.label, Modifier.align(Alignment.BottomCenter).clearAndSetSemantics {},
                        color = if (lit) starlight else Color.White, fontFamily = FontFamily.Serif,
                        fontSize = if (lit) 16.sp else 14.sp, maxLines = 1)
                }
            }
        }
    }
}

@Composable
private fun StarLight(lit: Boolean) {
    Canvas(Modifier.size(54.dp)) {
        val light = if (lit) starlight else Color(0xffc0e6ff)
        val glow = if (lit) 51.dp.toPx() else 30.dp.toPx()
        drawCircle(Brush.radialGradient(listOf(light, light.copy(.40f), light.copy(0f)),
            center, glow), glow)
        if (lit) {
            drawCircle(light.copy(.45f), 24.dp.toPx(), style = Stroke(1.dp.toPx()))
            drawCircle(light.copy(.26f), 29.dp.toPx(), style = Stroke(1.dp.toPx()))
        }
        val r = if (lit) 23.dp.toPx() else 12.dp.toPx()
        val x = center.x
        val y = center.y
        val core = Path().apply {
            moveTo(x, y - r)
            quadraticTo(x + r / 12, y - r / 12, x + r, y)
            quadraticTo(x + r / 12, y + r / 12, x, y + r)
            quadraticTo(x - r / 12, y + r / 12, x - r, y)
            quadraticTo(x - r / 12, y - r / 12, x, y - r)
            close()
        }
        drawPath(core, if (lit) Color(0xfffff2ce) else Color.White)
    }
}
