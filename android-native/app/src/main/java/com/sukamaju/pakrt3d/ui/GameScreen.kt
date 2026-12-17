package com.sukamaju.pakrt3d.ui

import android.annotation.SuppressLint
import android.opengl.GLSurfaceView
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.sukamaju.pakrt3d.engine.VillageGameViewModel
import com.sukamaju.pakrt3d.engine.VillageRenderer
import com.sukamaju.pakrt3d.model.GamePhase
import com.sukamaju.pakrt3d.model.SelectedEntity
import com.sukamaju.pakrt3d.model.SimSpeed
import com.sukamaju.pakrt3d.model.VillageCatalog
import kotlin.math.hypot

private val BgDark = Color(0xEC132217)
private val BgPanel = Color(0xFF0D1911)
private val GoldBorder = Color(0x66FBBF24)
private val EmeraldBtn = Color(0xFF059669)
private val GoldText = Color(0xFFFDE68A)

@SuppressLint("ClickableViewAccessibility")
@Composable
fun GameScreen(viewModel: VillageGameViewModel) {
    val ui by viewModel.uiState.collectAsState()
    val renderer = remember { VillageRenderer(viewModel) }
    var dockCollapsed by remember { mutableStateOf(false) }
    var activeTab by remember { mutableStateOf(0) } // 0 = Aksi, 1 = Bangun RT, 2 = Warga
    var showHelp by remember { mutableStateOf(false) }

    androidx.compose.runtime.LaunchedEffect(ui.selected) {
        if (ui.selected != null) {
            activeTab = 0
            dockCollapsed = false
        }
    }

    Box(modifier = Modifier.fillMaxSize().background(Color(0xFF162419))) {
        // Native OpenGL ES 3.0 Surface
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                GLSurfaceView(ctx).apply {
                    setEGLContextClientVersion(3)
                    setRenderer(renderer)
                    renderMode = GLSurfaceView.RENDERMODE_CONTINUOUSLY

                    var downX = 0f
                    var downY = 0f
                    var lastX = 0f
                    var lastY = 0f
                    var movedDist = 0f
                    var isScaling = false

                    val scaleDetector = ScaleGestureDetector(
                        ctx,
                        object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
                            override fun onScale(detector: ScaleGestureDetector): Boolean {
                                queueEvent { renderer.zoomBy(detector.scaleFactor) }
                                return true
                            }
                        }
                    )

                    setOnTouchListener { _, event ->
                        scaleDetector.onTouchEvent(event)
                        when (event.actionMasked) {
                            MotionEvent.ACTION_DOWN -> {
                                downX = event.x
                                downY = event.y
                                lastX = event.x
                                lastY = event.y
                                movedDist = 0f
                                isScaling = false
                            }
                            MotionEvent.ACTION_POINTER_DOWN -> {
                                isScaling = true
                                lastX = (event.getX(0) + event.getX(1)) * 0.5f
                                lastY = (event.getY(0) + event.getY(1)) * 0.5f
                            }
                            MotionEvent.ACTION_MOVE -> {
                                if (event.pointerCount >= 2) {
                                    val cx = (event.getX(0) + event.getX(1)) * 0.5f
                                    val cy = (event.getY(0) + event.getY(1)) * 0.5f
                                    val pdx = cx - lastX
                                    val pdy = cy - lastY
                                    queueEvent { renderer.panBy(pdx, pdy) }
                                    lastX = cx
                                    lastY = cy
                                    movedDist = 999f
                                } else if (!isScaling && ui.phase == GamePhase.PLAYING) {
                                    val dx = event.x - lastX
                                    val dy = event.y - lastY
                                    movedDist += hypot(dx, dy)
                                    if (movedDist > 12f) {
                                        queueEvent { renderer.orbitBy(dx, dy) }
                                    }
                                    lastX = event.x
                                    lastY = event.y
                                }
                            }
                            MotionEvent.ACTION_UP -> {
                                if (ui.phase == GamePhase.PLAYING && !isScaling && movedDist <= 14f) {
                                    val tapX = downX
                                    val tapY = downY
                                    queueEvent {
                                        val (sel, ground) = renderer.pickAtScreen(tapX, tapY)
                                        if (sel != null) {
                                            viewModel.selectEntity(sel)
                                        } else if (ground != null) {
                                            viewModel.walkTo(ground.first, ground.second)
                                        }
                                    }
                                }
                            }
                        }
                        true
                    }
                }
            }
        )

        if (ui.phase == GamePhase.TITLE) {
            TitleOverlay(
                hasSave = ui.hasSave,
                onStartNew = { viewModel.startNewGame() },
                onContinue = { viewModel.continueSavedGame() }
            )
        } else {
            // Top HUD row
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                // Top-left Telemetry
                Column(
                    modifier = Modifier
                        .widthIn(max = 310.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(BgDark)
                        .border(1.dp, GoldBorder, RoundedCornerShape(12.dp))
                        .padding(horizontal = 12.dp, vertical = 8.dp)
                ) {
                    val hour = (ui.stats.minuteOfDay.toInt() / 60) % 24
                    val min = ui.stats.minuteOfDay.toInt() % 60
                    val clockStr = "%02d:%02d".format(hour, min)
                    Text(
                        text = "Hari ${ui.stats.day} · $clockStr · Rp ${ui.stats.kasRT} · Rukun ${ui.stats.harmony}%",
                        color = GoldText,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(Modifier.height(3.dp))
                    Text(
                        text = "Lv.${ui.stats.level} ${VillageCatalog.levelTitles[ui.stats.level - 1]} (${ui.stats.xp} XP)",
                        color = Color(0xFFA7F3D0),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Spacer(Modifier.height(3.dp))
                    Text(
                        text = ui.missionText,
                        color = Color(0xFFD1FAE5),
                        fontSize = 10.sp,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                // Top-right Controls
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(BgDark)
                        .border(1.dp, GoldBorder, RoundedCornerShape(12.dp))
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    TextButton(onClick = { viewModel.saveGame() }) {
                        Text("Simpan", color = Color(0xFFA7F3D0), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                    TextButton(onClick = { viewModel.toggleMute() }) {
                        Text(if (ui.muted) "Bisu" else "Suara", color = GoldText, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                    TextButton(onClick = { showHelp = true }) {
                        Text("Info", color = GoldText, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                    TextButton(onClick = { viewModel.setPhase(GamePhase.PAUSED) }) {
                        Text("Jeda", color = Color(0xFFFCA5A5), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }

            // Toast Banner
            ui.toast?.let { toast ->
                if (ui.phase == GamePhase.PLAYING) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.TopCenter)
                            .padding(top = 14.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (toast.isWarning) Color(0xFF3F1518) else Color(0xFF112819))
                            .border(1.dp, if (toast.isWarning) Color(0xFFF87171) else Color(0xFF34D399), RoundedCornerShape(10.dp))
                            .padding(horizontal = 14.dp, vertical = 7.dp)
                    ) {
                        Text(toast.text, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }

            // Collapsible Bottom Sims Dock
            Column(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = 10.dp, start = 12.dp, end = 12.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(topStart = 8.dp, topEnd = 8.dp))
                        .background(BgDark)
                        .border(1.dp, GoldBorder, RoundedCornerShape(topStart = 8.dp, topEnd = 8.dp))
                        .clickable { dockCollapsed = !dockCollapsed }
                        .padding(horizontal = 14.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = if (dockCollapsed) "▲ Tampilkan Panel RT" else "▼ Sembunyikan HUD",
                        color = GoldText,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold
                    )
                }

                if (!dockCollapsed) {
                    Row(
                        modifier = Modifier
                            .widthIn(max = 880.dp)
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(BgDark)
                            .border(1.dp, GoldBorder, RoundedCornerShape(14.dp))
                            .padding(10.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // Pak RT Needs Column
                        Column(
                            modifier = Modifier
                                .width(190.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(BgPanel)
                                .padding(8.dp)
                        ) {
                            Text("Pak Budi · Ketua RT", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            ui.activeTask?.let { task ->
                                Text(task.label, color = GoldText, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Spacer(Modifier.height(3.dp))
                                LinearProgressIndicator(
                                    progress = { task.progress.coerceIn(0f, 1f) },
                                    modifier = Modifier.fillMaxWidth().height(4.dp),
                                    color = Color(0xFF34D399)
                                )
                            }
                            Spacer(Modifier.height(4.dp))
                            NeedBar("Energi", ui.needs.energi)
                            NeedBar("Kenyang", ui.needs.lapar)
                            NeedBar("Sosial", ui.needs.sosial)
                            NeedBar("Semangat", ui.needs.semangat)
                        }

                        // Action / Bangun / Warga Panel
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    TabChip("Aksi", activeTab == 0) { activeTab = 0 }
                                    TabChip("Bangun RT", activeTab == 1) { activeTab = 1 }
                                    TabChip("Warga", activeTab == 2) { activeTab = 2 }
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    SpeedChip("||", ui.speed == SimSpeed.PAUSE) { viewModel.setSpeed(SimSpeed.PAUSE) }
                                    SpeedChip("1x", ui.speed == SimSpeed.NORMAL) { viewModel.setSpeed(SimSpeed.NORMAL) }
                                    SpeedChip("2x", ui.speed == SimSpeed.FAST) { viewModel.setSpeed(SimSpeed.FAST) }
                                    SpeedChip("3x", ui.speed == SimSpeed.ULTRA) { viewModel.setSpeed(SimSpeed.ULTRA) }
                                }
                            }
                            Spacer(Modifier.height(6.dp))
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(BgPanel)
                                    .padding(8.dp)
                            ) {
                                when (activeTab) {
                                    0 -> ContextActionsRow(ui.selected, ui.facilities, viewModel)
                                    1 -> BuildFacilitiesRow(ui.facilities, ui.stats.kasRT, viewModel)
                                    else -> VillagersListRow(ui.villagers, viewModel) { activeTab = 0 }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Pause Modal
        if (ui.phase == GamePhase.PAUSED) {
            AlertDialog(
                onDismissRequest = { viewModel.setPhase(GamePhase.PLAYING) },
                title = { Text("Permainan Dijeda") },
                text = { Text("Hari ke-${ui.stats.day} · Kas RT Rp ${ui.stats.kasRT} · Level ${ui.stats.level}") },
                confirmButton = {
                    Button(onClick = { viewModel.setPhase(GamePhase.PLAYING) }) { Text("Lanjutkan") }
                },
                dismissButton = {
                    Row {
                        TextButton(onClick = { viewModel.startNewGame() }) { Text("Ulang") }
                        TextButton(onClick = { viewModel.setPhase(GamePhase.TITLE) }) { Text("Menu Awal") }
                    }
                }
            )
        }

        // Victory Modal
        if (ui.phase == GamePhase.VICTORY) {
            AlertDialog(
                onDismissRequest = { viewModel.setPhase(GamePhase.PLAYING) },
                title = { Text("RT 04 Teladan Nusantara!") },
                text = { Text("Selamat Pak RT! Desa Sukamaju berhasil mencapai Level 5 dalam ${ui.stats.day} hari dengan Kerukunan ${ui.stats.harmony}%.") },
                confirmButton = {
                    Button(onClick = { viewModel.setPhase(GamePhase.PLAYING) }) { Text("Lanjut Kelola Desa") }
                },
                dismissButton = {
                    TextButton(onClick = { viewModel.startNewGame() }) { Text("Main Baru") }
                }
            )
        }

        // Help Modal
        if (showHelp) {
            AlertDialog(
                onDismissRequest = { showHelp = false },
                title = { Text("Panduan Ketua RT 04") },
                text = {
                    Text(
                        "• Ketuk tanah untuk berjalan, ketuk bangunan/warga/lahan untuk beraksi.\n" +
                        "• Geser 1 jari untuk memutar kamera, cubit/geser 2 jari untuk zoom & geser.\n" +
                        "• Jaga Energi, Kenyang, Sosial, dan Semangat Pak RT sambil membangun 6 fasilitas desa!"
                    )
                },
                confirmButton = {
                    Button(onClick = { showHelp = false }) { Text("Mengerti") }
                }
            )
        }
    }
}

@Composable
private fun TitleOverlay(hasSave: Boolean, onStartNew: () -> Unit, onContinue: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0x660B150E))
            .padding(24.dp)
    ) {
        Column(
            modifier = Modifier.align(Alignment.Center),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("PAK RT 04", color = GoldText, fontSize = 36.sp, fontWeight = FontWeight.ExtraBold)
            Text("DESA SUKAMAJU · SIMULASI 3D", color = Color(0xFF86EFAC), fontSize = 13.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(14.dp))
            Text(
                "Pimpin warga RT 04, kelola kebutuhan harian, dan bangun desa menjadi RT Teladan.",
                color = Color.White,
                fontSize = 13.sp
            )
            Spacer(Modifier.height(20.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                if (hasSave) {
                    Button(
                        onClick = onContinue,
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldBtn)
                    ) {
                        Text("Lanjutkan Menjabat", fontWeight = FontWeight.Bold)
                    }
                }
                OutlinedButton(onClick = onStartNew) {
                    Text(if (hasSave) "Desa Baru" else "Mulai Menjabat", color = GoldText, fontWeight = FontWeight.Bold)
                }
            }
            Spacer(Modifier.height(12.dp))
            Text(
                "Ketuk Tanah Jalan · Ketuk Objek Aksi · Geser 1 Jari Putar · 2 Jari Zoom/Geser",
                color = Color(0xFFD1FAE5),
                fontSize = 11.sp
            )
        }
    }
}

@Composable
private fun NeedBar(label: String, value: Float) {
    val color = when {
        value >= 60f -> Color(0xFF22C55E)
        value >= 30f -> Color(0xFFFBBF24)
        else -> Color(0xFFEF4444)
    }
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 1.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, color = Color(0xFFD1FAE5), fontSize = 9.sp, modifier = Modifier.width(52.dp))
        LinearProgressIndicator(
            progress = { (value / 100f).coerceIn(0f, 1f) },
            modifier = Modifier.weight(1f).height(5.dp).clip(RoundedCornerShape(3.dp)),
            color = color,
            trackColor = Color(0xFF1E3A26)
        )
    }
}

@Composable
private fun TabChip(label: String, active: Boolean, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(if (active) EmeraldBtn else Color(0xFF132217))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 4.dp)
    ) {
        Text(label, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun SpeedChip(label: String, active: Boolean, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(if (active) Color(0xFFD97706) else Color(0xFF132217))
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 4.dp)
    ) {
        Text(label, color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun ContextActionsRow(
    selected: SelectedEntity?,
    facilities: Map<com.sukamaju.pakrt3d.model.FacilityId, Int>,
    viewModel: VillageGameViewModel
) {
    when (selected) {
        is SelectedEntity.Building -> {
            val b = VillageCatalog.buildings.find { it.id == selected.id } ?: return
            Column {
                Text("${b.name} — ${b.subtitle}", color = GoldText, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(4.dp))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(b.actions) { act ->
                        ActionTile(act.label, act.sublabel) { viewModel.triggerBuildingAction(b.id, act) }
                    }
                }
            }
        }
        is SelectedEntity.Villager -> {
            val v = VillageCatalog.villagers.find { it.id == selected.id } ?: return
            Column {
                Text("${v.name} (${v.role})", color = GoldText, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(4.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ActionTile("Sapa & Ngobrol", "+24 Sosial, +14 XP") { viewModel.interactWithVillager(v.id, "sapa") }
                    ActionTile("Teken Surat", "+Rp 35 Kas, +24 XP") { viewModel.interactWithVillager(v.id, "bantu") }
                    ActionTile("Tanya Aspirasi", "+Rp 15 Kas, +18 XP") { viewModel.interactWithVillager(v.id, "aspirasi") }
                }
            }
        }
        is SelectedEntity.Facility -> {
            val f = VillageCatalog.facilities.find { it.id == selected.id } ?: return
            val lvl = facilities[f.id] ?: 0
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("${f.name} (${if (lvl == 0) "Lahan Kosong" else "Lv.$lvl"})", color = GoldText, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    Text(f.shortDesc, color = Color(0xFFD1FAE5), fontSize = 10.sp)
                }
                if (lvl < 2) {
                    val cost = if (lvl == 0) f.cost else f.upgradeCost
                    Button(
                        onClick = { viewModel.buildOrUpgradeFacility(f.id) },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFF59E0B))
                    ) {
                        Text(if (lvl == 0) "Bangun Rp $cost" else "Upgrade Rp $cost", color = Color.Black, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
                    }
                }
            }
        }
        null -> {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(VillageCatalog.buildings.take(4)) { b ->
                    ActionTile(b.name, b.subtitle) { viewModel.selectEntity(SelectedEntity.Building(b.id)) }
                }
            }
        }
    }
}

@Composable
private fun BuildFacilitiesRow(
    facilities: Map<com.sukamaju.pakrt3d.model.FacilityId, Int>,
    kasRT: Int,
    viewModel: VillageGameViewModel
) {
    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        items(VillageCatalog.facilities) { f ->
            val lvl = facilities[f.id] ?: 0
            val nextCost = if (lvl == 0) f.cost else f.upgradeCost
            val subtitle = if (lvl >= 2) "Maksimal" else "${if (lvl == 0) "Bangun" else "Upgrade"} Rp $nextCost"
            ActionTile(
                title = f.name,
                subtitle = subtitle,
                highlight = lvl < 2 && kasRT >= nextCost
            ) { viewModel.buildOrUpgradeFacility(f.id) }
        }
    }
}

@Composable
private fun VillagersListRow(
    villagers: List<com.sukamaju.pakrt3d.model.VillagerState>,
    viewModel: VillageGameViewModel,
    onPicked: () -> Unit
) {
    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        items(villagers) { v ->
            ActionTile(v.config.name, "${v.config.role} · Akrab ${v.friendship}%") {
                viewModel.selectEntity(SelectedEntity.Villager(v.config.id))
                onPicked()
            }
        }
    }
}

@Composable
private fun ActionTile(title: String, subtitle: String, highlight: Boolean = true, onClick: () -> Unit) {
    Column(
        modifier = Modifier
            .widthIn(min = 132.dp, max = 168.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(if (highlight) Color(0xFF193020) else Color(0xFF1A221D))
            .border(1.dp, Color(0x5534D399), RoundedCornerShape(8.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 7.dp)
    ) {
        Text(title, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(subtitle, color = GoldText, fontSize = 9.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}
