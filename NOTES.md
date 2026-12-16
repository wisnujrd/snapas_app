# SnaPas — Project Notes

## 1. Gambaran Umum Project

SnaPas adalah alat penyiapan pasfoto dengan antarmuka bahasa Indonesia. Laravel menyajikan halaman Blade dan menjembatani inferensi lokal. JavaScript menangani upload, pengaturan pekerjaan, crop, ekspor dan cetak. NativePHP/Electron menyediakan mode desktop Windows dengan proses pendamping Python.

## 2. Tujuan dan Ruang Lingkup

Alur produk mencakup pemilihan foto, penggantian latar, pemilihan pakaian formal, penyiapan ukuran fisik dan penyusunan lembar cetak. Audit mencakup kode aplikasi, manifest/lockfile, konfigurasi, pengujian dan titik integrasi desktop. Dependensi vendor, cache, virtual environment dan keluaran build hanya diperiksa pada batas yang diperlukan untuk mengidentifikasi artefak atau menjalankan pemeriksaan. Nilai rahasia konfigurasi lokal tidak dicatat.

## 3. Technology Stack

| Lapisan | Teknologi dan bukti |
| --- | --- |
| Backend | PHP ^8.2, Laravel ^12.0 (lock v12.69.3), Tinker ^2.10.1. Lihat `composer.json` dan `composer.lock`. |
| Desktop | NativePHP Desktop ^2.3 (lock 2.3.1), Electron, electron-vite, electron-builder, NSIS untuk installer Windows. Shell dan bridge memakai JavaScript/TypeScript di `nativephp/electron/`. |
| Frontend aktif | Blade/HTML, CSS statis, JavaScript vanilla, Canvas 2D, FileReader, Fetch, sessionStorage, Blob, API cetak browser. |
| Toolchain frontend | Vite ^6.0.11, Tailwind CSS ^4, Laravel Vite Plugin, Axios dan concurrently di `package.json`. Layout SnaPas memuat aset langsung dari `public/assets/`. |
| AI dan distribusi | Python, Pillow, rembg, ONNX Runtime, PyInstaller, skrip batch Windows. Metadata bundel menunjukkan rembg 2.0.85 dan onnxruntime 1.31.0. Versi tersebut berlaku untuk metadata bundel yang terlihat. |
| Data dan pengujian | SQLite sebagai default contoh konfigurasi, PHPUnit ^11.5.3, Faker, Mockery, Collision, Pint, Pail dan Sail pada manifest pengembangan. |

## 4. Struktur Folder

| Path | Peran |
| --- | --- |
| `app/Http/Controllers/BackgroundController.php` | Validasi foto/warna, pemilihan driver dan respons JSON. |
| `app/Services/RembgBackgroundService.php` | Klien HTTP ke Python. |
| `app/Providers/` | Provider Laravel dan boot jendela/proses AI NativePHP. |
| `app/Models/User.php`, `database/` | Model dan infrastruktur Laravel, migrasi, factory, seeder, file SQLite lokal. |
| `routes/`, `bootstrap/`, `config/` | Registrasi rute, health check dan konfigurasi layanan/shell. |
| `resources/views/` | Layout `app.blade.php`, halaman upload dan workspace, partial tab, halaman welcome bawaan Laravel. |
| `public/assets/` | CSS, JavaScript aktif, logo, ikon dan empat gambar pakaian. |
| `resources/js/`, `resources/css/` | Entry point scaffold Vite. |
| `ai/` | Server Python, skrip start dan build serta spec PyInstaller. |
| `extras/` | EXE rembg, runtime internal dan model ONNX untuk distribusi. |
| `nativephp/electron/` | Shell, preload, server/bridge desktop, konfigurasi paket serta pengujian plugin generik. |
| `tests/` | Contoh unit dan feature Laravel. |
| `storage/` | Lokasi log, data/cache runtime dan target direktori model desktop. |

## 5. Arsitektur Sistem

Pengguna memakai browser atau jendela NativePHP. Rute Laravel merender Blade. State dan pengolahan non-AI berada di JavaScript. Untuk latar, browser mengirim multipart ke Laravel, Laravel mengirim biner foto ke Python, kemudian meneruskan hasil sebagai data URL dalam JSON. Seluruh crop, pratinjau, layout cetak dan PDF berjalan di sisi klien. NativePHP membuka jendela 1280 × 800 (minimum 1000 × 650) dan mencoba menjalankan EXE rembg jika tersedia, dengan alias proses `rembg`. Provider mencari bundel dari `NATIVEPHP_EXTRAS_PATH`, dengan fallback ke `extras/`. Builder memasukkan `extras/` sebagai extra resources.

## 6. Alur Kerja Aplikasi

1. Pilih salah satu menu atau buka root untuk diarahkan ke Ganti Background. Upload menerima file gambar melalui picker atau drag and drop. Picker saat ini menerima satu file per pemilihan, sedangkan kode drop mendukung batch sampai 12.
2. `public/assets/js/script.js` mendecode foto, menggambar di atas putih lalu menyimpan JPEG sebagai data URL. Kompresi bertahap memakai sisi maksimum 1.600 hingga 1.100 px dan kualitas 0,90 hingga 0,70, dengan anggaran total sekitar 4,4 juta karakter. Kode masih membaca format lama satu foto.
3. Workspace menyediakan perpindahan antar foto, toggle proses, warna latar seragam atau per foto, warna preset/kustom/transparan, pilihan pakaian dan crop. Aktivasi default di kode mengaktifkan latar dan cetak, dengan pakaian nonaktif.
4. Pilih ukuran 2R (6,35 × 8,9 cm), 4 × 6, 3 × 4 atau 2 × 3 cm, kuantitas, zoom dan posisi crop. Canvas menghasilkan output 300 DPI nominal. Perubahan ukuran fisik di metadata tidak menambah detail foto sumber.
5. Pipeline berjalan per foto secara berurutan. Latar diproses dahulu bila aktif. Pemilihan pakaian dilewati oleh pipeline. Crop dibuat untuk ukuran aktif, lalu modal menampilkan progres dan hasil yang dapat diunduh.
6. `public/assets/js/print.js` menerima daftar hasil lewat `SnaPrint.open`. Pengguna dapat memilih kertas 10 × 15, 5R, A5, A4, A3 atau kustom, orientasi, margin, gap, salinan, satuan, posisi dan garis potong. Preview mendukung banyak halaman, pemindahan dan rotasi item serta indikator tumpang tindih/keluar kertas. Keluaran memakai dialog `window.print()` atau unduhan PDF yang dibuat klien.

## 7. Daftar dan Status Fitur

Status Completed berarti jalur implementasi ditemukan. Bukti pengujian runtime dicatat terpisah.

| Fitur | Status | Bukti |
| --- | --- | --- |
| Navigasi, upload/drop, workspace dan perpindahan foto | Completed | `routes/web.php`, `resources/views/pages/`, `script.js`. |
| Latar berwarna dan transparan dengan rembg | Completed | Controller, service dan `ai/rembg_server.py` terhubung di kode. Kualitas dan waktu inferensi memerlukan pengujian runtime. |
| Ganti Baju Formal | Partial | Kartu template bisa dipilih. `processPhoto` melewati operasi ini. |
| Algoritma penggantian pakaian | Not Implemented | Tidak ditemukan route, service, pemanggilan model atau compositing pakaian. |
| Crop, jumlah cetak, hasil dan unduhan | Completed | `script.js` dan `uploaded.blade.php`. |
| Tata letak cetak dan PDF | Completed | `print.js`. Dialog/printer dan ukuran fisik belum diuji. |
| Driver Gemini | Partial | Kode layanan tersedia di path yang tidak sesuai autoload. |
| Startup AI desktop, installer offline dan updater | Needs Verification | Provider, EXE/model dan konfigurasi builder ditemukan. Instalasi dan lifecycle belum divalidasi. |
| Akun dan riwayat pekerjaan foto | Not Implemented | Tabel/model scaffold ada. Tidak ditemukan alur produk untuk login atau riwayat. |

## 8. Model AI dan Algoritma

- `ai/rembg_server.py` memakai satu sesi `rembg.new_session(MODEL)` dan inferensi `remove`. Default langsung Python adalah `u2net_human_seg`. Skrip Windows dan provider desktop memilih `birefnet-general-lite` serta mematikan post-process mask. Alpha matting default nonaktif dan decontamination default aktif. Tidak ditemukan kode training, evaluasi dataset, deteksi wajah atau model pakaian.
- Worker pemuatan model berada di thread daemon. Server dapat merespons health selama loading. Model bundel disalin dengan struktur relatif ke `U2NET_HOME` bila kedua path dikonfigurasi. File dengan ukuran sama dilewati dan copy dipindah dari file `.part`. Dua path model BiRefNet ditemukan di `extras/models/` (root dan nested). Kesamaan isi dan file yang dipilih runtime belum dikonfirmasi.
- Python menerapkan orientasi EXIF, konversi RGB dan warna komposit RGBA. Lock membatasi inferensi menjadi satu foto pada satu waktu. Hasil berupa PNG RGBA untuk transparansi atau JPEG RGB kualitas 95 untuk warna polos.
- Canvas menghitung frame crop berbasis aspek ukuran, pusat ternormalisasi dan zoom. Konversi ukuran memakai cm / 2,54 × DPI. `setDpi` menyisipkan atau memperbarui metadata JPEG/PNG, termasuk CRC PNG.
- `print.js` menggunakan penempatan rak/baris sesuai urutan, membuat baris/halaman baru saat perlu, dan memeriksa batas serta tabrakan berdasarkan persegi panjang. PDF disusun langsung sebagai objek, stream JPEG, halaman dan tabel xref, dengan unit point dari ukuran fisik. Kualitas raster/PDF perlu verifikasi pada sampel nyata.
- Cabang Gemini meminta `generateContent` dengan prompt edit warna dan input gambar base64. `gemini-nano-banana-2.1` adalah nilai default di kode. Ketersediaan model dan kontrak API belum diverifikasi.

## 9. Database, API, dan Integrasi

- Migrasi scaffold mendefinisikan users, password reset, sessions, cache/cache locks dan tabel antrean. `.env.example` memakai database untuk session, cache dan queue. File `database/database.sqlite` dan `database/nativephp.sqlite` ditemukan. Audit tidak membaca data pengguna dari database. Tidak ditemukan penyimpanan foto ke tabel produk. State browser bertahan dalam sesi tab, sedangkan buffer hasil berada di memori.
- `routes/web.php` mendaftarkan halaman GET untuk tiga slug di `config/snapas.php` dan suffix `/uploaded`. Root menghasilkan redirect. `bootstrap/app.php` juga mendaftarkan `GET /up`.
- `POST /ai/ganti-background` memerlukan CSRF melalui middleware web. Input `photo` JPEG/PNG/WebP maks. 8 MiB dan `color` heksadesimal enam digit atau `transparent`. Respons sukses berisi `image` dengan data URL. Validasi menghasilkan 422, limiter 429, dan service bisa menghasilkan 502. Controller memiliki handler 504, tetapi service rembg membungkus exception jaringan.
- Python menerima `POST /remove?color=...` dengan body biner maks. 12 MiB. `GET /health` mengembalikan 200, 503 atau 500 sesuai status model. Bind default `127.0.0.1:7001`. Laravel memakai timeout HTTP 120 detik dan controller mengatur batas eksekusi 150 detik.
- Layout meminta font Inter dari Google Fonts. Driver Gemini yang opsional mengirim foto ke layanan eksternal bila jalurnya kelak berfungsi. Konfigurasi cloud/mail/updater tersedia sebagai infrastruktur. Aktivasi produksi belum dikonfirmasi.

## 10. Konfigurasi dan Dependensi

| Pengaturan | Sumber |
| --- | --- |
| `BG_DRIVER` (default rembg), `REMBG_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_BASE_URL` | `config/services.php`. |
| `REMBG_HOST`, `REMBG_PORT`, `REMBG_MODEL`, `REMBG_POST_PROCESS`, `REMBG_ALPHA_MATTING`, `REMBG_DECONTAMINATE`, `U2NET_HOME`, `REMBG_BUNDLED_MODELS`, `REMBG_LOG` | Environment proses Python, lihat `ai/rembg_server.py` dan provider desktop. |
| APP key/URL, SQLite, session/cache/queue, filesystem dan log | `.env.example` dan `config/`. |
| Versi/nama/ID, updater, PHP binary, NSIS | `config/nativephp.php` dan builder Electron. Default versi 1.0.0 merupakan nilai konfigurasi, dengan status rilis yang belum diketahui. |

PHP/JS memiliki lockfile. `ai/requirements.txt` mematok rembg[cpu] 2.0.85, ONNX Runtime 1.31.0 dan Pillow 12.3.0 berdasarkan metadata paket venv yang ditemukan. Ini manifest paket utama CPU, dengan dependensi transitif diselesaikan saat instalasi. Build batch memasang PyInstaller dan memerlukan model di cache `%USERPROFILE%\.rembg`. Kebutuhan dependency Python sebaiknya direkam secara reproduktif dari lingkungan yang terbukti berfungsi.

## 11. Panduan Menjalankan Project

Langkah berikut berasal dari skrip dan konfigurasi lokal. Instalasi bersih dan build desktop belum dijalankan. Lihat `README.md` untuk urutan dari clone, termasuk dependensi Electron dan kompilasi plugin.

1. Dari root, sediakan PHP sesuai Composer beserta PDO SQLite bila memakai SQLite, Composer, Node/npm, serta Python kompatibel dengan paket AI untuk mode sumber. Untuk checkout bersih, jalankan `composer install` dan `npm ci`. Buat `.env` dari `.env.example` bila belum tersedia, buat APP key melalui `php artisan key:generate` pada konfigurasi baru, pastikan `database/database.sqlite` tersedia, lalu `php artisan migrate`. Pertahankan konfigurasi dan APP key instalasi yang sudah ada.
2. Untuk mode web, jalankan `php artisan serve` lalu buka alamat yang dicetak Artisan. `composer dev` menggabungkan server, queue listener, Pail dan Vite. Entry point Blade SnaPas memakai aset statis sehingga perubahan pada aset tersebut bisa dilihat lewat server PHP langsung.
3. Untuk AI sumber di Windows, gunakan `ai/.venv` dengan Pillow dan rembg beserta ONNX Runtime CPU. Jika belum ada, siapkan melalui `python -m venv ai/.venv` dan instal dependensi pada venv tersebut dengan `ai\.venv\Scripts\python.exe -m pip install -r ai/requirements.txt`. Jalankan `ai\start-rembg.bat` pada terminal terpisah. Model mungkin diunduh pada pemakaian pertama. Periksa `http://127.0.0.1:7001/health` sampai merespons 200. Samakan `REMBG_URL` jika bind/port diubah.
4. Untuk desktop pengembangan, shell sudah terlihat di workspace. Jalankan `php artisan native:run` atau `composer native:dev`. Pada instalasi baru dengan shell belum tersedia, periksa perintah `native:install` yang dirujuk hook Composer. Saat EXE tersedia, provider mencoba menjalankannya otomatis. Periksa health dan `storage/logs/rembg.log` jika gagal.
5. Untuk membangun installer Windows, siapkan cache model BiRefNet, jalankan `ai\build-ai.bat`, periksa EXE dan ONNX di `extras/`, lalu jalankan `php artisan native:build win` sesuai skrip. Skrip AI menghapus dan membangun ulang bundel `extras/rembg_server` serta `extras/models`. Builder mengarahkan output build desktop ke `nativephp/electron/dist/`. Uji installer pada Windows bersih, termasuk saat offline dan pada restart.
6. Untuk validasi pengembangan, gunakan `php vendor/bin/phpunit --do-not-cache-result`, `node --check public/assets/js/script.js`, dan `node --check public/assets/js/print.js`. Lakukan smoke test dengan foto uji untuk warna/transparansi, batch, ukuran crop, unduhan, PDF dan cetak skala 100%.

## 12. Pengujian dan Validasi

- Audit source memeriksa route, Blade, JavaScript, controller, service, server Python, konfigurasi desktop, migrasi dan manifest.
- Lint PHP lulus untuk file PHP aplikasi, bootstrap, konfigurasi, database, public, route dan tes yang diperiksa. Pemeriksaan sintaks Node untuk kedua script aktif lulus. PHPUnit 11.5.57 pada PHP 8.4.26 menjalankan 2 tes: 1 lulus, 1 gagal. Tes feature menerima redirect 302 dari root, sedangkan assertion mengharapkan 200.
- Pemeriksaan AST Python lewat venv proyek terblokir. Launcher `ai/.venv/Scripts/python.exe` gagal memulai interpreter Python 3.11 dari WindowsApps. Status penyebab di luar kegagalan proses belum diverifikasi. Mode sumber perlu interpreter yang dapat dijalankan. Mode EXE belum diuji.
- Suite Laravel yang tersedia berupa unit contoh dan feature contoh untuk root. Belum ditemukan cakupan otomatis khusus pipeline foto di suite aplikasi. Plugin Electron memiliki pengujian generik sendiri.
- Validasi berikutnya membutuhkan foto uji yang boleh diproses, runtime inferensi dan untuk ukuran fisik sebuah printer atau hasil cetak terukur. Belum diuji dalam audit ini: inferensi, kualitas mask, UX browser/Electron, PDF output, dialog printer, installer, offline, updater dan Gemini. Tidak ada proses AI yang dimulai atau dependensi yang dipasang pada audit ini.

## 13. Kondisi Project Saat Ini

Jalur produk yang paling lengkap di kode adalah ubah latar lokal → crop → ekspor/cetak. Tahap pakaian berstatus Partial dan jalur Gemini memiliki masalah integrasi. Workspace berisi dependensi, artefak AI desktop dan file SQLite. Keberadaan artefak belum membuktikan kesesuaian EXE dengan sumber Python atau keberhasilan installer. `README.md` memuat panduan menjalankan proyek dan rebuild desktop dari clone. Saat audit awal Git tidak tersedia. Pada persiapan GitHub, workspace sudah memiliki repository lokal dengan branch `main` tanpa commit. Source dan konfigurasi penting dapat masuk Git. Model, build, dependensi lokal, database dan rahasia lokal dikecualikan.

## 14. Known Issues dan Technical Debt

| Prioritas | Temuan dan dampak | Bukti |
| --- | --- | --- |
| Tinggi | Kelas `App\Services\GeminiBackgroundService` diletakkan di `config/GeminiBackgroundService.php`. Mapping App menuju `app/`. Pemilihan Gemini berpotensi gagal saat container resolve, sebelum blok penanganan error. | `composer.json`, `BackgroundController.php`. |
| Tinggi | Batch UI menerima sampai 12 foto, sementara satu foto memerlukan satu request AI dan limiter 10/menit. Batch yang selesai cukup cepat bisa berhenti pada 429. | `script.js`, `routes/web.php`. |
| Tinggi | Form pakaian memberi pilihan visual, tetapi pipeline tetap menghasilkan foto tanpa perubahan pakaian. | `uploaded.blade.php`, `processPhoto`. |
| Sedang | Uji scaffold mengharapkan 200 di root yang sekarang redirect 302. | `tests/Feature/ExampleTest.php`, `routes/web.php`. |
| Sedang | Mode pilih file tunggal berbeda dengan drop batch. File lebih dari 12 dipotong oleh kode. | `upload.blade.php`, `script.js`. |
| Sedang | JPEG awal meratakan alpha di atas putih. Kompresi dan kuota sessionStorage membatasi resolusi/volume, sehingga kualitas cetak bergantung pada input. | `compressImage`, `storageSet`. |
| Sedang | Kegagalan koneksi/timeout rembg dipetakan ke RuntimeException dan respons 502; status loading juga menjadi 502 melalui service. UI tidak terhubung ke health check. | `RembgBackgroundService.php`, controller, `script.js`. |
| Sedang | Kegagalan bind Python diasumsikan sebagai instance lama tanpa cek identitas/health. EXE absen hanya melewati startup di provider. | `main` Python dan provider. |
| Sedang | Penempatan cetak rak/baris dapat menyisakan ruang dan memerlukan koreksi manual. Akurasi ukuran dipengaruhi pengaturan skala dan margin driver cetak. | `arrange`, `badSet`, `doPrint`. |
| Sedang | Dependensi transitif Python belum terpin, cache model ganda dan artefak EXE belum diuji cocok dengan source. | `build-ai.bat`, `extras/`. |
| Rendah | Font eksternal menambah permintaan jaringan pada UI. | `app.blade.php`. |

## 15. Keputusan Teknis

- Desain yang terlihat memisahkan inferensi Python dari PHP melalui HTTP loopback, sehingga jalur desktop dan web memakai kontrak yang sama. EXE bundel memungkinkan distribusi runtime AI bersama desktop.
- Serialisasi foto di JavaScript dan lock Python membatasi beban inferensi. Trade-off berupa waktu tunggu batch dan batas rate limit yang perlu diselaraskan.
- State sesi browser menghindari skema persistensi proyek foto. Trade-off berupa kuota, hilangnya sesi dan penurunan kualitas kompresi.
- Crop dan cetak memakai unit fisik yang dikonversi ke piksel/point. Pengaturan printer tetap menentukan output fisik. Ekspor PDF manual menjaga ekspor tersedia di klien tanpa rute PDF.
- Alasan historis dari commit belum tersedia. Butir di atas merangkum keputusan yang tercermin dalam kode dan konsekuensinya.

## 16. Rencana Pengembangan

Urutan berikut merupakan rekomendasi dari audit.

1. Validasi batch end-to-end dan selaraskan limiter dengan jumlah foto. Tambahkan penanganan readiness dan timeout yang jelas.
2. Perbarui uji redirect, lalu tambah uji kontrak controller/service dengan mock HTTP serta uji regresi crop, transparansi dan batch.
3. Uji PDF dan hasil cetak fisik. Periksa orientasi, salinan, rotasi, overlap dan skala 100% pada beberapa ukuran kertas.
4. Tentukan cakupan produk untuk pakaian formal dan Gemini sebelum menuntaskan implementasinya. Untuk Gemini, benahi autoload dan verifikasi model/kontrak serta alur pemrosesan foto eksternal.
5. Verifikasi instalasi dari manifest AI, pertimbangkan lock transitif setelah build tervalidasi, lalu uji model, installer Windows dan startup offline.
6. Evaluasi kualitas kompresi, penyimpanan state foto dan konsistensi pemilihan banyak file berdasarkan kebutuhan resolusi cetak.

## 17. Riwayat Perubahan (Changelog)

Tambahkan entri baru tanpa menghapus entri lama. Status changelog mencatat hasil pekerjaan tersebut. Status fitur dan keterbatasannya tetap dipelihara di bagian terkait.

#### 2026-12-17 00:43 — Audit awal source SnaPas dan dokumentasi berkelanjutan

- **Jenis:** Documentation
- **Status:** Completed
- **Tujuan:** Membuat sumber konteks teknis berkelanjutan untuk SnaPas.
- **Perubahan yang dilakukan:** Mendokumentasikan implementasi, alur, status fitur, isu dan langkah menjalankan aplikasi serta menetapkan aturan pemeliharaan catatan.
- **File yang ditambahkan:** `NOTES.md`, `AGENTS.md`.
- **File yang dimodifikasi:** Tidak ada.
- **File yang dihapus:** Tidak ada.
- **Keputusan teknis dan alasannya:** Pakai satu NOTES berkelanjutan dan rujuk path source agar setiap temuan dapat dilacak.
- **Dampak terhadap sistem:** Dokumentasi pengembangan dan aturan kerja Codex.
- **Pengujian dan hasilnya:** Lihat bagian 12.
- **Kendala atau masalah tersisa:** Riwayat Git tidak tersedia. Validasi runtime yang tertunda tercantum di bagian 12.
- **Tindak lanjut:** Lihat prioritas di bagian 16.

#### 2026-12-17 01:07 — Persiapan repository GitHub

- **Jenis:** Configuration / Documentation
- **Status:** Completed
- **Tujuan:** Menyiapkan snapshot source yang dapat dipublikasikan dan dibangun ulang dari clone.
- **Perubahan yang dilakukan:** Melengkapi aturan ignore, mendokumentasikan setup bersih dan menyediakan manifest runtime AI CPU. Mengeluarkan 16.311 entri venv, build PyInstaller, bundel dan model dari index Git sambil mempertahankan file lokal.
- **File yang ditambahkan:** `ai/requirements.txt`. `nativephp/electron/.env.production` merupakan konfigurasi lokal yang sudah ada dan menjadi kandidat Git bersama `.env.development`.
- **File yang dimodifikasi:** `.gitignore`, `README.md`, `NOTES.md`.
- **File yang dihapus:** Tidak ada file lokal. Entri index yang dilepas berada di `ai/.venv/`, `ai/build/`, `extras/rembg_server/`, dan `extras/models/`.
- **Keputusan teknis dan alasannya:** Pertahankan source Laravel, Python dan Electron, aset pakaian, skrip/spec build, lockfile dan dokumentasi. `nativephp/electron/build/` menyimpan ikon, entitlement dan skrip notarization. Kedua file env Electron identik dengan template vendor dan hanya mendefinisikan path build. `.npmrc` Electron juga cocok dengan vendor dan memuat kebijakan skrip instalasi. Abaikan `out/`, `dist/`, hasil kompilasi plugin, dependensi lokal, SQLite serta sidecar, log, cache, model dan kredensial. Distribusikan installer atau model besar di luar riwayat Git biasa.
- **Dampak terhadap sistem:** Snapshot source tidak memerlukan model atau runtime bawaan di Git. Build desktop membutuhkan pengadaan kembali dependensi, model dan bundel lokal melalui langkah di README.
- **Pengujian dan hasilnya:** Pemeriksaan ignore dan index memastikan 0 entri terabaikan tersisa pada index. Scan menemukan 13 file lokal di atas 50 MiB dan 0 kandidat publikasi di atas ambang itu. File kandidat terbesar 3,09 MiB. Pemeriksaan kerja kandidat berdasarkan pola umum private key/token/kredensial URL dan beberapa literal tidak menemukan kecocokan. `.env` lokal memiliki APP key serta field Gemini terisi, dan dikecualikan dari kandidat/index. Snapshot final berisi 159 file. Pemindaian pola token pada index final tidak menemukan kecocokan. `git diff --cached --check` lulus untuk file yang dikerjakan; pemeriksaan seluruh index masih melaporkan trailing whitespace lama di `ai/start-rembg.bat` dan `app/Providers/NativeAppServiceProvider.php`. Tidak ada build/install ulang dalam audit ini.
- **Kendala atau masalah tersisa:** Rebuild dari clone dan kesesuaian hasil installer offline belum diuji. Pemeriksaan kredensial bersifat heuristik. Sebelum audit Git sudah mengindeks artefak besar sehingga blob lokal lama masih mungkin berada di object database yang tidak direferensikan. Tidak ada commit atau push dalam pekerjaan ini.
- **Tindak lanjut:** Uji rebuild dari clone bersih dan health rembg pada target Windows.

Inventaris file lokal di atas 50 MiB (angka dibulatkan)

| Lokasi | File | MiB per file |
| --- | --- | ---: |
| `nativephp/electron/dist/` | `SnaPas-1.0.0-setup.exe` | 540,09 |
| `nativephp/electron/dist/` | `Laravel-1.0.0-setup.exe` | 121,11 |
| `extras/models/` dan salinan di `nativephp/electron/dist/win-unpacked/extras/models/` | `birefnet-general-lite.onnx` di root model dan di `models/birefnet-general-lite/` (4 salinan total) | 213,63 |
| `nativephp/electron/dist/win-unpacked/` | `snapas.exe` | 204,09 |
| `nativephp/electron/node_modules/electron/dist/` | `electron.exe` | 204,06 |
| `ai/.venv/Lib/site-packages/`, `extras/rembg_server/_internal/`, dan salinan bundel pada `win-unpacked/extras/rembg_server/_internal/` | `llvmlite/binding/llvmlite.dll` (3 salinan) | 114,79 |
| `vendor/nativephp/desktop/resources/build/php/` dan salinan pada `win-unpacked/resources/build/php/` | `php.exe` (2 salinan) | 65,21 |
