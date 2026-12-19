package com.kundliflow.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf

enum class AppThemeMode(val id: String, val label: String) {
    LIGHT("light", "Light"),
    SYSTEM("system", "System"),
    DARK("dark", "Dark");

    fun next(): AppThemeMode = when (this) {
        SYSTEM -> LIGHT
        LIGHT -> DARK
        DARK -> SYSTEM
    }

    companion object {
        fun fromId(raw: String?): AppThemeMode =
            entries.firstOrNull { it.id.equals(raw, ignoreCase = true) } ?: SYSTEM
    }
}

fun resolveIsDarkTheme(mode: AppThemeMode, systemIsDark: Boolean): Boolean = when (mode) {
    AppThemeMode.LIGHT -> false
    AppThemeMode.DARK -> true
    AppThemeMode.SYSTEM -> systemIsDark
}

val LocalKundliPalette = staticCompositionLocalOf { DarkKundliPalette }

/**
 * Strictly locked Observatory Editorial palettes (`dynamicColor = false`).
 * Prevents Material You wallpaper color bleeding into sacred brass/celadon/terracotta semantics.
 */
private val KundliFlowDarkColorScheme = darkColorScheme(
    primary = DarkKundliPalette.gold,
    onPrimary = DarkKundliPalette.orbInk,
    secondary = DarkKundliPalette.teal,
    onSecondary = DarkKundliPalette.orbInk,
    tertiary = DarkKundliPalette.periwinkle,
    onTertiary = DarkKundliPalette.orbInk,
    background = DarkKundliPalette.bgInk,
    onBackground = DarkKundliPalette.textMain,
    surface = DarkKundliPalette.surface,
    onSurface = DarkKundliPalette.textMain,
    surfaceVariant = DarkKundliPalette.surfaceAlt,
    onSurfaceVariant = DarkKundliPalette.textMuted,
    surfaceContainerLowest = DarkKundliPalette.surfaceRecessed,
    surfaceContainerLow = DarkKundliPalette.bgInk,
    surfaceContainer = DarkKundliPalette.surface,
    surfaceContainerHigh = DarkKundliPalette.surfaceAlt,
    surfaceContainerHighest = DarkKundliPalette.surfaceAlt,
    outline = DarkKundliPalette.goldHairline,
    outlineVariant = DarkKundliPalette.subtleDivider,
    error = DarkKundliPalette.alertCrimson,
)

private val KundliFlowLightColorScheme = lightColorScheme(
    primary = LightKundliPalette.gold,
    onPrimary = LightKundliPalette.orbInk,
    secondary = LightKundliPalette.teal,
    onSecondary = LightKundliPalette.orbInk,
    tertiary = LightKundliPalette.periwinkle,
    onTertiary = LightKundliPalette.orbInk,
    background = LightKundliPalette.bgInk,
    onBackground = LightKundliPalette.textMain,
    surface = LightKundliPalette.surface,
    onSurface = LightKundliPalette.textMain,
    surfaceVariant = LightKundliPalette.surfaceAlt,
    onSurfaceVariant = LightKundliPalette.textMuted,
    surfaceContainerLowest = LightKundliPalette.surfaceRecessed,
    surfaceContainerLow = LightKundliPalette.bgInk,
    surfaceContainer = LightKundliPalette.surface,
    surfaceContainerHigh = LightKundliPalette.surfaceAlt,
    surfaceContainerHighest = LightKundliPalette.surfaceAlt,
    outline = LightKundliPalette.goldHairline,
    outlineVariant = LightKundliPalette.subtleDivider,
    error = LightKundliPalette.alertCrimson,
)

@Composable
fun KundliFlowTheme(
    themeMode: AppThemeMode = AppThemeMode.SYSTEM,
    content: @Composable () -> Unit,
) {
    val isDark = resolveIsDarkTheme(themeMode, isSystemInDarkTheme())
    KundliColors.applyDarkTheme(isDark)
    val palette = if (isDark) DarkKundliPalette else LightKundliPalette
    val colorScheme = if (isDark) KundliFlowDarkColorScheme else KundliFlowLightColorScheme

    CompositionLocalProvider(LocalKundliPalette provides palette) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = KundliTypography,
            content = content,
        )
    }
}
