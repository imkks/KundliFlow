package com.kundliflow.app.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

@Immutable
data class KundliPalette(
    val bgInk: Color,
    val surface: Color,
    val surfaceRecessed: Color,
    val surfaceAlt: Color,
    val glassDock: Color,
    val textMain: Color,
    val textMuted: Color,
    val textDim: Color,
    val gold: Color,
    val teal: Color,
    val periwinkle: Color,
    val amber: Color,
    val alertCrimson: Color,
    val goldHairline: Color,
    val subtleDivider: Color,
    val orbInk: Color,
    val chartLine: Color,
    val askOrbEnd: Color,
    val isLight: Boolean,
)

/**
 * Obsidian Observatory Editorial (Dark) — true OLED canvas with warm ivory ink,
 * burnished brass, celadon, periwinkle, and warm terracotta.
 */
val DarkKundliPalette = KundliPalette(
    bgInk = Color(0xFF09090D),
    surface = Color(0xFF111218),
    surfaceRecessed = Color(0xFF060609),
    surfaceAlt = Color(0xFF171923),
    glassDock = Color(0xF50C0D12),
    textMain = Color(0xFFF3EFE6),
    textMuted = Color(0xFFA3A6B7),
    textDim = Color(0xFF6E7286),
    gold = Color(0xFFDAAF62),
    teal = Color(0xFF4FBF9F),
    periwinkle = Color(0xFFA8B5E0),
    amber = Color(0xFFE08A4F),
    alertCrimson = Color(0xFFE06C75),
    goldHairline = Color(0x38DAAF62),
    subtleDivider = Color(0x14FFFFFF),
    orbInk = Color(0xFF09090D),
    chartLine = Color(0x2EFFFFFF),
    askOrbEnd = Color(0xFFC49242),
    isLight = false,
)

/**
 * Solar Manuscript Editorial (Light) — archival parchment canvas with charcoal ink,
 * antique ochre, deep sage celadon, slate indigo, and warm sienna.
 */
val LightKundliPalette = KundliPalette(
    bgInk = Color(0xFFFBF9F5),
    surface = Color(0xFFFFFFFF),
    surfaceRecessed = Color(0xFFF4F0E8),
    surfaceAlt = Color(0xFFECE6DA),
    glassDock = Color(0xF5FBF9F5),
    textMain = Color(0xFF181715),
    textMuted = Color(0xFF524F49),
    textDim = Color(0xFF746F66),
    gold = Color(0xFF9A6820),
    teal = Color(0xFF1E7A65),
    periwinkle = Color(0xFF3A5182),
    amber = Color(0xFFC2592B),
    alertCrimson = Color(0xFFB83B48),
    goldHairline = Color(0x52A67228),
    subtleDivider = Color(0xFFE6E0D4),
    orbInk = Color(0xFFFBF9F5),
    chartLine = Color(0xFFC8BEA9),
    askOrbEnd = Color(0xFF7D5216),
    isLight = true,
)

/**
 * KundliFlow reactive color tokens backed by Compose Snapshot state.
 * Calling [applyDarkTheme] switches every screen, Canvas chart, and dynamic enum tint cleanly.
 */
object KundliColors {
    internal var activePalette by mutableStateOf(DarkKundliPalette)

    fun applyDarkTheme(isDark: Boolean) {
        val next = if (isDark) DarkKundliPalette else LightKundliPalette
        if (activePalette != next) {
            activePalette = next
        }
    }

    val isLight: Boolean get() = activePalette.isLight

    val BgInk: Color get() = activePalette.bgInk
    val Surface: Color get() = activePalette.surface
    val SurfaceRecessed: Color get() = activePalette.surfaceRecessed
    val SurfaceAlt: Color get() = activePalette.surfaceAlt
    val GlassDockIndigo: Color get() = activePalette.glassDock
    val DockObsidian: Color get() = activePalette.glassDock

    val TextMain: Color get() = activePalette.textMain
    val TextMuted: Color get() = activePalette.textMuted
    val TextDim: Color get() = activePalette.textDim

    val Gold: Color get() = activePalette.gold
    val Teal: Color get() = activePalette.teal
    val Periwinkle: Color get() = activePalette.periwinkle
    val Amber: Color get() = activePalette.amber
    val AlertCrimson: Color get() = activePalette.alertCrimson

    val GoldHairline: Color get() = activePalette.goldHairline
    val SubtleDivider: Color get() = activePalette.subtleDivider
    val OrbInk: Color get() = activePalette.orbInk
    val ChartLine: Color get() = activePalette.chartLine

    val AskOrbBrush: Brush
        get() = Brush.linearGradient(
            colors = listOf(Gold, activePalette.askOrbEnd),
            start = Offset.Zero,
            end = Offset(200f, 200f),
        )

    fun cosmicHeroRadial(width: Float, height: Float): Brush =
        Brush.radialGradient(
            colors = listOf(
                Gold.copy(alpha = if (isLight) 0.11f else 0.09f),
                Periwinkle.copy(alpha = if (isLight) 0.05f else 0.04f),
                Surface,
            ),
            center = Offset(width * 0.5f, height * 0.24f),
            radius = maxOf(width, height) * 0.78f,
        )
}
