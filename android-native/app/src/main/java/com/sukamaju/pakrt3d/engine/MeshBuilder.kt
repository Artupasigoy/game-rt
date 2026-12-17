package com.sukamaju.pakrt3d.engine

import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Interleaved vertex buffer builder: [px, py, pz, nx, ny, nz, r, g, b] (9 floats per vertex)
 */
class MeshBuilder {
    private val data = ArrayList<Float>(1024)
    var vertexCount: Int = 0
        private set

    fun addTriangle(
        x1: Float, y1: Float, z1: Float,
        x2: Float, y2: Float, z2: Float,
        x3: Float, y3: Float, z3: Float,
        r: Float, g: Float, b: Float
    ) {
        val ux = x2 - x1
        val uy = y2 - y1
        val uz = z2 - z1
        val vx = x3 - x1
        val vy = y3 - y1
        val vz = z3 - z1
        var nx = uy * vz - uz * vy
        var ny = uz * vx - ux * vz
        var nz = ux * vy - uy * vx
        val len = sqrt(nx * nx + ny * ny + nz * nz).coerceAtLeast(1e-5f)
        nx /= len; ny /= len; nz /= len

        pushVertex(x1, y1, z1, nx, ny, nz, r, g, b)
        pushVertex(x2, y2, z2, nx, ny, nz, r, g, b)
        pushVertex(x3, y3, z3, nx, ny, nz, r, g, b)
    }

    private fun pushVertex(
        px: Float, py: Float, pz: Float,
        nx: Float, ny: Float, nz: Float,
        r: Float, g: Float, b: Float
    ) {
        data.add(px); data.add(py); data.add(pz)
        data.add(nx); data.add(ny); data.add(nz)
        data.add(r); data.add(g); data.add(b)
        vertexCount++
    }

    fun addBox(cx: Float, cy: Float, cz: Float, sx: Float, sy: Float, sz: Float, hexColor: Long) {
        val r = ((hexColor shr 16) and 0xFF) / 255f
        val g = ((hexColor shr 8) and 0xFF) / 255f
        val b = (hexColor and 0xFF) / 255f

        val hx = sx * 0.5f; val hy = sy * 0.5f; val hz = sz * 0.5f
        val x0 = cx - hx; val x1 = cx + hx
        val y0 = cy - hy; val y1 = cy + hy
        val z0 = cz - hz; val z1 = cz + hz

        // Front (+Z)
        addQuad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, r, g, b)
        // Back (-Z)
        addQuad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, r, g, b)
        // Left (-X)
        addQuad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, r, g, b)
        // Right (+X)
        addQuad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, r, g, b)
        // Top (+Y)
        addQuad(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, r, g, b)
        // Bottom (-Y)
        addQuad(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, r, g, b)
    }

    fun addPyramidRoof(cx: Float, baseY: Float, cz: Float, width: Float, height: Float, depth: Float, hexColor: Long) {
        val r = ((hexColor shr 16) and 0xFF) / 255f
        val g = ((hexColor shr 8) and 0xFF) / 255f
        val b = (hexColor and 0xFF) / 255f
        val hx = width * 0.5f
        val hz = depth * 0.5f
        val topY = baseY + height

        val x0 = cx - hx; val x1 = cx + hx
        val z0 = cz - hz; val z1 = cz + hz

        addTriangle(x0, baseY, z1, x1, baseY, z1, cx, topY, cz, r, g, b)
        addTriangle(x1, baseY, z1, x1, baseY, z0, cx, topY, cz, r, g, b)
        addTriangle(x1, baseY, z0, x0, baseY, z0, cx, topY, cz, r, g, b)
        addTriangle(x0, baseY, z0, x0, baseY, z1, cx, topY, cz, r, g, b)
    }

    fun addCylinder(cx: Float, baseY: Float, cz: Float, radius: Float, height: Float, segments: Int, hexColor: Long) {
        val r = ((hexColor shr 16) and 0xFF) / 255f
        val g = ((hexColor shr 8) and 0xFF) / 255f
        val b = (hexColor and 0xFF) / 255f
        val topY = baseY + height

        for (i in 0 until segments) {
            val a0 = (i.toDouble() / segments * Math.PI * 2.0).toFloat()
            val a1 = ((i + 1).toDouble() / segments * Math.PI * 2.0).toFloat()
            val x0 = cx + cos(a0) * radius
            val z0 = cz + sin(a0) * radius
            val x1 = cx + cos(a1) * radius
            val z1 = cz + sin(a1) * radius

            addQuad(x0, baseY, z0, x1, baseY, z1, x1, topY, z1, x0, topY, z0, r, g, b)
            addTriangle(cx, topY, cz, x0, topY, z0, x1, topY, z1, r, g, b)
        }
    }

    fun addOctahedron(cx: Float, cy: Float, cz: Float, radiusX: Float, radiusY: Float, hexColor: Long) {
        val r = ((hexColor shr 16) and 0xFF) / 255f
        val g = ((hexColor shr 8) and 0xFF) / 255f
        val b = (hexColor and 0xFF) / 255f

        val topY = cy + radiusY
        val botY = cy - radiusY
        val pts = arrayOf(
            floatArrayOf(cx + radiusX, cy, cz),
            floatArrayOf(cx, cy, cz + radiusX),
            floatArrayOf(cx - radiusX, cy, cz),
            floatArrayOf(cx, cy, cz - radiusX)
        )
        for (i in 0 until 4) {
            val p0 = pts[i]
            val p1 = pts[(i + 1) % 4]
            addTriangle(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], cx, topY, cz, r, g, b)
            addTriangle(p1[0], p1[1], p1[2], p0[0], p0[1], p0[2], cx, botY, cz, r, g, b)
        }
    }

    private fun addQuad(
        x0: Float, y0: Float, z0: Float,
        x1: Float, y1: Float, z1: Float,
        x2: Float, y2: Float, z2: Float,
        x3: Float, y3: Float, z3: Float,
        r: Float, g: Float, b: Float
    ) {
        addTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2, r, g, b)
        addTriangle(x0, y0, z0, x2, y2, z2, x3, y3, z3, r, g, b)
    }

    fun toFloatBuffer(): FloatBuffer {
        val fb = ByteBuffer.allocateDirect(data.size * 4)
            .order(ByteOrder.nativeOrder())
            .asFloatBuffer()
        for (f in data) fb.put(f)
        fb.position(0)
        return fb
    }
}

class GpuMesh(val buffer: FloatBuffer, val vertexCount: Int)
