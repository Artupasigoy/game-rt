# Pak RT: Desa Sukamaju 3D (Native Android)

Proyek game 3D **Native Android** (Kotlin + Jetpack Compose + OpenGL ES 3.0) tanpa WebView/PWA.

## Cara Build APK di Android Studio
1. Buka **Android Studio** (versi Ladybug / Meerkat atau lebih baru).
2. Pilih **Open**, lalu arahkan ke folder `android-native/` ini.
3. Tunggu proses **Gradle Sync** selesai (Android Studio akan mengunduh dependency Jetpack Compose & Gradle wrapper secara otomatis).
4. Hubungkan HP Android (USB Debugging aktif) atau jalankan Emulator, lalu klik **Run ▶**.
5. Untuk membuat file installer `.apk`, pilih menu **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## Kontrol di Layar Sentuh Android
- **Ketuk (Tap) tanah**: Pak RT berjalan menuju titik tersebut.
- **Ketuk bangunan / warga / lahan kosong**: Memilih objek & menampilkan pilihan aksi ala The Sims di panel bawah.
- **Geser 1 jari**: Memutar sudut kamera mengelilingi desa.
- **Cubit / Geser 2 jari**: Zoom in/out dan menggeser kamera.
