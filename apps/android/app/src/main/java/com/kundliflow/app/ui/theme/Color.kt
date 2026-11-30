package com.kundliflow.app.ui.theme

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

/**
 * KundliFlow v2 "Obsidian Observatory Editorial" Color Tokens.
 * Locked OLED Obsidian palette (dynamicColor = false) pairing warm ivory editorial ink,
 * burnished brass, celadon, periwinkle, and warm terracotta (never red for astrological states).
 */
object KundliColors {
    val BgInk = Color(0xFF09090D)            // True OLED Deep Obsidian canvas
    val Surface = Color(0xFF111218)          // Smoked Slate primary almanac card & sheets
    val SurfaceRecessed = Color(0xFF060609)  // Deep recessed chart well & input surface
    val SurfaceAlt = Color(0xFF171923)       // Elevated active chip / secondary panel
    val GlassDockIndigo = Color(0xF50C0D12)  // 96% alpha grounded Obsidian bottom dock
    val DockObsidian = GlassDockIndigo

    val TextMain = Color(0xFFF3EFE6)         // Warm Editorial Ivory
    val TextMuted = Color(0xFFA3A6B7)        // Muted Celestial Slate
    val TextDim = Color(0xFF6E7286)          // Subtle coordinate & caption ink

    val Gold = Color(0xFFDAAF62)             // Burnished Brass — active tab, primary CTAs, chart focus
    val Teal = Color(0xFF4FBF9F)             // Celadon — flowing, verified, Bhanga, Moon pulse
    val Periwinkle = Color(0xFFA8B5E0)       // Periwinkle — Drishti rays, citations, telemetry accents
    val Amber = Color(0xFFE08A4F)            // Terracotta — go gently, Rahu Kalam (never red)
    val AlertCrimson = Color(0xFFE06C75)     // Rose — destructive UI actions & network errors ONLY

    val GoldHairline = Color(0x38DAAF62)     // 22% alpha burnished brass hairline
    val SubtleDivider = Color(0x14FFFFFF)    // 8% alpha crisp hairline
    val OrbInk = Color(0xFF09090D)           // High-contrast obsidian ink on brass/celadon fills

    val AskOrbBrush = Brush.linearGradient(
        colors = listOf(Gold, Color(0xFFC49242)),
        start = Offset.Zero,
        end = Offset(200f, 200f),
    )

    fun cosmicHeroRadial(width: Float, height: Float): Brush =
        Brush.radialGradient(
            colors = listOf(
                Gold.copy(alpha = 0.09f),
                Periwinkle.copy(alpha = 0.04f),
                Surface,
            ),
            center = Offset(width * 0.5f, height * 0.24f),
            radius = maxOf(width, height) * 0.78f,
        )
}
