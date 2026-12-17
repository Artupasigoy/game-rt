package com.sukamaju.pakrt3d.model

enum class GamePhase { TITLE, PLAYING, PAUSED, VICTORY }

enum class SimSpeed(val multiplier: Float) {
    PAUSE(0f),
    NORMAL(1f),
    FAST(2f),
    ULTRA(3f)
}

enum class FacilityId(val displayName: String) {
    LAMPU_JALAN("Lampu Jalan Surya"),
    BANK_SAMPAH("Bank Sampah & Kompos"),
    POS_POSYANDU("Taman Baca & Posyandu"),
    KEBUN_GIZI("Kebun Gizi & Irigasi"),
    LAPANGAN_VOLI("Lapangan Voli 17-an"),
    GAPURA_PAVING("Gapura & Paving Jalan")
}

enum class BuildingType {
    RUMAH_RT, BALAI_RT, POS_RONDA, WARUNG, RUMAH_WARGA
}

enum class HatType {
    NONE, CAPING, PECI, HIJAB, TOPI
}

enum class SoundCue {
    CLICK, CHIME, KENTONGAN, EAT, WORK, SOCIAL, BUILD, LEVEL_UP
}

data class PlayerNeeds(
    val energi: Float = 88f,
    val lapar: Float = 82f,
    val sosial: Float = 70f,
    val semangat: Float = 84f
)

data class ActionOption(
    val id: String,
    val label: String,
    val sublabel: String,
    val durationSec: Float,
    val energyDelta: Float,
    val laparDelta: Float,
    val sosialDelta: Float,
    val semangatDelta: Float,
    val kasDelta: Int,
    val xpDelta: Int,
    val harmonyDelta: Int,
    val sound: SoundCue,
    val animType: String
)

data class BuildingInfo(
    val id: String,
    val type: BuildingType,
    val name: String,
    val subtitle: String,
    val x: Float,
    val z: Float,
    val interactX: Float,
    val interactZ: Float,
    val rotYDeg: Float,
    val actions: List<ActionOption>
)

data class FacilityConfig(
    val id: FacilityId,
    val name: String,
    val shortDesc: String,
    val cost: Int,
    val upgradeCost: Int,
    val xpReward: Int,
    val harmonyBonus: Int,
    val dailyIncome: Int,
    val energyCost: Float,
    val x: Float,
    val z: Float,
    val rotYDeg: Float
)

data class VillagerConfig(
    val id: String,
    val name: String,
    val role: String,
    val shirtColor: Long,
    val pantsColor: Long,
    val skinColor: Long,
    val hatType: HatType,
    val spawnX: Float,
    val spawnZ: Float,
    val wishPending: String,
    val wishFulfilled: String,
    val preferredFacility: FacilityId
)

data class VillagerState(
    val config: VillagerConfig,
    var x: Float = config.spawnX,
    var z: Float = config.spawnZ,
    var targetX: Float = config.spawnX,
    var targetZ: Float = config.spawnZ,
    var yawDeg: Float = 0f,
    var waitTimer: Float = 1.5f,
    var walkPhase: Float = 0f,
    var friendship: Int = 35,
    var talkedToday: Boolean = false
)

sealed class SelectedEntity {
    data class Building(val id: String) : SelectedEntity()
    data class Villager(val id: String) : SelectedEntity()
    data class Facility(val id: FacilityId) : SelectedEntity()
}

data class ActiveTask(
    val label: String,
    val targetType: String,
    val targetId: String,
    var progress: Float = 0f,
    val duration: Float,
    val action: ActionOption? = null,
    val facilityId: FacilityId? = null
)

data class VillageStats(
    val day: Int = 1,
    val minuteOfDay: Float = 450f,
    val kasRT: Int = 320,
    val xp: Int = 0,
    val level: Int = 1,
    val harmony: Int = 68,
    val cleanliness: Int = 70,
    val safety: Int = 65
)

data class ToastMessage(
    val id: Int,
    val text: String,
    val isWarning: Boolean = false
)

data class GameUiState(
    val phase: GamePhase = GamePhase.TITLE,
    val speed: SimSpeed = SimSpeed.NORMAL,
    val needs: PlayerNeeds = PlayerNeeds(),
    val stats: VillageStats = VillageStats(),
    val facilities: Map<FacilityId, Int> = FacilityId.entries.associateWith { 0 },
    val villagers: List<VillagerState> = emptyList(),
    val selected: SelectedEntity? = null,
    val activeTask: ActiveTask? = null,
    val missionText: String = "",
    val toast: ToastMessage? = null,
    val hasSave: Boolean = false,
    val muted: Boolean = false
)

object VillageCatalog {
    val levelThresholds = listOf(0, 120, 300, 560, 900)
    val levelTitles = listOf(
        "RT 04 Rintisan",
        "RT 04 Berkembang",
        "RT 04 Mandiri",
        "RT 04 Maju Sejahtera",
        "RT 04 Teladan Nusantara"
    )

    val facilities: List<FacilityConfig> = listOf(
        FacilityConfig(
            id = FacilityId.LAMPU_JALAN,
            name = "Lampu Jalan Surya",
            shortDesc = "Terangi gang desa malam hari (+Keamanan & Kerukunan).",
            cost = 180,
            upgradeCost = 260,
            xpReward = 75,
            harmonyBonus = 10,
            dailyIncome = 15,
            energyCost = 12f,
            x = -2.8f,
            z = 7.5f,
            rotYDeg = 0f
        ),
        FacilityConfig(
            id = FacilityId.BANK_SAMPAH,
            name = "Bank Sampah & Kompos",
            shortDesc = "Kelola sampah pilah warga. Tambah Kas RT tiap pagi!",
            cost = 240,
            upgradeCost = 340,
            xpReward = 95,
            harmonyBonus = 8,
            dailyIncome = 65,
            energyCost = 16f,
            x = 13.5f,
            z = 9.5f,
            rotYDeg = -45f
        ),
        FacilityConfig(
            id = FacilityId.POS_POSYANDU,
            name = "Taman Baca & Posyandu",
            shortDesc = "Ruang sehat balita, lansia, & taman baca desa.",
            cost = 300,
            upgradeCost = 420,
            xpReward = 110,
            harmonyBonus = 14,
            dailyIncome = 20,
            energyCost = 15f,
            x = -14.0f,
            z = 8.5f,
            rotYDeg = 30f
        ),
        FacilityConfig(
            id = FacilityId.KEBUN_GIZI,
            name = "Kebun Gizi & Irigasi",
            shortDesc = "Kebun sayur bersama & irigasi. Panen masuk Kas RT.",
            cost = 280,
            upgradeCost = 380,
            xpReward = 100,
            harmonyBonus = 10,
            dailyIncome = 55,
            energyCost = 15f,
            x = 16.5f,
            z = -6.5f,
            rotYDeg = -90f
        ),
        FacilityConfig(
            id = FacilityId.LAPANGAN_VOLI,
            name = "Lapangan Voli 17-an",
            shortDesc = "Arena olahraga sore & silaturahmi pemuda desa.",
            cost = 360,
            upgradeCost = 480,
            xpReward = 130,
            harmonyBonus = 18,
            dailyIncome = 25,
            energyCost = 18f,
            x = -14.5f,
            z = -12.0f,
            rotYDeg = 0f
        ),
        FacilityConfig(
            id = FacilityId.GAPURA_PAVING,
            name = "Gapura & Paving Jalan",
            shortDesc = "Gerbang ikonik RT 04 & jalan paving bersih.",
            cost = 420,
            upgradeCost = 560,
            xpReward = 160,
            harmonyBonus = 20,
            dailyIncome = 45,
            energyCost = 20f,
            x = 0f,
            z = 21.5f,
            rotYDeg = 0f
        )
    )

    val buildings: List<BuildingInfo> = listOf(
        BuildingInfo(
            id = "rumah_rt",
            type = BuildingType.RUMAH_RT,
            name = "Rumah Dinas Pak RT",
            subtitle = "Istirahat, makan, & meja kerja Ketua RT 04",
            x = -11.5f,
            z = -2.5f,
            interactX = -7.0f,
            interactZ = -0.5f,
            rotYDeg = 60f,
            actions = listOf(
                ActionOption("istirahat", "Tidur / Istirahat", "+55 Energi, +22 Semangat", 4.2f, 55f, -8f, 0f, 22f, 0, 5, 0, SoundCue.CHIME, "sleep"),
                ActionOption("makan_rumah", "Makan Nasi Pecel", "+52 Kenyang, +15 Energi (-Rp 15)", 3.0f, 15f, 52f, 0f, 12f, -15, 5, 0, SoundCue.EAT, "eat"),
                ActionOption("administrasi", "Urus Surat & Kas RT", "+Rp 65 Kas, +22 Kemajuan", 3.8f, -16f, -8f, -4f, -8f, 65, 22, 3, SoundCue.WORK, "work")
            )
        ),
        BuildingInfo(
            id = "balai_rt",
            type = BuildingType.BALAI_RT,
            name = "Balai Warga RT 04",
            subtitle = "Pendopo musyawarah & kerja bakti desa",
            x = 0f,
            z = -10.5f,
            interactX = 0f,
            interactZ = -5.2f,
            rotYDeg = 0f,
            actions = listOf(
                ActionOption("musyawarah", "Pimpin Musyawarah", "+35 Kemajuan, +8 Kerukunan", 4.2f, -18f, -10f, 28f, 12f, 40, 35, 8, SoundCue.CHIME, "social"),
                ActionOption("proposal_desa", "Proposal Dana Desa", "+Rp 120 Kas RT, +25 XP", 4.5f, -22f, -10f, 5f, -10f, 120, 25, 4, SoundCue.WORK, "work"),
                ActionOption("kerja_bakti", "Pimpin Kerja Bakti", "+55 Kemajuan, +Rp 85 Kas", 5.0f, -28f, -16f, 32f, 18f, 85, 55, 12, SoundCue.BUILD, "build")
            )
        ),
        BuildingInfo(
            id = "pos_ronda",
            type = BuildingType.POS_RONDA,
            name = "Pos Ronda Siskamling",
            subtitle = "Keamanan desa & pukul kentongan",
            x = 4.2f,
            z = 12.2f,
            interactX = 2.2f,
            interactZ = 10.2f,
            rotYDeg = -36f,
            actions = listOf(
                ActionOption("kentongan", "Pukul Kentongan & Patroli", "+28 Kemajuan, +6 Kerukunan", 3.5f, -14f, -6f, 12f, 10f, 30, 28, 6, SoundCue.KENTONGAN, "work"),
                ActionOption("ngopi_ronda", "Ngopi Bareng Penjaga", "+20 Energi, +22 Sosial", 2.8f, 20f, 10f, 22f, 16f, -10, 10, 4, SoundCue.EAT, "social")
            )
        ),
        BuildingInfo(
            id = "warung",
            type = BuildingType.WARUNG,
            name = "Warung Bu Siti",
            subtitle = "Jajanan desa, kopi hangat, & kabar warga",
            x = 11.5f,
            z = -1.0f,
            interactX = 7.6f,
            interactZ = 0.4f,
            rotYDeg = -70f,
            actions = listOf(
                ActionOption("beli_gorengan", "Jajan Bakwan & Teh", "+45 Kenyang (-Rp 20 Kas)", 2.6f, 12f, 45f, 14f, 18f, -20, 8, 3, SoundCue.EAT, "eat"),
                ActionOption("serap_aspirasi", "Serap Aspirasi Warga", "+30 Sosial, +24 Kemajuan", 3.4f, -10f, -4f, 30f, 10f, 25, 24, 7, SoundCue.SOCIAL, "social")
            )
        ),
        BuildingInfo(
            id = "rumah_warga_1",
            type = BuildingType.RUMAH_WARGA,
            name = "Rumah Pak Karso",
            subtitle = "Keluarga petani senior RT 04",
            x = -12.5f,
            z = 13.5f,
            interactX = -9.0f,
            interactZ = 11.2f,
            rotYDeg = 45f,
            actions = listOf(
                ActionOption("anjangsana", "Silaturahmi ke Warga", "+25 Sosial, +20 Kemajuan", 3.0f, -10f, -4f, 25f, 14f, 15, 20, 6, SoundCue.SOCIAL, "social")
            )
        ),
        BuildingInfo(
            id = "rumah_warga_2",
            type = BuildingType.RUMAH_WARGA,
            name = "Rumah Mbak Rina",
            subtitle = "Penggerak kader PKK & Posyandu",
            x = 12.5f,
            z = 14.5f,
            interactX = 9.2f,
            interactZ = 12.2f,
            rotYDeg = -60f,
            actions = listOf(
                ActionOption("koordinasi_pkk", "Koordinasi Kader PKK", "+26 Kemajuan, +7 Kerukunan", 3.2f, -12f, -5f, 24f, 12f, 25, 26, 7, SoundCue.SOCIAL, "social")
            )
        )
    )

    val villagers: List<VillagerConfig> = listOf(
        VillagerConfig(
            id = "bu_siti",
            name = "Bu Siti",
            role = "Pemilik Warung",
            shirtColor = 0xFFD97706,
            pantsColor = 0xFF451A03,
            skinColor = 0xFFD8A47F,
            hatType = HatType.HIJAB,
            spawnX = 6.8f,
            spawnZ = 1.5f,
            wishPending = "Kalau ada Lampu Jalan Surya, warung bisa buka sampai malam, Pak RT!",
            wishFulfilled = "Terima kasih Pak RT, jalan depan warung terang dan ramai!",
            preferredFacility = FacilityId.LAMPU_JALAN
        ),
        VillagerConfig(
            id = "pak_karso",
            name = "Pak Karso",
            role = "Petani Senior",
            shirtColor = 0xFF3B82F6,
            pantsColor = 0xFF334155,
            skinColor = 0xFFC68B59,
            hatType = HatType.CAPING,
            spawnX = -6.5f,
            spawnZ = 8.0f,
            wishPending = "Kita butuh Kebun Gizi & Irigasi agar warga bisa panen sayur bersama.",
            wishFulfilled = "Mantap! Kebun gizi kita subur dan menambah kas RT!",
            preferredFacility = FacilityId.KEBUN_GIZI
        ),
        VillagerConfig(
            id = "mas_dani",
            name = "Mas Dani",
            role = "Karang Taruna",
            shirtColor = 0xFFEF4444,
            pantsColor = 0xFF1E293B,
            skinColor = 0xFFDFB18B,
            hatType = HatType.TOPI,
            spawnX = 1.5f,
            spawnZ = 6.2f,
            wishPending = "Anak muda RT 04 pengen Lapangan Voli 17-an nih, Pak RT!",
            wishFulfilled = "Asyik! Lapangan voli sudah jadi, sore ini kita tanding!",
            preferredFacility = FacilityId.LAPANGAN_VOLI
        ),
        VillagerConfig(
            id = "mbak_rina",
            name = "Mbak Rina",
            role = "Kader Posyandu",
            shirtColor = 0xFF10B981,
            pantsColor = 0xFF1F2937,
            skinColor = 0xFFE6B89C,
            hatType = HatType.HIJAB,
            spawnX = -4.2f,
            spawnZ = -3.5f,
            wishPending = "Semoga RT segera punya Taman Baca & Posyandu buat balita dan lansia.",
            wishFulfilled = "Alhamdulillah, Taman Baca & Posyandu ramai dikunjungi warga!",
            preferredFacility = FacilityId.POS_POSYANDU
        ),
        VillagerConfig(
            id = "mbah_joyo",
            name = "Mbah Joyo",
            role = "Sesepuh Desa",
            shirtColor = 0xFF78350F,
            pantsColor = 0xFF1C1917,
            skinColor = 0xFFC28A62,
            hatType = HatType.PECI,
            spawnX = 2.8f,
            spawnZ = -3.2f,
            wishPending = "Kalau ada Bank Sampah, RT kita bersih dan makin jadi teladan!",
            wishFulfilled = "Bangga rasanya melihat RT 04 bersih, rukun, dan sejahtera!",
            preferredFacility = FacilityId.BANK_SAMPAH
        )
    )
}
