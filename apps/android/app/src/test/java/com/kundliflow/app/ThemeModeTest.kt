package com.kundliflow.app

import com.kundliflow.app.ui.theme.AppThemeMode
import com.kundliflow.app.ui.theme.DarkKundliPalette
import com.kundliflow.app.ui.theme.KundliColors
import com.kundliflow.app.ui.theme.LightKundliPalette
import com.kundliflow.app.ui.theme.resolveIsDarkTheme
import com.kundliflow.app.ui.today.SkyBand
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ThemeModeTest {
    @After
    fun tearDown() {
        KundliColors.applyDarkTheme(true)
    }

    @Test
    fun fromIdDefaultsToSystem() {
        assertEquals(AppThemeMode.SYSTEM, AppThemeMode.fromId(null))
        assertEquals(AppThemeMode.SYSTEM, AppThemeMode.fromId(""))
        assertEquals(AppThemeMode.SYSTEM, AppThemeMode.fromId("unknown"))
        assertEquals(AppThemeMode.LIGHT, AppThemeMode.fromId("light"))
        assertEquals(AppThemeMode.DARK, AppThemeMode.fromId("DARK"))
        assertEquals(AppThemeMode.SYSTEM, AppThemeMode.fromId("system"))
    }

    @Test
    fun nextCyclesSystemLightDarkSystem() {
        assertEquals(AppThemeMode.LIGHT, AppThemeMode.SYSTEM.next())
        assertEquals(AppThemeMode.DARK, AppThemeMode.LIGHT.next())
        assertEquals(AppThemeMode.SYSTEM, AppThemeMode.DARK.next())
    }

    @Test
    fun resolveIsDarkThemeCoversAllCombinations() {
        assertFalse(resolveIsDarkTheme(AppThemeMode.LIGHT, systemIsDark = false))
        assertFalse(resolveIsDarkTheme(AppThemeMode.LIGHT, systemIsDark = true))
        assertTrue(resolveIsDarkTheme(AppThemeMode.DARK, systemIsDark = false))
        assertTrue(resolveIsDarkTheme(AppThemeMode.DARK, systemIsDark = true))
        assertFalse(resolveIsDarkTheme(AppThemeMode.SYSTEM, systemIsDark = false))
        assertTrue(resolveIsDarkTheme(AppThemeMode.SYSTEM, systemIsDark = true))
    }

    @Test
    fun kundliColorsAndSkyBandUpdateDynamically() {
        KundliColors.applyDarkTheme(false)
        assertTrue(KundliColors.isLight)
        assertEquals(LightKundliPalette.bgInk, KundliColors.BgInk)
        assertEquals(LightKundliPalette.teal, SkyBand.Flowing.color)
        assertEquals(LightKundliPalette.gold, SkyBand.Steady.color)
        assertEquals(LightKundliPalette.amber, SkyBand.GoGently.color)

        KundliColors.applyDarkTheme(true)
        assertFalse(KundliColors.isLight)
        assertEquals(DarkKundliPalette.bgInk, KundliColors.BgInk)
        assertEquals(DarkKundliPalette.teal, SkyBand.Flowing.color)
        assertEquals(DarkKundliPalette.gold, SkyBand.Steady.color)
        assertEquals(DarkKundliPalette.amber, SkyBand.GoGently.color)
    }
}
