# SnaPas

SnaPas menyiapkan pasfoto dengan penggantian latar lokal, crop ukuran fisik, tata letak cetak, dan ekspor PDF. Aplikasi berjalan melalui Laravel di browser atau melalui NativePHP/Electron di Windows. Lihat [NOTES.md](NOTES.md) untuk status fitur dan catatan teknis.

## Menjalankan dari clone baru

Siapkan PHP sesuai `composer.json` dengan PDO SQLite, Composer, Node.js 22.12 atau lebih baru untuk Electron dan Vite, npm, dan Python 3.11 x64 untuk lingkungan AI Windows yang menjadi acuan manifest. Jalankan dari root proyek dengan PowerShell.

```powershell
composer install
npm ci
Copy-Item .env.example .env
php artisan key:generate
New-Item -ItemType File database/database.sqlite
php artisan migrate
php artisan serve
```

Langkah menyalin `.env`, membuat APP key, dan membuat SQLite berlaku untuk instalasi baru. Pada instalasi yang sudah ada, gunakan konfigurasi, key, dan database yang tersedia. Buka URL yang ditampilkan Artisan. Aset UI utama berasal dari `public/assets/`. Jika checkout terpaksa memakai `composer install --no-scripts`, jalankan `php artisan package:discover` setelah konfigurasi lokal dibuat.

## Mengaktifkan penggantian latar lokal

```powershell
py -3.11 -m venv ai/.venv
.\ai\.venv\Scripts\python.exe -m pip install -r ai/requirements.txt
.\ai\start-rembg.bat
```

Jalankan server AI di terminal terpisah. Tunggu `http://127.0.0.1:7001/health` mengembalikan 200. rembg bisa mengunduh BiRefNet pada pemuatan pertama. Laravel memakai driver rembg dan URL tersebut secara default melalui `config/services.php`. Jika perlu, atur `BG_DRIVER` dan `REMBG_URL` di `.env` lokal. Manifest AI mematok paket utama berdasarkan metadata workspace. Dependensi transitif diselesaikan oleh pip.

## Menjalankan dan membangun desktop Windows

Gunakan shell Electron yang disimpan di repo. Dari root, instal dependensi shell dan kompilasi plugin yang dirujuk dari `electron-plugin/dist/`.

```powershell
npm ci --prefix nativephp/electron
npm run plugin:build --prefix nativephp/electron
php artisan native:run
```

Untuk desktop dev, jalankan rembg dari sumber jika EXE pendamping belum tersedia. Desktop mencoba menjalankan EXE pendamping otomatis saat menemukannya. Hindari menjalankan dua proses AI pada port yang sama. Gunakan perintah Artisan agar environment build dan runtime PHP NativePHP ikut disiapkan. Perintah `native:install --publish` dapat menerbitkan ulang shell dan menimpa penyesuaian lokal.

Untuk installer dengan model offline, jalankan `ai\start-rembg.bat` sekali sampai model siap dan tersedia di cache default `%USERPROFILE%\.rembg`, lalu hentikan proses server. Siapkan konfigurasi build lokal dengan `NATIVEPHP_APP_NAME` dan `NATIVEPHP_APP_ID` yang sesuai. Periksa pengaturan updater di `config/nativephp.php`. Untuk build uji lokal tanpa feed updater, gunakan `NATIVEPHP_UPDATER_ENABLED=false` di `.env`.

```powershell
.\ai\.venv\Scripts\python.exe -m pip install pyinstaller==6.22.3
.\ai\build-ai.bat
php artisan native:build win
```

Versi PyInstaller berasal dari metadata venv workspace. Build batch menyiapkan PyInstaller dan membuat ulang `extras/rembg_server/` serta `extras/models/`. Builder Electron memasukkan kedua direktori itu ke installer di `nativephp/electron/dist/`. Verifikasi model dan EXE tersedia sebelum build. Konfigurasi signing dan kredensial updater disimpan di luar Git. Pengujian instalasi bersih dan build offline tercatat di [NOTES.md](NOTES.md).

## Pemeriksaan lokal

```powershell
php vendor/bin/phpunit --do-not-cache-result
node --check public/assets/js/script.js
node --check public/assets/js/print.js
```

Simpan source Laravel, Python dan Electron, aset UI termasuk template pakaian, serta manifest dan lockfile. File lokal seperti `.env`, SQLite, model ONNX dan installer diregenerasi atau disiapkan di luar checkout. GitHub memberi peringatan di atas 50 MiB dan menolak file Git biasa di atas 100 MiB. [Batas ukuran file GitHub](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)
