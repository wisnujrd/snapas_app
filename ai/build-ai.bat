@echo off
rem Membungkus server rembg jadi rembg_server.exe + menyalin model, ke folder ..\extras
rem Jalankan dari folder ai. Cukup sekali (atau saat rembg_server.py / model berubah).
cd /d "%~dp0"
set MODEL=birefnet-general-lite

if not exist ".venv\Scripts\python.exe" (
    echo .venv belum ada di folder ai.
    pause
    exit /b 1
)

echo [1/3] Memasang PyInstaller...
.venv\Scripts\python.exe -m pip install pyinstaller
if errorlevel 1 goto fail

echo [2/3] Membungkus server rembg (beberapa menit)...
if exist "..\extras\rembg_server" rmdir /s /q "..\extras\rembg_server"
.venv\Scripts\python.exe -m PyInstaller --noconfirm --onedir --noconsole --name rembg_server ^
    --distpath "..\extras" --workpath "build" ^
    --collect-all rembg --collect-all pymatting --collect-all onnxruntime ^
    --collect-all numba --collect-all llvmlite ^
    --collect-submodules skimage --collect-submodules scipy ^
    rembg_server.py
if errorlevel 1 goto fail

echo [3/3] Menyalin model %MODEL% dari %USERPROFILE%\.rembg ...
if exist "..\extras\models" rmdir /s /q "..\extras\models"
mkdir "..\extras\models"
robocopy "%USERPROFILE%\.rembg" "..\extras\models" %MODEL%*.onnx /S /NFL /NDL /NJH /NJS
echo.
echo Model yang tersalin:
dir /s /b "..\extras\models\*.onnx"
if errorlevel 1 (
    echo PERINGATAN: file model %MODEL% tidak ditemukan di %USERPROFILE%\.rembg
    echo Jalankan dulu server dengan model itu sekali supaya terunduh, lalu ulangi.
    goto fail
)

echo.
echo Selesai. Hasil ada di folder extras. Lanjut: php artisan native:build win
pause
exit /b 0

:fail
echo.
echo GAGAL. Baca pesan di atas.
pause
exit /b 1