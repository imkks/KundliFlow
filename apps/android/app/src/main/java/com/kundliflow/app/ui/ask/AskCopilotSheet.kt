package com.kundliflow.app.ui.ask

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import com.kundliflow.app.ui.chart.ChartStyle
import com.kundliflow.app.ui.chart.ChartUiState
import com.kundliflow.app.ui.chart.KundliChartCanvas
import com.kundliflow.app.ui.subject.Subject
import com.kundliflow.app.ui.theme.KundliColors
import com.kundliflow.app.ui.theme.MonoCitationStyle

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun AskCopilotPage(
    profileName: String,
    originContextLabel: String,
    messages: List<AskUiMessage>,
    liveStepTicker: String?,
    liveTraceSteps: List<String> = emptyList(),
    onSendQuestion: (question: String, deep: Boolean) -> Unit,
    onClearHistory: () -> Unit,
    onTapEvidence: (Subject) -> Unit,
    onJumpToTiming: () -> Unit,
    onOpenReflect: (String) -> Unit,
    onExportDossier: () -> Unit,
    onReportAnswer: (messageId: String, reason: String, excerpt: String) -> Unit = { _, _, _ -> },
    onBack: () -> Unit,
    embeddedInTab: Boolean = false,
    chartState: ChartUiState? = null,
    chartStyle: ChartStyle = ChartStyle.NORTH,
    activeDashaLabel: String? = null,
    pendingPrompt: String? = null,
    onPendingPromptConsumed: () -> Unit = {},
) {
    AskCopilotBody(
        isFullPage = !embeddedInTab,
        embeddedInTab = embeddedInTab,
        profileName = profileName,
        originContextLabel = originContextLabel,
        messages = messages,
        liveStepTicker = liveStepTicker,
        liveTraceSteps = liveTraceSteps,
        chartState = chartState,
        chartStyle = chartStyle,
        activeDashaLabel = activeDashaLabel,
        pendingPrompt = pendingPrompt,
        onPendingPromptConsumed = onPendingPromptConsumed,
        onSendQuestion = onSendQuestion,
        onClearHistory = onClearHistory,
        onTapEvidence = onTapEvidence,
        onJumpToTiming = onJumpToTiming,
        onOpenReflect = onOpenReflect,
        onExportDossier = onExportDossier,
        onReportAnswer = onReportAnswer,
        onBack = onBack,
    )
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun AskCopilotSheet(
    profileName: String,
    originContextLabel: String,
    messages: List<AskUiMessage>,
    liveStepTicker: String?,
    liveTraceSteps: List<String> = emptyList(),
    onSendQuestion: (question: String, deep: Boolean) -> Unit,
    onClearHistory: () -> Unit,
    onTapEvidence: (Subject) -> Unit,
    onJumpToTiming: () -> Unit,
    onOpenReflect: (String) -> Unit,
    onExportDossier: () -> Unit,
    onDismiss: () -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = KundliColors.Surface,
        contentColor = KundliColors.TextMain,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 10.dp, bottom = 6.dp)
                    .size(width = 38.dp, height = 4.dp)
                    .clip(CircleShape)
                    .background(KundliColors.Gold.copy(alpha = 0.45f)),
            )
        },
    ) {
        AskCopilotBody(
            isFullPage = false,
            embeddedInTab = false,
            profileName = profileName,
            originContextLabel = originContextLabel,
            messages = messages,
            liveStepTicker = liveStepTicker,
            liveTraceSteps = liveTraceSteps,
            chartState = null,
            chartStyle = ChartStyle.NORTH,
            activeDashaLabel = null,
            pendingPrompt = null,
            onPendingPromptConsumed = {},
            onSendQuestion = onSendQuestion,
            onClearHistory = onClearHistory,
            onTapEvidence = onTapEvidence,
            onJumpToTiming = onJumpToTiming,
            onOpenReflect = onOpenReflect,
            onExportDossier = onExportDossier,
            onBack = onDismiss,
        )
    }
}

@OptIn(ExperimentalLayoutApi::class, ExperimentalMaterial3Api::class)
@Composable
private fun AskCopilotBody(
    isFullPage: Boolean,
    embeddedInTab: Boolean,
    profileName: String,
    originContextLabel: String,
    messages: List<AskUiMessage>,
    liveStepTicker: String?,
    liveTraceSteps: List<String>,
    chartState: ChartUiState?,
    chartStyle: ChartStyle,
    activeDashaLabel: String?,
    pendingPrompt: String?,
    onPendingPromptConsumed: () -> Unit,
    onSendQuestion: (question: String, deep: Boolean) -> Unit,
    onClearHistory: () -> Unit,
    onTapEvidence: (Subject) -> Unit,
    onJumpToTiming: () -> Unit,
    onOpenReflect: (String) -> Unit,
    onExportDossier: () -> Unit,
    onReportAnswer: (messageId: String, reason: String, excerpt: String) -> Unit = { _, _, _ -> },
    onBack: () -> Unit,
) {
    val listState = rememberLazyListState()
    val haptics = LocalHapticFeedback.current

    var inputText by remember { mutableStateOf("") }
    var deepMode by remember { mutableStateOf(false) }
    var showPromptBuilder by remember { mutableStateOf(false) }
    var showEventDateBar by remember { mutableStateOf(false) }
    var selectedEventDate by remember { mutableStateOf<String?>(null) }
    var builderTopic by remember { mutableStateOf("Career") }
    var builderWindow by remember { mutableStateOf("Next 6 months") }
    var expandLiveTrace by remember { mutableStateOf(false) }
    var showHeaderOverflow by remember { mutableStateOf(false) }
    var inspectedChartHouse by remember { mutableStateOf<Int?>(null) }

    val isStreaming = liveStepTicker != null
    val recentSessions = remember(messages) { AskSessionGrouper.groupIntoRecentSessions(messages) }
    val lastUserQuestion = remember(messages) { messages.lastOrNull { it.role == "user" }?.content }

    LaunchedEffect(pendingPrompt) {
        if (!pendingPrompt.isNullOrBlank()) {
            inputText = pendingPrompt
            onPendingPromptConsumed()
        }
    }

    LaunchedEffect(messages.size, liveStepTicker) {
        val lastIndex = (messages.size + if (isStreaming) 1 else 0) - 1
        if (lastIndex >= 0) {
            listState.animateScrollToItem(lastIndex.coerceAtLeast(0))
        }
    }

    fun dispatchQuestion(raw: String, forceDeep: Boolean = deepMode) {
        val trimmed = raw.trim()
        if (trimmed.isEmpty() || isStreaming) return
        val fullQ = if (selectedEventDate != null) "[$selectedEventDate] $trimmed" else trimmed
        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        inputText = ""
        selectedEventDate = null
        showEventDateBar = false
        showPromptBuilder = false
        onSendQuestion(fullQ, forceDeep)
    }

    val containerModifier = when {
        embeddedInTab -> Modifier
            .fillMaxSize()
            .background(KundliColors.BgInk)
        isFullPage -> Modifier
            .fillMaxSize()
            .background(KundliColors.BgInk)
            .statusBarsPadding()
            .navigationBarsPadding()
        else -> Modifier
            .fillMaxWidth()
            .fillMaxHeight(0.92f)
            .navigationBarsPadding()
    }

    Column(modifier = containerModifier) {
        // 1. Sleek Context Header Bar (Fast/Deep + Overflow; Back button only if pushed full page)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.weight(1f),
            ) {
                if (isFullPage) {
                    IconButton(onClick = onBack, modifier = Modifier.size(36.dp)) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = "Back",
                            tint = KundliColors.Gold,
                        )
                    }
                }
                Column(verticalArrangement = Arrangement.spacedBy(1.dp)) {
                    Text(
                        text = "Jyotish Copilot",
                        style = MaterialTheme.typography.titleLarge,
                        color = KundliColors.TextMain,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = buildString {
                            append("✦ $originContextLabel")
                            if (!activeDashaLabel.isNullOrBlank()) append(" · $activeDashaLabel")
                        },
                        style = MonoCitationStyle,
                        color = KundliColors.Teal,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                FastDeepSegmentedPill(
                    deepMode = deepMode,
                    onChange = {
                        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        deepMode = it
                    },
                )
                Box {
                    IconButton(onClick = { showHeaderOverflow = true }, modifier = Modifier.size(34.dp)) {
                        Icon(
                            imageVector = Icons.Rounded.MoreVert,
                            contentDescription = "More options",
                            tint = KundliColors.TextMuted,
                        )
                    }
                    DropdownMenu(
                        expanded = showHeaderOverflow,
                        onDismissRequest = { showHeaderOverflow = false },
                        containerColor = KundliColors.Surface,
                    ) {
                        DropdownMenuItem(
                            text = { Text("Export AI Dossier (.md)", color = KundliColors.TextMain) },
                            onClick = {
                                showHeaderOverflow = false
                                onExportDossier()
                            },
                        )
                        if (messages.isNotEmpty()) {
                            DropdownMenuItem(
                                text = { Text("Clear conversation", color = KundliColors.AlertCrimson) },
                                onClick = {
                                    showHeaderOverflow = false
                                    onClearHistory()
                                },
                            )
                        }
                    }
                }
            }
        }

        // Subtle Continuity Memory Chip (Opus v2 retention enhancer)
        val latestSession = recentSessions.firstOrNull()
        if (latestSession != null && messages.isNotEmpty()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .padding(bottom = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(
                    color = KundliColors.Surface,
                    border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.clickable {
                        inputText = "Continuing on ${latestSession.contextTag}: "
                    },
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Icon(Icons.Rounded.History, contentDescription = null, tint = KundliColors.Periwinkle, modifier = Modifier.size(13.dp))
                        Text(
                            text = "Continuity: ${latestSession.contextTag}",
                            style = MaterialTheme.typography.labelSmall,
                            color = KundliColors.Periwinkle,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }

        HorizontalDivider(color = KundliColors.SubtleDivider)

        // 2. Conversation Stream
        LazyColumn(
            state = listState,
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            if (messages.isEmpty()) {
                item(key = "zero_state") {
                    AskZeroStateWelcome(
                        profileName = profileName,
                        activeDashaLabel = activeDashaLabel,
                        onTapPrompt = { dispatchQuestion(it) },
                        onOpenBuilder = { showPromptBuilder = true },
                        onOpenEventDate = { showEventDateBar = true },
                    )
                }
            } else {
                items(messages, key = { it.id }) { msg ->
                    if (msg.role == "user") {
                        UserChatBubble(msg = msg)
                    } else {
                        AssistantEditorialCard(
                            msg = msg,
                            chartState = chartState,
                            chartStyle = chartStyle,
                            activeDashaLabel = activeDashaLabel,
                            onInspectChartHouse = { houseNum -> inspectedChartHouse = houseNum },
                            onTapEvidence = onTapEvidence,
                            onJumpToTiming = onJumpToTiming,
                            onOpenReflect = { onOpenReflect(msg.content) },
                            onTapFollowUp = { dispatchQuestion(it) },
                            onRetryDeepAi = {
                                val q = lastUserQuestion ?: "Re-analyze my last question with full Vedic chart synthesis."
                                dispatchQuestion(q, forceDeep = true)
                            },
                            onExportDossier = onExportDossier,
                            onReportAnswer = { reason -> onReportAnswer(msg.id, reason, msg.content) },
                        )
                    }
                }
            }

            if (liveStepTicker != null) {
                item(key = "live_sse_ticker") {
                    LiveReasoningTickerCard(
                        currentStep = liveStepTicker,
                        allSteps = liveTraceSteps,
                        expanded = expandLiveTrace,
                        onToggleExpand = { expandLiveTrace = !expandLiveTrace },
                    )
                }
            }
        }

        // 3. Optional Inline Event-Date Strip
        AnimatedVisibility(visible = showEventDateBar) {
            Surface(
                color = KundliColors.Surface,
                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                shape = RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Validate Past / Future Year", style = MaterialTheme.typography.labelMedium, color = KundliColors.Gold)
                        if (selectedEventDate != null) {
                            Text(
                                text = "Clear",
                                style = MaterialTheme.typography.labelMedium,
                                color = KundliColors.TextMuted,
                                modifier = Modifier.clickable { selectedEventDate = null },
                            )
                        }
                    }
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("2021", "2023", "2024", "2026", "Next 12 months").forEach { dt ->
                            FilterChip(
                                selected = selectedEventDate == dt,
                                onClick = { selectedEventDate = if (selectedEventDate == dt) null else dt },
                                label = { Text(dt) },
                            )
                        }
                    }
                }
            }
        }

        // 4. Optional 2-Row Life-Event Prompt Builder
        AnimatedVisibility(visible = showPromptBuilder) {
            Surface(
                color = KundliColors.Surface,
                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                shape = RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text("Guided Question Builder", style = MaterialTheme.typography.labelMedium, color = KundliColors.Gold)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Career", "Relationships", "Home", "Wealth", "Inner growth").forEach { t ->
                            FilterChip(
                                selected = builderTopic == t,
                                onClick = { builderTopic = t },
                                label = { Text(t) },
                            )
                        }
                    }
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("This week", "Next 6 months", "2027").forEach { w ->
                            FilterChip(
                                selected = builderWindow == w,
                                onClick = { builderWindow = w },
                                label = { Text(w) },
                            )
                        }
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                        TextButton(onClick = { dispatchQuestion("How does $builderTopic look for $builderWindow?") }) {
                            Text("Ask: $builderTopic · $builderWindow →", color = KundliColors.Gold)
                        }
                    }
                }
            }
        }

        // 5. Thumb-Anchored Obsidian Composer Dock (strict imePadding() on composer only!)
        Surface(
            color = KundliColors.Surface,
            modifier = Modifier
                .fillMaxWidth()
                .imePadding(),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                if (selectedEventDate != null) {
                    Surface(
                        color = KundliColors.Teal.copy(alpha = 0.14f),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        Text(
                            text = "Date filter: $selectedEventDate ×",
                            style = MonoCitationStyle,
                            color = KundliColors.Teal,
                            modifier = Modifier
                                .clickable { selectedEventDate = null }
                                .padding(horizontal = 10.dp, vertical = 4.dp),
                        )
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(26.dp))
                        .background(KundliColors.SurfaceRecessed)
                        .border(
                            width = 1.dp,
                            color = if (inputText.isNotBlank()) KundliColors.Gold.copy(alpha = 0.45f) else KundliColors.SubtleDivider,
                            shape = RoundedCornerShape(26.dp),
                        )
                        .padding(horizontal = 8.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(
                        onClick = {
                            showEventDateBar = false
                            showPromptBuilder = !showPromptBuilder
                        },
                        modifier = Modifier.size(36.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Tune,
                            contentDescription = "Build a question",
                            tint = if (showPromptBuilder) KundliColors.Gold else KundliColors.TextMuted,
                            modifier = Modifier.size(19.dp),
                        )
                    }

                    IconButton(
                        onClick = {
                            showPromptBuilder = false
                            showEventDateBar = !showEventDateBar
                        },
                        modifier = Modifier.size(36.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.CalendarMonth,
                            contentDescription = "Attach event year",
                            tint = if (showEventDateBar || selectedEventDate != null) KundliColors.Teal else KundliColors.TextMuted,
                            modifier = Modifier.size(19.dp),
                        )
                    }

                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .padding(horizontal = 6.dp, vertical = 8.dp),
                        contentAlignment = Alignment.CenterStart,
                    ) {
                        if (inputText.isEmpty()) {
                            Text(
                                text = if (deepMode) "Ask a deep Jyotish question…" else "Ask about your chart or timing…",
                                style = MaterialTheme.typography.bodyMedium,
                                color = KundliColors.TextMuted.copy(alpha = 0.72f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        BasicTextField(
                            value = inputText,
                            onValueChange = { inputText = it },
                            textStyle = MaterialTheme.typography.bodyMedium.copy(color = KundliColors.TextMain),
                            cursorBrush = SolidColor(KundliColors.Gold),
                            maxLines = 4,
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }

                    val canSend = inputText.isNotBlank() && !isStreaming
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(if (canSend) KundliColors.Gold else KundliColors.SurfaceAlt)
                            .clickable(enabled = canSend) { dispatchQuestion(inputText) },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.Send,
                            contentDescription = "Send question",
                            tint = if (canSend) KundliColors.OrbInk else KundliColors.TextMuted,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }
                Text(
                    text = "AI-generated Jyotish reflection · Not medical, legal, or financial advice.",
                    style = MaterialTheme.typography.labelSmall,
                    color = KundliColors.TextMuted.copy(alpha = 0.72f),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.padding(horizontal = 6.dp),
                )
            }
        }
    }

    // Full-Size Interactive Chart Evidence ModalBottomSheet (keeps chat scroll position 100% intact!)
    val modalHouse = inspectedChartHouse
    if (modalHouse != null && chartState != null) {
        var sheetSelectedHouse by remember(modalHouse) { mutableIntStateOf(modalHouse) }
        val sheetHouseData = chartState.houses.firstOrNull { it.number == sheetSelectedHouse }
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { inspectedChartHouse = null },
            sheetState = sheetState,
            containerColor = KundliColors.Surface,
            contentColor = KundliColors.TextMain,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("CHART EVIDENCE", style = MonoCitationStyle, color = KundliColors.Gold)
                        Text(
                            text = "House $sheetSelectedHouse · ${sheetHouseData?.signName.orEmpty()}",
                            style = MaterialTheme.typography.headlineSmall,
                            color = KundliColors.TextMain,
                        )
                    }
                    if (sheetHouseData != null) {
                        Surface(
                            color = KundliColors.SurfaceRecessed,
                            border = BorderStroke(1.dp, KundliColors.GoldHairline),
                            shape = RoundedCornerShape(999.dp),
                        ) {
                            Text(
                                text = "SAV ${sheetHouseData.savBindus} · ${sheetHouseData.lord.displayName}",
                                style = MonoCitationStyle,
                                color = KundliColors.Gold,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                            )
                        }
                    }
                }
                KundliChartCanvas(
                    chart = chartState,
                    style = chartStyle,
                    selectedHouse = sheetSelectedHouse,
                    showAspectsForSelectedHouse = true,
                    onSelectHouse = { sheetSelectedHouse = it },
                    modifier = Modifier.fillMaxWidth(),
                )
                if (sheetHouseData != null) {
                    Text(
                        text = sheetHouseData.summaryLine.ifBlank {
                            "${sheetHouseData.lord.displayName} rules House ${sheetHouseData.number} from House ${sheetHouseData.lordHouse}."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = KundliColors.TextMuted,
                    )
                }
            }
        }
    }
}

@Composable
private fun FastDeepSegmentedPill(
    deepMode: Boolean,
    onChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(20.dp))
            .background(KundliColors.SurfaceRecessed)
            .border(1.dp, KundliColors.SubtleDivider, RoundedCornerShape(20.dp))
            .padding(3.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        listOf(false to "Fast", true to "✦ Deep").forEach { (isDeep, label) ->
            val active = deepMode == isDeep
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(16.dp))
                    .background(if (active) KundliColors.SurfaceAlt else KundliColors.SurfaceRecessed)
                    .clickable { onChange(isDeep) }
                    .padding(horizontal = 10.dp, vertical = 5.dp),
            ) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelSmall,
                    color = when {
                        active && isDeep -> KundliColors.Teal
                        active -> KundliColors.Gold
                        else -> KundliColors.TextMuted
                    },
                )
            }
        }
    }
}

@Composable
private fun AskZeroStateWelcome(
    profileName: String,
    activeDashaLabel: String?,
    onTapPrompt: (String) -> Unit,
    onOpenBuilder: () -> Unit,
    onOpenEventDate: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Surface(
            color = KundliColors.Surface,
            border = BorderStroke(1.dp, KundliColors.GoldHairline),
            shape = RoundedCornerShape(20.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("VERIFIED JYOTISH ENGINE", style = MonoCitationStyle, color = KundliColors.Gold)
                    Icon(Icons.Rounded.Verified, contentDescription = null, tint = KundliColors.Teal, modifier = Modifier.size(16.dp))
                }
                Text(
                    text = "Ask anything about $profileName’s chart or timing.",
                    style = MaterialTheme.typography.headlineSmall,
                    color = KundliColors.TextMain,
                )
                Text(
                    text = "Grounded in your exact Lahiri ephemeris, D1–D60 vargas, Dashas, Ashtakvarga SAV, and 537 classical rules.",
                    style = MaterialTheme.typography.bodySmall,
                    color = KundliColors.TextMuted,
                )
                if (!activeDashaLabel.isNullOrBlank()) {
                    Surface(
                        color = KundliColors.SurfaceRecessed,
                        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                        shape = RoundedCornerShape(999.dp),
                    ) {
                        Text(
                            text = "● Active Chapter: $activeDashaLabel",
                            style = MonoCitationStyle,
                            color = KundliColors.Teal,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        )
                    }
                }
            }
        }

        val starterPrompts = listOf(
            "What supports my career and focus most right now?" to "Reads H10, active Dasha & Saturn/Jupiter transits",
            "When does my next major life shift open?" to "Compares upcoming Antardasha & Double Transit gates",
            "What happened in my chart during a key past year?" to "Cross-checks Vimshottari periods against real events",
        )
        Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            starterPrompts.forEach { (question, subtitle) ->
                Surface(
                    color = KundliColors.Surface,
                    border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onTapPrompt(question) },
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(question, style = MaterialTheme.typography.titleSmall, color = KundliColors.TextMain)
                        Text(subtitle, style = MaterialTheme.typography.labelSmall, color = KundliColors.TextMuted)
                    }
                }
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Surface(
                color = KundliColors.SurfaceAlt,
                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.clickable(onClick = onOpenBuilder),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Icon(Icons.Rounded.Tune, contentDescription = null, tint = KundliColors.Gold, modifier = Modifier.size(15.dp))
                    Text("Guided Builder", style = MaterialTheme.typography.labelMedium, color = KundliColors.Gold)
                }
            }
            Surface(
                color = KundliColors.SurfaceAlt,
                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.clickable(onClick = onOpenEventDate),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Icon(Icons.Rounded.CalendarMonth, contentDescription = null, tint = KundliColors.Teal, modifier = Modifier.size(15.dp))
                    Text("+ Validate Date", style = MaterialTheme.typography.labelMedium, color = KundliColors.Teal)
                }
            }
        }
    }
}

@Composable
private fun UserChatBubble(msg: AskUiMessage) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.End,
    ) {
        Surface(
            color = KundliColors.SurfaceAlt,
            border = BorderStroke(1.dp, KundliColors.GoldHairline),
            shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp, bottomStart = 18.dp, bottomEnd = 4.dp),
            modifier = Modifier.widthIn(max = 296.dp),
        ) {
            Text(
                text = msg.content,
                style = MaterialTheme.typography.bodyMedium,
                color = KundliColors.TextMain,
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AssistantEditorialCard(
    msg: AskUiMessage,
    chartState: ChartUiState?,
    chartStyle: ChartStyle,
    activeDashaLabel: String?,
    onInspectChartHouse: (Int) -> Unit,
    onTapEvidence: (Subject) -> Unit,
    onJumpToTiming: () -> Unit,
    onOpenReflect: () -> Unit,
    onTapFollowUp: (String) -> Unit,
    onRetryDeepAi: () -> Unit,
    onExportDossier: () -> Unit,
    onReportAnswer: (reason: String) -> Unit = {},
) {
    var showSources by remember(msg.id) { mutableStateOf(false) }
    var copied by remember(msg.id) { mutableStateOf(false) }
    var reported by remember(msg.id) { mutableStateOf(false) }
    var showReportDialog by remember(msg.id) { mutableStateOf(false) }
    val clipboard = LocalClipboardManager.current
    val resolvedEvidence = remember(msg.evidenceIds) { msg.evidenceIds.map { AskEvidenceResolver.resolve(it) } }
    val isOfflineFallback = msg.responseType == "level2_fallback"

    // Resolve primary cited house for the Inline Interactive Mini Kundli Evidence Card
    val citedHouse = remember(resolvedEvidence, chartState) {
        val explicitHouse = resolvedEvidence.firstNotNullOfOrNull { (it.subject as? Subject.House)?.number }
        if (explicitHouse != null) explicitHouse
        else {
            val planetId = resolvedEvidence.firstNotNullOfOrNull { (it.subject as? Subject.Planet)?.id }
            planetId?.let { pid -> chartState?.allPlanets()?.firstOrNull { it.id == pid }?.house }
                ?: if (resolvedEvidence.isNotEmpty()) chartState?.primaryGoalHouse else null
        }
    }

    Surface(
        color = KundliColors.Surface,
        border = BorderStroke(1.dp, if (isOfflineFallback) KundliColors.Amber.copy(alpha = 0.45f) else KundliColors.SubtleDivider),
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min)) {
            Box(
                modifier = Modifier
                    .width(3.dp)
                    .fillMaxHeight()
                    .background(if (isOfflineFallback) KundliColors.Amber else KundliColors.Gold),
            )
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                // Header: Verified Source Pill or Explicit Offline Rules Badge
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (isOfflineFallback) {
                        Surface(
                            color = KundliColors.Amber.copy(alpha = 0.14f),
                            border = BorderStroke(1.dp, KundliColors.Amber.copy(alpha = 0.45f)),
                            shape = RoundedCornerShape(999.dp),
                        ) {
                            Text(
                                text = "● Offline Rules · Level 2 Engine",
                                style = MonoCitationStyle,
                                color = KundliColors.Amber,
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                            )
                        }
                    } else if (resolvedEvidence.isNotEmpty()) {
                        Surface(
                            color = KundliColors.Teal.copy(alpha = 0.12f),
                            border = BorderStroke(1.dp, KundliColors.Teal.copy(alpha = 0.35f)),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.clickable { showSources = !showSources },
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Icon(Icons.Rounded.Verified, contentDescription = null, tint = KundliColors.Teal, modifier = Modifier.size(13.dp))
                                Text(
                                    text = "Verified ${resolvedEvidence.size} sources",
                                    style = MonoCitationStyle,
                                    color = KundliColors.Teal,
                                )
                                Icon(
                                    imageVector = if (showSources) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                                    contentDescription = null,
                                    tint = KundliColors.Teal,
                                    modifier = Modifier.size(14.dp),
                                )
                            }
                        }
                    } else {
                        Text("✦ JYOTISH SYNTHESIS", style = MonoCitationStyle, color = KundliColors.Gold)
                    }

                    var showCardMenu by remember { mutableStateOf(false) }
                    Box {
                        IconButton(onClick = { showCardMenu = true }, modifier = Modifier.size(28.dp)) {
                            Icon(
                                imageVector = Icons.Rounded.MoreVert,
                                contentDescription = "Answer actions",
                                tint = if (copied) KundliColors.Gold else KundliColors.TextMuted,
                                modifier = Modifier.size(16.dp),
                            )
                        }
                        DropdownMenu(
                            expanded = showCardMenu,
                            onDismissRequest = { showCardMenu = false },
                            containerColor = KundliColors.Surface,
                        ) {
                            DropdownMenuItem(
                                text = { Text(if (copied) "Copied ✓" else "Copy answer", color = KundliColors.TextMain) },
                                onClick = {
                                    clipboard.setText(AnnotatedString(msg.content))
                                    copied = true
                                    showCardMenu = false
                                },
                            )
                            DropdownMenuItem(
                                text = { Text("Export AI Dossier (.md)", color = KundliColors.Gold) },
                                onClick = {
                                    showCardMenu = false
                                    onExportDossier()
                                },
                            )
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = if (reported) "Reported ✓" else "Report AI response",
                                        color = if (reported) KundliColors.Teal else KundliColors.AlertCrimson,
                                    )
                                },
                                onClick = {
                                    showCardMenu = false
                                    if (!reported) showReportDialog = true
                                },
                            )
                        }
                    }
                }

                if (showReportDialog) {
                    val reasons = listOf(
                        "Harmful or offensive content",
                        "Inappropriate medical, legal, or financial advice",
                        "Inaccurate or misleading chart reading",
                        "Other safety concern",
                    )
                    AlertDialog(
                        onDismissRequest = { showReportDialog = false },
                        containerColor = KundliColors.Surface,
                        titleContentColor = KundliColors.Gold,
                        textContentColor = KundliColors.TextMain,
                        title = { Text("Report AI Response", style = MaterialTheme.typography.titleLarge) },
                        text = {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(
                                    text = "Help us keep Jyotish Copilot safe and grounded. Choose a reason:",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = KundliColors.TextMuted,
                                )
                                reasons.forEach { reason ->
                                    Surface(
                                        color = KundliColors.SurfaceRecessed,
                                        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clickable {
                                                reported = true
                                                showReportDialog = false
                                                onReportAnswer(reason)
                                            },
                                    ) {
                                        Text(
                                            text = reason,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = KundliColors.TextMain,
                                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                        )
                                    }
                                }
                            }
                        },
                        confirmButton = {
                            TextButton(onClick = { showReportDialog = false }) {
                                Text("Cancel", color = KundliColors.TextMuted)
                            }
                        },
                    )
                }

                // Editorial Prose Answer
                Text(
                    text = formatEditorialProse(msg.content),
                    style = MaterialTheme.typography.bodyMedium,
                    color = KundliColors.TextMain,
                )

                // Inline Interactive Mini Kundli Evidence Card (solves mobile split-pane!)
                if (chartState != null && citedHouse != null) {
                    val hData = chartState.houses.firstOrNull { it.number == citedHouse }
                    if (hData != null) {
                        Surface(
                            color = KundliColors.SurfaceRecessed,
                            border = BorderStroke(1.dp, KundliColors.GoldHairline),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onInspectChartHouse(citedHouse) },
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                KundliChartCanvas(
                                    chart = chartState,
                                    style = chartStyle,
                                    selectedHouse = citedHouse,
                                    onSelectHouse = {},
                                    compact = true,
                                    modifier = Modifier.size(88.dp),
                                )
                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Text(
                                        text = "EVIDENCE · H${hData.number} ${hData.signName.uppercase()}",
                                        style = MonoCitationStyle,
                                        color = KundliColors.Gold,
                                    )
                                    Text(
                                        text = "Lord ${hData.lord.displayName} in H${hData.lordHouse} · SAV ${hData.savBindus}",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = KundliColors.TextMain,
                                    )
                                    if (!activeDashaLabel.isNullOrBlank()) {
                                        Text(
                                            text = activeDashaLabel,
                                            style = MonoCitationStyle,
                                            color = KundliColors.Periwinkle,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    Text(
                                        text = "Inspect full chart ↗",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = KundliColors.Teal,
                                    )
                                }
                            }
                        }
                    }
                }

                // Expandable Clickable Monospace Citations
                AnimatedVisibility(visible = showSources && resolvedEvidence.isNotEmpty()) {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        resolvedEvidence.forEach { chip ->
                            Surface(
                                color = KundliColors.SurfaceRecessed,
                                border = BorderStroke(1.dp, KundliColors.Periwinkle.copy(alpha = 0.35f)),
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier.clickable { onTapEvidence(chip.subject) },
                            ) {
                                Text(
                                    text = "[${chip.label}]",
                                    style = MonoCitationStyle,
                                    color = KundliColors.Periwinkle,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
                                )
                            }
                        }
                    }
                }

                // Explicit Retry Deep AI CTA when Level 2 Offline Fallback occurred
                if (isOfflineFallback) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Surface(
                            color = KundliColors.Gold,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.clickable(onClick = onRetryDeepAi),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp),
                            ) {
                                Icon(Icons.Rounded.Refresh, contentDescription = null, tint = KundliColors.OrbInk, modifier = Modifier.size(14.dp))
                                Text("Retry Deep AI", style = MaterialTheme.typography.labelMedium, color = KundliColors.OrbInk)
                            }
                        }
                        Surface(
                            color = KundliColors.SurfaceRecessed,
                            border = BorderStroke(1.dp, KundliColors.GoldHairline),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.clickable(onClick = onExportDossier),
                        ) {
                            Text(
                                text = "Export Dossier",
                                style = MaterialTheme.typography.labelMedium,
                                color = KundliColors.Gold,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                            )
                        }
                    }
                }

                // Compact Action Strip: Timeline + Reflect
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Surface(
                        color = KundliColors.SurfaceRecessed,
                        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.clickable(onClick = onJumpToTiming),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                        ) {
                            Icon(Icons.Rounded.Schedule, contentDescription = null, tint = KundliColors.Teal, modifier = Modifier.size(13.dp))
                            Text("Next Shift", style = MaterialTheme.typography.labelSmall, color = KundliColors.Teal)
                        }
                    }
                    Surface(
                        color = KundliColors.SurfaceRecessed,
                        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.clickable(onClick = onOpenReflect),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                        ) {
                            Icon(Icons.Rounded.EditNote, contentDescription = null, tint = KundliColors.Gold, modifier = Modifier.size(13.dp))
                            Text("Reflect", style = MaterialTheme.typography.labelSmall, color = KundliColors.Gold)
                        }
                    }
                }

                // Follow-up Chips
                if (msg.followUps.isNotEmpty()) {
                    HorizontalDivider(color = KundliColors.SubtleDivider)
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        msg.followUps.take(2).forEach { fq ->
                            Surface(
                                color = KundliColors.SurfaceRecessed,
                                border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onTapFollowUp(fq) },
                            ) {
                                Text(
                                    text = "↳ $fq",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = KundliColors.Gold,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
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
private fun LiveReasoningTickerCard(
    currentStep: String,
    allSteps: List<String>,
    expanded: Boolean,
    onToggleExpand: () -> Unit,
) {
    val pulse = rememberInfiniteTransition(label = "ask_pulse")
    val alpha by pulse.animateFloat(
        initialValue = 0.35f,
        targetValue = 1.0f,
        animationSpec = infiniteRepeatable(tween(750), RepeatMode.Reverse),
        label = "ask_pulse_alpha",
    )

    Surface(
        color = KundliColors.Surface,
        border = BorderStroke(1.dp, KundliColors.Periwinkle.copy(alpha = 0.35f)),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onToggleExpand),
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.weight(1f),
                ) {
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .alpha(alpha)
                            .clip(CircleShape)
                            .background(KundliColors.Teal),
                    )
                    AnimatedContent(
                        targetState = currentStep,
                        transitionSpec = { fadeIn(tween(220)) togetherWith fadeOut(tween(180)) },
                        label = "sse_ticker_text",
                    ) { text ->
                        Text(
                            text = text,
                            style = MonoCitationStyle,
                            color = KundliColors.Periwinkle,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
                if (allSteps.size > 1) {
                    Text(
                        text = "${allSteps.size} steps ${if (expanded) "▴" else "▾"}",
                        style = MonoCitationStyle,
                        color = KundliColors.TextMuted,
                    )
                }
            }

            AnimatedVisibility(visible = expanded && allSteps.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    HorizontalDivider(color = KundliColors.SubtleDivider)
                    allSteps.forEachIndexed { idx, step ->
                        Text(
                            text = "${idx + 1}. $step",
                            style = MonoCitationStyle,
                            color = KundliColors.TextMuted,
                        )
                    }
                }
            }
        }
    }
}

private fun formatEditorialProse(raw: String): AnnotatedString = buildAnnotatedString {
    val lines = raw.replace("\r\n", "\n").split("\n")
    lines.forEachIndexed { lineIdx, originalLine ->
        val line = if (originalLine.trimStart().startsWith("- ")) {
            "• " + originalLine.trimStart().removePrefix("- ")
        } else {
            originalLine
        }
        val parts = line.split("**")
        parts.forEachIndexed { partIdx, segment ->
            if (partIdx % 2 == 1) {
                withStyle(SpanStyle(fontWeight = FontWeight.SemiBold, color = KundliColors.Gold)) {
                    append(segment)
                }
            } else {
                append(segment)
            }
        }
        if (lineIdx < lines.lastIndex) append("\n")
    }
}
