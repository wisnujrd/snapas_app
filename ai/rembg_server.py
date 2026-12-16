"""Server lokal penghapus background untuk SnaPas.

Menerima foto mentah lewat POST /remove?color=%23d12323 dan mengembalikan
foto JPEG dengan background diganti warna polos (hex yang diminta).
Dengan color=transparent, hasilnya PNG dengan background transparan.

Server langsung menyala, lalu model dimuat di latar belakang:
  GET /health  ->  200 "ok" kalau model siap, 503 "loading" kalau masih dimuat,
                   500 "error: ..." kalau gagal.

Pengaturan lewat environment variable:
  REMBG_MODEL            nama model (default u2net_human_seg)
  U2NET_HOME             folder model; kalau diisi, model dicari/disimpan di sini
  REMBG_BUNDLED_MODELS   folder berisi file .onnx bawaan installer (struktur folder dipertahankan); kalau model
                         belum ada di U2NET_HOME, disalin dari sini (tanpa unduh)
  REMBG_LOG              file log (dipakai saat dijalankan tanpa jendela konsol)

Jalankan manual: python rembg_server.py
"""
import io
import os
import re
import shutil
import sys
import threading
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HOST = os.environ.get("REMBG_HOST", "127.0.0.1")
PORT = int(os.environ.get("REMBG_PORT", "7001"))
MODEL = os.environ.get("REMBG_MODEL", "u2net_human_seg")
ALPHA_MATTING = os.environ.get("REMBG_ALPHA_MATTING", "0") == "1"
DECONTAMINATE = os.environ.get("REMBG_DECONTAMINATE", "1") == "1"
POST_PROCESS = os.environ.get("REMBG_POST_PROCESS", "1") == "1"
MAX_BYTES = 12 * 1024 * 1024
HEX = re.compile(r"^(#[0-9a-fA-F]{6}|transparent)$")

# Tanpa jendela konsol (exe hasil PyInstaller --noconsole) sys.stdout bisa None:
# arahkan ke file log supaya pesan dan error tetap tercatat.
if sys.stdout is None or sys.stderr is None or os.environ.get("REMBG_LOG"):
    _log = os.environ.get("REMBG_LOG") or os.path.join(os.path.dirname(os.path.abspath(sys.argv[0])), "rembg_server.log")
    try:
        os.makedirs(os.path.dirname(_log), exist_ok=True)
        sys.stdout = sys.stderr = open(_log, "a", encoding="utf-8", buffering=1)
    except Exception:
        pass

STATE = {"status": "loading", "message": ""}
SESSION = None
REMOVE = None
IMAGE = None
LOCK = threading.Lock()   # satu foto diproses sekali jalan, supaya PC kecil tidak kewalahan


def log(text):
    print(text, flush=True)


def copy_bundled_models():
    """Salin model bawaan installer ke U2NET_HOME kalau belum ada (tanpa internet).

    Struktur folder di dalam REMBG_BUNDLED_MODELS dipertahankan apa adanya, jadi
    sama dengan struktur yang dipakai versi rembg yang dibungkus ke exe.
    """
    home = os.environ.get("U2NET_HOME")
    bundled = os.environ.get("REMBG_BUNDLED_MODELS")
    if not home or not bundled or not os.path.isdir(bundled):
        return
    for folder, _dirs, files in os.walk(bundled):
        for name in files:
            if not name.lower().endswith(".onnx"):
                continue
            source = os.path.join(folder, name)
            target = os.path.join(home, os.path.relpath(source, bundled))
            if os.path.exists(target) and os.path.getsize(target) == os.path.getsize(source):
                continue
            log(f"Menyalin model {name} ...")
            os.makedirs(os.path.dirname(target), exist_ok=True)
            shutil.copy2(source, target + ".part")
            os.replace(target + ".part", target)


def load_model():
    global SESSION, REMOVE, IMAGE
    try:
        copy_bundled_models()
        log(f"Memuat model '{MODEL}' | alpha_matting={ALPHA_MATTING} | post_process={POST_PROCESS} | decontaminate={DECONTAMINATE}")
        from PIL import Image, ImageOps  # noqa: F401
        from rembg import new_session, remove

        IMAGE = (Image, ImageOps)
        REMOVE = remove
        SESSION = new_session(MODEL)
        STATE["status"] = "ready"
        log("Model siap.")
    except Exception as exc:
        traceback.print_exc()
        STATE["status"] = "error"
        STATE["message"] = f"{type(exc).__name__}: {exc}"


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        log("%s - %s" % (self.address_string(), fmt % args))

    def _send(self, status, body, content_type):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _error(self, status, message):
        self._send(status, message.encode("utf-8"), "text/plain; charset=utf-8")

    def do_GET(self):
        if urlparse(self.path).path != "/health":
            return self._error(404, "Tidak ditemukan")
        if STATE["status"] == "ready":
            self._send(200, b"ok", "text/plain")
        elif STATE["status"] == "loading":
            self._error(503, "loading")
        else:
            self._error(500, "error: " + STATE["message"])

    def do_POST(self):
        url = urlparse(self.path)
        if url.path != "/remove":
            return self._error(404, "Tidak ditemukan")

        if STATE["status"] == "loading":
            return self._error(503, "Mesin AI masih menyiapkan model, tunggu sebentar lalu coba lagi.")
        if STATE["status"] == "error":
            return self._error(500, "Mesin AI gagal memuat model: " + STATE["message"])

        color = parse_qs(url.query).get("color", [""])[0]
        if not HEX.match(color):
            return self._error(400, "Parameter color harus berupa hex (contoh #d12323) atau transparent")

        length = int(self.headers.get("Content-Length", 0))
        if length <= 0 or length > MAX_BYTES:
            return self._error(413, "Ukuran gambar tidak valid")

        Image, ImageOps = IMAGE
        try:
            image = Image.open(io.BytesIO(self.rfile.read(length)))
            image = ImageOps.exif_transpose(image).convert("RGB")
        except Exception:
            return self._error(400, "File bukan gambar yang valid")

        transparent = color == "transparent"
        bgcolor = None
        if not transparent:
            r, g, b = (int(color[i:i + 2], 16) for i in (1, 3, 5))
            bgcolor = (r, g, b, 255)

        try:
            with LOCK:
                result = REMOVE(
                    image,
                    session=SESSION,
                    alpha_matting=ALPHA_MATTING,
                    post_process_mask=POST_PROCESS,
                    decontaminate=DECONTAMINATE,
                    bgcolor=bgcolor,
                )
            buffer = io.BytesIO()
            if transparent:
                result.convert("RGBA").save(buffer, format="PNG")
                content_type = "image/png"
            else:
                result.convert("RGB").save(buffer, format="JPEG", quality=95)
                content_type = "image/jpeg"
        except Exception:
            traceback.print_exc()
            return self._error(500, "Gagal memproses gambar (lihat file log server)")

        self._send(200, buffer.getvalue(), content_type)


def main():
    try:
        server = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError:
        # Port sudah dipakai: kemungkinan server SnaPas dari sesi sebelumnya masih hidup.
        log(f"Port {PORT} sudah dipakai; dianggap server SnaPas lain sudah berjalan. Keluar.")
        return

    threading.Thread(target=load_model, daemon=True).start()
    log(f"Server menyala di http://{HOST}:{PORT} (model dimuat di latar belakang)")
    server.serve_forever()


if __name__ == "__main__":
    main()