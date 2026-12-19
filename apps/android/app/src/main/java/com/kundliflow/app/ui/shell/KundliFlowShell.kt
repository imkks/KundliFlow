package com.kundliflow.app.ui.shell

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Book
import androidx.compose.material.icons.rounded.BrightnessAuto
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Stars
import androidx.compose.material.icons.rounded.Timeline
import androidx.compose.material.icons.rounded.WbTwilight
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.material3.windowsizeclass.WindowSizeClass
import androidx.compose.material3.windowsizeclass.WindowWidthSizeClass
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.kundliflow.app.ui.me.OrbitProfileItem
import com.kundliflow.app.ui.theme.AppThemeMode
import com.kundliflow.app.ui.theme.KundliColors
import com.kundliflow.app.ui.theme.MonoCitationStyle

/**
 * 4-Pillar Android Bottom Navigation Architecture.
 * Zero hamburger drawer; Ask AI promoted to primary tab #2; Time/Calculations unified into Kundli.
 */
enum class MainDestination(val label: String, val icon: ImageVector) {
    Today("Today", Icons.Rounded.WbTwilight),
    AskAi("Ask AI", Icons.Rounded.AutoAwesome),
    Kundli("Kundli", Icons.Rounded.Stars),
    Journal("Journal", Icons.Rounded.Book),
}

enum class AppPage {
    Shell,
    AskCopilot,
    StrengthsAndYogas,
    ToolsStudio,
    DiscoveryMap,
    TimeMachine,
    Glossary,
    SettingsAndVault,
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun KundliFlowShell(
    windowSizeClass: WindowSizeClass,
    activeProfileName: String,
    activeProfileSubtitle: String = "",
    activeProfileId: String = "",
    activeAscendantTag: String = "",
    savedProfiles: List<OrbitProfileItem> = emptyList(),
    detailLevel: String = "balanced",
    chartStyle: String = "NORTH",
    themeMode: AppThemeMode = AppThemeMode.SYSTEM,
    liveSkyBandLabel: String? = null,
    liveSkyBandColor: Color = KundliColors.Gold,
    liveSkySubtitle: String? = null,
    activeYogasCount: Int = 0,
    signedInName: String? = null,
    signedInEmail: String? = null,
    authBusy: Boolean = false,
    authMessage: String? = null,
    discoveryLitCount: Int = 0,
    discoveryTotalCount: Int = 24,
    activeDestination: MainDestination,
    showBackToTodayPill: Boolean = false,
    staleStatusLine: String? = null,
    onRefreshStale: () -> Unit = {},
    onSelectDestination: (MainDestination) -> Unit,
    onBackToToday: () -> Unit = {},
    onSelectProfile: (String) -> Unit = {},
    onAddProfile: () -> Unit = {},
    onSignInWithGoogle: () -> Unit = {},
    onSignOut: () -> Unit = {},
    onChangeDetailLevel: (String) -> Unit = {},
    onChangeChartStyle: (String) -> Unit = {},
    onChangeThemeMode: (AppThemeMode) -> Unit = {},
    onOpenTodayWave: () -> Unit = {},
    onJumpToAlmanac: () -> Unit = {},
    onNavigatePage: (AppPage) -> Unit = {},
    onShareBlueprint: () -> Unit = {},
    onOpenSupport: () -> Unit = {},
    onOpenSearch: () -> Unit,
    onOpenAsk: () -> Unit = { onSelectDestination(MainDestination.AskAi) },
    content: @Composable () -> Unit,
) {
    val isCompact = windowSizeClass.widthSizeClass == WindowWidthSizeClass.Compact
    val isProMode = detailLevel == "full"
    val isImeVisible = WindowInsets.isImeVisible
    var showProfileHubSheet by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(KundliColors.BgInk),
    ) {
        if (isCompact) {
            Column(modifier = Modifier.fillMaxSize()) {
                ObservatoryTopBar(
                    profileName = activeProfileName,
                    ascendantTag = activeAscendantTag,
                    isSignedIn = !signedInEmail.isNullOrBlank(),
                    isProMode = isProMode,
                    themeMode = themeMode,
                    showBackToTodayPill = showBackToTodayPill,
                    staleStatusLine = staleStatusLine,
                    onOpenProfileHub = { showProfileHubSheet = true },
                    onExitProMode = { onChangeDetailLevel("balanced") },
                    onCycleThemeMode = { onChangeThemeMode(themeMode.next()) },
                    onRefreshStale = onRefreshStale,
                    onBackToToday = onBackToToday,
                    onOpenSearch = onOpenSearch,
                )

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                ) {
                    content()
                }

                // Hide bottom dock cleanly while keyboard is active inside Ask AI
                val showDock = !(activeDestination == MainDestination.AskAi && isImeVisible)
                AnimatedVisibility(
                    visible = showDock,
                    enter = expandVertically(),
                    exit = shrinkVertically(),
                ) {
                    ObservatoryBottomDock(
                        activeDestination = activeDestination,
                        onSelectDestination = onSelectDestination,
                    )
                }
            }
        } else {
            Row(modifier = Modifier.fillMaxSize()) {
                ObservatoryNavigationRail(
                    profileInitials = profileInitials(activeProfileName),
                    activeDestination = activeDestination,
                    onSelectDestination = onSelectDestination,
                    onOpenProfileHub = { showProfileHubSheet = true },
                )
                Column(modifier = Modifier.weight(1f).fillMaxHeight()) {
                    ObservatoryTopBar(
                        profileName = activeProfileName,
                        ascendantTag = activeAscendantTag,
                        isSignedIn = !signedInEmail.isNullOrBlank(),
                        isProMode = isProMode,
                        themeMode = themeMode,
                        showBackToTodayPill = showBackToTodayPill,
                        staleStatusLine = staleStatusLine,
                        onOpenProfileHub = { showProfileHubSheet = true },
                        onExitProMode = { onChangeDetailLevel("balanced") },
                        onCycleThemeMode = { onChangeThemeMode(themeMode.next()) },
                        onRefreshStale = onRefreshStale,
                        onBackToToday = onBackToToday,
                        onOpenSearch = onOpenSearch,
                    )
                    Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                        content()
                    }
                }
            }
        }
    }

    if (showProfileHubSheet) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { showProfileHubSheet = false },
            sheetState = sheetState,
            containerColor = KundliColors.Surface,
            contentColor = KundliColors.TextMain,
            dragHandle = {
                Box(
                    modifier = Modifier
                        .padding(top = 12.dp, bottom = 6.dp)
                        .size(width = 36.dp, height = 4.dp)
                        .clip(CircleShape)
                        .background(KundliColors.SubtleDivider.copy(alpha = 0.35f)),
                )
            },
        ) {
            ProfileHubSheetContent(
                activeProfileName = activeProfileName,
                activeProfileSubtitle = activeProfileSubtitle,
                activeProfileId = activeProfileId,
                savedProfiles = savedProfiles,
                isProMode = isProMode,
                chartStyle = chartStyle,
                themeMode = themeMode,
                liveSkyBandLabel = liveSkyBandLabel,
                liveSkyBandColor = liveSkyBandColor,
                liveSkySubtitle = liveSkySubtitle,
                signedInName = signedInName,
                signedInEmail = signedInEmail,
                authBusy = authBusy,
                authMessage = authMessage,
                discoveryLitCount = discoveryLitCount,
                discoveryTotalCount = discoveryTotalCount,
                onSelectProfile = {
                    showProfileHubSheet = false
                    onSelectProfile(it)
                },
                onAddProfile = {
                    showProfileHubSheet = false
                    onAddProfile()
                },
                onSignInWithGoogle = onSignInWithGoogle,
                onSignOut = onSignOut,
                onToggleProMode = { enablePro ->
                    onChangeDetailLevel(if (enablePro) "full" else "balanced")
                },
                onChangeChartStyle = onChangeChartStyle,
                onChangeThemeMode = onChangeThemeMode,
                onOpenTodayWave = {
                    showProfileHubSheet = false
                    onOpenTodayWave()
                },
                onNavigatePage = { page ->
                    showProfileHubSheet = false
                    onNavigatePage(page)
                },
                onShareBlueprint = {
                    showProfileHubSheet = false
                    onShareBlueprint()
                },
                onOpenSupport = {
                    showProfileHubSheet = false
                    onOpenSupport()
                },
            )
        }
    }
}

@Composable
private fun ObservatoryTopBar(
    profileName: String,
    ascendantTag: String,
    isSignedIn: Boolean,
    isProMode: Boolean,
    themeMode: AppThemeMode,
    showBackToTodayPill: Boolean,
    staleStatusLine: String?,
    onOpenProfileHub: () -> Unit,
    onExitProMode: () -> Unit,
    onCycleThemeMode: () -> Unit,
    onRefreshStale: () -> Unit,
    onBackToToday: () -> Unit,
    onOpenSearch: () -> Unit,
) {
    val initials = remember(profileName) { profileInitials(profileName) }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(KundliColors.BgInk)
            .statusBarsPadding(),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp)
                .padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            // Left: Single-line Native Avatar Chip (opens Profile & Observatory Hub sheet)
            Surface(
                color = KundliColors.Surface,
                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier
                    .heightIn(min = 40.dp)
                    .weight(1f, fill = false)
                    .clickable(onClick = onOpenProfileHub),
            ) {
                Row(
                    modifier = Modifier.padding(start = 5.dp, end = 10.dp, top = 5.dp, bottom = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Box(modifier = Modifier.size(30.dp)) {
                        Box(
                            modifier = Modifier
                                .size(28.dp)
                                .align(Alignment.Center)
                                .clip(CircleShape)
                                .background(KundliColors.Gold.copy(alpha = 0.16f))
                                .border(1.dp, if (isSignedIn) KundliColors.Teal.copy(alpha = 0.7f) else KundliColors.GoldHairline, CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = initials,
                                style = MonoCitationStyle.copy(fontWeight = FontWeight.SemiBold),
                                color = KundliColors.Gold,
                            )
                        }
                        if (isSignedIn) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .align(Alignment.BottomEnd)
                                    .clip(CircleShape)
                                    .background(KundliColors.Teal)
                                    .border(1.5.dp, KundliColors.Surface, CircleShape),
                            )
                        }
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        Text(
                            text = profileName,
                            style = MaterialTheme.typography.titleSmall,
                            color = KundliColors.TextMain,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (ascendantTag.isNotBlank()) {
                            Text(
                                text = "· $ascendantTag",
                                style = MonoCitationStyle,
                                color = KundliColors.TextMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Icon(
                            imageVector = Icons.Rounded.KeyboardArrowDown,
                            contentDescription = "Open profile and observatory settings",
                            tint = KundliColors.TextMuted,
                            modifier = Modifier.size(16.dp),
                        )
                    }
                }
            }

            Spacer(Modifier.width(8.dp))

            // Right: Active PRO escape pill (only when Pro mode is active) + Search Icon
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                if (isProMode) {
                    Surface(
                        color = KundliColors.Gold.copy(alpha = 0.14f),
                        border = BorderStroke(1.dp, KundliColors.Gold.copy(alpha = 0.55f)),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier
                            .heightIn(min = 34.dp)
                            .clickable(onClick = onExitProMode),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text(
                                text = "✦ PRO",
                                style = MonoCitationStyle.copy(fontWeight = FontWeight.SemiBold),
                                color = KundliColors.Gold,
                                maxLines = 1,
                                softWrap = false,
                            )
                            Text(
                                text = "×",
                                style = MonoCitationStyle,
                                color = KundliColors.Gold.copy(alpha = 0.8f),
                            )
                        }
                    }
                }
                IconButton(
                    onClick = onCycleThemeMode,
                    modifier = Modifier.size(44.dp),
                ) {
                    val (icon, description) = when (themeMode) {
                        AppThemeMode.LIGHT -> Icons.Rounded.LightMode to "Theme: Light (tap for Dark)"
                        AppThemeMode.SYSTEM -> Icons.Rounded.BrightnessAuto to "Theme: System (tap for Light)"
                        AppThemeMode.DARK -> Icons.Rounded.DarkMode to "Theme: Dark (tap for System)"
                    }
                    Icon(
                        imageVector = icon,
                        contentDescription = description,
                        tint = KundliColors.Gold,
                        modifier = Modifier.size(20.dp),
                    )
                }
                IconButton(
                    onClick = onOpenSearch,
                    modifier = Modifier.size(44.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Search,
                        contentDescription = "Search chart, houses, and glossary",
                        tint = KundliColors.TextMain,
                        modifier = Modifier.size(21.dp),
                    )
                }
            }
        }

        AnimatedVisibility(visible = showBackToTodayPill) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onBackToToday)
                    .padding(horizontal = 20.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                    contentDescription = "Back to Today",
                    tint = KundliColors.Teal,
                    modifier = Modifier.size(14.dp),
                )
                Text(
                    text = "Back to Today",
                    style = MaterialTheme.typography.labelMedium,
                    color = KundliColors.Teal,
                )
            }
        }

        AnimatedVisibility(visible = !staleStatusLine.isNullOrBlank()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(KundliColors.Surface)
                    .clickable(onClick = onRefreshStale)
                    .padding(horizontal = 20.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = staleStatusLine.orEmpty(),
                    style = MaterialTheme.typography.labelMedium,
                    color = KundliColors.TextMuted,
                )
                Text(
                    text = "Refresh",
                    style = MaterialTheme.typography.labelMedium,
                    color = KundliColors.Gold,
                )
            }
        }
    }
}

@Composable
private fun ObservatoryBottomDock(
    activeDestination: MainDestination,
    onSelectDestination: (MainDestination) -> Unit,
) {
    Surface(
        color = KundliColors.DockObsidian,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.fillMaxWidth().navigationBarsPadding()) {
            HorizontalDivider(color = KundliColors.SubtleDivider)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(66.dp)
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceAround,
            ) {
                MainDestination.entries.forEach { dest ->
                    val selected = activeDestination == dest
                    val tint = if (selected) KundliColors.Gold else KundliColors.TextMuted
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { onSelectDestination(dest) }
                            .padding(vertical = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(
                                    if (selected) KundliColors.Gold.copy(alpha = 0.14f) else Color.Transparent,
                                )
                                .padding(horizontal = 16.dp, vertical = 4.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            if (dest == MainDestination.Kundli) {
                                KundliDiamondGlyph(tint = tint, modifier = Modifier.size(20.dp))
                            } else {
                                Icon(
                                    imageVector = dest.icon,
                                    contentDescription = dest.label,
                                    tint = tint,
                                    modifier = Modifier.size(20.dp),
                                )
                            }
                        }
                        Text(
                            text = dest.label,
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                            ),
                            color = tint,
                            maxLines = 1,
                        )
                    }
                }
            }
        }
    }
}

/**
 * Custom 1.5dp architectural North-Indian Diamond icon for the Kundli tab.
 */
@Composable
fun KundliDiamondGlyph(
    tint: Color,
    modifier: Modifier = Modifier,
) {
    Canvas(modifier = modifier) {
        val stroke = 1.5.dp.toPx()
        val pad = stroke
        val w = size.width - pad * 2
        val h = size.height - pad * 2
        val style = Stroke(width = stroke, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawRect(tint, topLeft = Offset(pad, pad), size = Size(w, h), style = style)
        drawLine(tint, Offset(pad, pad), Offset(pad + w, pad + h), strokeWidth = stroke * 0.85f)
        drawLine(tint, Offset(pad + w, pad), Offset(pad, pad + h), strokeWidth = stroke * 0.85f)
        val inner = Path().apply {
            moveTo(pad + w / 2f, pad)
            lineTo(pad + w, pad + h / 2f)
            lineTo(pad + w / 2f, pad + h)
            lineTo(pad, pad + h / 2f)
            close()
        }
        drawPath(inner, tint, style = style)
    }
}

@Composable
private fun ObservatoryNavigationRail(
    profileInitials: String,
    activeDestination: MainDestination,
    onSelectDestination: (MainDestination) -> Unit,
    onOpenProfileHub: () -> Unit,
) {
    NavigationRail(
        containerColor = KundliColors.DockObsidian,
        contentColor = KundliColors.TextMain,
        header = {
            Spacer(Modifier.statusBarsPadding())
            Box(
                modifier = Modifier
                    .padding(top = 12.dp)
                    .size(42.dp)
                    .clip(CircleShape)
                    .background(KundliColors.Gold.copy(alpha = 0.14f))
                    .border(1.dp, KundliColors.GoldHairline, CircleShape)
                    .clickable(onClick = onOpenProfileHub),
                contentAlignment = Alignment.Center,
            ) {
                Text(profileInitials, style = MonoCitationStyle, color = KundliColors.Gold)
            }
        },
    ) {
        Spacer(Modifier.height(20.dp))
        MainDestination.entries.forEach { dest ->
            val selected = activeDestination == dest
            NavigationRailItem(
                selected = selected,
                onClick = { onSelectDestination(dest) },
                icon = {
                    if (dest == MainDestination.Kundli) {
                        KundliDiamondGlyph(
                            tint = if (selected) KundliColors.Gold else KundliColors.TextMuted,
                            modifier = Modifier.size(21.dp),
                        )
                    } else {
                        Icon(dest.icon, contentDescription = dest.label)
                    }
                },
                label = { Text(dest.label, style = MaterialTheme.typography.labelSmall) },
                colors = NavigationRailItemDefaults.colors(
                    selectedIconColor = KundliColors.Gold,
                    selectedTextColor = KundliColors.Gold,
                    unselectedIconColor = KundliColors.TextMuted,
                    unselectedTextColor = KundliColors.TextMuted,
                    indicatorColor = KundliColors.Gold.copy(alpha = 0.14f),
                ),
            )
        }
    }
}

@Composable
private fun ProfileHubSheetContent(
    activeProfileName: String,
    activeProfileSubtitle: String,
    activeProfileId: String,
    savedProfiles: List<OrbitProfileItem>,
    isProMode: Boolean,
    chartStyle: String,
    themeMode: AppThemeMode,
    liveSkyBandLabel: String?,
    liveSkyBandColor: Color,
    liveSkySubtitle: String?,
    signedInName: String?,
    signedInEmail: String?,
    authBusy: Boolean,
    authMessage: String?,
    discoveryLitCount: Int,
    discoveryTotalCount: Int,
    onSelectProfile: (String) -> Unit,
    onAddProfile: () -> Unit,
    onSignInWithGoogle: () -> Unit,
    onSignOut: () -> Unit,
    onToggleProMode: (Boolean) -> Unit,
    onChangeChartStyle: (String) -> Unit,
    onChangeThemeMode: (AppThemeMode) -> Unit,
    onOpenTodayWave: () -> Unit,
    onNavigatePage: (AppPage) -> Unit,
    onShareBlueprint: () -> Unit,
    onOpenSupport: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp)
            .padding(bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        // 1. Active Native Header Card
        Surface(
            color = KundliColors.SurfaceAlt,
            border = BorderStroke(1.dp, KundliColors.GoldHairline),
            shape = RoundedCornerShape(18.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = activeProfileName,
                            style = MaterialTheme.typography.headlineSmall,
                            color = KundliColors.TextMain,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (activeProfileSubtitle.isNotBlank()) {
                            Text(
                                text = activeProfileSubtitle,
                                style = MaterialTheme.typography.bodySmall,
                                color = KundliColors.TextMuted,
                            )
                        }
                    }
                    Surface(
                        color = KundliColors.SurfaceRecessed,
                        border = BorderStroke(1.dp, KundliColors.GoldHairline),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.clickable { onNavigatePage(AppPage.SettingsAndVault) },
                    ) {
                        Text(
                            text = "Edit birth ›",
                            style = MaterialTheme.typography.labelSmall,
                            color = KundliColors.Gold,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        )
                    }
                }
                if (!liveSkyBandLabel.isNullOrBlank()) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Surface(
                            color = liveSkyBandColor.copy(alpha = 0.14f),
                            border = BorderStroke(1.dp, liveSkyBandColor.copy(alpha = 0.4f)),
                            shape = RoundedCornerShape(999.dp),
                        ) {
                            Text(
                                text = "● $liveSkyBandLabel",
                                style = MaterialTheme.typography.labelSmall,
                                color = liveSkyBandColor,
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp),
                            )
                        }
                        if (!liveSkySubtitle.isNullOrBlank()) {
                            Text(
                                text = liveSkySubtitle,
                                style = MaterialTheme.typography.labelSmall,
                                color = KundliColors.TextMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }

        // 2. Google Account & Cloud Sync Card
        Surface(
            color = KundliColors.SurfaceRecessed,
            border = BorderStroke(
                1.dp,
                if (!signedInEmail.isNullOrBlank()) KundliColors.Teal.copy(alpha = 0.4f) else KundliColors.SubtleDivider,
            ),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(
                                if (!signedInEmail.isNullOrBlank()) KundliColors.Teal.copy(alpha = 0.14f) else KundliColors.SurfaceAlt,
                            )
                            .border(
                                1.dp,
                                if (!signedInEmail.isNullOrBlank()) KundliColors.Teal.copy(alpha = 0.55f) else KundliColors.SubtleDivider,
                                CircleShape,
                            ),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = "G",
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            color = if (!signedInEmail.isNullOrBlank()) KundliColors.Teal else KundliColors.Gold,
                        )
                    }
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        if (!signedInEmail.isNullOrBlank()) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Text(
                                    text = signedInName?.takeIf { it.isNotBlank() } ?: "Google Account",
                                    style = MaterialTheme.typography.titleSmall,
                                    color = KundliColors.TextMain,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = "● Synced",
                                    style = MonoCitationStyle,
                                    color = KundliColors.Teal,
                                    maxLines = 1,
                                )
                            }
                            Text(
                                text = signedInEmail,
                                style = MaterialTheme.typography.labelSmall,
                                color = KundliColors.TextMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        } else {
                            Text(
                                text = "Google Account Sync",
                                style = MaterialTheme.typography.titleSmall,
                                color = KundliColors.TextMain,
                            )
                            Text(
                                text = "Local device only · Sign in to sync charts",
                                style = MaterialTheme.typography.labelSmall,
                                color = KundliColors.TextMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                    if (!signedInEmail.isNullOrBlank()) {
                        Surface(
                            color = KundliColors.SurfaceAlt,
                            border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.clickable(enabled = !authBusy, onClick = onSignOut),
                        ) {
                            Text(
                                text = "Sign out",
                                style = MaterialTheme.typography.labelSmall,
                                color = KundliColors.TextMuted,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            )
                        }
                    } else {
                        Surface(
                            color = KundliColors.Gold,
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.clickable(enabled = !authBusy, onClick = onSignInWithGoogle),
                        ) {
                            Text(
                                text = if (authBusy) "Connecting…" else "Sign in",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = KundliColors.OrbInk,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            )
                        }
                    }
                }
                if (!authMessage.isNullOrBlank()) {
                    Text(
                        text = authMessage,
                        style = MaterialTheme.typography.labelSmall,
                        color = KundliColors.Teal,
                    )
                }
            }
        }

        // 3. Orbit Switcher
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("YOUR CHARTS", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
                Text(
                    text = "${savedProfiles.size} saved locally",
                    style = MonoCitationStyle,
                    color = KundliColors.TextDim,
                )
            }
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(end = 4.dp),
            ) {
                items(savedProfiles, key = { it.id }) { prof ->
                    val isActive = prof.id == activeProfileId
                    val ringColor = prof.todayBand?.color ?: if (isActive) KundliColors.Gold else KundliColors.SubtleDivider
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .width(62.dp)
                            .clickable { onSelectProfile(prof.id) },
                    ) {
                        Box(modifier = Modifier.size(48.dp)) {
                            Box(
                                modifier = Modifier
                                    .size(46.dp)
                                    .align(Alignment.Center)
                                    .clip(CircleShape)
                                    .background(if (isActive) KundliColors.SurfaceAlt else KundliColors.SurfaceRecessed)
                                    .border(if (isActive) 1.5.dp else 1.dp, ringColor, CircleShape),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = profileInitials(prof.name),
                                    style = MonoCitationStyle.copy(fontWeight = FontWeight.SemiBold),
                                    color = if (isActive) KundliColors.Gold else KundliColors.TextMain,
                                )
                            }
                            if (prof.todayBand != null) {
                                Box(
                                    modifier = Modifier
                                        .size(10.dp)
                                        .align(Alignment.BottomEnd)
                                        .clip(CircleShape)
                                        .background(prof.todayBand.color)
                                        .border(1.5.dp, KundliColors.Surface, CircleShape),
                                )
                            }
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = prof.name,
                            style = MaterialTheme.typography.labelSmall,
                            color = if (isActive) KundliColors.Gold else KundliColors.TextMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
                item {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .width(62.dp)
                            .clickable(onClick = onAddProfile),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(46.dp)
                                .clip(CircleShape)
                                .background(KundliColors.SurfaceRecessed)
                                .border(1.dp, KundliColors.Teal.copy(alpha = 0.55f), CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(Icons.Rounded.Add, contentDescription = "Add chart", tint = KundliColors.Teal)
                        }
                        Spacer(Modifier.height(4.dp))
                        Text("Add", style = MaterialTheme.typography.labelSmall, color = KundliColors.Teal)
                    }
                }
            }
        }

        // 3. Appearance Theme + 2-Mode Depth Toggle (Basic vs Jyotish Pro) + Chart Style
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("APPEARANCE THEME", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
                Surface(
                    color = KundliColors.SurfaceRecessed,
                    border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(modifier = Modifier.padding(4.dp)) {
                        AppThemeMode.entries.forEach { mode ->
                            val active = themeMode == mode
                            val modeIcon = when (mode) {
                                AppThemeMode.LIGHT -> Icons.Rounded.LightMode
                                AppThemeMode.SYSTEM -> Icons.Rounded.BrightnessAuto
                                AppThemeMode.DARK -> Icons.Rounded.DarkMode
                            }
                            Surface(
                                color = if (active) KundliColors.SurfaceAlt else Color.Transparent,
                                border = if (active) BorderStroke(1.dp, KundliColors.GoldHairline) else null,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .clickable { onChangeThemeMode(mode) },
                            ) {
                                Row(
                                    modifier = Modifier.padding(vertical = 9.dp, horizontal = 6.dp),
                                    horizontalArrangement = Arrangement.Center,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Icon(
                                        imageVector = modeIcon,
                                        contentDescription = null,
                                        tint = if (active) KundliColors.Gold else KundliColors.TextMuted,
                                        modifier = Modifier.size(14.dp),
                                    )
                                    Spacer(Modifier.width(5.dp))
                                    Text(
                                        text = mode.label,
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (active) KundliColors.Gold else KundliColors.TextMuted,
                                        maxLines = 1,
                                    )
                                }
                            }
                        }
                    }
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("ASTROLOGY DEPTH", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
                Surface(
                    color = KundliColors.SurfaceRecessed,
                    border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(modifier = Modifier.padding(4.dp)) {
                        listOf(
                            false to ("Basic" to "Plain-English guidance"),
                            true to ("✦ Jyotish Pro" to "D1–D60, Shadbala, KP"),
                        ).forEach { (pro, copy) ->
                            val active = isProMode == pro
                            Surface(
                                color = if (active) KundliColors.SurfaceAlt else Color.Transparent,
                                border = if (active) BorderStroke(1.dp, KundliColors.GoldHairline) else null,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .clickable { onToggleProMode(pro) },
                            ) {
                                Column(
                                    modifier = Modifier.padding(vertical = 10.dp, horizontal = 8.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(2.dp),
                                ) {
                                    Text(
                                        text = copy.first,
                                        style = MaterialTheme.typography.labelLarge,
                                        color = if (active) KundliColors.Gold else KundliColors.TextMuted,
                                    )
                                    Text(
                                        text = copy.second,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (active) KundliColors.TextMain.copy(alpha = 0.8f) else KundliColors.TextDim,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("CHART TRADITION", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
                Surface(
                    color = KundliColors.SurfaceRecessed,
                    border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(modifier = Modifier.padding(4.dp)) {
                        listOf("NORTH" to "North Indian", "SOUTH" to "South Indian").forEach { (id, label) ->
                            val active = chartStyle.equals(id, ignoreCase = true)
                            Surface(
                                color = if (active) KundliColors.SurfaceAlt else Color.Transparent,
                                border = if (active) BorderStroke(1.dp, KundliColors.GoldHairline) else null,
                                shape = RoundedCornerShape(9.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .clickable { onChangeChartStyle(id) },
                            ) {
                                Box(
                                    modifier = Modifier.padding(vertical = 9.dp),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(
                                        text = label,
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (active) KundliColors.Gold else KundliColors.TextMuted,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // 4. Observatory Tools & Vault
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("OBSERVATORY & VAULT", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
            Surface(
                color = KundliColors.SurfaceRecessed,
                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column {
                    HubSheetRow(
                        icon = Icons.Rounded.Stars,
                        title = "Discovery Constellation",
                        subtitle = "$discoveryLitCount of $discoveryTotalCount chart chapters lit",
                        accent = KundliColors.Teal,
                        onClick = { onNavigatePage(AppPage.DiscoveryMap) },
                    )
                    HorizontalDivider(color = KundliColors.SubtleDivider, modifier = Modifier.padding(horizontal = 14.dp))
                    HubSheetRow(
                        icon = Icons.Rounded.History,
                        title = "Time-Machine (1950–2060)",
                        subtitle = "Verify past life events against Dashas",
                        accent = KundliColors.Gold,
                        onClick = { onNavigatePage(AppPage.TimeMachine) },
                    )
                    HorizontalDivider(color = KundliColors.SubtleDivider, modifier = Modifier.padding(horizontal = 14.dp))
                    HubSheetRow(
                        icon = Icons.Rounded.Timeline,
                        title = "24-Hora Sky Wave",
                        subtitle = "Scrub every planetary hour today",
                        accent = KundliColors.Periwinkle,
                        onClick = onOpenTodayWave,
                    )
                    HorizontalDivider(color = KundliColors.SubtleDivider, modifier = Modifier.padding(horizontal = 14.dp))
                    HubSheetRow(
                        icon = Icons.AutoMirrored.Rounded.MenuBook,
                        title = "Plain-English Glossary",
                        subtitle = "Classical Sanskrit terms translated simply",
                        accent = KundliColors.TextMain,
                        onClick = { onNavigatePage(AppPage.Glossary) },
                    )
                    HorizontalDivider(color = KundliColors.SubtleDivider, modifier = Modifier.padding(horizontal = 14.dp))
                    HubSheetRow(
                        icon = Icons.Rounded.Share,
                        title = "Share 9:16 Cosmic Blueprint",
                        subtitle = "Export high-res editorial natal card",
                        accent = KundliColors.Gold,
                        onClick = onShareBlueprint,
                    )
                    HorizontalDivider(color = KundliColors.SubtleDivider, modifier = Modifier.padding(horizontal = 14.dp))
                    HubSheetRow(
                        icon = Icons.Rounded.Settings,
                        title = "Settings, Birth Details & Vault",
                        subtitle = if (!signedInEmail.isNullOrBlank()) "Synced · $signedInEmail" else "Local data vault & backups",
                        accent = KundliColors.TextMuted,
                        onClick = { onNavigatePage(AppPage.SettingsAndVault) },
                    )
                }
            }
        }
    }
}

@Composable
private fun HubSheetRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    accent: Color,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Surface(
            color = KundliColors.Surface,
            border = BorderStroke(1.dp, accent.copy(alpha = 0.25f)),
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier.size(36.dp),
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(18.dp))
            }
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, style = MaterialTheme.typography.titleSmall, color = KundliColors.TextMain, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(subtitle, style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Text("›", style = MaterialTheme.typography.titleMedium, color = KundliColors.TextDim)
    }
}

private fun profileInitials(name: String): String {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
    return when {
        parts.size >= 2 -> "${parts[0].first()}${parts[1].first()}".uppercase()
        parts.size == 1 -> parts[0].take(2).uppercase()
        else -> "KF"
    }
}
