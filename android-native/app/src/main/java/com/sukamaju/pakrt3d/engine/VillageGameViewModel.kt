package com.sukamaju.pakrt3d.engine

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import com.sukamaju.pakrt3d.audio.SoundEngine
import com.sukamaju.pakrt3d.data.SaveManager
import com.sukamaju.pakrt3d.model.ActionOption
import com.sukamaju.pakrt3d.model.ActiveTask
import com.sukamaju.pakrt3d.model.FacilityId
import com.sukamaju.pakrt3d.model.GamePhase
import com.sukamaju.pakrt3d.model.GameUiState
import com.sukamaju.pakrt3d.model.PlayerNeeds
import com.sukamaju.pakrt3d.model.SelectedEntity
import com.sukamaju.pakrt3d.model.SimSpeed
import com.sukamaju.pakrt3d.model.SoundCue
import com.sukamaju.pakrt3d.model.ToastMessage
import com.sukamaju.pakrt3d.model.VillageCatalog
import com.sukamaju.pakrt3d.model.VillageStats
import com.sukamaju.pakrt3d.model.VillagerState
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.min
import kotlin.random.Random

class VillageGameViewModel(application: Application) : AndroidViewModel(application), EngineStateSource {
    private val soundEngine = SoundEngine()
    private val saveManager = SaveManager(application.applicationContext)

    private val lock = Any()
    private var phase: GamePhase = GamePhase.TITLE
    private var speed: SimSpeed = SimSpeed.NORMAL
    private var needs = PlayerNeeds()
    private var stats = VillageStats()
    private val facilities = FacilityId.entries.associateWith { 0 }.toMutableMap()
    private val villagers = VillageCatalog.villagers.map { VillagerState(config = it) }

    private var playerX = -4.5f
    private var playerZ = 1.5f
    private var playerYawDeg = 0f
    private var playerTargetX = -4.5f
    private var playerTargetZ = 1.5f
    private var playerWalkPhase = 0f
    private var playerWalking = false

    private var selected: SelectedEntity? = null
    private var activeTask: ActiveTask? = null
    private var pendingArrival: (() -> Unit)? = null
    private var victoryAcknowledged = false

    private var toastCounter = 0
    private var currentToast: ToastMessage? = null
    private var lastUiEmitMs = 0L

    private val _uiState = MutableStateFlow(buildUiState())
    val uiState: StateFlow<GameUiState> = _uiState.asStateFlow()

    override fun getPhase(): GamePhase = synchronized(lock) { phase }
    override fun getMinuteOfDay(): Float = synchronized(lock) { stats.minuteOfDay }
    override fun getPlayerPos(): Triple<Float, Float, Float> = synchronized(lock) { Triple(playerX, playerZ, playerYawDeg) }
    override fun isPlayerWalking(): Boolean = synchronized(lock) { playerWalking }
    override fun getPlayerWalkPhase(): Float = synchronized(lock) { playerWalkPhase }
    override fun getNeedsAverage(): Float = synchronized(lock) {
        (needs.energi + needs.lapar + needs.sosial + needs.semangat) / 4f
    }

    override fun getVillagerSnapshots(): List<Triple<String, Float, Float>> = synchronized(lock) {
        villagers.map { Triple(it.config.id, it.x, it.z) }
    }

    override fun getVillagerYaw(id: String): Float = synchronized(lock) {
        villagers.find { it.config.id == id }?.yawDeg ?: 0f
    }

    override fun getFacilityLevel(id: FacilityId): Int = synchronized(lock) {
        facilities[id] ?: 0
    }

    override fun getSelected(): SelectedEntity? = synchronized(lock) { selected }

    fun startNewGame() {
        synchronized(lock) {
            phase = GamePhase.PLAYING
            speed = SimSpeed.NORMAL
            needs = PlayerNeeds()
            stats = VillageStats()
            FacilityId.entries.forEach { facilities[it] = 0 }
            villagers.forEach {
                it.x = it.config.spawnX
                it.z = it.config.spawnZ
                it.targetX = it.config.spawnX
                it.targetZ = it.config.spawnZ
                it.friendship = 35
                it.talkedToday = false
            }
            playerX = -4.5f; playerZ = 1.5f
            playerTargetX = -4.5f; playerTargetZ = 1.5f
            selected = null
            activeTask = null
            pendingArrival = null
            victoryAcknowledged = false
            pushToast("Selamat menjabat, Pak RT! Ketuk warga atau bangunan untuk mulai.", false)
            soundEngine.play(SoundCue.CHIME)
            emitUiLocked(true)
        }
    }

    fun continueSavedGame() {
        val loaded = saveManager.load() ?: return startNewGame()
        synchronized(lock) {
            needs = loaded.needs
            stats = loaded.stats
            loaded.facilities.forEach { (id, lvl) -> facilities[id] = lvl }
            villagers.forEach { it.friendship = loaded.friendships[it.config.id] ?: 35 }
            victoryAcknowledged = loaded.victoryAcknowledged
            phase = GamePhase.PLAYING
            speed = SimSpeed.NORMAL
            selected = null
            activeTask = null
            pushToast("Melanjutkan Hari ke-${stats.day} di RT 04 Sukamaju.", false)
            soundEngine.play(SoundCue.CHIME)
            emitUiLocked(true)
        }
    }

    fun saveGame() {
        synchronized(lock) {
            val friendships = villagers.associate { it.config.id to it.friendship }
            saveManager.save(needs, stats, facilities.toMap(), friendships, victoryAcknowledged)
            soundEngine.play(SoundCue.CLICK)
            pushToast("Progres RT 04 berhasil disimpan!", false)
            emitUiLocked(true)
        }
    }

    fun setPhase(next: GamePhase) {
        synchronized(lock) {
            phase = next
            emitUiLocked(true)
        }
    }

    fun setSpeed(next: SimSpeed) {
        synchronized(lock) {
            speed = next
            soundEngine.play(SoundCue.CLICK)
            emitUiLocked(true)
        }
    }

    fun toggleMute() {
        synchronized(lock) {
            soundEngine.muted = !soundEngine.muted
            emitUiLocked(true)
        }
    }

    fun selectEntity(entity: SelectedEntity?) {
        synchronized(lock) {
            selected = entity
            soundEngine.play(SoundCue.CLICK)
            emitUiLocked(true)
        }
    }

    fun walkTo(x: Float, z: Float) {
        synchronized(lock) {
            selected = null
            walkPlayerToLocked(x.coerceIn(-19f, 19f), z.coerceIn(-18f, 20f), null)
            emitUiLocked(true)
        }
    }

    fun triggerBuildingAction(buildingId: String, action: ActionOption) {
        synchronized(lock) {
            val building = VillageCatalog.buildings.find { it.id == buildingId } ?: return
            if (action.kasDelta < 0 && stats.kasRT < -action.kasDelta) {
                pushToast("Kas RT tidak mencukupi untuk kegiatan ini!", true)
                emitUiLocked(true)
                return
            }
            if (action.energyDelta < 0 && needs.energi < 10f) {
                pushToast("Pak RT kelelahan! Istirahat dulu di Rumah Dinas.", true)
                emitUiLocked(true)
                return
            }
            walkPlayerToLocked(building.interactX, building.interactZ) {
                activeTask = ActiveTask(
                    label = action.label,
                    targetType = "building",
                    targetId = buildingId,
                    duration = action.durationSec,
                    action = action
                )
            }
            emitUiLocked(true)
        }
    }

    fun interactWithVillager(villagerId: String, mode: String) {
        synchronized(lock) {
            val villager = villagers.find { it.config.id == villagerId } ?: return
            val action = when (mode) {
                "sapa" -> ActionOption("sapa", "Ngobrol dengan ${villager.config.name}", "Silaturahmi", 2.5f, -5f, -2f, 24f, 12f, 0, 14, 4, SoundCue.SOCIAL, "social")
                "bantu" -> ActionOption("bantu", "Teken Surat ${villager.config.name}", "Pelayanan", 3.0f, -12f, -4f, 16f, 8f, 35, 24, 6, SoundCue.CHIME, "work")
                else -> ActionOption("aspirasi", "Dengar Aspirasi ${villager.config.name}", "Aspirasi", 2.3f, -6f, -2f, 18f, 10f, 15, 18, 5, SoundCue.SOCIAL, "social")
            }
            villager.targetX = villager.x
            villager.targetZ = villager.z
            villager.waitTimer = 6f

            val ang = atan2((playerZ - villager.z).toDouble(), (playerX - villager.x).toDouble())
            val tx = (villager.x + kotlin.math.cos(ang) * 1.4).toFloat().coerceIn(-19f, 19f)
            val tz = (villager.z + kotlin.math.sin(ang) * 1.4).toFloat().coerceIn(-18f, 20f)
            walkPlayerToLocked(tx, tz) {
                playerYawDeg = Math.toDegrees(atan2((villager.x - playerX).toDouble(), (villager.z - playerZ).toDouble())).toFloat()
                villager.yawDeg = Math.toDegrees(atan2((playerX - villager.x).toDouble(), (playerZ - villager.z).toDouble())).toFloat()
                activeTask = ActiveTask(
                    label = action.label,
                    targetType = "villager",
                    targetId = villagerId,
                    duration = action.durationSec,
                    action = action
                )
            }
            emitUiLocked(true)
        }
    }

    fun buildOrUpgradeFacility(facilityId: FacilityId) {
        synchronized(lock) {
            val cfg = VillageCatalog.facilities.find { it.id == facilityId } ?: return
            val curLvl = facilities[facilityId] ?: 0
            if (curLvl >= 2) {
                pushToast("${cfg.name} sudah level maksimal!", false)
                emitUiLocked(true)
                return
            }
            val cost = if (curLvl == 0) cfg.cost else cfg.upgradeCost
            if (stats.kasRT < cost) {
                pushToast("Kas RT kurang! Butuh Rp $cost untuk ${cfg.name}.", true)
                emitUiLocked(true)
                return
            }
            if (needs.energi < cfg.energyCost) {
                pushToast("Energi Pak RT kurang untuk membangun. Istirahat dulu!", true)
                emitUiLocked(true)
                return
            }

            val ax = (cfg.x + if (cfg.x > 0) -2.8f else 2.8f).coerceIn(-19f, 19f)
            val az = (cfg.z + if (cfg.z > 15) -3.0f else 2.6f).coerceIn(-18f, 20f)
            walkPlayerToLocked(ax, az) {
                activeTask = ActiveTask(
                    label = if (curLvl == 0) "Bangun ${cfg.name}" else "Upgrade ${cfg.name} Lv.2",
                    targetType = "facility",
                    targetId = facilityId.name,
                    duration = 4.0f,
                    facilityId = facilityId
                )
            }
            emitUiLocked(true)
        }
    }

    private fun walkPlayerToLocked(x: Float, z: Float, onArrive: (() -> Unit)?) {
        playerTargetX = x
        playerTargetZ = z
        pendingArrival = onArrive
        activeTask = null
    }

    override fun stepSimulation(dtSec: Float) {
        synchronized(lock) {
            if (phase == GamePhase.TITLE) {
                stepVillagersLocked(dtSec * 0.7f)
                return
            }
            if (phase != GamePhase.PLAYING || speed == SimSpeed.PAUSE) return

            val simDt = dtSec * speed.multiplier
            stepClockAndNeedsLocked(simDt)
            stepPlayerLocked(simDt)
            stepVillagersLocked(simDt)
            emitUiLocked(false)
        }
    }

    private fun stepClockAndNeedsLocked(simDt: Float) {
        val prevMinute = stats.minuteOfDay
        var nextMinute = prevMinute + simDt * 2.4f
        var nextDay = stats.day
        if (nextMinute >= 1440f) {
            nextMinute -= 1440f
            nextDay += 1
        }

        var nextKas = stats.kasRT
        if (prevMinute < 360f && nextMinute >= 360f) {
            var facIncome = 0
            for (f in VillageCatalog.facilities) {
                val lvl = facilities[f.id] ?: 0
                if (lvl > 0) facIncome += f.dailyIncome * lvl
            }
            val iuran = 45 + (stats.harmony * 0.6f).toInt() + stats.level * 15
            val total = facIncome + iuran
            nextKas += total
            villagers.forEach { it.talkedToday = false }
            soundEngine.play(SoundCue.CHIME)
            pushToast("Pagi Hari ke-$nextDay! Pemasukan Iuran & Fasilitas: +Rp $total", false)
        }

        stats = stats.copy(day = nextDay, minuteOfDay = nextMinute, kasRT = nextKas)
        needs = needs.copy(
            energi = (needs.energi - simDt * 0.28f).coerceIn(0f, 100f),
            lapar = (needs.lapar - simDt * 0.34f).coerceIn(0f, 100f),
            sosial = (needs.sosial - simDt * 0.22f).coerceIn(0f, 100f),
            semangat = (needs.semangat - simDt * 0.20f).coerceIn(0f, 100f)
        )
    }

    private fun stepPlayerLocked(simDt: Float) {
        val dx = playerTargetX - playerX
        val dz = playerTargetZ - playerZ
        val dist = hypot(dx, dz)

        if (dist > 0.14f) {
            playerWalking = true
            val spd = if (needs.energi < 15f) 3.2f else 4.8f
            val step = min(dist, spd * simDt)
            playerX += (dx / dist) * step
            playerZ += (dz / dist) * step
            playerYawDeg = Math.toDegrees(atan2(dx.toDouble(), dz.toDouble())).toFloat()
            playerWalkPhase += simDt * 11f
        } else {
            playerWalking = false
            val arrive = pendingArrival
            if (arrive != null) {
                pendingArrival = null
                arrive()
            } else {
                val task = activeTask
                if (task != null) {
                    task.progress += simDt / task.duration
                    if (task.progress >= 1f) {
                        completeTaskLocked(task)
                    }
                }
            }
        }
    }

    private fun completeTaskLocked(task: ActiveTask) {
        activeTask = null
        val facId = task.facilityId
        if (task.targetType == "facility" && facId != null) {
            val cfg = VillageCatalog.facilities.find { it.id == facId } ?: return
            val curLvl = facilities[facId] ?: 0
            val cost = if (curLvl == 0) cfg.cost else cfg.upgradeCost
            if (stats.kasRT >= cost && curLvl < 2) {
                facilities[facId] = curLvl + 1
                needs = needs.copy(
                    energi = (needs.energi - cfg.energyCost).coerceAtLeast(0f),
                    semangat = (needs.semangat + 18f).coerceAtMost(100f)
                )
                stats = stats.copy(
                    kasRT = stats.kasRT - cost,
                    harmony = (stats.harmony + cfg.harmonyBonus).coerceAtMost(100)
                )
                soundEngine.play(SoundCue.BUILD)
                gainXpLocked(if (curLvl == 0) cfg.xpReward else (cfg.xpReward * 0.85f).toInt())
                pushToast(if (curLvl == 0) "${cfg.name} selesai dibangun!" else "${cfg.name} di-upgrade ke Lv.2!", false)
            }
            emitUiLocked(true)
            return
        }

        val act = task.action ?: return
        needs = needs.copy(
            energi = (needs.energi + act.energyDelta).coerceIn(0f, 100f),
            lapar = (needs.lapar + act.laparDelta).coerceIn(0f, 100f),
            sosial = (needs.sosial + act.sosialDelta).coerceIn(0f, 100f),
            semangat = (needs.semangat + act.semangatDelta).coerceIn(0f, 100f)
        )
        stats = stats.copy(
            kasRT = (stats.kasRT + act.kasDelta).coerceAtLeast(0),
            harmony = (stats.harmony + act.harmonyDelta).coerceIn(0, 100)
        )

        if (task.targetType == "villager") {
            val v = villagers.find { it.config.id == task.targetId }
            if (v != null) {
                v.friendship = (v.friendship + if (v.talkedToday) 6 else 14).coerceAtMost(100)
                v.talkedToday = true
                if (act.id == "aspirasi") {
                    val done = (facilities[v.config.preferredFacility] ?: 0) > 0
                    pushToast("${v.config.name}: \"${if (done) v.config.wishFulfilled else v.config.wishPending}\"", false)
                } else {
                    pushToast("${act.label} selesai! (+${act.xpDelta} XP)", false)
                }
            }
        } else {
            pushToast("${act.label} selesai!", false)
        }

        soundEngine.play(act.sound)
        gainXpLocked(act.xpDelta)
        emitUiLocked(true)
    }

    private fun gainXpLocked(amount: Int) {
        val nextXp = stats.xp + amount
        var nextLevel = 1
        for (i in VillageCatalog.levelThresholds.indices.reversed()) {
            if (nextXp >= VillageCatalog.levelThresholds[i]) {
                nextLevel = i + 1
                break
            }
        }
        val leveledUp = nextLevel > stats.level
        stats = stats.copy(
            xp = nextXp,
            level = nextLevel,
            kasRT = stats.kasRT + if (leveledUp) 150 else 0
        )
        if (leveledUp) {
            soundEngine.play(SoundCue.LEVEL_UP)
            pushToast("NAIK LEVEL! RT 04 naik ke Level $nextLevel (+Rp 150 Bonus Kas)!", false)
            if (nextLevel >= 5 && !victoryAcknowledged) {
                victoryAcknowledged = true
                phase = GamePhase.VICTORY
            }
        }
    }

    private fun stepVillagersLocked(simDt: Float) {
        val waypoints = mutableListOf(
            -1.5f to 0.5f,
            1.8f to 1.2f,
            6.8f to 1.2f,
            0f to -4.5f,
            2.0f to 9.5f,
            -7.5f to 9.0f,
            8.0f to 10.5f
        )
        if ((facilities[FacilityId.LAPANGAN_VOLI] ?: 0) > 0) waypoints.add(-12.5f to -9.5f)
        if ((facilities[FacilityId.POS_POSYANDU] ?: 0) > 0) waypoints.add(-11.5f to 7.5f)

        for (v in villagers) {
            val dx = v.targetX - v.x
            val dz = v.targetZ - v.z
            val dist = hypot(dx, dz)
            if (dist > 0.15f) {
                val step = min(dist, 2.2f * simDt)
                v.x += (dx / dist) * step
                v.z += (dz / dist) * step
                v.yawDeg = Math.toDegrees(atan2(dx.toDouble(), dz.toDouble())).toFloat()
                v.walkPhase += simDt * 7.5f
            } else {
                v.waitTimer -= simDt
                if (v.waitTimer <= 0f) {
                    val wp = waypoints[Random.nextInt(waypoints.size)]
                    v.targetX = wp.first + (Random.nextFloat() - 0.5f) * 2.2f
                    v.targetZ = wp.second + (Random.nextFloat() - 0.5f) * 2.2f
                    v.waitTimer = 2.5f + Random.nextFloat() * 4.5f
                }
            }
        }
    }

    private fun pushToast(text: String, isWarning: Boolean) {
        toastCounter++
        currentToast = ToastMessage(toastCounter, text, isWarning)
    }

    private fun emitUiLocked(force: Boolean) {
        val now = System.currentTimeMillis()
        if (!force && now - lastUiEmitMs < 130L) return
        lastUiEmitMs = now
        _uiState.value = buildUiState()
    }

    private fun buildUiState(): GameUiState {
        val builtCount = facilities.values.count { it > 0 }
        val mission = when {
            builtCount == 0 -> "Misi: Kumpulkan Kas & bangun Lampu Jalan Surya pertama di RT 04!"
            stats.level < 3 -> "Misi: Bangun fasilitas & layani warga menuju RT Mandiri."
            stats.level < 5 -> "Misi Utama: Wujudkan RT 04 Teladan Nusantara (Level 5)!"
            else -> "Luar biasa! RT 04 sudah menjadi RT Teladan Nusantara."
        }
        return GameUiState(
            phase = phase,
            speed = speed,
            needs = needs,
            stats = stats,
            facilities = facilities.toMap(),
            villagers = villagers.map { it.copy() },
            selected = selected,
            activeTask = activeTask?.copy(),
            missionText = mission,
            toast = currentToast,
            hasSave = saveManager.hasSave(),
            muted = soundEngine.muted
        )
    }
}
