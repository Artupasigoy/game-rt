package com.sukamaju.pakrt3d.engine

import android.opengl.GLES30
import android.opengl.GLSurfaceView
import android.opengl.Matrix
import com.sukamaju.pakrt3d.model.BuildingInfo
import com.sukamaju.pakrt3d.model.BuildingType
import com.sukamaju.pakrt3d.model.FacilityConfig
import com.sukamaju.pakrt3d.model.FacilityId
import com.sukamaju.pakrt3d.model.GamePhase
import com.sukamaju.pakrt3d.model.HatType
import com.sukamaju.pakrt3d.model.SelectedEntity
import com.sukamaju.pakrt3d.model.VillageCatalog
import com.sukamaju.pakrt3d.model.VillagerConfig
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

interface EngineStateSource {
    fun getPhase(): GamePhase
    fun getMinuteOfDay(): Float
    fun getPlayerPos(): Triple<Float, Float, Float> // x, z, yawDeg
    fun isPlayerWalking(): Boolean
    fun getPlayerWalkPhase(): Float
    fun getNeedsAverage(): Float
    fun getVillagerSnapshots(): List<Triple<String, Float, Float>> // id, x, z
    fun getVillagerYaw(id: String): Float
    fun getFacilityLevel(id: FacilityId): Int
    fun getSelected(): SelectedEntity?
    fun stepSimulation(dtSec: Float)
}

class VillageRenderer(private val stateSource: EngineStateSource) : GLSurfaceView.Renderer {

    private var programId = 0
    private var uMvpLoc = 0
    private var uModelLoc = 0
    private var uSunDirLoc = 0
    private var uSunColorLoc = 0
    private var uAmbientLoc = 0
    private var uEmissiveLoc = 0

    // Matrices
    private val viewMatrix = FloatArray(16)
    private val projMatrix = FloatArray(16)
    private val vpMatrix = FloatArray(16)
    private val modelMatrix = FloatArray(16)
    private val mvpMatrix = FloatArray(16)
    private val invVpMatrix = FloatArray(16)

    // Camera Orbit/Pan/Zoom
    var camTargetX = 0f
    var camTargetZ = 1.5f
    var camYawDeg = 38f
    var camPitchDeg = 38f
    var camDistance = 27f
    private var viewportWidth = 1280
    private var viewportHeight = 720

    // Meshes
    private lateinit var envTerrainMesh: GpuMesh
    private lateinit var envRoadDirtMesh: GpuMesh
    private lateinit var envRoadPavingMesh: GpuMesh
    private lateinit var plumbobMesh: GpuMesh
    private lateinit var ringMesh: GpuMesh
    private lateinit var flagMesh: GpuMesh
    private lateinit var volleyballMesh: GpuMesh

    private val buildingMeshes = mutableMapOf<String, GpuMesh>()
    private val facilityPlotMeshes = mutableMapOf<FacilityId, GpuMesh>()
    private val facilityBuiltMeshes = mutableMapOf<FacilityId, GpuMesh>()
    private val facilityUpgradedMeshes = mutableMapOf<FacilityId, GpuMesh>()

    private data class CharacterMeshes(
        val torsoHead: GpuMesh,
        val leftArm: GpuMesh,
        val rightArm: GpuMesh,
        val leftLeg: GpuMesh,
        val rightLeg: GpuMesh
    )

    private lateinit var playerMeshes: CharacterMeshes
    private val villagerMeshes = mutableMapOf<String, CharacterMeshes>()

    private var lastFrameNs = System.nanoTime()
    private var elapsedSec = 0f

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES30.glEnable(GLES30.GL_DEPTH_TEST)
        GLES30.glEnable(GLES30.GL_CULL_FACE)
        GLES30.glCullFace(GLES30.GL_BACK)

        programId = createShaderProgram(VERTEX_SHADER, FRAGMENT_SHADER)
        uMvpLoc = GLES30.glGetUniformLocation(programId, "uMvpMatrix")
        uModelLoc = GLES30.glGetUniformLocation(programId, "uModelMatrix")
        uSunDirLoc = GLES30.glGetUniformLocation(programId, "uSunDir")
        uSunColorLoc = GLES30.glGetUniformLocation(programId, "uSunColor")
        uAmbientLoc = GLES30.glGetUniformLocation(programId, "uAmbientColor")
        uEmissiveLoc = GLES30.glGetUniformLocation(programId, "uEmissive")

        buildAllMeshes()
        lastFrameNs = System.nanoTime()
    }

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        viewportWidth = width.coerceAtLeast(1)
        viewportHeight = height.coerceAtLeast(1)
        GLES30.glViewport(0, 0, viewportWidth, viewportHeight)
        val aspect = viewportWidth.toFloat() / viewportHeight.toFloat()
        Matrix.perspectiveM(projMatrix, 0, 46f, aspect, 0.5f, 220f)
    }

    override fun onDrawFrame(gl: GL10?) {
        val nowNs = System.nanoTime()
        val dt = ((nowNs - lastFrameNs) / 1_000_000_000f).coerceIn(0f, 0.05f)
        lastFrameNs = nowNs
        elapsedSec += dt

        stateSource.stepSimulation(dt)

        // Day/night lighting interpolation
        val minuteOfDay = stateSource.getMinuteOfDay()
        val hour = minuteOfDay / 60f
        val dayFactor = when {
            hour < 5.5f || hour >= 19.5f -> 0.12f
            hour < 7.5f -> 0.12f + ((hour - 5.5f) / 2f) * 0.88f
            hour < 17f -> 1f
            else -> 1f - ((hour - 17f) / 2.5f) * 0.88f
        }

        val skyR = 0.08f + dayFactor * 0.45f
        val skyG = 0.12f + dayFactor * 0.68f
        val skyB = 0.24f + dayFactor * 0.68f
        GLES30.glClearColor(skyR, skyG, skyB, 1f)
        GLES30.glClear(GLES30.GL_COLOR_BUFFER_BIT or GLES30.GL_DEPTH_BUFFER_BIT)

        // Camera position
        if (stateSource.getPhase() == GamePhase.TITLE) {
            camTargetX = 0f
            camTargetZ = 1.5f
            camYawDeg = (elapsedSec * 9f) % 360f
            camPitchDeg = 32f
            camDistance = 28f
        }

        val yawRad = Math.toRadians(camYawDeg.toDouble())
        val pitchRad = Math.toRadians(camPitchDeg.toDouble())
        val camX = camTargetX + (cos(pitchRad) * sin(yawRad) * camDistance).toFloat()
        val camY = (sin(pitchRad) * camDistance).toFloat().coerceAtLeast(3f)
        val camZ = camTargetZ + (cos(pitchRad) * cos(yawRad) * camDistance).toFloat()

        Matrix.setLookAtM(viewMatrix, 0, camX, camY, camZ, camTargetX, 0.9f, camTargetZ, 0f, 1f, 0f)
        Matrix.multiplyMM(vpMatrix, 0, projMatrix, 0, viewMatrix, 0)
        Matrix.invertM(invVpMatrix, 0, vpMatrix, 0)

        GLES30.glUseProgram(programId)
        val sunAngle = ((hour - 6f) / 12f) * Math.PI
        val sunX = cos(sunAngle).toFloat()
        val sunY = sin(sunAngle).toFloat().coerceAtLeast(0.25f)
        GLES30.glUniform3f(uSunDirLoc, sunX, sunY, 0.55f)
        GLES30.glUniform3f(uSunColorLoc, 0.45f + dayFactor * 0.55f, 0.45f + dayFactor * 0.50f, 0.55f + dayFactor * 0.35f)
        GLES30.glUniform3f(uAmbientLoc, 0.22f + dayFactor * 0.22f, 0.25f + dayFactor * 0.25f, 0.28f + dayFactor * 0.22f)

        // 1. Environment & Roads
        drawMeshIdentity(envTerrainMesh, 0f, 0f, 0f)
        val roadUpgraded = stateSource.getFacilityLevel(FacilityId.GAPURA_PAVING) > 0
        drawMeshIdentity(if (roadUpgraded) envRoadPavingMesh else envRoadDirtMesh, 0f, 0f, 0f)

        // 2. Buildings
        for (b in VillageCatalog.buildings) {
            buildingMeshes[b.id]?.let { mesh ->
                drawMeshTransform(mesh, b.x, 0f, b.z, b.rotYDeg, 0f)
            }
        }
        // Waving Merah Putih flag at Balai RT
        val wave = sin(elapsedSec * 4.5f) * 6f
        drawMeshTransform(flagMesh, -3.8f, 4.5f, -7.9f, wave, 0f)

        // 3. Facilities (Plot / Level 1 / Level 2)
        for (f in VillageCatalog.facilities) {
            val lvl = stateSource.getFacilityLevel(f.id)
            val mesh = when {
                lvl >= 2 -> facilityUpgradedMeshes[f.id]
                lvl == 1 -> facilityBuiltMeshes[f.id]
                else -> facilityPlotMeshes[f.id]
            }
            if (mesh != null) {
                drawMeshTransform(mesh, f.x, 0f, f.z, f.rotYDeg, 0f)
            }
            if (f.id == FacilityId.LAPANGAN_VOLI && lvl > 0) {
                val bx = f.x + sin(elapsedSec * 1.8f) * 1.4f
                val by = 0.42f + abs(sin(elapsedSec * 3.4f)) * 1.3f
                drawMeshTransform(volleyballMesh, bx, by, f.z + 1.2f, 0f, 0f)
            }
        }

        // 4. Player (Pak RT) + Plumbob
        val (px, pz, pyaw) = stateSource.getPlayerPos()
        val pWalk = stateSource.getPlayerWalkPhase()
        val swing = if (stateSource.isPlayerWalking()) sin(pWalk) * 32f else 0f
        drawCharacter(playerMeshes, px, pz, pyaw, swing)

        // Sims Plumbob color from needs
        val avgNeeds = stateSource.getNeedsAverage()
        val (pr, pg, pb) = when {
            avgNeeds >= 65f -> Triple(0.15f, 0.85f, 0.35f)
            avgNeeds >= 35f -> Triple(0.95f, 0.80f, 0.15f)
            else -> Triple(0.95f, 0.25f, 0.25f)
        }
        val bobY = 2.25f + sin(elapsedSec * 3.2f) * 0.08f
        drawMeshTransform(plumbobMesh, px, bobY, pz, (elapsedSec * 90f) % 360f, 0f, pr, pg, pb)

        // 5. Villagers
        val selected = stateSource.getSelected()
        for ((vid, vx, vz) in stateSource.getVillagerSnapshots()) {
            val vyaw = stateSource.getVillagerYaw(vid)
            val vSwing = sin(elapsedSec * 6f + vx) * 16f
            villagerMeshes[vid]?.let { cm ->
                drawCharacter(cm, vx, vz, vyaw, vSwing)
            }
            if (selected is SelectedEntity.Villager && selected.id == vid) {
                drawMeshTransform(ringMesh, vx, 0.04f, vz, 0f, 0f, 0.9f, 0.8f, 0.15f)
            }
        }
    }

    fun orbitBy(dxPx: Float, dyPx: Float) {
        camYawDeg = (camYawDeg - dxPx * 0.28f) % 360f
        camPitchDeg = (camPitchDeg + dyPx * 0.22f).coerceIn(18f, 72f)
    }

    fun zoomBy(scaleFactor: Float) {
        camDistance = (camDistance / scaleFactor).coerceIn(10f, 44f)
    }

    fun panBy(dxPx: Float, dyPx: Float) {
        val yawRad = Math.toRadians(camYawDeg.toDouble())
        val rightX = cos(yawRad).toFloat()
        val rightZ = -sin(yawRad).toFloat()
        val fwdX = -sin(yawRad).toFloat()
        val fwdZ = -cos(yawRad).toFloat()

        val speed = camDistance * 0.0014f
        camTargetX = (camTargetX - (rightX * dxPx - fwdX * dyPx) * speed).coerceIn(-22f, 22f)
        camTargetZ = (camTargetZ - (rightZ * dxPx - fwdZ * dyPx) * speed).coerceIn(-20f, 24f)
    }

    fun pickAtScreen(touchX: Float, touchY: Float): Pair<SelectedEntity?, Pair<Float, Float>?> {
        val ndcX = (touchX / viewportWidth) * 2f - 1f
        val ndcY = 1f - (touchY / viewportHeight) * 2f

        val nearPt = floatArrayOf(ndcX, ndcY, -1f, 1f)
        val farPt = floatArrayOf(ndcX, ndcY, 1f, 1f)
        val nearWorld = FloatArray(4)
        val farWorld = FloatArray(4)

        Matrix.multiplyMV(nearWorld, 0, invVpMatrix, 0, nearPt, 0)
        Matrix.multiplyMV(farWorld, 0, invVpMatrix, 0, farPt, 0)
        if (abs(nearWorld[3]) < 1e-5f || abs(farWorld[3]) < 1e-5f) return null to null

        val ox = nearWorld[0] / nearWorld[3]
        val oy = nearWorld[1] / nearWorld[3]
        val oz = nearWorld[2] / nearWorld[3]
        val fx = farWorld[0] / farWorld[3]
        val fy = farWorld[1] / farWorld[3]
        val fz = farWorld[2] / farWorld[3]

        val dy = fy - oy
        if (abs(dy) < 1e-4f) return null to null
        val t = -oy / dy
        if (t < 0f) return null to null

        val hitX = (ox + (fx - ox) * t).coerceIn(-19f, 19f)
        val hitZ = (oz + (fz - oz) * t).coerceIn(-18f, 20f)

        // Check villagers first
        for ((vid, vx, vz) in stateSource.getVillagerSnapshots()) {
            if (hypot(hitX - vx, hitZ - vz) < 1.6f) {
                return SelectedEntity.Villager(vid) to null
            }
        }
        // Check buildings
        for (b in VillageCatalog.buildings) {
            if (hypot(hitX - b.x, hitZ - b.z) < 3.4f) {
                return SelectedEntity.Building(b.id) to null
            }
        }
        // Check facilities
        for (f in VillageCatalog.facilities) {
            if (hypot(hitX - f.x, hitZ - f.z) < 2.8f) {
                return SelectedEntity.Facility(f.id) to null
            }
        }
        // Ground walk target
        return null to (hitX to hitZ)
    }

    private fun drawMeshIdentity(mesh: GpuMesh, eR: Float, eG: Float, eB: Float) {
        Matrix.setIdentityM(modelMatrix, 0)
        drawBound(mesh, eR, eG, eB)
    }

    private fun drawMeshTransform(
        mesh: GpuMesh,
        x: Float, y: Float, z: Float,
        rotYDeg: Float, rotXDeg: Float,
        eR: Float = 0f, eG: Float = 0f, eB: Float = 0f
    ) {
        Matrix.setIdentityM(modelMatrix, 0)
        Matrix.translateM(modelMatrix, 0, x, y, z)
        if (rotYDeg != 0f) Matrix.rotateM(modelMatrix, 0, rotYDeg, 0f, 1f, 0f)
        if (rotXDeg != 0f) Matrix.rotateM(modelMatrix, 0, rotXDeg, 1f, 0f, 0f)
        drawBound(mesh, eR, eG, eB)
    }

    private fun drawCharacter(cm: CharacterMeshes, x: Float, z: Float, yawDeg: Float, legSwingDeg: Float) {
        // Body + Head
        drawMeshTransform(cm.torsoHead, x, 0f, z, yawDeg, 0f)

        // Arms & Legs pivoted locally
        drawLimb(cm.leftLeg, x, z, yawDeg, -0.12f, 0.58f, legSwingDeg)
        drawLimb(cm.rightLeg, x, z, yawDeg, 0.12f, 0.58f, -legSwingDeg)
        drawLimb(cm.leftArm, x, z, yawDeg, -0.33f, 1.08f, -legSwingDeg * 0.7f)
        drawLimb(cm.rightArm, x, z, yawDeg, 0.33f, 1.08f, legSwingDeg * 0.7f)
    }

    private fun drawLimb(
        mesh: GpuMesh,
        charX: Float, charZ: Float, yawDeg: Float,
        pivotX: Float, pivotY: Float, swingXDeg: Float
    ) {
        Matrix.setIdentityM(modelMatrix, 0)
        Matrix.translateM(modelMatrix, 0, charX, 0f, charZ)
        Matrix.rotateM(modelMatrix, 0, yawDeg, 0f, 1f, 0f)
        Matrix.translateM(modelMatrix, 0, pivotX, pivotY, 0f)
        Matrix.rotateM(modelMatrix, 0, swingXDeg, 1f, 0f, 0f)
        drawBound(mesh, 0f, 0f, 0f)
    }

    private fun drawBound(mesh: GpuMesh, eR: Float, eG: Float, eB: Float) {
        Matrix.multiplyMM(mvpMatrix, 0, vpMatrix, 0, modelMatrix, 0)
        GLES30.glUniformMatrix4fv(uMvpLoc, 1, false, mvpMatrix, 0)
        GLES30.glUniformMatrix4fv(uModelLoc, 1, false, modelMatrix, 0)
        GLES30.glUniform3f(uEmissiveLoc, eR, eG, eB)

        val stride = 9 * 4
        mesh.buffer.position(0)
        GLES30.glEnableVertexAttribArray(0)
        GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, stride, mesh.buffer)

        mesh.buffer.position(3)
        GLES30.glEnableVertexAttribArray(1)
        GLES30.glVertexAttribPointer(1, 3, GLES30.GL_FLOAT, false, stride, mesh.buffer)

        mesh.buffer.position(6)
        GLES30.glEnableVertexAttribArray(2)
        GLES30.glVertexAttribPointer(2, 3, GLES30.GL_FLOAT, false, stride, mesh.buffer)

        GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, mesh.vertexCount)
    }

    private fun buildAllMeshes() {
        // Terrain + Sawah + River + Hills + Trees
        val env = MeshBuilder()
        env.addBox(0f, -0.25f, 0f, 200f, 0.5f, 200f, 0xFF4E8A43)
        // Central Plaza
        env.addCylinder(0f, 0.0f, 0.5f, 4.8f, 0.05f, 24, 0xFF6C7278)
        // River Kali + Bridge
        env.addBox(27f, 0.01f, 0f, 8.5f, 0.04f, 180f, 0xFF2A889E)
        env.addBox(22.6f, 0.1f, 0f, 1.1f, 0.35f, 180f, 0xFF6A5338)
        env.addBox(31.4f, 0.1f, 0f, 1.1f, 0.35f, 180f, 0xFF6A5338)
        env.addBox(27f, 0.45f, 0.5f, 10.5f, 0.24f, 3.0f, 0xFF6B4226)
        // Sawah rice paddies
        val sawahList = listOf(
            floatArrayOf(-34f, -22f, 18f, 12f),
            floatArrayOf(-34f, -7f, 18f, 12f),
            floatArrayOf(-34f, 8f, 18f, 12f),
            floatArrayOf(0f, -32f, 20f, 10f)
        )
        for (s in sawahList) {
            env.addBox(s[0], 0.12f, s[1], s[2] + 0.8f, 0.28f, s[3] + 0.8f, 0xFF6A5338)
            env.addBox(s[0], 0.25f, s[1], s[2], 0.08f, s[3], 0xFF2A889E)
        }
        // Surrounding tropical trees
        for (i in 0 until 32) {
            val ang = (i.toDouble() / 32.0) * Math.PI * 2.0
            val rad = 22f + (i % 4) * 4f
            val tx = (cos(ang) * rad).toFloat()
            val tz = (sin(ang) * rad).toFloat()
            if (abs(tx) < 4.5f && tz > 15f) continue
            if (tx in 21f..33f) continue
            env.addCylinder(tx, 0f, tz, 0.24f, 3.6f, 7, 0xFF6B4226)
            env.addPyramidRoof(tx, 3.2f, tz, 2.8f, 2.4f, 2.8f, 0xFF2E6F36)
        }
        envTerrainMesh = GpuMesh(env.toFloatBuffer(), env.vertexCount)

        // Dirt vs Paving Roads
        val dirt = MeshBuilder()
        dirt.addBox(0f, 0.015f, 4f, 4.2f, 0.03f, 54f, 0xFFB48A5A)
        dirt.addBox(0f, 0.018f, 0.5f, 36f, 0.03f, 3.6f, 0xFFB48A5A)
        envRoadDirtMesh = GpuMesh(dirt.toFloatBuffer(), dirt.vertexCount)

        val pav = MeshBuilder()
        pav.addBox(0f, 0.015f, 4f, 4.2f, 0.03f, 54f, 0xFF94A3B8)
        pav.addBox(0f, 0.018f, 0.5f, 36f, 0.03f, 3.6f, 0xFF94A3B8)
        envRoadPavingMesh = GpuMesh(pav.toFloatBuffer(), pav.vertexCount)

        // Plumbob, Selection Ring, Flag, Volleyball
        val pb = MeshBuilder()
        pb.addOctahedron(0f, 0f, 0f, 0.20f, 0.34f, 0xFF22C55E)
        plumbobMesh = GpuMesh(pb.toFloatBuffer(), pb.vertexCount)

        val rng = MeshBuilder()
        rng.addCylinder(0f, 0f, 0f, 0.65f, 0.04f, 16, 0xFFFACC15)
        ringMesh = GpuMesh(rng.toFloatBuffer(), rng.vertexCount)

        val flg = MeshBuilder()
        flg.addBox(0.55f, 0.17f, 0f, 1.1f, 0.34f, 0.05f, 0xFFDC2626)
        flg.addBox(0.55f, -0.17f, 0f, 1.1f, 0.34f, 0.05f, 0xFFFFFFFF)
        flagMesh = GpuMesh(flg.toFloatBuffer(), flg.vertexCount)

        val vb = MeshBuilder()
        vb.addOctahedron(0f, 0f, 0f, 0.22f, 0.22f, 0xFFFACC15)
        volleyballMesh = GpuMesh(vb.toFloatBuffer(), vb.vertexCount)

        // Buildings
        for (b in VillageCatalog.buildings) {
            buildingMeshes[b.id] = buildBuildingMesh(b)
        }

        // Facilities
        for (f in VillageCatalog.facilities) {
            facilityPlotMeshes[f.id] = buildPlotMesh()
            facilityBuiltMeshes[f.id] = buildFacilityMesh(f, 1)
            facilityUpgradedMeshes[f.id] = buildFacilityMesh(f, 2)
        }

        // Characters
        playerMeshes = buildCharacterMeshes(0xFF92400E, 0xFF1E293B, 0xFFDBA882, HatType.PECI)
        for (v in VillageCatalog.villagers) {
            villagerMeshes[v.id] = buildCharacterMeshes(v.shirtColor, v.pantsColor, v.skinColor, v.hatType)
        }
    }

    private fun buildCharacterMeshes(
        shirtColor: Long,
        pantsColor: Long,
        skinColor: Long,
        hatType: HatType
    ): CharacterMeshes {
        val body = MeshBuilder()
        body.addBox(0f, 0.86f, 0f, 0.48f, 0.56f, 0.28f, shirtColor)
        body.addBox(0f, 1.36f, 0f, 0.36f, 0.36f, 0.34f, skinColor)
        when (hatType) {
            HatType.PECI -> body.addBox(0f, 1.60f, 0f, 0.35f, 0.16f, 0.36f, 0xFF171717)
            HatType.CAPING -> body.addPyramidRoof(0f, 1.50f, 0f, 0.72f, 0.26f, 0.72f, 0xFFC28F57)
            HatType.HIJAB -> body.addBox(0f, 1.44f, -0.02f, 0.40f, 0.32f, 0.38f, 0xFFFEF3C7)
            HatType.TOPI -> {
                body.addBox(0f, 1.58f, 0f, 0.37f, 0.14f, 0.36f, 0xFF1D4ED8)
                body.addBox(0f, 1.53f, 0.22f, 0.34f, 0.05f, 0.18f, 0xFF1E3A8A)
            }
            HatType.NONE -> body.addBox(0f, 1.56f, 0f, 0.38f, 0.14f, 0.37f, 0xFF1C1917)
        }

        val lArm = MeshBuilder().apply { addBox(0f, -0.22f, 0f, 0.15f, 0.45f, 0.16f, shirtColor) }
        val rArm = MeshBuilder().apply { addBox(0f, -0.22f, 0f, 0.15f, 0.45f, 0.16f, shirtColor) }
        val lLeg = MeshBuilder().apply {
            addBox(0f, -0.24f, 0f, 0.18f, 0.48f, 0.20f, pantsColor)
            addBox(0f, -0.52f, 0.03f, 0.20f, 0.10f, 0.26f, 0xFF1C1917)
        }
        val rLeg = MeshBuilder().apply {
            addBox(0f, -0.24f, 0f, 0.18f, 0.48f, 0.20f, pantsColor)
            addBox(0f, -0.52f, 0.03f, 0.20f, 0.10f, 0.26f, 0xFF1C1917)
        }

        return CharacterMeshes(
            torsoHead = GpuMesh(body.toFloatBuffer(), body.vertexCount),
            leftArm = GpuMesh(lArm.toFloatBuffer(), lArm.vertexCount),
            rightArm = GpuMesh(rArm.toFloatBuffer(), rArm.vertexCount),
            leftLeg = GpuMesh(lLeg.toFloatBuffer(), lLeg.vertexCount),
            rightLeg = GpuMesh(rLeg.toFloatBuffer(), rLeg.vertexCount)
        )
    }

    private fun buildBuildingMesh(b: BuildingInfo): GpuMesh {
        val m = MeshBuilder()
        when (b.type) {
            BuildingType.BALAI_RT -> {
                m.addBox(0f, 0.22f, 0f, 7.2f, 0.45f, 5.8f, 0xFF6C7278)
                m.addBox(0f, 0.52f, 0f, 6.6f, 0.14f, 5.2f, 0xFFF3E5C8)
                for (px in floatArrayOf(-2.8f, 0f, 2.8f)) {
                    for (pz in floatArrayOf(-2.1f, 2.1f)) {
                        m.addBox(px, 1.75f, pz, 0.24f, 2.4f, 0.24f, 0xFF6B4226)
                    }
                }
                m.addBox(0f, 1.65f, -2.15f, 6.0f, 2.2f, 0.28f, 0xFFF5F0E1)
                m.addBox(0f, 1.15f, 0.1f, 2.8f, 0.14f, 1.2f, 0xFFC28F57)
                m.addPyramidRoof(0f, 2.95f, 0f, 7.6f, 1.35f, 6.2f, 0xFFA8472A)
                m.addPyramidRoof(0f, 4.05f, 0f, 3.6f, 1.45f, 3.4f, 0xFFA8472A)
                m.addCylinder(-3.8f, 0f, 2.6f, 0.06f, 5.0f, 8, 0xFF94A3B8)
            }
            BuildingType.POS_RONDA -> {
                m.addBox(0f, 0.18f, 0f, 2.8f, 0.35f, 2.8f, 0xFF6B4226)
                for (px in floatArrayOf(-1.1f, 1.1f)) {
                    for (pz in floatArrayOf(-1.1f, 1.1f)) {
                        m.addBox(px, 1.45f, pz, 0.16f, 2.1f, 0.16f, 0xFFD4B483)
                    }
                }
                m.addBox(0f, 0.72f, -0.6f, 1.9f, 0.12f, 0.6f, 0xFFC28F57)
                m.addCylinder(1.22f, 1.4f, 0.85f, 0.12f, 0.75f, 8, 0xFF5E3920)
                m.addPyramidRoof(0f, 2.5f, 0f, 3.4f, 1.2f, 3.4f, 0xFFA8472A)
            }
            BuildingType.WARUNG -> {
                m.addBox(0f, 0.15f, 0f, 4.6f, 0.3f, 3.8f, 0xFF6C7278)
                m.addBox(0f, 1.4f, -0.35f, 4.0f, 2.2f, 2.6f, 0xFFD4B483)
                m.addBox(0f, 0.75f, 1.15f, 3.8f, 0.9f, 0.7f, 0xFF6B4226)
                m.addBox(0f, 0.45f, 2.05f, 2.6f, 0.42f, 0.5f, 0xFFC28F57)
                m.addBox(0f, 2.38f, 1.4f, 4.3f, 0.12f, 1.4f, 0xFF059669)
                m.addPyramidRoof(0f, 2.5f, -0.2f, 4.8f, 1.4f, 3.8f, 0xFFA8472A)
            }
            else -> {
                val isRt = b.type == BuildingType.RUMAH_RT
                m.addBox(0f, 0.18f, 0f, if (isRt) 5.6f else 4.8f, 0.35f, if (isRt) 5.2f else 4.4f, 0xFF6C7278)
                m.addBox(0f, 1.45f, -0.35f, if (isRt) 4.8f else 4.2f, 2.2f, if (isRt) 3.8f else 3.4f, if (isRt) 0xFFF3E5C8 else 0xFFF5F0E1)
                m.addBox(0f, 1.2f, if (isRt) 1.56f else 1.36f, 0.9f, 1.7f, 0.12f, 0xFF6B4226)
                m.addPyramidRoof(0f, 2.55f, 0f, if (isRt) 6.0f else 5.2f, 1.5f, if (isRt) 5.6f else 4.8f, 0xFFA8472A)
                if (isRt) {
                    m.addPyramidRoof(0f, 3.8f, 0f, 2.8f, 1.1f, 2.8f, 0xFFA8472A)
                }
            }
        }
        return GpuMesh(m.toFloatBuffer(), m.vertexCount)
    }

    private fun buildPlotMesh(): GpuMesh {
        val m = MeshBuilder()
        m.addBox(0f, 0.02f, 0f, 3.6f, 0.04f, 3.6f, 0xFF8F754F)
        for (sx in floatArrayOf(-1.7f, 1.7f)) {
            for (sz in floatArrayOf(-1.7f, 1.7f)) {
                m.addCylinder(sx, 0f, sz, 0.06f, 0.85f, 6, 0xFFC28F57)
            }
        }
        m.addBox(0f, 0.5f, 0f, 0.1f, 1.0f, 0.1f, 0xFF6B4226)
        m.addBox(0f, 1.05f, 0f, 1.3f, 0.65f, 0.08f, 0xFFF59E0B)
        return GpuMesh(m.toFloatBuffer(), m.vertexCount)
    }

    private fun buildFacilityMesh(f: FacilityConfig, level: Int): GpuMesh {
        val m = MeshBuilder()
        when (f.id) {
            FacilityId.LAMPU_JALAN -> {
                val offsets = if (level >= 2) listOf(0f to 0f, 6.5f to -6.5f, -5.5f to -13.5f) else listOf(0f to 0f, 6.5f to -6.5f)
                for ((ox, oz) in offsets) {
                    m.addCylinder(ox, 0f, oz, 0.25f, 0.4f, 8, 0xFF6C7278)
                    m.addCylinder(ox, 0.4f, oz, 0.08f, 3.5f, 8, 0xFF94A3B8)
                    m.addBox(ox + 0.4f, 3.7f, oz, 0.9f, 0.08f, 0.08f, 0xFF94A3B8)
                    m.addBox(ox, 3.92f, oz, 0.75f, 0.06f, 0.55f, 0xFF1E3A8A)
                    m.addOctahedron(ox + 0.78f, 3.55f, oz, 0.2f, 0.2f, 0xFFFDE047)
                }
            }
            FacilityId.BANK_SAMPAH -> {
                m.addBox(0f, 0.1f, 0f, 4.4f, 0.2f, 3.6f, 0xFF6C7278)
                for (px in floatArrayOf(-1.9f, 1.9f)) {
                    for (pz in floatArrayOf(-1.5f, 1.5f)) {
                        m.addBox(px, 1.2f, pz, 0.16f, 2.2f, 0.16f, 0xFF6B4226)
                    }
                }
                m.addBox(0f, 2.4f, 0f, 4.6f, 0.15f, 3.8f, 0xFF15803D)
                m.addCylinder(-1.1f, 0.2f, 0.4f, 0.3f, 0.9f, 10, 0xFF16A34A)
                m.addCylinder(0f, 0.2f, 0.4f, 0.3f, 0.9f, 10, 0xFFEAB308)
                m.addCylinder(1.1f, 0.2f, 0.4f, 0.3f, 0.9f, 10, 0xFFDC2626)
                if (level >= 2) m.addBox(0f, 2.55f, 0f, 1.8f, 0.08f, 1.2f, 0xFF1E3A8A)
            }
            FacilityId.POS_POSYANDU -> {
                m.addBox(0f, 0.12f, 0f, 4.6f, 0.25f, 4.2f, 0xFFF3E5C8)
                for (px in floatArrayOf(-2.0f, 2.0f)) {
                    for (pz in floatArrayOf(-1.8f, 1.8f)) {
                        m.addBox(px, 1.35f, pz, 0.18f, 2.3f, 0.18f, 0xFFC28F57)
                    }
                }
                m.addPyramidRoof(0f, 2.5f, 0f, 5.0f, 1.4f, 4.6f, 0xFF0D9488)
                m.addBox(0f, 2.35f, 1.9f, 0.18f, 0.54f, 0.08f, 0xFFEF4444)
                m.addBox(0f, 2.35f, 1.9f, 0.54f, 0.18f, 0.08f, 0xFFEF4444)
            }
            FacilityId.KEBUN_GIZI -> {
                for (gx in floatArrayOf(-1.35f, 0f, 1.35f)) {
                    m.addBox(gx, 0.18f, 0f, 1.0f, 0.35f, 3.2f, 0xFF6B4226)
                    m.addBox(gx, 0.38f, 0f, 0.8f, 0.18f, 2.8f, 0xFF22C55E)
                }
                m.addBox(0f, 0.32f, -2.0f, 4.2f, 0.25f, 0.45f, 0xFFD4B483)
                m.addBox(0f, 0.45f, -2.0f, 4.0f, 0.06f, 0.32f, 0xFF2A889E)
            }
            FacilityId.LAPANGAN_VOLI -> {
                m.addBox(0f, 0.04f, 0f, 5.8f, 0.08f, 7.6f, 0xFFD97706)
                m.addCylinder(-2.8f, 0f, 0f, 0.08f, 2.3f, 8, 0xFF94A3B8)
                m.addCylinder(2.8f, 0f, 0f, 0.08f, 2.3f, 8, 0xFF94A3B8)
                m.addBox(0f, 1.8f, 0f, 5.6f, 0.75f, 0.06f, 0xFFF8FAFC)
                m.addBox(0f, 0.25f, 4.3f, 3.0f, 0.4f, 0.55f, 0xFFC28F57)
            }
            FacilityId.GAPURA_PAVING -> {
                for (px in floatArrayOf(-3.2f, 3.2f)) {
                    m.addBox(px, 0.3f, 0f, 1.1f, 0.6f, 1.1f, 0xFF6C7278)
                    m.addBox(px, 2.2f, 0f, 0.85f, 3.4f, 0.85f, 0xFFA4452B)
                    m.addPyramidRoof(px, 3.9f, 0f, 1.2f, 0.6f, 1.2f, 0xFFA8472A)
                }
                m.addBox(0f, 3.85f, 0f, 7.2f, 0.4f, 0.55f, 0xFF6B4226)
                m.addBox(0f, 3.9f, 0.25f, 4.8f, 1.0f, 0.14f, 0xFF991B1B)
            }
        }
        return GpuMesh(m.toFloatBuffer(), m.vertexCount)
    }

    private fun createShaderProgram(vsSrc: String, fsSrc: String): Int {
        val vs = compileShader(GLES30.GL_VERTEX_SHADER, vsSrc)
        val fs = compileShader(GLES30.GL_FRAGMENT_SHADER, fsSrc)
        val prog = GLES30.glCreateProgram()
        GLES30.glAttachShader(prog, vs)
        GLES30.glAttachShader(prog, fs)
        GLES30.glLinkProgram(prog)
        return prog
    }

    private fun compileShader(type: Int, src: String): Int {
        val shader = GLES30.glCreateShader(type)
        GLES30.glShaderSource(shader, src)
        GLES30.glCompileShader(shader)
        return shader
    }

    companion object {
        private const val VERTEX_SHADER = """#version 300 es
            layout(location = 0) in vec3 aPos;
            layout(location = 1) in vec3 aNormal;
            layout(location = 2) in vec3 aColor;

            uniform mat4 uMvpMatrix;
            uniform mat4 uModelMatrix;

            out vec3 vNormal;
            out vec3 vColor;

            void main() {
                gl_Position = uMvpMatrix * vec4(aPos, 1.0);
                vNormal = mat3(uModelMatrix) * aNormal;
                vColor = aColor;
            }
        """

        private const val FRAGMENT_SHADER = """#version 300 es
            precision mediump float;

            in vec3 vNormal;
            in vec3 vColor;

            uniform vec3 uSunDir;
            uniform vec3 uSunColor;
            uniform vec3 uAmbientColor;
            uniform vec3 uEmissive;

            out vec4 fragColor;

            void main() {
                vec3 n = normalize(vNormal);
                vec3 l = normalize(uSunDir);
                float diff = max(dot(n, l), 0.0);
                vec3 lit = vColor * (uAmbientColor + uSunColor * diff) + uEmissive;
                fragColor = vec4(clamp(lit, 0.0, 1.0), 1.0);
            }
        """
    }
}
