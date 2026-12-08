package com.kundliflow.app.ui.common

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * Official Astoraya Orbital-Aurora Squircle Emblem rendered natively in Compose Canvas.
 * Matches the brand SVG: Obsidian canvas, warm edge lighting, gold-to-turquoise aurora arc,
 * concentric gold orbital rings, 24-bead ring, top golden orb, and luminous turquoise 4-point star.
 */
@Composable
fun AstorayaEmblem(
    size: Dp = 64.dp,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(size * 0.24f)
    Canvas(
        modifier = modifier
            .size(size)
            .clip(shape)
            .border(1.dp, Color(0x4ADAAF62), shape),
    ) {
        val w = this.size.width
        val h = this.size.height
        val cx = w / 2f
        val cy = h / 2f
        val u = w / 512f

        // 1. Base Obsidian + Edge Amber Lighting
        drawRect(Color(0xFF0B0D0E))
        drawRect(
            Brush.radialGradient(
                colors = listOf(Color(0x73F7CF86), Color.Transparent),
                center = Offset(cx, 0f),
                radius = w * 0.48f,
            ),
        )
        drawRect(
            Brush.radialGradient(
                colors = listOf(Color(0x52E5B05C), Color.Transparent),
                center = Offset(0f, h * 0.55f),
                radius = w * 0.36f,
            ),
        )
        drawRect(
            Brush.radialGradient(
                colors = listOf(Color(0x52E5B05C), Color.Transparent),
                center = Offset(w, h * 0.55f),
                radius = w * 0.36f,
            ),
        )

        // 2. Sweeping Gold-to-Turquoise Right-Side Aurora Arc
        val auroraRadius = 176f * u
        val auroraTopLeft = Offset(cx - auroraRadius, cy - auroraRadius)
        val auroraSize = Size(auroraRadius * 2f, auroraRadius * 2f)
        val auroraBrush = Brush.linearGradient(
            colors = listOf(Color(0xE6F2C46D), Color(0xD92EE8C8), Color(0x1A149E8E)),
            start = Offset(w * 0.35f, h * 0.1f),
            end = Offset(w * 0.85f, h * 0.9f),
        )
        drawArc(
            brush = auroraBrush,
            startAngle = -72f,
            sweepAngle = 152f,
            useCenter = false,
            topLeft = auroraTopLeft,
            size = auroraSize,
            style = Stroke(width = 48f * u, cap = StrokeCap.Round),
            alpha = 0.24f,
        )
        drawArc(
            brush = auroraBrush,
            startAngle = -68f,
            sweepAngle = 144f,
            useCenter = false,
            topLeft = auroraTopLeft,
            size = auroraSize,
            style = Stroke(width = 24f * u, cap = StrokeCap.Round),
            alpha = 0.42f,
        )

        // 3. Outer Orbital Ring + Two Diagonal Nodes
        drawCircle(Color(0x73C89E5C), radius = 226f * u, center = Offset(cx, cy), style = Stroke(2.2f * u))
        drawCircle(Color(0xCC9C8052), radius = 5.5f * u, center = Offset(416f * u, 96f * u))
        drawCircle(Color(0xD9B59258), radius = 6f * u, center = Offset(96f * u, 416f * u))

        // 4. Concentric Golden Rings
        drawCircle(Color(0x73D4AA63), radius = 186f * u, center = Offset(cx, cy), style = Stroke(2.2f * u))
        drawCircle(Color(0x99E2BA73), radius = 168f * u, center = Offset(cx, cy), style = Stroke(2.5f * u))
        drawCircle(Color(0xD9F2DDB4), radius = 148f * u, center = Offset(cx, cy), style = Stroke(3.6f * u))

        // 5. Dual Subtle Sine Waves
        val waveGold = Path().apply {
            moveTo(30f * u, 250f * u)
            cubicTo(90f * u, 290f * u, 165f * u, 224f * u, 206f * u, 224f * u)
            cubicTo(234f * u, 224f * u, 234f * u, 294f * u, 256f * u, 294f * u)
            cubicTo(278f * u, 294f * u, 282f * u, 224f * u, 306f * u, 224f * u)
            cubicTo(345f * u, 224f * u, 420f * u, 290f * u, 482f * u, 250f * u)
        }
        drawPath(waveGold, Color(0x5CD6AD68), style = Stroke(2.4f * u))
        val waveTeal = Path().apply {
            moveTo(30f * u, 258f * u)
            cubicTo(95f * u, 278f * u, 175f * u, 236f * u, 206f * u, 236f * u)
            cubicTo(234f * u, 236f * u, 234f * u, 282f * u, 256f * u, 282f * u)
            cubicTo(280f * u, 282f * u, 282f * u, 236f * u, 306f * u, 236f * u)
            cubicTo(345f * u, 236f * u, 425f * u, 278f * u, 482f * u, 258f * u)
        }
        drawPath(waveTeal, Color(0x4036E8CC), style = Stroke(2.0f * u))

        // 6. Inner 24-Bead Ring (23 beads, top slot held by Golden Orb)
        val beadRingR = 112f * u
        for (i in 1..23) {
            val rad = (i * 15.0 - 90.0) * PI / 180.0
            val bx = cx + (beadRingR * cos(rad)).toFloat()
            val by = cy + (beadRingR * sin(rad)).toFloat()
            drawCircle(Color(0xF2F6E7C8), radius = 5.2f * u, center = Offset(bx, by))
        }

        // 7. Prominent Top Golden Orb
        val orbCenter = Offset(cx, cy - beadRingR)
        drawCircle(
            Brush.radialGradient(
                colors = listOf(Color(0x66F7CF86), Color.Transparent),
                center = orbCenter,
                radius = 24f * u,
            ),
            radius = 24f * u,
            center = orbCenter,
        )
        drawCircle(
            Brush.radialGradient(
                colors = listOf(Color(0xFFFFF0CC), Color(0xFFE6B05C), Color(0xFF9E6C2B)),
                center = Offset(orbCenter.x - 4f * u, orbCenter.y - 4f * u),
                radius = 16f * u,
            ),
            radius = 13f * u,
            center = orbCenter,
        )

        // 8. Luminous Turquoise 4-Pointed Star Core + Soft Cyan Halo
        drawCircle(
            Brush.radialGradient(
                colors = listOf(Color(0x5547FFE2), Color.Transparent),
                center = Offset(cx, cy),
                radius = 64f * u,
            ),
            radius = 64f * u,
            center = Offset(cx, cy),
        )
        val starPath = Path().apply {
            val r = 44f * u
            val q = 6f * u
            moveTo(cx, cy - r)
            quadraticTo(cx + q, cy - q, cx + r, cy)
            quadraticTo(cx + q, cy + q, cx, cy + r)
            quadraticTo(cx - q, cy + q, cx - r, cy)
            quadraticTo(cx - q, cy - q, cx, cy - r)
            close()
        }
        drawPath(starPath, Color(0xFF47FFE2))

        // 9. Sparkle Dust
        val dust = listOf(
            320f to 98f, 352f to 112f, 395f to 150f, 422f to 208f,
            430f to 272f, 410f to 336f, 370f to 382f, 152f to 396f, 118f to 355f,
        )
        dust.forEach { (dx, dy) ->
            drawCircle(Color(0xD9FFF2CC), radius = 2.2f * u, center = Offset(dx * u, dy * u))
        }
    }
}
