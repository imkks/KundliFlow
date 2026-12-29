package com.kundliflow.app.ui.onboarding

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.PersonOutline
import androidx.compose.material.icons.rounded.Savings
import androidx.compose.material.icons.rounded.WbTwilight
import androidx.compose.material.icons.rounded.WorkOutline
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.kundliflow.app.data.local.StoredAuthUser
import com.kundliflow.app.data.mapper.BundleMappers
import com.kundliflow.app.data.remote.GooglePlacesService
import com.kundliflow.app.data.remote.OfflineCityItem
import com.kundliflow.app.data.remote.ResolvedPlace
import com.kundliflow.app.ui.common.AstorayaEmblem
import com.kundliflow.app.ui.common.BirthDatePickerField
import com.kundliflow.app.ui.common.BirthTimePickerField
import com.kundliflow.app.ui.common.PlacePickerSheet
import com.kundliflow.app.ui.discovery.DiscoveryPathEngine
import com.kundliflow.app.ui.theme.KundliColors
import com.kundliflow.app.ui.theme.MonoCitationStyle
import com.kundliflow.app.ui.theme.TelemetryNumberStyle
import java.time.LocalDate
import java.util.Locale

data class OnboardingResult(
    val name: String,
    val timeCertainty: String, // exact | approx | unknown
    val birthDate: String,
    val birthTime: String,
    val cityName: String,
    val ayanamsa: String,
    val goals: List<String>,
)

private data class GoalChoice(
    val id: String,
    val label: String,
    val subtitle: String,
    val icon: ImageVector,
)

private val ONBOARDING_GOALS = listOf(
    GoalChoice("career", "Career", "Vocation & timing", Icons.Rounded.WorkOutline),
    GoalChoice("relationships", "Relationships", "Bonds & resonance", Icons.Rounded.FavoriteBorder),
    GoalChoice("money", "Wealth", "Growth & stability", Icons.Rounded.Savings),
    GoalChoice("home_family", "Home", "Roots & sanctuary", Icons.Rounded.Home),
    GoalChoice("understanding_myself", "Self", "Core blueprint", Icons.Rounded.PersonOutline),
    GoalChoice("daily_rhythm", "Daily Sky", "Horas & focus", Icons.Rounded.WbTwilight),
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OnboardingFlow(
    placesService: GooglePlacesService,
    offlineCities: List<OfflineCityItem>,
    signedInUser: StoredAuthUser? = null,
    authBusy: Boolean = false,
    authMessage: String? = null,
    computing: Boolean = false,
    computeError: String? = null,
    computedLevel1Json: String? = null,
    onSignInWithGoogle: () -> Unit = {},
    onComputeProfile: (OnboardingResult, ResolvedPlace) -> Unit,
    onComplete: () -> Unit,
) {
    val context = LocalContext.current
    var step by remember { mutableIntStateOf(1) } // 1..6
    val selectedGoals = remember { mutableStateListOf<String>() }
    var name by remember { mutableStateOf(signedInUser?.name ?: "") }
    var timeCertainty by remember { mutableStateOf("exact") }
    var birthDate by remember { mutableStateOf("") }
    var birthTime by remember { mutableStateOf("") }
    var selectedPlace by remember { mutableStateOf<ResolvedPlace?>(null) }
    var ayanamsa by remember { mutableStateOf("lahiri") }
    var showAyanamsaPicker by remember { mutableStateOf(false) }
    var showPlacePicker by remember { mutableStateOf(false) }
    var triadTappedCount by remember { mutableIntStateOf(0) }
    var testYear by remember { mutableStateOf<Int?>(null) }

    LaunchedEffect(computedLevel1Json, step) {
        if (step == 4 && computedLevel1Json != null) {
            step = 5
        }
    }

    val natalSummary = remember(computedLevel1Json) {
        computedLevel1Json?.let { BundleMappers.extractNatalSummaryFull(it) }
            ?: com.kundliflow.app.data.mapper.NatalSummary("—", "—", "—", "—")
    }
    val lagnaSign = natalSummary.lagnaSign
    val moonSign = natalSummary.moonSign
    val moonNak = natalSummary.moonNakshatra
    val sunSign = natalSummary.sunSign
    val currentChapterSummary = remember(computedLevel1Json) {
        computedLevel1Json?.let { BundleMappers.lookupDashaForYear(it, LocalDate.now().year) }
            ?: "Current Chapter · Vimshottari Active"
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(KundliColors.BgInk)
            .drawBehind {
                drawRect(
                    Brush.radialGradient(
                        colors = listOf(
                            KundliColors.Gold.copy(alpha = 0.09f),
                            KundliColors.Teal.copy(alpha = 0.04f),
                            Color.Transparent,
                        ),
                        center = Offset(size.width * 0.5f, size.height * 0.12f),
                        radius = size.width * 0.85f,
                    ),
                )
            }
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 20.dp),
        ) {
            // Top Minimal Status Strip: Connected Google Pill + Sleek Dot Progress
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp, bottom = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (signedInUser != null) {
                    Surface(
                        color = KundliColors.Surface,
                        border = BorderStroke(1.dp, KundliColors.Teal.copy(alpha = 0.4f)),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.weight(1f, fill = false),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Text(
                                text = "G",
                                style = MonoCitationStyle.copy(fontWeight = FontWeight.Bold),
                                color = KundliColors.Teal,
                            )
                            Text(
                                text = signedInUser.email.ifBlank { signedInUser.name },
                                style = MonoCitationStyle,
                                color = KundliColors.TextMain,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = "• SYNCED",
                                style = MonoCitationStyle,
                                color = KundliColors.Teal,
                                maxLines = 1,
                            )
                        }
                    }
                    Spacer(Modifier.width(10.dp))
                } else {
                    Text(
                        text = "STEP $step / 6",
                        style = MonoCitationStyle,
                        color = KundliColors.TextDim,
                    )
                }

                // Minimalist 6-dot progress track
                Row(
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    (1..6).forEach { dot ->
                        val active = dot == step
                        val passed = dot < step
                        Box(
                            modifier = Modifier
                                .height(4.dp)
                                .width(if (active) 18.dp else 5.dp)
                                .clip(CircleShape)
                                .background(
                                    when {
                                        active -> KundliColors.Gold
                                        passed -> KundliColors.Teal.copy(alpha = 0.7f)
                                        else -> KundliColors.SubtleDivider.copy(alpha = 0.35f)
                                    },
                                ),
                        )
                    }
                }
            }

            // Main Scrollable Content
            Column(
                modifier = Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
                    .padding(vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(18.dp),
            ) {
                // Luminous Astoraya Brand Hero (full on step 1, compact on steps 2..6)
                if (step == 1) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 18.dp, bottom = 6.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        AstorayaEmblem(size = 76.dp)
                        Text(
                            text = "Astoraya",
                            style = MaterialTheme.typography.displaySmall,
                            color = KundliColors.TextMain,
                        )
                        Text(
                            text = "Your living Vedic observatory",
                            style = MaterialTheme.typography.bodyMedium,
                            color = KundliColors.TextMuted,
                            textAlign = TextAlign.Center,
                        )
                        com.kundliflow.app.ui.time.LifePreview()
                    }
                } else {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        AstorayaEmblem(size = 34.dp)
                        Column {
                            Text("Astoraya", style = MaterialTheme.typography.titleMedium, color = KundliColors.TextMain)
                            Text("Vedic Observatory", style = MonoCitationStyle, color = KundliColors.TextDim)
                        }
                    }
                }

                when (step) {
                    1 -> {
                        Surface(
                            color = KundliColors.Surface,
                            border = BorderStroke(1.dp, KundliColors.GoldHairline),
                            shape = RoundedCornerShape(20.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(
                                modifier = Modifier.padding(20.dp),
                                verticalArrangement = Arrangement.spacedBy(12.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                if (signedInUser != null) {
                                    Text(
                                        text = "Welcome back, ${signedInUser.name.substringBefore(" ")}",
                                        style = MaterialTheme.typography.headlineSmall,
                                        color = KundliColors.TextMain,
                                    )
                                    Text(
                                        text = "Your charts and reflections stay synced under ${signedInUser.email}.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = KundliColors.TextMuted,
                                        textAlign = TextAlign.Center,
                                    )
                                    Button(
                                        onClick = {
                                            if (name.isBlank()) name = signedInUser.name
                                            step = 2
                                        },
                                        shape = RoundedCornerShape(14.dp),
                                        modifier = Modifier.fillMaxWidth().height(50.dp),
                                        colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
                                    ) {
                                        Text("Continue →", style = MaterialTheme.typography.labelLarge)
                                    }
                                } else {
                                    Button(
                                        onClick = onSignInWithGoogle,
                                        enabled = !authBusy,
                                        shape = RoundedCornerShape(14.dp),
                                        modifier = Modifier.fillMaxWidth().height(50.dp),
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = KundliColors.Gold,
                                            contentColor = KundliColors.OrbInk,
                                        ),
                                    ) {
                                        Text(
                                            text = if (authBusy) "Connecting to Google…" else "Continue with Google",
                                            style = MaterialTheme.typography.labelLarge,
                                        )
                                    }
                                    Surface(
                                        color = KundliColors.SurfaceRecessed,
                                        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                                        shape = RoundedCornerShape(14.dp),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(48.dp)
                                            .clickable { step = 2 },
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            Text(
                                                text = "Continue privately on this device →",
                                                style = MaterialTheme.typography.labelLarge,
                                                color = KundliColors.TextMain,
                                            )
                                        }
                                    }
                                }
                                if (!authMessage.isNullOrBlank()) {
                                    Text(
                                        text = authMessage,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = KundliColors.Teal,
                                        textAlign = TextAlign.Center,
                                    )
                                }
                            }
                        }
                    }

                    2 -> {
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("What brings you here?", style = MaterialTheme.typography.headlineMedium, color = KundliColors.TextMain)
                            Text("Choose up to 2 areas to personalize your Kundli view.", style = MaterialTheme.typography.bodySmall, color = KundliColors.TextMuted)
                        }
                        ONBOARDING_GOALS.chunked(2).forEach { pair ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                pair.forEach { goal ->
                                    val active = selectedGoals.contains(goal.id)
                                    Surface(
                                        color = if (active) KundliColors.Gold.copy(alpha = 0.12f) else KundliColors.Surface,
                                        border = BorderStroke(1.dp, if (active) KundliColors.Gold else KundliColors.SubtleDivider),
                                        shape = RoundedCornerShape(16.dp),
                                        modifier = Modifier
                                            .weight(1f)
                                            .clickable {
                                                if (active) selectedGoals.remove(goal.id)
                                                else if (selectedGoals.size < 2) selectedGoals.add(goal.id)
                                            },
                                    ) {
                                        Column(
                                            modifier = Modifier.padding(14.dp),
                                            verticalArrangement = Arrangement.spacedBy(6.dp),
                                        ) {
                                            Icon(
                                                imageVector = goal.icon,
                                                contentDescription = null,
                                                tint = if (active) KundliColors.Gold else KundliColors.TextMuted,
                                                modifier = Modifier.size(20.dp),
                                            )
                                            Text(
                                                text = goal.label,
                                                style = MaterialTheme.typography.titleSmall,
                                                color = if (active) KundliColors.Gold else KundliColors.TextMain,
                                            )
                                            Text(
                                                text = goal.subtitle,
                                                style = MaterialTheme.typography.labelSmall,
                                                color = KundliColors.TextMuted,
                                            )
                                        }
                                    }
                                }
                            }
                        }
                        Button(
                            onClick = { step = 3 },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
                        ) {
                            Text("Continue →", style = MaterialTheme.typography.labelLarge)
                        }
                    }

                    3 -> {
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
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Column {
                                        Text("YOUR BIRTH SKY", style = MonoCitationStyle, color = KundliColors.Gold)
                                        Text("Exact Ephemeris Inputs", style = MaterialTheme.typography.headlineSmall, color = KundliColors.TextMain)
                                    }
                                    Surface(
                                        color = KundliColors.SurfaceRecessed,
                                        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                                        shape = RoundedCornerShape(999.dp),
                                    ) {
                                        Text(
                                            text = ayanamsa.uppercase(),
                                            style = MonoCitationStyle,
                                            color = KundliColors.Periwinkle,
                                            modifier = Modifier
                                                .clickable { showAyanamsaPicker = !showAyanamsaPicker }
                                                .padding(horizontal = 10.dp, vertical = 4.dp),
                                        )
                                    }
                                }

                                OutlinedTextField(
                                    value = name,
                                    onValueChange = { name = it },
                                    label = { Text("Full Name") },
                                    placeholder = { Text("Aarav Sharma") },
                                    singleLine = true,
                                    shape = RoundedCornerShape(14.dp),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedContainerColor = KundliColors.SurfaceRecessed,
                                        unfocusedContainerColor = KundliColors.SurfaceRecessed,
                                        focusedBorderColor = KundliColors.Gold,
                                        unfocusedBorderColor = KundliColors.SubtleDivider,
                                        focusedTextColor = KundliColors.TextMain,
                                        unfocusedTextColor = KundliColors.TextMain,
                                    ),
                                    modifier = Modifier.fillMaxWidth(),
                                )

                                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text("ASCENDANT PRECISION", style = MonoCitationStyle, color = KundliColors.TextMuted)
                                    Surface(
                                        color = KundliColors.SurfaceRecessed,
                                        border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                                        shape = RoundedCornerShape(12.dp),
                                        modifier = Modifier.fillMaxWidth(),
                                    ) {
                                        Row(modifier = Modifier.padding(3.dp)) {
                                            listOf("exact" to "Exact", "approx" to "±15m", "unknown" to "Unknown").forEach { (id, label) ->
                                                val active = timeCertainty == id
                                                Surface(
                                                    color = if (active) KundliColors.Gold else Color.Transparent,
                                                    shape = RoundedCornerShape(9.dp),
                                                    modifier = Modifier
                                                        .weight(1f)
                                                        .clickable { timeCertainty = id },
                                                ) {
                                                    Box(
                                                        modifier = Modifier.padding(vertical = 8.dp),
                                                        contentAlignment = Alignment.Center,
                                                    ) {
                                                        Text(
                                                            text = label,
                                                            style = MaterialTheme.typography.labelMedium,
                                                            color = if (active) KundliColors.OrbInk else KundliColors.TextMuted,
                                                            maxLines = 1,
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }

                                // Side-by-side Tactile Date & Time Drum Picker Cards
                                if (timeCertainty != "unknown") {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    ) {
                                        BirthDatePickerField(
                                            birthDateIso = birthDate,
                                            onDateSelected = { birthDate = it },
                                            modifier = Modifier.weight(1f),
                                        )
                                        BirthTimePickerField(
                                            birthTimeHms = birthTime,
                                            allowSeconds = timeCertainty == "exact",
                                            onTimeSelected = { birthTime = it },
                                            modifier = Modifier.weight(1f),
                                        )
                                    }
                                } else {
                                    BirthDatePickerField(
                                        birthDateIso = birthDate,
                                        onDateSelected = { birthDate = it },
                                    )
                                }

                                // Birth City Card
                                Surface(
                                    color = KundliColors.SurfaceRecessed,
                                    border = BorderStroke(1.dp, KundliColors.SubtleDivider),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { showPlacePicker = true },
                                ) {
                                    Row(
                                        modifier = Modifier.padding(14.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Row(
                                            modifier = Modifier.weight(1f),
                                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            Icon(Icons.Rounded.LocationOn, contentDescription = null, tint = KundliColors.Teal, modifier = Modifier.size(18.dp))
                                            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                                Text(selectedPlace?.name ?: "Select birth city", style = MaterialTheme.typography.titleSmall, color = KundliColors.TextMain, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                                Text(
                                                    text = selectedPlace?.let { String.format(Locale.US, "%.2f°, %.2f° · %s", it.lat, it.lon, it.tzId) }
                                                        ?: "Choose a city for local time",
                                                    style = MonoCitationStyle,
                                                    color = KundliColors.TextMuted,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
                                                )
                                            }
                                        }
                                        Surface(
                                            color = KundliColors.SurfaceAlt,
                                            border = BorderStroke(1.dp, KundliColors.GoldHairline),
                                            shape = RoundedCornerShape(999.dp),
                                        ) {
                                            Text("Edit", style = MaterialTheme.typography.labelSmall, color = KundliColors.Gold, modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp))
                                        }
                                    }
                                }

                                if (showAyanamsaPicker) {
                                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        listOf("lahiri", "kp_new", "kp_old", "raman", "yukteshwar").forEach { ay ->
                                            FilterChip(selected = ayanamsa == ay, onClick = { ayanamsa = ay }, label = { Text(ay.uppercase()) })
                                        }
                                    }
                                }
                            }
                        }

                        Button(
                            enabled = birthDate.isNotEmpty() && selectedPlace != null &&
                                (birthTime.isNotEmpty() || timeCertainty == "unknown"),
                            onClick = {
                                val place = selectedPlace ?: return@Button
                                step = 4
                                onComputeProfile(
                                    OnboardingResult(
                                        name = name.ifBlank { "Native" },
                                        timeCertainty = timeCertainty,
                                        birthDate = birthDate,
                                        birthTime = birthTime,
                                        cityName = place.name,
                                        ayanamsa = ayanamsa,
                                        goals = selectedGoals.toList(),
                                    ),
                                    place,
                                )
                            },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
                        ) {
                            Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Reveal My Natal Sky →", style = MaterialTheme.typography.labelLarge)
                        }
                    }

                    4 -> {
                        Surface(
                            color = KundliColors.Surface,
                            border = BorderStroke(1.dp, KundliColors.GoldHairline),
                            shape = RoundedCornerShape(20.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(
                                modifier = Modifier.padding(22.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(14.dp),
                            ) {
                                AstorayaEmblem(size = 56.dp)
                                Text("Mapping Your Sky", style = MaterialTheme.typography.headlineSmall, color = KundliColors.Gold)
                                if (computing) {
                                    LinearProgressIndicator(
                                        modifier = Modifier.fillMaxWidth().height(4.dp).clip(RoundedCornerShape(3.dp)),
                                        color = KundliColors.Teal,
                                        trackColor = KundliColors.SurfaceRecessed,
                                    )
                                }
                                Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                                    listOf(
                                        "Computing Lahiri Sidereal Longitudes",
                                        "Evaluating 537 Classical Jyotish Rules",
                                        "Aligning Vimshottari & Yogini Dashas",
                                    ).forEach { label ->
                                        Text(
                                            text = if (computedLevel1Json != null) "✓  $label" else "✦  $label",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = if (computedLevel1Json != null) KundliColors.Teal else KundliColors.TextMuted,
                                        )
                                    }
                                }
                                if (computeError != null) {
                                    Surface(
                                        color = KundliColors.SurfaceRecessed,
                                        border = BorderStroke(1.dp, KundliColors.AlertCrimson),
                                        shape = RoundedCornerShape(14.dp),
                                        modifier = Modifier.fillMaxWidth(),
                                    ) {
                                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Text(computeError, style = MaterialTheme.typography.bodySmall, color = KundliColors.AlertCrimson)
                                            Button(onClick = { step = 3 }) { Text("Edit details & retry") }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    5 -> {
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("Your Cosmic Triad", style = MaterialTheme.typography.headlineMedium, color = KundliColors.TextMain)
                            Text(
                                text = DiscoveryPathEngine.formatCombinatorialRarity(lagnaSign, sunSign, moonNak, timeCertainty),
                                style = MonoCitationStyle,
                                color = KundliColors.Gold,
                            )
                        }
                        val triad = listOf(
                            if (timeCertainty == "unknown") "Moon Nakshatra · $moonNak" else "Rising · $lagnaSign",
                            "Moon · $moonSign ($moonNak)",
                            currentChapterSummary,
                        )
                        triad.forEachIndexed { idx, label ->
                            val revealed = triadTappedCount > idx
                            Surface(
                                color = if (revealed) KundliColors.SurfaceAlt else KundliColors.Surface,
                                border = BorderStroke(1.dp, if (revealed) KundliColors.Gold else KundliColors.SubtleDivider),
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { if (!revealed) triadTappedCount = idx + 1 },
                            ) {
                                Row(
                                    modifier = Modifier.padding(16.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(label, style = MaterialTheme.typography.titleSmall, color = KundliColors.TextMain, modifier = Modifier.weight(1f))
                                    Text(
                                        text = if (revealed) "Lit ★" else "Tap to light",
                                        style = MonoCitationStyle,
                                        color = if (revealed) KundliColors.Gold else KundliColors.Teal,
                                    )
                                }
                            }
                        }
                        Button(
                            onClick = { step = 6 },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
                        ) {
                            Text("Continue →", style = MaterialTheme.typography.labelLarge)
                        }
                    }

                    else -> {
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("Verify on a year you remember", style = MaterialTheme.typography.headlineMedium, color = KundliColors.TextMain)
                            Text(
                                text = "Pick any past year to inspect the exact planetary chapter active then.",
                                style = MaterialTheme.typography.bodySmall,
                                color = KundliColors.TextMuted,
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(2020, 2021, 2023, 2025).forEach { yr ->
                                val active = testYear == yr
                                Surface(
                                    color = if (active) KundliColors.Gold else KundliColors.Surface,
                                    border = BorderStroke(1.dp, if (active) KundliColors.Gold else KundliColors.SubtleDivider),
                                    shape = RoundedCornerShape(999.dp),
                                    modifier = Modifier.clickable { testYear = yr },
                                ) {
                                    Text(
                                        text = "$yr",
                                        style = TelemetryNumberStyle,
                                        color = if (active) KundliColors.OrbInk else KundliColors.TextMuted,
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                                    )
                                }
                            }
                        }
                        if (testYear != null) {
                            val dashaText = computedLevel1Json?.let { BundleMappers.lookupDashaForYear(it, testYear!!) }
                                ?: "$testYear: Active Vimshottari chapter computed from your birth star."
                            Surface(
                                color = KundliColors.Surface,
                                border = BorderStroke(1.dp, KundliColors.Teal.copy(alpha = 0.4f)),
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(
                                    text = dashaText,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = KundliColors.Teal,
                                    modifier = Modifier.padding(14.dp),
                                )
                            }
                        }
                        Button(
                            onClick = onComplete,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = KundliColors.Gold, contentColor = KundliColors.OrbInk),
                        ) {
                            Text("Enter Astoraya →", style = MaterialTheme.typography.labelLarge)
                        }
                        TextButton(
                            onClick = onComplete,
                            modifier = Modifier.align(Alignment.CenterHorizontally),
                        ) {
                            Text("Skip for now", color = KundliColors.TextMuted)
                        }
                    }
                }
            }

            // Ultra-Compact Single-Line Minimalist Privacy & Legal Footer
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 10.dp),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Rounded.Lock, contentDescription = null, tint = KundliColors.TextDim, modifier = Modifier.size(11.dp))
                Spacer(Modifier.width(5.dp))
                Text("Private & encrypted · ", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextDim)
                Text(
                    text = "Privacy",
                    style = MaterialTheme.typography.labelSmall,
                    color = KundliColors.Teal,
                    modifier = Modifier.clickable {
                        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://astoraya.com/privacy.html"))) }
                    },
                )
                Text(" · ", style = MaterialTheme.typography.labelSmall, color = KundliColors.TextDim)
                Text(
                    text = "Terms",
                    style = MaterialTheme.typography.labelSmall,
                    color = KundliColors.Teal,
                    modifier = Modifier.clickable {
                        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://astoraya.com/terms.html"))) }
                    },
                )
            }
        }
    }

    if (showPlacePicker) {
        PlacePickerSheet(
            title = "Select Birth City",
            placesService = placesService,
            offlineCities = offlineCities,
            onPlaceSelected = { place ->
                selectedPlace = place
                showPlacePicker = false
            },
            onDismiss = { showPlacePicker = false },
        )
    }
}
