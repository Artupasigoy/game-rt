package com.sukamaju.pakrt3d.data

import android.content.Context
import com.sukamaju.pakrt3d.model.FacilityId
import com.sukamaju.pakrt3d.model.PlayerNeeds
import com.sukamaju.pakrt3d.model.VillageStats
import org.json.JSONObject

data class LoadedSave(
    val needs: PlayerNeeds,
    val stats: VillageStats,
    val facilities: Map<FacilityId, Int>,
    val friendships: Map<String, Int>,
    val victoryAcknowledged: Boolean
)

class SaveManager(context: Context) {
    private val prefs = context.getSharedPreferences("pak_rt_desa_prefs", Context.MODE_PRIVATE)

    fun hasSave(): Boolean = prefs.contains("save_v1")

    fun save(
        needs: PlayerNeeds,
        stats: VillageStats,
        facilities: Map<FacilityId, Int>,
        friendships: Map<String, Int>,
        victoryAcknowledged: Boolean
    ) {
        val root = JSONObject().apply {
            put("energi", needs.energi.toDouble())
            put("lapar", needs.lapar.toDouble())
            put("sosial", needs.sosial.toDouble())
            put("semangat", needs.semangat.toDouble())
            put("day", stats.day)
            put("minuteOfDay", stats.minuteOfDay.toDouble())
            put("kasRT", stats.kasRT)
            put("xp", stats.xp)
            put("level", stats.level)
            put("harmony", stats.harmony)
            put("cleanliness", stats.cleanliness)
            put("safety", stats.safety)
            put("victoryAcknowledged", victoryAcknowledged)

            val facObj = JSONObject()
            facilities.forEach { (id, lvl) -> facObj.put(id.name, lvl) }
            put("facilities", facObj)

            val friendObj = JSONObject()
            friendships.forEach { (id, valInt) -> friendObj.put(id, valInt) }
            put("friendships", friendObj)
        }
        prefs.edit().putString("save_v1", root.toString()).apply()
    }

    fun load(): LoadedSave? {
        val raw = prefs.getString("save_v1", null) ?: return null
        return try {
            val obj = JSONObject(raw)
            val needs = PlayerNeeds(
                energi = obj.optDouble("energi", 88.0).toFloat(),
                lapar = obj.optDouble("lapar", 82.0).toFloat(),
                sosial = obj.optDouble("sosial", 70.0).toFloat(),
                semangat = obj.optDouble("semangat", 84.0).toFloat()
            )
            val stats = VillageStats(
                day = obj.optInt("day", 1),
                minuteOfDay = obj.optDouble("minuteOfDay", 450.0).toFloat(),
                kasRT = obj.optInt("kasRT", 320),
                xp = obj.optInt("xp", 0),
                level = obj.optInt("level", 1),
                harmony = obj.optInt("harmony", 68),
                cleanliness = obj.optInt("cleanliness", 70),
                safety = obj.optInt("safety", 65)
            )
            val facObj = obj.optJSONObject("facilities")
            val facilities = FacilityId.entries.associateWith { id ->
                facObj?.optInt(id.name, 0) ?: 0
            }
            val friendObj = obj.optJSONObject("friendships")
            val friendships = mutableMapOf<String, Int>()
            if (friendObj != null) {
                val keys = friendObj.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    friendships[k] = friendObj.optInt(k, 35)
                }
            }
            LoadedSave(
                needs = needs,
                stats = stats,
                facilities = facilities,
                friendships = friendships,
                victoryAcknowledged = obj.optBoolean("victoryAcknowledged", false)
            )
        } catch (_: Throwable) {
            null
        }
    }
}
