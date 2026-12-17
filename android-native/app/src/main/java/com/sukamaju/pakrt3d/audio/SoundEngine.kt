package com.sukamaju.pakrt3d.audio

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import com.sukamaju.pakrt3d.model.SoundCue
import kotlin.concurrent.thread
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

class SoundEngine {
    @Volatile
    var muted: Boolean = false

    fun play(cue: SoundCue) {
        if (muted) return
        thread(isDaemon = true) {
            when (cue) {
                SoundCue.CLICK -> playToneSequence(listOf(520.0 to 0.05), 0.18f)
                SoundCue.CHIME -> playToneSequence(listOf(523.25 to 0.09, 659.25 to 0.09, 783.99 to 0.16), 0.24f)
                SoundCue.KENTONGAN -> playToneSequence(listOf(320.0 to 0.11, 0.0 to 0.06, 390.0 to 0.11, 0.0 to 0.06, 320.0 to 0.14), 0.35f)
                SoundCue.EAT -> playToneSequence(listOf(420.0 to 0.08, 560.0 to 0.10), 0.20f)
                SoundCue.WORK -> playToneSequence(listOf(360.0 to 0.07, 480.0 to 0.12), 0.20f)
                SoundCue.SOCIAL -> playToneSequence(listOf(440.0 to 0.08, 554.37 to 0.08, 659.25 to 0.12), 0.22f)
                SoundCue.BUILD -> playToneSequence(listOf(150.0 to 0.09, 0.0 to 0.05, 140.0 to 0.09, 523.25 to 0.18), 0.28f)
                SoundCue.LEVEL_UP -> playToneSequence(listOf(523.25 to 0.1, 659.25 to 0.1, 783.99 to 0.1, 1046.5 to 0.28), 0.30f)
            }
        }
    }

    private fun playToneSequence(notes: List<Pair<Double, Double>>, volume: Float) {
        val sampleRate = 22050
        val totalSamples = notes.sumOf { (it.second * sampleRate).toInt() }.coerceAtLeast(1)
        val buffer = ShortArray(totalSamples)
        var cursor = 0

        for ((freq, durSec) in notes) {
            val count = (durSec * sampleRate).toInt()
            for (i in 0 until count) {
                if (cursor >= totalSamples) break
                val t = i.toDouble() / sampleRate
                val env = exp(-t * 9.0)
                val sample = if (freq > 0.0) {
                    sin(2.0 * PI * freq * t) * env * volume * Short.MAX_VALUE
                } else 0.0
                buffer[cursor++] = sample.toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
            }
        }

        val track = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_GAME)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setTransferMode(AudioTrack.MODE_STATIC)
            .setBufferSizeInBytes(buffer.size * 2)
            .build()

        try {
            track.write(buffer, 0, buffer.size)
            track.play()
            Thread.sleep(((totalSamples.toDouble() / sampleRate) * 1000).toLong() + 40L)
        } catch (_: Throwable) {
        } finally {
            try {
                track.release()
            } catch (_: Throwable) {
            }
        }
    }
}
