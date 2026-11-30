package com.kundliflow.app.ui.chart

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.kundliflow.app.ui.journal.JournalAlmanacSubPage
import com.kundliflow.app.ui.journal.MilestoneUi
import com.kundliflow.app.ui.pages.PlanetaryPowerTab
import com.kundliflow.app.ui.pages.SoulAndMaitriTab
import com.kundliflow.app.ui.pages.ToolsStudioPage
import com.kundliflow.app.ui.pages.YogasAndAuditsTab
import com.kundliflow.app.ui.subject.PlanetId
import com.kundliflow.app.ui.subject.Rung
import com.kundliflow.app.ui.subject.Subject
import com.kundliflow.app.ui.subject.VargaType
import com.kundliflow.app.ui.theme.KundliColors
import com.kundliflow.app.ui.theme.MonoCitationStyle
import com.kundliflow.app.ui.theme.TelemetryNumberStyle
import com.kundliflow.app.ui.time.ChaptersSubPage
import com.kundliflow.app.ui.time.DashaSystem
import com.kundliflow.app.ui.time.TimeTabState
import com.kundliflow.app.ui.time.TransitsSubPage
import com.kundliflow.app.ui.today.TodaySkyState
import kotlinx.coroutines.launch
import java.util.Locale

enum class ChartViewMode(val label: String) { CHART("Chart"), TABLE("Table") }

private enum class BasicKundliSegment(val label: String) {
    CHART("Chart"),
    TIMELINE("Timeline"),
    YOGAS("Yogas"),
}

private enum class ProKundliModule(val label: String) {
    CHARTS("Charts"),
    DASHAS("Dashas"),
    STRENGTHS("Strengths"),
    TRANSITS("Transits"),
    MUHURTA("Muhurta"),
    SYSTEMS("Systems"),
}

private val PRO_CAROUSEL_VARGAS = listOf(VargaType.D1, VargaType.D9, VargaType.D10, VargaType.D2, VargaType.D4)

private data class LifeAreaSpec(
    val id: String,
    val label: String,
    val primaryHouse: Int,
    val relatedHouses: Set<Int>,
    val goalKey: String,
    val headlinePrefix: String,
)

private val ALL_LIFE_AREAS = listOf(
    LifeAreaSpec("Overview", "Overview", 1, setOf(1, 5, 9), "understanding_myself", "Core Identity & Ascendant"),
    LifeAreaSpec("Career", "Career", 10, setOf(10, 6, 2, 11), "career", "Vocation & Public Craft"),
    LifeAreaSpec("Love", "Love", 7, setOf(7, 2, 11, 4), "relationships", "Partnerships & Resonance"),
    LifeAreaSpec("Wealth", "Wealth", 2, setOf(2, 11, 5, 9), "money", "Resources & Compounding"),
    LifeAreaSpec("Home", "Home", 4, setOf(4, 2, 12), "home_family", "Sanctuary & Inner Peace"),
    LifeAreaSpec("Vitality", "Vitality", 6, setOf(6, 1, 8), "daily_rhythm", "Daily Rhythm & Stamina"),
)

private fun housePlainTheme(house: Int): String = when (house) {
    1 -> "Self, Presence & Direction"
    2 -> "Resources, Voice & Stability"
    3 -> "Courage, Craft & Siblings"
    4 -> "Home, Roots & Emotional Ground"
    5 -> "Creativity, Intellect & Joy"
    6 -> "Daily Rhythm, Service & Grit"
    7 -> "Partnerships & Mirror"
    8 -> "Depth, Transformation & Research"
    9 -> "Wisdom, Purpose & Mentors"
    10 -> "Career, Calling & Visibility"
    11 -> "Gains, Community & Aspirations"
    else -> "Rest, Solitude & Release"
}

private fun planetQuickMeaning(planet: PlanetId): String = when (planet) {
    PlanetId.SUN -> "Vitality, leadership, and core purpose"
    PlanetId.MOON -> "Emotional rhythm, intuition, and inner calm"
    PlanetId.MARS -> "Drive, execution energy, and courage"
    PlanetId.MERCURY -> "Analysis, communication, and adaptability"
    PlanetId.JUPITER -> "Wisdom, expansion, and protective grace"
    PlanetId.VENUS -> "Harmony, relationships, and creative taste"
    PlanetId.SATURN -> "Discipline, longevity, and earned mastery"
    PlanetId.RAHU -> "Unconventional ambition and forward pull"
    PlanetId.KETU -> "Detachment, intuition, and past mastery"
}

/**
 * Unified v2 Android Kundli Studio:
 * - Basic Mode: Calm 3-segment strip (`Chart · Timeline · Yogas`) + quiet `Pro ↗` chip,
 *   collapsing full-width Kundli header (smoothly docks into sticky 72dp mini-chart on scroll),
 *   onboarding-ordered Life Area chips, and plain-English guidance.
 * - Pro Mode: 6-module classical workspace (`Charts · Dashas · Strengths · Transits · Muhurta · Systems`)
 *   with peeking D1/D9/D10 chart pager + 4-column tap-to-expand Nirayana planet list.
 * - Unknown Birth Time Guardrail: Chandra Lagna default, Moon Chart badge, and rectification CTA.
 */
@Composable
fun ChartScreen(
    chart: ChartUiState,
    initialStyle: ChartStyle = ChartStyle.NORTH,
    initialTopic: String? = null,
    onInitialTopicConsumed: () -> Unit = {},
    resolveChartVariant: (VargaType, ChartReference) -> ChartUiState? = { _, _ -> null },
    onOpenSubject: (Subject, Rung) -> Unit,
    onOpenStrengthsPage: () -> Unit = {},
    onOpenToolsPage: () -> Unit = {},
    onAskAboutHouse: (Int) -> Unit = {},
    onReflectInJournal: () -> Unit = {},
    onJumpToTimeTab: () -> Unit = {},
    // v2 Unified Studio additions (defaulted so legacy callers stay source-compatible)
    isProMode: Boolean = false,
    onToggleProMode: (Boolean) -> Unit = {},
    onChangeChartStyle: (ChartStyle) -> Unit = {},
    isMoonOnlyMode: Boolean = false,
    activeGoals: List<String> = emptyList(),
    timeState: TimeTabState? = null,
    todaySky: TodaySkyState? = null,
    milestones: List<MilestoneUi> = emptyList(),
    toolsData: ToolsStudioData? = null,
    isCalendarLoading: Boolean = false,
    onChangeCalendarMonth: (Int, Int) -> Unit = { _, _ -> },
    onFetchVarshaphalYear: suspend (Int) -> VarshaphalViewData? = { null },
    onOpenTimeMachine: () -> Unit = {},
    onExportDossier: () -> Unit = {},
    onAskPrompt: (String) -> Unit = { onAskAboutHouse(1) },
    initialSubSection: String? = null,
    onInitialSubSectionConsumed: () -> Unit = {},
) {
    var style by remember(initialStyle) { mutableStateOf(initialStyle) }
    var reference by remember(isMoonOnlyMode) {
        mutableStateOf(if (isMoonOnlyMode) ChartReference.MOON else ChartReference.LAGNA)
    }
    var basicSegment by remember { mutableStateOf(BasicKundliSegment.CHART) }
    var proModule by remember { mutableStateOf(ProKundliModule.CHARTS) }
    var selectedHouse by remember { mutableIntStateOf(if (isMoonOnlyMode) 1 else chart.primaryGoalHouse.coerceIn(1, 12)) }
    var selectedTopic by remember { mutableStateOf<String?>(null) }
    var showAspectsOverlay by remember { mutableStateOf(false) }
    var quickTooltipPlanet by remember { mutableStateOf<ChartPlanetPlacement?>(null) }

    // Order Life Area chips dynamically by user's onboarding goals
    val orderedLifeAreas = remember(activeGoals) {
        val primaryGoal = activeGoals.firstOrNull()
        val overview = ALL_LIFE_AREAS.first()
        val rest = ALL_LIFE_AREAS.drop(1).sortedByDescending { if (it.goalKey == primaryGoal) 1 else 0 }
        listOf(overview) + rest
    }

    LaunchedEffect(initialTopic) {
        if (initialTopic != null) {
            basicSegment = BasicKundliSegment.CHART
            val mapped = when {
                initialTopic.equals("Money", ignoreCase = true) -> "Wealth"
                else -> initialTopic
            }
            selectedTopic = mapped
            selectedHouse = ALL_LIFE_AREAS.firstOrNull { it.id.equals(mapped, true) }?.primaryHouse ?: 1
            onInitialTopicConsumed()
        }
    }

    LaunchedEffect(initialSubSection, isProMode) {
        if (initialSubSection != null) {
            when (initialSubSection.lowercase()) {
                "timeline", "dashas" -> {
                    basicSegment = BasicKundliSegment.TIMELINE
                    proModule = ProKundliModule.DASHAS
                }
                "transits" -> {
                    basicSegment = BasicKundliSegment.TIMELINE
                    proModule = ProKundliModule.TRANSITS
                }
                "yogas", "strengths" -> {
                    basicSegment = BasicKundliSegment.YOGAS
                    proModule = ProKundliModule.STRENGTHS
                }
                "muhurta" -> proModule = ProKundliModule.MUHURTA
                "systems" -> proModule = ProKundliModule.SYSTEMS
            }
            onInitialSubSectionConsumed()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(KundliColors.BgInk),
    ) {
        // Unknown Birth Time Guardrail Banner
        if (isMoonOnlyMode) {
            Surface(
                color = KundliColors.Amber.copy(alpha = 0.12f),
                border = BorderStroke(1.dp, KundliColors.Amber.copy(alpha = 0.42f)),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 6.dp)
                    .clickable(onClick = onOpenTimeMachine),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        modifier = Modifier.weight(1f),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(Icons.Rounded.Info, contentDescription = null, tint = KundliColors.Amber, modifier = Modifier.size(16.dp))
                        Text(
                            text = "Moon Chart · Birth time unknown",
                            style = MaterialTheme.typography.labelMedium,
                            color = KundliColors.Amber,
                        )
                    }
                    Text(
                        text = "Rectify ›",
                        style = MaterialTheme.typography.labelMedium,
                        color = KundliColors.Gold,
                    )
                }
            }
        }

        if (!isProMode) {
            // BASIC MODE: 3-Segment Bar (`Chart · Timeline · Yogas`) + Quiet `Pro ↗` Chip
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(
                    color = KundliColors.Surface,
                    border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.weight(1f),
                ) {
                    Row(modifier = Modifier.padding(3.dp)) {
                        BasicKundliSegment.entries.forEach { seg ->
                            val active = basicSegment == seg
                            Surface(
                                color = if (active) KundliColors.SurfaceAlt else Color.Transparent,
                                border = if (active) BorderStroke(1.dp, KundliColors.GoldHairline) else null,
                                shape = RoundedCornerShape(9.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .clickable { basicSegment = seg },
                            ) {
                                Box(
                                    modifier = Modifier.padding(vertical = 8.dp),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(
                                        text = seg.label,
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (active) KundliColors.Gold else KundliColors.TextMuted,
                                        maxLines = 1,
                                    )
                                }
                            }
                        }
                    }
                }
                Surface(
                    color = KundliColors.Surface,
                    border = BorderStroke(1.dp, KundliColors.GoldHairline),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.clickable { onToggleProMode(true) },
                ) {
                    Text(
                        text = "Pro ↗",
                        style = MonoCitationStyle.copy(fontWeight = FontWeight.SemiBold),
                        color = KundliColors.Gold,
                        modifier = Modifier.padding(horizontal = 11.dp, vertical = 10.dp),
                    )
                }
            }

            when (basicSegment) {
                BasicKundliSegment.CHART -> BasicChartExplorer(
                    chart = if (reference == ChartReference.MOON) {
                        resolveChartVariant(VargaType.D1, ChartReference.MOON) ?: chart
                    } else {
                        chart
                    },
                    style = style,
                    onToggleStyle = {
                        val next = if (style == ChartStyle.NORTH) ChartStyle.SOUTH else ChartStyle.NORTH
                        style = next
                        onChangeChartStyle(next)
                    },
                    selectedHouse = selectedHouse,
                    onSelectHouse = { selectedHouse = it },
                    selectedTopic = selectedTopic,
                    orderedLifeAreas = orderedLifeAreas,
                    onSelectLifeArea = { area ->
                        selectedTopic = if (area.id == "Overview") null else area.id
                        selectedHouse = area.primaryHouse
                    },
                    showAspectsOverlay = showAspectsOverlay,
                    onToggleAspects = { showAspectsOverlay = !showAspectsOverlay },
                    quickTooltipPlanet = quickTooltipPlanet,
                    onLongPressPlanet = { quickTooltipPlanet = it },
                    onDismissTooltip = { quickTooltipPlanet = null },
                    onOpenSubject = onOpenSubject,
                    onAskAboutArea = { areaLabel, houseNum ->
                        onAskPrompt("Explain my $areaLabel (House $houseNum) in plain English and what strengthens it.")
                    },
                )

                BasicKundliSegment.TIMELINE -> BasicTimelineView(
                    timeState = timeState,
                    onOpenPeriod = { onOpenSubject(Subject.Period("current"), Rung.Explain) },
                    onOpenTimeMachine = onOpenTimeMachine,
                    onAskTimeline = {
                        onAskPrompt("What is the main focus of my current life chapter and upcoming shift?")
                    },
                )

                BasicKundliSegment.YOGAS -> BasicYogasView(
                    chart = chart,
                    onAskYogas = {
                        onAskPrompt("Which active yogas and strengths in my chart matter most right now?")
                    },
                )
            }
        } else {
            // PRO MODE: 6-Module Classical Workspace (`Charts · Dashas · Strengths · Transits · Muhurta · Systems`)
            LazyRow(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
                contentPadding = PaddingValues(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(ProKundliModule.entries) { mod ->
                    val active = proModule == mod
                    Surface(
                        color = if (active) KundliColors.Gold.copy(alpha = 0.14f) else KundliColors.Surface,
                        border = BorderStroke(1.dp, if (active) KundliColors.Gold else KundliColors.SubtleDivider),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.clickable { proModule = mod },
                    ) {
                        Text(
                            text = mod.label,
                            style = MaterialTheme.typography.labelMedium,
                            color = if (active) KundliColors.Gold else KundliColors.TextMuted,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                        )
                    }
                }
            }
            HorizontalDivider(color = KundliColors.SubtleDivider)

            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                when (proModule) {
                    ProKundliModule.CHARTS -> ProChartsWorkbench(
                        baseChart = chart,
                        style = style,
                        onToggleStyle = {
                            val next = if (style == ChartStyle.NORTH) ChartStyle.SOUTH else ChartStyle.NORTH
                            style = next
                            onChangeChartStyle(next)
                        },
                        reference = reference,
                        onChangeReference = { if (!isMoonOnlyMode) reference = it },
                        isMoonOnlyMode = isMoonOnlyMode,
                        selectedHouse = selectedHouse,
                        onSelectHouse = { selectedHouse = it },
                        showAspectsOverlay = showAspectsOverlay,
                        onToggleAspects = { showAspectsOverlay = !showAspectsOverlay },
                        resolveChartVariant = resolveChartVariant,
                        onOpenSubject = onOpenSubject,
                        onAskPlanet = { pl ->
                            onAskPrompt("Analyze ${pl.id.displayName} in ${pl.signName} (House ${pl.house}, ${pl.degreeFormatted}, ${pl.dignity}) in my chart.")
                        },
                    )

                    ProKundliModule.DASHAS -> if (timeState != null) {
                        ChaptersSubPage(
                            state = timeState,
                            milestones = milestones,
                            onOpenPeriodSubject = onOpenSubject,
                            onOpenTimeMachinePage = onOpenTimeMachine,
                            onJumpToTab = { proModule = ProKundliModule.TRANSITS },
                        )
                    }

                    ProKundliModule.STRENGTHS -> ProStrengthsWorkbench(chart = chart)

                    ProKundliModule.TRANSITS -> if (timeState != null) {
                        TransitsSubPage(state = timeState)
                    }

                    ProKundliModule.MUHURTA -> ProMuhurtaWorkbench(
                        timeState = timeState,
                        todaySky = todaySky,
                        isCalendarLoading = isCalendarLoading,
                        onChangeCalendarMonth = onChangeCalendarMonth,
                        onAddDateNote = { onReflectInJournal() },
                    )

                    ProKundliModule.SYSTEMS -> {
                        if (isMoonOnlyMode) {
                            UnknownTimeGateCard(
                                title = "Lagna-Dependent Classical Systems",
                                message = "KP Cuspal Sub-Lords, Sripati Bhava Chalit, and Tajika Muntha require an accurate birth time. Use Time-Machine rectification or update your birth time in Settings.",
                                onAction = onOpenTimeMachine,
                            )
                        } else if (toolsData != null) {
                            ToolsStudioPage(
                                data = toolsData,
                                houses = chart.houses,
                                onFetchVarshaphalYear = onFetchVarshaphalYear,
                                onExportDossier = onExportDossier,
                                onBack = {},
                                embedded = true,
                            )
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun BasicChartExplorer(
    chart: ChartUiState,
    style: ChartStyle,
    onToggleStyle: () -> Unit,
    selectedHouse: Int,
    onSelectHouse: (Int) -> Unit,
    selectedTopic: String?,
    orderedLifeAreas: List<LifeAreaSpec>,
    onSelectLifeArea: (LifeAreaSpec) -> Unit,
    showAspectsOverlay: Boolean,
    onToggleAspects: () -> Unit,
    quickTooltipPlanet: ChartPlanetPlacement?,
    onLongPressPlanet: (ChartPlanetPlacement) -> Unit,
    onDismissTooltip: () -> Unit,
    onOpenSubject: (Subject, Rung) -> Unit,
    onAskAboutArea: (String, Int) -> Unit,
) {
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()
    var expandRulerWhy by remember(selectedHouse) { mutableStateOf(false) }

    // Smooth scroll-triggered sticky mini-chart header (solves BottomSheetScaffold cramping on 360dp screens!)
    val showStickyMiniChart by remember {
        derivedStateOf { listState.firstVisibleItemIndex >= 2 }
    }

    val activeArea = orderedLifeAreas.firstOrNull { it.id == selectedTopic }
        ?: orderedLifeAreas.firstOrNull { it.primaryHouse == selectedHouse }
    val highlightedHouses = activeArea?.relatedHouses ?: emptySet()
    val houseData = chart.houses.firstOrNull { it.number == selectedHouse } ?: chart.houses.firstOrNull()
    val allPlanets = remember(chart) { chart.allPlanets() }

    Box(modifier = Modifier.fillMaxSize()) {
        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // Item 0: Onboarding-sorted Life Area Chip Rail
            item(key = "life_areas") {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(orderedLifeAreas, key = { it.id }) { area ->
                        val active = (area.id == "Overview" && selectedTopic == null && selectedHouse == 1) ||
                            selectedTopic == area.id
                        Surface(
                            color = if (active) KundliColors.Gold.copy(alpha = 0.14f) else KundliColors.Surface,
                            border = BorderStroke(1.dp, if (active) KundliColors.Gold else KundliColors.SubtleDivider),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.clickable { onSelectLifeArea(area) },
                        ) {
                            Text(
                                text = area.label,
                                style = MaterialTheme.typography.labelMedium,
                                color = if (active) KundliColors.Gold else KundliColors.TextMuted,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                            )
                        }
                    }
                }
            }

            // Item 1: Full-width Square Kundli Canvas Well + Compact Meta Controls
            item(key = "full_kundli_canvas") {
                Surface(
                    color = KundliColors.Surface,
                    border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                    shape = RoundedCornerShape(20.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = "${chart.ascendantSign} ↑  ·  ${chart.moonSign} ☽",
                                style = MonoCitationStyle,
                                color = KundliColors.TextMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                SmallPillChip(
                                    label = if (style == ChartStyle.NORTH) "North" else "South",
                                    active = false,
                                    onClick = onToggleStyle,
                                )
                                SmallPillChip(
                                    label = "Drishti",
                                    active = showAspectsOverlay,
                                    accent = KundliColors.Periwinkle,
                                    onClick = onToggleAspects,
                                )
                            }
                        }

                        KundliChartCanvas(
                            chart = chart,
                            style = style,
                            selectedHouse = selectedHouse,
                            highlightedHouses = highlightedHouses,
                            showAspectsForSelectedHouse = showAspectsOverlay,
                            onSelectHouse = onSelectHouse,
                            onLongPressHouse = { hNum ->
                                chart.houses.firstOrNull { it.number == hNum }?.planets?.firstOrNull()?.let(onLongPressPlanet)
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 4.dp),
                        )

                        Text(
                            text = "Tap any house to decode · Long-press for Drishti rays",
                            style = MaterialTheme.typography.labelSmall,
                            color = KundliColors.TextDim,
                        )
                    }
                }
            }

            // Item 2: Plain-English House Narrative & Strength Card
            if (houseData != null) {
                item(key = "house_narrative_${houseData.number}") {
                    val savRatio = (houseData.savBindus / 38f).coerceIn(0.18f, 1f)
                    val strengthLabel = when {
                        houseData.savBindus >= 32 -> "Strong Reserve"
                        houseData.savBindus >= 26 -> "Steady Foundation"
                        else -> "Growth Through Intention"
                    }
                    val strengthColor = when {
                        houseData.savBindus >= 32 -> KundliColors.Teal
                        houseData.savBindus >= 26 -> KundliColors.Gold
                        else -> KundliColors.Periwinkle
                    }
                    val areaTitle = activeArea?.label ?: "House ${houseData.number}"

                    Surface(
                        color = KundliColors.Surface,
                        border = BorderStroke(1.dp, KundliColors.GoldHairline),
                        shape = RoundedCornerShape(20.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(
                            modifier = Modifier.padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(14.dp),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.Top,
                            ) {
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Text(
                                        text = "HOUSE ${houseData.number} · ${houseData.signName.uppercase()}",
                                        style = MonoCitationStyle,
                                        color = KundliColors.Gold,
                                    )
                                    Text(
                                        text = housePlainTheme(houseData.number),
                                        style = MaterialTheme.typography.headlineSmall,
                                        color = KundliColors.TextMain,
                                    )
                                }
                                Surface(
                                    color = strengthColor.copy(alpha = 0.14f),
                                    border = BorderStroke(1.dp, strengthColor.copy(alpha = 0.38f)),
                                    shape = RoundedCornerShape(999.dp),
                                ) {
                                    Text(
                                        text = strengthLabel,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = strengthColor,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                    )
                                }
                            }

                            // Intuitive Visual Strength Bar (no raw Virupas in Basic mode)
                            LinearProgressIndicator(
                                progress = { savRatio },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(5.dp)
                                    .clip(RoundedCornerShape(4.dp)),
                                color = strengthColor,
                                trackColor = KundliColors.SurfaceRecessed,
                            )

                            Text(
                                text = houseData.summaryLine.ifBlank {
                                    "${houseData.lord.displayName} guides this area of your chart from House ${houseData.lordHouse}."
                                },
                                style = MaterialTheme.typography.bodyMedium,
                                color = KundliColors.TextMain.copy(alpha = 0.92f),
                            )

                            // Planets residing in this house (Tap for reading, Long-press for quick meaning)
                            if (houseData.planets.isNotEmpty()) {
                                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text("PLANETS HERE", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
                                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        items(houseData.planets, key = { it.id.name }) { pl ->
                                            Surface(
                                                color = KundliColors.SurfaceAlt,
                                                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                                                shape = RoundedCornerShape(12.dp),
                                                modifier = Modifier.combinedClickable(
                                                    onClick = { onOpenSubject(Subject.Planet(pl.id), Rung.Explain) },
                                                    onLongClick = { onLongPressPlanet(pl) },
                                                ),
                                            ) {
                                                Row(
                                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                ) {
                                                    Text(pl.id.displayName, style = MaterialTheme.typography.labelLarge, color = KundliColors.TextMain)
                                                    if (pl.vargottama) {
                                                        Text("★", style = MaterialTheme.typography.labelSmall, color = KundliColors.Teal)
                                                    }
                                                    Text(pl.dignity, style = MaterialTheme.typography.labelSmall, color = KundliColors.Gold)
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            // Expandable House Ruler "Why?" Panel
                            Surface(
                                color = KundliColors.SurfaceRecessed,
                                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { expandRulerWhy = !expandRulerWhy },
                            ) {
                                Column(modifier = Modifier.padding(13.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = "Guided by ${houseData.lord.displayName} in House ${houseData.lordHouse}",
                                            style = MaterialTheme.typography.labelLarge,
                                            color = KundliColors.Periwinkle,
                                        )
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text("Why?", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
                                            Icon(
                                                imageVector = if (expandRulerWhy) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                                                contentDescription = null,
                                                tint = KundliColors.TextMuted,
                                                modifier = Modifier.size(16.dp),
                                            )
                                        }
                                    }
                                    AnimatedVisibility(visible = expandRulerWhy) {
                                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Text(
                                                text = "${houseData.lord.displayName} governs ${houseData.signName}. Because it sits in House ${houseData.lordHouse} (${housePlainTheme(houseData.lordHouse).lowercase()}), your ${housePlainTheme(houseData.number).lowercase()} naturally unfolds through that channel.",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = KundliColors.TextMuted,
                                            )
                                            houseData.findings.take(2).forEach { f ->
                                                Text(
                                                    text = "• ${f.plainMeaning}",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = KundliColors.TextMain.copy(alpha = 0.86f),
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            // Thumb-anchored Ask AI CTA
                            Button(
                                onClick = { onAskAboutArea(areaTitle, houseData.number) },
                                shape = RoundedCornerShape(14.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = KundliColors.Gold,
                                    contentColor = KundliColors.OrbInk,
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp),
                            ) {
                                Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(8.dp))
                                Text("Ask AI about $areaTitle →", style = MaterialTheme.typography.labelLarge)
                            }
                        }
                    }
                }
            }

            // Item 3: Core Planets Strip (long-press any planet for 1-line meaning!)
            if (allPlanets.isNotEmpty()) {
                item(key = "core_planets_strip") {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("KEY PLANETS · HOLD FOR QUICK MEANING", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            items(allPlanets, key = { it.id.name }) { pl ->
                                Surface(
                                    color = KundliColors.Surface,
                                    border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier
                                        .width(136.dp)
                                        .combinedClickable(
                                            onClick = { onOpenSubject(Subject.Planet(pl.id), Rung.Explain) },
                                            onLongClick = { onLongPressPlanet(pl) },
                                        ),
                                ) {
                                    Column(
                                        modifier = Modifier.padding(12.dp),
                                        verticalArrangement = Arrangement.spacedBy(4.dp),
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            Text(pl.id.displayName, style = MaterialTheme.typography.titleSmall, color = KundliColors.TextMain)
                                            Text("H${pl.house}", style = MonoCitationStyle, color = KundliColors.Gold)
                                        }
                                        Text(pl.signName, style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted)
                                        Text(
                                            text = pl.dignity,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = if (pl.vargottama) KundliColors.Teal else KundliColors.Periwinkle,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Smooth Sticky Collapsing Mini-Kundli Header Bar when scrolled down
        AnimatedVisibility(
            visible = showStickyMiniChart,
            enter = expandVertically(),
            exit = shrinkVertically(),
            modifier = Modifier.align(Alignment.TopCenter),
        ) {
            Surface(
                color = KundliColors.DockObsidian,
                border = BorderStroke(1.dp, KundliColors.GoldHairline),
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { scope.launch { listState.animateScrollToItem(0) } },
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    KundliChartCanvas(
                        chart = chart,
                        style = style,
                        selectedHouse = selectedHouse,
                        highlightedHouses = highlightedHouses,
                        onSelectHouse = {},
                        compact = true,
                        modifier = Modifier.size(52.dp),
                    )
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "House $selectedHouse · ${houseData?.signName.orEmpty()}",
                            style = MaterialTheme.typography.titleSmall,
                            color = KundliColors.TextMain,
                        )
                        Text(
                            text = housePlainTheme(selectedHouse),
                            style = MaterialTheme.typography.labelSmall,
                            color = KundliColors.TextMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    Text("Expand ▴", style = MaterialTheme.typography.labelSmall, color = KundliColors.Gold)
                }
            }
        }

        // Long-press Planet Quick Meaning Floating Pill
        if (quickTooltipPlanet != null) {
            Surface(
                color = KundliColors.SurfaceAlt,
                border = BorderStroke(1.dp, KundliColors.Gold),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(16.dp)
                    .fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "${quickTooltipPlanet.id.displayName} in ${quickTooltipPlanet.signName} · House ${quickTooltipPlanet.house}",
                            style = MaterialTheme.typography.titleSmall,
                            color = KundliColors.Gold,
                        )
                        Text(
                            text = planetQuickMeaning(quickTooltipPlanet.id),
                            style = MaterialTheme.typography.bodySmall,
                            color = KundliColors.TextMain,
                        )
                    }
                    Surface(
                        color = KundliColors.Gold,
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.clickable {
                            val pl = quickTooltipPlanet
                            onDismissTooltip()
                            onAskAboutArea(pl.id.displayName, pl.house)
                        },
                    ) {
                        Text(
                            text = "Ask AI",
                            style = MaterialTheme.typography.labelSmall,
                            color = KundliColors.OrbInk,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        )
                    }
                    Text(
                        text = "×",
                        style = MaterialTheme.typography.titleMedium,
                        color = KundliColors.TextMuted,
                        modifier = Modifier.clickable(onClick = onDismissTooltip),
                    )
                }
            }
        }
    }
}

@Composable
private fun BasicTimelineView(
    timeState: TimeTabState?,
    onOpenPeriod: () -> Unit,
    onOpenTimeMachine: () -> Unit,
    onAskTimeline: () -> Unit,
) {
    val active = timeState?.activeDashas?.get(DashaSystem.VIMSHOTTARI)
        ?: timeState?.activeDashas?.values?.firstOrNull()
    val slowMovers = remember(timeState) {
        timeState?.skyMovers.orEmpty().filter {
            it.planet == PlanetId.SATURN || it.planet == PlanetId.JUPITER || it.planet == PlanetId.RAHU
        }.take(3)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 8.dp)
            .padding(bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        if (active != null) {
            Surface(
                color = KundliColors.Surface,
                border = BorderStroke(1.dp, KundliColors.GoldHairline),
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onOpenPeriod),
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("● NOW · LIFE CHAPTER", style = MonoCitationStyle, color = KundliColors.Gold)
                        Text(active.mahadashaRange, style = MonoCitationStyle, color = KundliColors.TextMuted)
                    }
                    Text(
                        text = "${active.mahadashaLord} Chapter · ${active.antardashaLord} Sub-Season",
                        style = MaterialTheme.typography.headlineSmall,
                        color = KundliColors.TextMain,
                    )
                    Text(
                        text = active.plainMeaning,
                        style = MaterialTheme.typography.bodyMedium,
                        color = KundliColors.TextMain.copy(alpha = 0.88f),
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Major cycle (${active.mahadashaLord})", style = MaterialTheme.typography.labelSmall, color = KundliColors.Gold)
                            Text("${(active.mahadashaProgress * 100).toInt()}%", style = MonoCitationStyle, color = KundliColors.Gold)
                        }
                        LinearProgressIndicator(
                            progress = { active.mahadashaProgress.coerceIn(0.05f, 1f) },
                            modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(4.dp)),
                            color = KundliColors.Gold,
                            trackColor = KundliColors.SurfaceRecessed,
                        )
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Current sub-season (${active.antardashaLord})", style = MaterialTheme.typography.labelSmall, color = KundliColors.Teal)
                            Text(active.antardashaRange, style = MonoCitationStyle, color = KundliColors.Teal)
                        }
                        LinearProgressIndicator(
                            progress = { active.antardashaProgress.coerceIn(0.05f, 1f) },
                            modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(4.dp)),
                            color = KundliColors.Teal,
                            trackColor = KundliColors.SurfaceRecessed,
                        )
                    }
                    Button(
                        onClick = onAskTimeline,
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
                        modifier = Modifier.fillMaxWidth().height(46.dp),
                    ) {
                        Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Ask AI about this chapter →", style = MaterialTheme.typography.labelLarge)
                    }
                }
            }
        }

        // Next Shift Card
        if (timeState != null) {
            Surface(
                color = KundliColors.Surface,
                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                shape = RoundedCornerShape(18.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("NEXT MAJOR SHIFT · ${timeState.nextShift.shiftDate.uppercase()}", style = MonoCitationStyle, color = KundliColors.Periwinkle)
                    Text("Winds down: ${timeState.nextShift.windsDown}", style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted)
                    Text("Wakes up: ${timeState.nextShift.wakesUp}", style = MaterialTheme.typography.bodySmall, color = KundliColors.Teal)
                    Text("Focus: ${timeState.nextShift.houseFocusShift}", style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMain)
                }
            }
        }

        // Slow Planets Shaping This Year
        if (slowMovers.isNotEmpty()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("SLOW PLANETS SHAPING THIS YEAR", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
                slowMovers.forEach { mover ->
                    Surface(
                        color = KundliColors.Surface,
                        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.Top,
                        ) {
                            Surface(
                                color = KundliColors.SurfaceRecessed,
                                border = BorderStroke(1.dp, KundliColors.GoldHairline),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.size(40.dp),
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Text("H${mover.houseFromLagna}", style = MonoCitationStyle, color = KundliColors.Gold)
                                }
                            }
                            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text(
                                    text = "${mover.planet.displayName} in ${mover.signName}",
                                    style = MaterialTheme.typography.titleSmall,
                                    color = KundliColors.TextMain,
                                )
                                Text(
                                    text = mover.plainMeaning,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = KundliColors.TextMuted,
                                )
                            }
                        }
                    }
                }
            }
        }

        // Time-Machine Validator CTA
        Surface(
            color = KundliColors.Surface,
            border = BorderStroke(1.dp, KundliColors.GoldHairline),
            shape = RoundedCornerShape(18.dp),
            modifier = Modifier
                .fillMaxWidth()
                .clickable(onClick = onOpenTimeMachine),
        ) {
            Row(
                modifier = Modifier.padding(16.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Rounded.History, contentDescription = null, tint = KundliColors.Gold, modifier = Modifier.size(22.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text("Decode any past or future year", style = MaterialTheme.typography.titleSmall, color = KundliColors.TextMain)
                    Text("Verify life milestones against your 1950–2060 timeline", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
                }
                Text("›", style = MaterialTheme.typography.titleLarge, color = KundliColors.Gold)
            }
        }
    }
}

@Composable
private fun BasicYogasView(
    chart: ChartUiState,
    onAskYogas: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 8.dp)
            .padding(bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text("ACTIVE STRENGTHS & YOGAS (${chart.activeYogas.size})", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)

        if (chart.activeYogas.isEmpty()) {
            Surface(
                color = KundliColors.Surface,
                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = "Your chart energy distributes steadily across life areas rather than pooling into a single classical yoga. Switch to Pro → Strengths to inspect Shadbala and Ashtakvarga reserves.",
                    style = MaterialTheme.typography.bodySmall,
                    color = KundliColors.TextMuted,
                    modifier = Modifier.padding(16.dp),
                )
            }
        } else {
            chart.activeYogas.forEach { y ->
                Surface(
                    color = KundliColors.Surface,
                    border = BorderStroke(1.dp, KundliColors.GoldHairline),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(y.name, style = MaterialTheme.typography.titleMedium, color = KundliColors.TextMain, modifier = Modifier.weight(1f))
                            if (y.category.isNotBlank()) {
                                Text(y.category, style = MonoCitationStyle, color = KundliColors.Gold)
                            }
                        }
                        if (y.planets.isNotBlank()) {
                            Text(y.planets, style = MaterialTheme.typography.labelSmall, color = KundliColors.Periwinkle)
                        }
                        Text(y.meaning, style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted)
                    }
                }
            }
        }

        if (chart.doshaAudits.isNotEmpty()) {
            Spacer(Modifier.height(4.dp))
            Text("PROTECTIVE AUDIT (DOSHA BHANGA)", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
            chart.doshaAudits.forEach { item ->
                val accent = if (item.bhangaCancelled) KundliColors.Teal else KundliColors.Gold
                Surface(
                    color = KundliColors.Surface,
                    border = BorderStroke(1.dp, accent.copy(alpha = 0.3f)),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(modifier = Modifier.padding(15.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Icon(
                                    imageVector = if (item.bhangaCancelled) Icons.Rounded.VerifiedUser else Icons.Rounded.Shield,
                                    contentDescription = null,
                                    tint = accent,
                                    modifier = Modifier.size(18.dp),
                                )
                                Text(item.name, style = MaterialTheme.typography.titleSmall, color = KundliColors.TextMain)
                            }
                            Text(item.status, style = MaterialTheme.typography.labelSmall, color = accent)
                        }
                        Text(item.explanation, style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted)
                    }
                }
            }
        }

        Button(
            onClick = onAskYogas,
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
            modifier = Modifier.fillMaxWidth().height(48.dp),
        ) {
            Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(8.dp))
            Text("Ask AI how these yogas activate →", style = MaterialTheme.typography.labelLarge)
        }
    }
}

/**
 * Pro Module 1 — Charts:
 * Peeking HorizontalPager (D1 ↔ D9 ↔ D10 ↔ D2 ↔ D4 + D1–D60 picker) above a
 * 4-Column Tap-to-Expand Nirayana Planet List (zero horizontal scroll!).
 */
@Composable
private fun ProChartsWorkbench(
    baseChart: ChartUiState,
    style: ChartStyle,
    onToggleStyle: () -> Unit,
    reference: ChartReference,
    onChangeReference: (ChartReference) -> Unit,
    isMoonOnlyMode: Boolean,
    selectedHouse: Int,
    onSelectHouse: (Int) -> Unit,
    showAspectsOverlay: Boolean,
    onToggleAspects: () -> Unit,
    resolveChartVariant: (VargaType, ChartReference) -> ChartUiState?,
    onOpenSubject: (Subject, Rung) -> Unit,
    onAskPlanet: (ChartPlanetPlacement) -> Unit,
) {
    val availableCarouselVargas = if (isMoonOnlyMode) listOf(VargaType.D1) else PRO_CAROUSEL_VARGAS
    val pagerState = rememberPagerState(pageCount = { availableCarouselVargas.size })
    val scope = rememberCoroutineScope()
    var customVargaOverride by remember { mutableStateOf<VargaType?>(null) }
    var showAllVargasMenu by remember { mutableStateOf(false) }
    var expandedPlanetId by remember { mutableStateOf<PlanetId?>(null) }

    val activeVarga = customVargaOverride ?: availableCarouselVargas.getOrElse(pagerState.currentPage) { VargaType.D1 }
    val activeChart = remember(baseChart, activeVarga, reference) {
        if (activeVarga == VargaType.D1 && reference == ChartReference.LAGNA) baseChart
        else resolveChartVariant(activeVarga, reference) ?: baseChart
    }
    val allPlanets = remember(activeChart) { activeChart.allPlanets() }
    val shadbalaByPlanet = remember(baseChart) { baseChart.shadbalaBars.associateBy { it.planet } }
    val savByHouse = remember(activeChart) { activeChart.houses.associate { it.number to it.savBindus } }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(top = 10.dp, bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Control Rail: Lagna/Moon | North/South | Drishti | D1–D60 picker
        item(key = "pro_chart_controls") {
            LazyRow(
                contentPadding = PaddingValues(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (!isMoonOnlyMode) {
                    item {
                        SmallPillChip(
                            label = "Lagna",
                            active = reference == ChartReference.LAGNA,
                            accent = KundliColors.Teal,
                            onClick = { onChangeReference(ChartReference.LAGNA) },
                        )
                    }
                }
                item {
                    SmallPillChip(
                        label = "Chandra",
                        active = reference == ChartReference.MOON,
                        accent = KundliColors.Teal,
                        onClick = { onChangeReference(ChartReference.MOON) },
                    )
                }
                item {
                    SmallPillChip(
                        label = if (style == ChartStyle.NORTH) "North Indian" else "South Indian",
                        active = false,
                        onClick = onToggleStyle,
                    )
                }
                item {
                    SmallPillChip(
                        label = "Drishti",
                        active = showAspectsOverlay,
                        accent = KundliColors.Periwinkle,
                        onClick = onToggleAspects,
                    )
                }
                if (!isMoonOnlyMode) {
                    item {
                        Box {
                            SmallPillChip(
                                label = if (customVargaOverride != null) "${customVargaOverride!!.label} ▾" else "D1–D60 ▾",
                                active = customVargaOverride != null,
                                accent = KundliColors.Gold,
                                onClick = { showAllVargasMenu = true },
                            )
                            DropdownMenu(
                                expanded = showAllVargasMenu,
                                onDismissRequest = { showAllVargasMenu = false },
                                containerColor = KundliColors.Surface,
                            ) {
                                VargaType.entries.forEach { v ->
                                    DropdownMenuItem(
                                        text = {
                                            Text(
                                                text = "${v.label} · ${v.domain}",
                                                color = if (activeVarga == v) KundliColors.Gold else KundliColors.TextMain,
                                            )
                                        },
                                        onClick = {
                                            showAllVargasMenu = false
                                            val carouselIdx = availableCarouselVargas.indexOf(v)
                                            if (carouselIdx >= 0) {
                                                customVargaOverride = null
                                                scope.launch { pagerState.animateScrollToPage(carouselIdx) }
                                            } else {
                                                customVargaOverride = v
                                            }
                                        },
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // Peeking HorizontalPager Carousel (D1 centered + D9 peeking on right edge!)
        item(key = "peeking_chart_carousel") {
            if (customVargaOverride != null) {
                Box(modifier = Modifier.padding(horizontal = 16.dp)) {
                    ProVargaChartCard(
                        varga = customVargaOverride!!,
                        chart = activeChart,
                        style = style,
                        selectedHouse = selectedHouse,
                        showAspects = showAspectsOverlay,
                        onSelectHouse = onSelectHouse,
                    )
                }
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    HorizontalPager(
                        state = pagerState,
                        contentPadding = PaddingValues(start = 16.dp, end = if (availableCarouselVargas.size > 1) 42.dp else 16.dp),
                        pageSpacing = 12.dp,
                    ) { page ->
                        val varga = availableCarouselVargas[page]
                        val vChart = remember(baseChart, varga, reference) {
                            if (varga == VargaType.D1 && reference == ChartReference.LAGNA) baseChart
                            else resolveChartVariant(varga, reference) ?: baseChart
                        }
                        ProVargaChartCard(
                            varga = varga,
                            chart = vChart,
                            style = style,
                            selectedHouse = selectedHouse,
                            showAspects = showAspectsOverlay,
                            onSelectHouse = onSelectHouse,
                        )
                    }
                    // Carousel Indicator Pills
                    if (availableCarouselVargas.size > 1) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            availableCarouselVargas.forEachIndexed { idx, v ->
                                val isCur = pagerState.currentPage == idx
                                Surface(
                                    color = if (isCur) KundliColors.Gold.copy(alpha = 0.16f) else Color.Transparent,
                                    shape = RoundedCornerShape(999.dp),
                                    modifier = Modifier
                                        .clickable { scope.launch { pagerState.animateScrollToPage(idx) } }
                                        .padding(horizontal = 2.dp),
                                ) {
                                    Text(
                                        text = v.label,
                                        style = MonoCitationStyle,
                                        color = if (isCur) KundliColors.Gold else KundliColors.TextDim,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // 4-Column Tap-to-Expand Nirayana Ephemeris List (Zero Horizontal Table Scroll!)
        item(key = "nirayana_header") {
            Column(
                modifier = Modifier.padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("NIRAYANA GRAHAS (${activeVarga.label})", style = MaterialTheme.typography.labelSmall, color = KundliColors.Gold)
                    Text("Tap row to inspect", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextDim)
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 4.dp),
                ) {
                    Text("GRAHA", style = MonoCitationStyle, color = KundliColors.TextDim, modifier = Modifier.weight(0.24f))
                    Text("SIGN · DMS", style = MonoCitationStyle, color = KundliColors.TextDim, modifier = Modifier.weight(0.32f))
                    Text("H · DIG", style = MonoCitationStyle, color = KundliColors.TextDim, modifier = Modifier.weight(0.24f))
                    Text("SHAD/SAV", style = MonoCitationStyle, color = KundliColors.TextDim, modifier = Modifier.weight(0.20f))
                }
            }
        }

        items(allPlanets, key = { it.id.name }) { pl ->
            val expanded = expandedPlanetId == pl.id
            val shadbala = shadbalaByPlanet[pl.id]
            val houseSav = savByHouse[pl.house] ?: 28
            Surface(
                color = if (expanded) KundliColors.SurfaceAlt else KundliColors.Surface,
                border = BorderStroke(1.dp, if (expanded) KundliColors.GoldHairline else KundliColors.SubtleDivider),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .clickable { expandedPlanetId = if (expanded) null else pl.id },
            ) {
                Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 11.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(0.24f)) {
                            Text(
                                text = pl.id.displayName + if (pl.vargottama) " ★" else "",
                                style = MaterialTheme.typography.titleSmall,
                                color = if (pl.house == selectedHouse) KundliColors.Gold else KundliColors.TextMain,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(pl.shortGlyph, style = MonoCitationStyle, color = KundliColors.TextDim)
                        }
                        Column(modifier = Modifier.weight(0.32f)) {
                            Text(pl.signName.take(3).uppercase() + " " + pl.degreeFormatted, style = TelemetryNumberStyle, color = KundliColors.TextMain, maxLines = 1)
                            Text(pl.id.sanskritName, style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted, maxLines = 1)
                        }
                        Column(modifier = Modifier.weight(0.24f)) {
                            Text("H${pl.house}", style = TelemetryNumberStyle, color = KundliColors.Gold)
                            Text(
                                text = pl.dignity,
                                style = MaterialTheme.typography.labelSmall,
                                color = if (pl.dignity.contains("Exalt", true) || pl.dignity.contains("Own", true)) KundliColors.Teal else KundliColors.Periwinkle,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Column(modifier = Modifier.weight(0.20f), horizontalAlignment = Alignment.End) {
                            Text(
                                text = shadbala?.let { String.format(Locale.US, "%.2fx", it.ratio) } ?: "—",
                                style = TelemetryNumberStyle,
                                color = if ((shadbala?.ratio ?: 0f) >= 1.0f) KundliColors.Teal else KundliColors.TextMuted,
                            )
                            Text("SAV $houseSav", style = MonoCitationStyle, color = KundliColors.TextDim)
                        }
                    }

                    AnimatedVisibility(visible = expanded) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            HorizontalDivider(color = KundliColors.SubtleDivider)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(
                                    text = buildString {
                                        if (pl.vargottama) append("Vargottama ★ · ")
                                        shadbala?.rupas?.let { append("${String.format(Locale.US, "%.1f", it)} Rupas · ") }
                                        append(shadbala?.baladi?.ifBlank { planetQuickMeaning(pl.id) } ?: planetQuickMeaning(pl.id))
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = KundliColors.TextMuted,
                                )
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                SmallPillChip(
                                    label = "Trace Pattern →",
                                    active = true,
                                    accent = KundliColors.Periwinkle,
                                    onClick = { onOpenSubject(Subject.Planet(pl.id), Rung.Evidence) },
                                )
                                SmallPillChip(
                                    label = "Ask AI →",
                                    active = true,
                                    accent = KundliColors.Gold,
                                    onClick = { onAskPlanet(pl) },
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ProVargaChartCard(
    varga: VargaType,
    chart: ChartUiState,
    style: ChartStyle,
    selectedHouse: Int,
    showAspects: Boolean,
    onSelectHouse: (Int) -> Unit,
) {
    Surface(
        color = KundliColors.Surface,
        border = BorderStroke(1.dp, KundliColors.GoldHairline),
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(varga.label, style = TelemetryNumberStyle, color = KundliColors.Gold)
                    Text("· ${varga.domain}", style = MaterialTheme.typography.labelMedium, color = KundliColors.TextMain, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Text(chart.ascendantSign, style = MonoCitationStyle, color = KundliColors.TextMuted)
            }
            KundliChartCanvas(
                chart = chart,
                style = style,
                selectedHouse = selectedHouse,
                showAspectsForSelectedHouse = showAspects,
                onSelectHouse = onSelectHouse,
                vargaBadge = varga.label,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
private fun ProStrengthsWorkbench(chart: ChartUiState) {
    val subTabs = listOf("Shadbala & SAV", "Yogas & Bhanga", "Vargottama & Maitri")
    var selectedIdx by remember { mutableIntStateOf(0) }
    Column(modifier = Modifier.fillMaxSize()) {
        LazyRow(
            modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(subTabs.indices.toList()) { idx ->
                SmallPillChip(
                    label = subTabs[idx],
                    active = selectedIdx == idx,
                    accent = KundliColors.Teal,
                    onClick = { selectedIdx = idx },
                )
            }
        }
        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            when (selectedIdx) {
                0 -> PlanetaryPowerTab(chart)
                1 -> YogasAndAuditsTab(chart)
                else -> SoulAndMaitriTab(chart)
            }
        }
    }
}

@Composable
private fun ProMuhurtaWorkbench(
    timeState: TimeTabState?,
    todaySky: TodaySkyState?,
    isCalendarLoading: Boolean,
    onChangeCalendarMonth: (Int, Int) -> Unit,
    onAddDateNote: () -> Unit,
) {
    var mode by remember { mutableIntStateOf(0) }
    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            SmallPillChip("Month Heatmap", active = mode == 0, accent = KundliColors.Gold, onClick = { mode = 0 })
            SmallPillChip("24 Horas & Panchang", active = mode == 1, accent = KundliColors.Teal, onClick = { mode = 1 })
        }
        if (mode == 0 && timeState != null) {
            JournalAlmanacSubPage(
                state = timeState,
                isCalendarLoading = isCalendarLoading,
                onChangeCalendarMonth = onChangeCalendarMonth,
                onAddDateNote = { onAddDateNote() },
            )
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 8.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                todaySky?.panchang?.let { p ->
                    Surface(
                        color = KundliColors.Surface,
                        border = BorderStroke(1.dp, KundliColors.GoldHairline),
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text("5-LIMB PANCHANG · ${todaySky.cityName.uppercase()}", style = MonoCitationStyle, color = KundliColors.Gold)
                            Text("Tithi: ${p.tithi}", style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMain)
                            Text("Nakshatra: ${p.nakshatra}", style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMain)
                            Text("Yoga: ${p.yoga} · Karana: ${p.karana}", style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted)
                            Text("Sunrise ${p.sunrise} · Sunset ${p.sunset} · Rahu Kalam ${todaySky.rahuKalamLabel}", style = MonoCitationStyle, color = KundliColors.Amber)
                        }
                    }
                }
                Text("24 PLANETARY HORAS", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
                val horas = todaySky?.allHoras.orEmpty()
                if (horas.isEmpty()) {
                    Text("Hora schedule syncs with Today sky.", style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted)
                } else {
                    horas.forEach { slot ->
                        val isNow = todaySky?.currentHora?.index == slot.index
                        Surface(
                            color = if (isNow) KundliColors.Gold.copy(alpha = 0.12f) else KundliColors.Surface,
                            border = BorderStroke(1.dp, if (isNow) KundliColors.Gold else KundliColors.SubtleDivider),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = "${if (isNow) "● " else ""}${slot.ruler.displayName} Hora",
                                    style = MaterialTheme.typography.titleSmall,
                                    color = if (isNow) KundliColors.Gold else KundliColors.TextMain,
                                )
                                Text(
                                    text = "${slot.startTime} – ${slot.endTime}",
                                    style = TelemetryNumberStyle,
                                    color = if (isNow) KundliColors.Gold else KundliColors.TextMuted,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun UnknownTimeGateCard(
    title: String,
    message: String,
    onAction: () -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(20.dp),
        contentAlignment = Alignment.TopCenter,
    ) {
        Surface(
            color = KundliColors.Surface,
            border = BorderStroke(1.dp, KundliColors.Amber.copy(alpha = 0.45f)),
            shape = RoundedCornerShape(20.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("MOON CHART MODE", style = MonoCitationStyle, color = KundliColors.Amber)
                Text(title, style = MaterialTheme.typography.headlineSmall, color = KundliColors.TextMain)
                Text(message, style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted)
                Button(
                    onClick = onAction,
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
                ) {
                    Text("Rectify with Life Events →", style = MaterialTheme.typography.labelLarge)
                }
            }
        }
    }
}

@Composable
private fun SmallPillChip(
    label: String,
    active: Boolean,
    accent: Color = KundliColors.Gold,
    onClick: () -> Unit,
) {
    Surface(
        color = if (active) accent.copy(alpha = 0.14f) else KundliColors.SurfaceRecessed,
        border = BorderStroke(1.dp, if (active) accent.copy(alpha = 0.65f) else KundliColors.SubtleDivider),
        shape = RoundedCornerShape(999.dp),
        modifier = Modifier.clickable(onClick = onClick),
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = if (active) accent else KundliColors.TextMuted,
            modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp),
            maxLines = 1,
            softWrap = false,
        )
    }
}
