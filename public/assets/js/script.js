(function () {
    'use strict';

    var KEY_IMAGE = 'snapas_image';        // format lama (satu foto), hanya dibaca
    var KEY_IMAGES = 'snapas_images';      // daftar foto (JSON array data URL)
    var KEY_COLOR = 'snapas_bg_color';
    var MAX_PHOTOS = 12;

    /* sessionStorage hanya muat sekitar 5 juta karakter, jadi kualitas foto
       diturunkan otomatis kalau fotonya banyak. */
    var STORE_CHARS = 4400000;
    var QUALITY_STEPS = [[1600, 0.9], [1600, 0.8], [1400, 0.8], [1200, 0.75], [1100, 0.7]];

    function storageGet(key) {
        try { return sessionStorage.getItem(key); } catch (e) { return null; }
    }

    function storageSet(key, value) {
        try { sessionStorage.setItem(key, value); return true; } catch (e) { return false; }
    }

    function storageRemove(key) {
        try { sessionStorage.removeItem(key); } catch (e) {}
    }

    /* ---------- Skala otomatis agar pas di layar ---------- */
    function initFit() {
        var NAV_H = 110;     // sama dengan tinggi .navbar di CSS
        var PAD_Y = 96;      // padding atas + bawah .page (48 + 48)
        var DESIGN_H = 710;  // tinggi konten pada desain Figma
        var root = document.documentElement;

        function update() {
            var scale = 1;
            if (window.innerWidth > 1000) {
                scale = (window.innerHeight - NAV_H - PAD_Y) / DESIGN_H;
                scale = Math.max(0.5, Math.min(1, scale));
            }
            root.style.setProperty('--fit', scale.toFixed(3));
        }

        update();
        window.addEventListener('resize', update);
    }

    /* ---------- Navbar mobile ---------- */
    function initNavbar() {
        var toggle = document.getElementById('navToggle');
        var menu = document.getElementById('navMenu');
        if (!toggle || !menu) return;

        toggle.addEventListener('click', function () {
            var open = menu.classList.toggle('is-open');
            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
    }

    /* ---------- Halaman upload (boleh banyak foto) ---------- */
    function readImage(file) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onerror = reject;
            reader.onload = function () {
                var img = new Image();
                img.onerror = reject;
                img.onload = function () { resolve(img); };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    /* Perkecil sampai muat dalam jatah karakter; turunkan kualitas bertahap */
    function compressImage(img, maxChars) {
        var out = null;
        for (var i = 0; i < QUALITY_STEPS.length; i++) {
            var scale = Math.min(1, QUALITY_STEPS[i][0] / Math.max(img.width, img.height));
            var canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            out = canvas.toDataURL('image/jpeg', QUALITY_STEPS[i][1]);
            if (out.length <= maxChars) break;
        }
        return out;
    }

    function initUpload() {
        var zone = document.getElementById('dropzone');
        var input = document.getElementById('fileInput');
        var button = document.getElementById('uploadBtn');
        var errorBox = document.getElementById('uploadError');
        if (!zone || !input || !button) return;

        input.multiple = true;
        var busy = false;

        function showError(message) {
            errorBox.textContent = message;
            errorBox.hidden = false;
        }

        function handleFiles(list) {
            errorBox.hidden = true;
            if (busy) return;

            var files = Array.prototype.filter.call(list || [], function (f) {
                return f.type && f.type.indexOf('image/') === 0;
            });

            if (!files.length) {
                if (list && list.length) showError('File harus berupa gambar (JPG, PNG, dll).');
                return;
            }

            files = files.slice(0, MAX_PHOTOS);
            var budget = Math.floor(STORE_CHARS / files.length);
            var photos = [];
            var oldLabel = button.textContent;

            busy = true;
            button.disabled = true;
            button.textContent = 'Memproses...';

            files.reduce(function (chain, file) {
                return chain.then(function () {
                    return readImage(file).then(function (img) {
                        photos.push(compressImage(img, budget));
                    });
                });
            }, Promise.resolve()).then(function () {
                /* foto baru: buang pengaturan per foto dari sesi sebelumnya */
                ['snapas_crops', 'snapas_qty', 'snapas_bgs', 'snapas_sizes', 'snapas_formal'].forEach(storageRemove);
                storageRemove(KEY_IMAGE);

                if (!storageSet(KEY_IMAGES, JSON.stringify(photos))) {
                    throw new Error('size');
                }
                window.location.href = zone.getAttribute('data-next');
            }).catch(function (err) {
                busy = false;
                button.disabled = false;
                button.textContent = oldLabel;
                showError(err && err.message === 'size'
                    ? 'Foto terlalu besar untuk disimpan sementara. Kurangi jumlah foto.'
                    : 'Gambar tidak bisa dibaca. Coba file lain.');
            });
        }

        zone.addEventListener('click', function () { input.click(); });

        input.addEventListener('change', function () {
            handleFiles(input.files);
            input.value = '';
        });

        ['dragenter', 'dragover'].forEach(function (name) {
            zone.addEventListener(name, function (e) {
                e.preventDefault();
                zone.classList.add('is-dragover');
            });
        });

        ['dragleave', 'drop'].forEach(function (name) {
            zone.addEventListener(name, function (e) {
                e.preventDefault();
                zone.classList.remove('is-dragover');
            });
        });

        zone.addEventListener('drop', function (e) {
            handleFiles(e.dataTransfer && e.dataTransfer.files);
        });
    }

    /* ---------- Util: data URL -> Blob ---------- */
    function dataUrlToBlob(dataUrl) {
        var parts = dataUrl.split(',');
        var mime = parts[0].match(/:(.*?);/)[1];
        var bin = atob(parts[1]);
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Blob([bytes], { type: mime });
    }

    function loadImage(src) {
        return new Promise(function (resolve, reject) {
            var img = new Image();
            img.onload = function () { resolve(img); };
            img.onerror = reject;
            img.src = src;
        });
    }

    /* ---------- Crop ke ukuran fisik (cm) ---------- */
    var OUT_DPI = 300;        // kerapatan piksel hasil akhir
    var CROP_ZOOM_MAX = 4;    // zoom maksimum kotak crop
    var CROP_ZOOM_MIN = 0.25; // di bawah 1 = kotak lebih besar dari foto, sisanya diisi warna

    /* Tengah kotak dijaga supaya kotak tetap di dalam foto (zoom >= 1)
       atau foto tetap di dalam kotak (zoom < 1). */
    function clampCenter(v, size, total) {
        var a = size / 2, b = total - size / 2;
        return Math.min(Math.max(a, b), Math.max(Math.min(a, b), v));
    }

    /* Ukuran kotak dasar (zoom 1): kotak terbesar dengan rasio ukuran yang muat di foto */
    function baseFrame(imgW, imgH, cm) {
        var r = cm[0] / cm[1];
        if (imgW / imgH > r) return { w: imgH * r, h: imgH };
        return { w: imgW, h: imgW / r };
    }

    function defaultCrop() {
        return { cx: 0.5, cy: 0.5, zoom: 1, turns: 0, tilt: 0 };
    }

    function normalizeTurns(turns) {
        return ((Math.round(turns) % 4) + 4) % 4;
    }

    /* Proyeksi frame ke sumbu sumber dipakai untuk membatasi pan dan mendeteksi padding. */
    function cropFrame(imgW, imgH, cm, c) {
        var angle = (c.turns * 90 + c.tilt) * Math.PI / 180;
        var cos = Math.cos(angle), sin = Math.sin(angle);
        var b = baseFrame(imgW, imgH, cm);
        var projectedW = Math.abs(cos) * b.w + Math.abs(sin) * b.h;
        var projectedH = Math.abs(sin) * b.w + Math.abs(cos) * b.h;
        var boundW = projectedW / c.zoom, boundH = projectedH / c.zoom;
        var cx = clampCenter(c.cx * imgW, boundW, imgW);
        var cy = clampCenter(c.cy * imgH, boundH, imgH);
        return {
            angle: angle, cos: cos, sin: sin,
            w: b.w / c.zoom, h: b.h / c.zoom, cx: cx / imgW, cy: cy / imgH,
            empty: boundW > imgW + 0.5 || boundH > imgH + 0.5
        };
    }

    function cmToPx(cm) {
        return Math.round(cm / 2.54 * OUT_DPI);
    }

    /* Gambar isi kotak ke canvas: warna isi dulu (null = transparan), lalu bagian foto yang masuk kotak */
    function paintFrame(ctx, img, f, outW, outH, fill) {
        if (fill) {
            ctx.fillStyle = fill;
            ctx.fillRect(0, 0, outW, outH);
        }
        ctx.save();
        ctx.translate(outW / 2, outH / 2);
        ctx.scale(outW / f.w, outH / f.h);
        ctx.rotate(f.angle);
        ctx.drawImage(img, -f.cx * img.width, -f.cy * img.height);
        ctx.restore();
    }

    function dataUrlToBytes(url) {
        var bin = atob(url.split(',')[1]);
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    }

    function bytesToDataUrl(bytes, mime) {
        var s = '';
        for (var i = 0; i < bytes.length; i += 0x8000) {
            s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        }
        return 'data:' + mime + ';base64,' + btoa(s);
    }

    var CRC_TABLE = (function () {
        var t = [], n, c, k;
        for (n = 0; n < 256; n++) {
            c = n;
            for (k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            t[n] = c >>> 0;
        }
        return t;
    })();

    function crc32(bytes) {
        var c = 0xFFFFFFFF;
        for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
        return (c ^ 0xFFFFFFFF) >>> 0;
    }

    /* Tulis DPI ke metadata file supaya dibuka/dicetak langsung sesuai cm */
    function setDpi(url, dpi) {
        var bytes = dataUrlToBytes(url);

        if (/^data:image\/png/.test(url)) {
            var ppm = Math.round(dpi / 0.0254);
            var chunk = new Uint8Array(21);
            var dv = new DataView(chunk.buffer);
            dv.setUint32(0, 9);
            chunk.set([0x70, 0x48, 0x59, 0x73], 4);       // "pHYs"
            dv.setUint32(8, ppm);
            dv.setUint32(12, ppm);
            chunk[16] = 1;                                  // satuan: meter
            dv.setUint32(17, crc32(chunk.subarray(4, 17)));

            var out = new Uint8Array(bytes.length + 21);
            out.set(bytes.subarray(0, 33), 0);              // signature + IHDR
            out.set(chunk, 33);
            out.set(bytes.subarray(33), 54);
            return bytesToDataUrl(out, 'image/png');
        }

        /* JPEG: header JFIF (APP0) */
        if (bytes[2] === 0xFF && bytes[3] === 0xE0 && bytes[6] === 0x4A && bytes[7] === 0x46) {
            bytes[13] = 1;                                  // satuan: dpi
            bytes[14] = dpi >> 8; bytes[15] = dpi & 255;
            bytes[16] = dpi >> 8; bytes[17] = dpi & 255;
            return bytesToDataUrl(bytes, 'image/jpeg');
        }

        return url;
    }

    /* Crop sesuai kotak yang dipilih, lalu skala ke ukuran cm pada OUT_DPI.
       fill = warna untuk bagian kosong (null = dibiarkan transparan, hasil PNG) */
    function cropToSize(src, cm, c, fill) {
        return loadImage(src).then(function (img) {
            var f = cropFrame(img.width, img.height, cm, c);
            var outW = cmToPx(cm[0]), outH = cmToPx(cm[1]);

            var canvas = document.createElement('canvas');
            canvas.width = outW;
            canvas.height = outH;
            var ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            paintFrame(ctx, img, f, outW, outH, fill);

            var png = /^data:image\/png/.test(src) || !fill;
            return setDpi(canvas.toDataURL(png ? 'image/png' : 'image/jpeg', 0.95), OUT_DPI);
        });
    }

    /* ---------- Halaman kerja: 3 langkah dalam satu halaman ---------- */
    var KEY_SIZES = 'snapas_sizes';   // { ukuran: { on } }
    var KEY_CROPS = 'snapas_crops';   // { nomorFoto: { ukuran: { cx, cy, zoom } } }
    var KEY_QTY = 'snapas_qty';       // { nomorFoto: { ukuran: jumlah } }
    var DEFAULT_QTY = 2;              // jumlah awal tiap ukuran saat dipilih
    var KEY_BGS = 'snapas_bgs';       // { same, colors: { nomorFoto: warna } }
    var KEY_STEP = 'snapas_step_';
    var STEPS = ['ganti-background', 'ganti-baju-formal', 'cetak-foto'];
    var STEP_DEFAULT = { 'ganti-background': true, 'ganti-baju-formal': false, 'cetak-foto': true };
    /* Ukuran foto dalam cm [lebar, tinggi] */
    var SIZE_CM = { '2R': [6.35, 8.9], '4x6': [4, 6], '3x4': [3, 4], '2x3': [2, 3] };

    function stepOn(step) {
        var v = storageGet(KEY_STEP + step);
        return v === null ? STEP_DEFAULT[step] : v === '1';
    }

    function setStepOn(step, on) {
        storageSet(KEY_STEP + step, on ? '1' : '0');
    }

    function loadPhotos() {
        var list = [];
        try { list = JSON.parse(storageGet(KEY_IMAGES) || '[]') || []; } catch (e) {}
        if (!list.length) {
            var old = storageGet(KEY_IMAGE);
            if (old) list = [old];
        }
        return list.filter(function (s) { return typeof s === 'string' && s.indexOf('data:image') === 0; });
    }

    function readJson(key) {
        try { return JSON.parse(storageGet(key) || '{}') || {}; } catch (e) { return {}; }
    }

    function initWorkspace() {
        var layout = document.getElementById('bgLayout');
        if (!layout) return;

        var photos = loadPhotos();

        /* Belum ada gambar: kembali ke halaman upload */
        if (!photos.length) {
            window.location.replace(layout.getAttribute('data-upload-url'));
            return;
        }

        var N = photos.length;
        var idx = 0;                // foto yang sedang dilihat

        var aiUrl = layout.getAttribute('data-ai-url');
        var urls = {};
        try { urls = JSON.parse(layout.getAttribute('data-urls') || '{}'); } catch (e) {}

        var panels = layout.querySelectorAll('.panel[data-panel]');
        var tabs = layout.querySelectorAll('.tab');
        var nextBtns = layout.querySelectorAll('.btn-next');
        var errorBoxes = layout.querySelectorAll('.panel__error');

        var colorGrid = document.getElementById('colorGrid');
        var colorCards = colorGrid.querySelectorAll('.color-card');
        var customCard = document.getElementById('customCard');
        var customInput = document.getElementById('customColor');
        var customSwatch = document.getElementById('customSwatch');
        var previewBox = document.getElementById('previewBox');

        var modal = document.getElementById('confirmModal');
        var resultBox = document.getElementById('resultBox');
        var printBtn = document.getElementById('printBtn');
        var saveBtn = document.getElementById('saveBtn');
        var closeBtn = document.getElementById('closeBtn');

        var current = layout.getAttribute('data-initial');
        if (STEPS.indexOf(current) === -1) current = STEPS[0];

        var results = [];         // hasil akhir: [{ photo, size, cm, qty, image }]
        var resultKey = null;     // kombinasi pengaturan untuk hasil itu
        var bgCache = {};         // nomorFoto -> { color, promise }; rembg menyimpan foreground transparan
        var prepared = {};
        var previewKey = null;
        var previewRevision = 0;
        var runId = 0;            // penanda proses yang sedang berlaku
        var controller = null;    // untuk membatalkan permintaan yang masih jalan

        function fmtCm(n) { return String(n).replace('.', ','); }

        /* ----- Warna latar: satu untuk semua foto, atau beda tiap foto ----- */
        var bgState = { same: true, colors: {} };
        (function () {
            var sv = readJson(KEY_BGS);
            bgState.same = sv.same !== false;
            if (sv.colors) {
                Object.keys(sv.colors).forEach(function (k) {
                    var c = sv.colors[k];
                    if (c === 'transparent' || /^#[0-9a-fA-F]{6}$/.test(c)) bgState.colors[k] = c;
                });
            }
        })();
        if (!storageGet(KEY_COLOR)) storageSet(KEY_COLOR, '#d12323');

        function saveBgs() { storageSet(KEY_BGS, JSON.stringify(bgState)); }
        function globalColor() { return storageGet(KEY_COLOR) || '#d12323'; }
        function colorOf(i) {
            return bgState.same ? globalColor() : (bgState.colors[i] || globalColor());
        }

        /* Warna untuk bagian kosong saat crop di-unzoom: warna latar, atau putih kalau ganti background mati */
        function fillFor(i) {
            if (!stepOn('ganti-background')) return '#ffffff';
            var c = colorOf(i);
            return c === 'transparent' ? null : c;
        }

        function fillName(f) {
            if (!f) return 'transparan';
            return f === '#ffffff' ? 'putih' : f;
        }

        /* ----- Ukuran foto (boleh lebih dari satu), jumlah dan crop per foto ----- */
        var SIZE_KEYS = Object.keys(SIZE_CM);
        var sizeItems = layout.querySelectorAll('.size-item');
        var sizeGrid = document.getElementById('sizeGrid');
        var cropTools = document.getElementById('cropTools');
        var cropZoom = document.getElementById('cropZoom');
        var cropReset = document.getElementById('cropReset');
        var cropOrient = document.getElementById('cropOrient');
        var cropLeft = document.getElementById('cropLeft');
        var cropRight = document.getElementById('cropRight');
        var cropTiltToggle = document.getElementById('cropTiltToggle');
        var cropTiltControls = document.getElementById('cropTiltControls');
        var cropTilt = document.getElementById('cropTilt');
        var cropTiltValue = document.getElementById('cropTiltValue');
        var cropTiltReset = document.getElementById('cropTiltReset');
        var cropInfo = document.getElementById('cropInfo');
        var tiltOpenByPhoto = {};

        cropZoom.min = Math.round(CROP_ZOOM_MIN * 100);
        cropZoom.max = Math.round(CROP_ZOOM_MAX * 100);

        /* Ukuran yang dipakai dipilih per foto: sizeOnAll[nomorFoto][ukuran] */
        var sizeOnAll = {};
        (function () {
            var sv = readJson(KEY_SIZES);
            for (var i = 0; i < N; i++) {
                sizeOnAll[i] = {};
                SIZE_KEYS.forEach(function (k) {
                    sizeOnAll[i][k] = !!(sv[i] && sv[i][k] && sv[i][k].on === true);
                });
            }
        })();

        var cropsAll = {};
        (function () {
            var sv = readJson(KEY_CROPS);
            for (var i = 0; i < N; i++) {
                cropsAll[i] = {};
                SIZE_KEYS.forEach(function (k) {
                    var sc = sv[i] && sv[i][k];
                    if (sc && isFinite(sc.cx) && isFinite(sc.cy) && isFinite(sc.zoom)) {
                        cropsAll[i][k] = {
                            cx: sc.cx, cy: sc.cy,
                            zoom: Math.min(CROP_ZOOM_MAX, Math.max(CROP_ZOOM_MIN, sc.zoom)),
                            turns: Number.isFinite(sc.turns) ? normalizeTurns(sc.turns) : 0,
                            tilt: Number.isFinite(sc.tilt) ? Math.min(45, Math.max(-45, sc.tilt)) : 0
                        };
                    }
                });
            }
        })();

        var qtyAll = {};
        (function () {
            var sv = readJson(KEY_QTY);
            for (var i = 0; i < N; i++) {
                qtyAll[i] = {};
                SIZE_KEYS.forEach(function (k) {
                    var q = parseInt(sv[i] && sv[i][k], 10);
                    qtyAll[i][k] = (q >= 1 && q <= 99) ? q : DEFAULT_QTY;
                });
            }
        })();

        function getCrop(i, k) {
            if (!cropsAll[i][k]) cropsAll[i][k] = defaultCrop();
            return cropsAll[i][k];
        }

        function getQty(i, k) { return qtyAll[i][k]; }

        function selectedSizes(i) {
            if (i === undefined) i = idx;
            return SIZE_KEYS.filter(function (k) { return sizeOnAll[i][k]; });
        }

        /* Nomor foto pertama yang belum punya ukuran sama sekali (-1 = semua sudah) */
        function firstUnsetPhoto() {
            for (var i = 0; i < N; i++) {
                if (!selectedSizes(i).length) return i;
            }
            return -1;
        }

        function saveSizes() {
            var o = {};
            for (var i = 0; i < N; i++) {
                o[i] = {};
                SIZE_KEYS.forEach(function (k) { o[i][k] = { on: sizeOnAll[i][k] }; });
            }
            storageSet(KEY_SIZES, JSON.stringify(o));
        }
        function saveCrops() { storageSet(KEY_CROPS, JSON.stringify(cropsAll)); }
        function saveQty() { storageSet(KEY_QTY, JSON.stringify(qtyAll)); }

        var editSize = selectedSizes(0)[0] || null;   // ukuran yang crop-nya sedang diatur

        var srcImg = null;                 // gambar asli foto yang sedang dilihat
        var srcImgs = {};                  // cache gambar yang sudah dimuat
        var srcLoading = {};
        var stage = document.createElement('canvas');
        stage.className = 'preview__img crop-stage';
        var garmentPreview = document.createElement('canvas');
        garmentPreview.className = 'preview__img formal-preview';
        var drag = null;

        /* ----- Preview + tombol kiri/kanan antar foto ----- */
        var preview = document.createElement('img');
        preview.className = 'preview__img';
        preview.alt = 'Preview gambar yang diunggah';
        preview.src = photos[0];

        var navParts = [];
        var previewStatus = document.createElement('span');
        previewStatus.className = 'preview__processing';
        previewStatus.setAttribute('role', 'status');
        previewStatus.hidden = true;
        var prevBtn = null, nextPhotoBtn = null, countEl = null;

        if (N > 1) {
            prevBtn = document.createElement('button');
            prevBtn.type = 'button';
            prevBtn.className = 'preview__arrow preview__arrow--prev';
            prevBtn.setAttribute('aria-label', 'Foto sebelumnya');
            prevBtn.textContent = '‹';

            nextPhotoBtn = document.createElement('button');
            nextPhotoBtn.type = 'button';
            nextPhotoBtn.className = 'preview__arrow preview__arrow--next';
            nextPhotoBtn.setAttribute('aria-label', 'Foto berikutnya');
            nextPhotoBtn.textContent = '›';

            countEl = document.createElement('span');
            countEl.className = 'preview__count';
            countEl.setAttribute('aria-live', 'polite');

            navParts = [prevBtn, nextPhotoBtn, countEl];
            prevBtn.addEventListener('click', function () { goPhoto(idx - 1); });
            nextPhotoBtn.addEventListener('click', function () { goPhoto(idx + 1); });
        }

        function mountPreview(el) {
            previewBox.innerHTML = '';
            previewBox.appendChild(el);
            navParts.forEach(function (p) { previewBox.appendChild(p); });
            previewBox.appendChild(previewStatus);
        }

        previewBox.classList.add('has-image');
        mountPreview(preview);

        /* Keterangan foto ke-berapa di tiap panel */
        var sameWrap = null, sameChk = null, sameInfo = null, cropPhotoEl = null, cropFit = null;

        if (N > 1) {
            sameWrap = document.createElement('div');
            sameWrap.className = 'same-bg';
            sameWrap.innerHTML =
                '<label class="same-bg__row"><input type="checkbox" id="sameBg">' +
                '<span>Warna sama untuk semua foto</span></label>' +
                '<p class="same-bg__info" id="sameInfo"></p>';
            colorGrid.insertAdjacentElement('afterend', sameWrap);
            colorGrid.parentNode.classList.add('has-same');
            sameChk = sameWrap.querySelector('#sameBg');
            sameInfo = sameWrap.querySelector('#sameInfo');

            cropPhotoEl = document.createElement('p');
            cropPhotoEl.className = 'crop-photo';
            sizeGrid.parentNode.insertBefore(cropPhotoEl, sizeGrid);
        }

        cropFit = document.createElement('button');
        cropFit.type = 'button';
        cropFit.className = 'crop-reset';
        cropFit.id = 'cropFit';
        cropFit.textContent = 'Muat semua';
        cropFit.title = 'Pusatkan dan perkecil foto dengan mempertahankan rotasi dan kemiringan';
        cropReset.parentNode.insertBefore(cropFit, cropReset);

        function ensureEdit() {
            if (!(editSize && sizeOnAll[idx][editSize])) editSize = selectedSizes()[0] || null;
        }

        function editing() {
            return !!(srcImg && editSize && current === 'cetak-foto' && stepOn('cetak-foto'));
        }

        function drawChecker(ctx, W, H) {
            var s = 12;
            for (var y = 0; y < H; y += s) {
                for (var x = 0; x < W; x += s) {
                    ctx.fillStyle = (((x / s) + (y / s)) % 2 === 0) ? '#3a4150' : '#4d5566';
                    ctx.fillRect(x, y, s, s);
                }
            }
        }

        /* Stage = persis hasil akhir: bingkai tetap, foto digeser/di-zoom di dalamnya */
        function drawStage() {
            var c = getCrop(idx, editSize);
            var cm = SIZE_CM[editSize];
            var f = cropFrame(srcImg.width, srcImg.height, cm, c);
            var W = stage.width, H = stage.height;
            var ctx = stage.getContext('2d');
            var fill = fillFor(idx);

            ctx.clearRect(0, 0, W, H);
            if (!fill) drawChecker(ctx, W, H);
            paintFrame(ctx, srcImg, f, W, H, fill);

            ctx.lineWidth = 1;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.beginPath();
            for (var i = 1; i < 3; i++) {
                ctx.moveTo(W * i / 3, 0);
                ctx.lineTo(W * i / 3, H);
                ctx.moveTo(0, H * i / 3);
                ctx.lineTo(W, H * i / 3);
            }
            ctx.stroke();

            ctx.lineWidth = 2;
            ctx.strokeStyle = '#6fe0d6';
            ctx.strokeRect(1, 1, W - 2, H - 2);
        }

        function updateInfo() {
            if (!editSize || !srcImg) {
                cropInfo.textContent = '';
                cropInfo.className = 'crop-info';
                return;
            }
            var cm = SIZE_CM[editSize];
            var f = cropFrame(srcImg.width, srcImg.height, cm, getCrop(idx, editSize));
            var dpi = Math.round(f.w / (cm[0] / 2.54));
            var text = fmtCm(cm[0]) + ' × ' + fmtCm(cm[1]) + ' cm  ·  hasil ' +
                cmToPx(cm[0]) + ' × ' + cmToPx(cm[1]) + ' px (' + OUT_DPI + ' dpi)';

            var cls = '';

            if (f.empty) {
                text += '  ·  bagian kosong diisi ' + fillName(fillFor(idx));
            } else {
                text += '  ·  ketajaman foto ' + dpi + ' dpi';
                if (dpi < 150) { text += ' (kurang tajam)'; cls = ' is-bad'; }
                else if (dpi < OUT_DPI * 0.8) { text += ' (agak diperbesar)'; cls = ' is-warn'; }
            }

            cropInfo.textContent = text;
            cropInfo.className = 'crop-info' + cls;
        }

        /* Kartu ukuran: centang, ukuran yang sedang diedit, jumlah untuk foto ini */
        function renderSizes() {
            sizeItems.forEach(function (item) {
                var key = item.getAttribute('data-size');
                var on = sizeOnAll[idx][key];
                var check = item.querySelector('.size-btn__check');
                var qty = item.querySelector('.size-qty__input');

                item.classList.toggle('is-on', on);
                item.classList.toggle('is-edit', on && key === editSize);
                item.querySelector('.size-btn').setAttribute('aria-pressed', (on && key === editSize) ? 'true' : 'false');
                check.classList.toggle('is-checked', on);
                check.setAttribute('aria-checked', on ? 'true' : 'false');
                qty.value = getQty(idx, key);
                qty.disabled = !on;
                item.querySelectorAll('.size-qty__btn').forEach(function (b) { b.disabled = !on; });
            });

            if (cropPhotoEl) {
                var none = !selectedSizes().length;
                cropPhotoEl.textContent = 'Foto ' + (idx + 1) + ' dari ' + N +
                    (none ? '  ·  pilih ukuran untuk foto ini'
                          : '  ·  ukuran, crop, dan jumlah di bawah khusus foto ini');
                cropPhotoEl.classList.toggle('is-todo', none);
            }
        }

        /* Pilih tampilan preview: editor crop atau gambar biasa */
        function syncCrop() {
            renderSizes();
            cropTools.hidden = !editSize;
            if (editSize) {
                var c = getCrop(idx, editSize);
                cropZoom.value = Math.round(c.zoom * 100);
                cropTilt.value = c.tilt;
                cropTiltValue.textContent = c.tilt.toFixed(1).replace('.', ',') + '°';
                cropTiltReset.disabled = c.tilt === 0;
            }

            var on = editing();
            cropOrient.hidden = !on;
            cropTiltToggle.disabled = !on;
            cropTiltToggle.checked = tiltOpenByPhoto[idx] === true;
            cropTiltControls.hidden = !cropTiltToggle.checked;
            var wanted = on ? stage : srcImg === garmentPreview ? garmentPreview : preview;
            if (previewBox.firstChild !== wanted) mountPreview(wanted);

            if (on) {
                var r = SIZE_CM[editSize][0] / SIZE_CM[editSize][1];
                var w, h;
                if (r > 445 / 526) { w = 445; h = Math.round(445 / r); }
                else { h = 526; w = Math.round(526 * r); }
                if (stage.width !== w) stage.width = w;
                if (stage.height !== h) stage.height = h;
                drawStage();
            }
            updateInfo();
        }

        function afterSizeChange() {
            showError('');
            saveSizes();
            syncCrop();
        }

        sizeItems.forEach(function (item) {
            var key = item.getAttribute('data-size');
            var btn = item.querySelector('.size-btn');
            var check = item.querySelector('.size-btn__check');
            var qtyInput = item.querySelector('.size-qty__input');

            /* Klik kartu: pakai ukuran ini dan atur crop-nya di preview */
            function choose() {
                sizeOnAll[idx][key] = true;
                editSize = key;
                afterSizeChange();
            }

            /* Klik kotak centang: pakai / tidak pakai ukuran ini (untuk semua foto) */
            function toggle(e) {
                e.preventDefault();
                e.stopPropagation();
                sizeOnAll[idx][key] = !sizeOnAll[idx][key];
                if (sizeOnAll[idx][key]) editSize = key;
                ensureEdit();
                afterSizeChange();
            }

            function setQty(n) {
                n = parseInt(n, 10);
                if (!(n >= 1)) n = 1;
                qtyAll[idx][key] = Math.min(99, n);
                qtyInput.value = qtyAll[idx][key];
                saveQty();
            }

            btn.addEventListener('click', choose);
            btn.addEventListener('keydown', function (e) {
                if (e.target === btn && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    choose();
                }
            });
            check.addEventListener('click', toggle);
            check.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') toggle(e);
            });

            item.querySelectorAll('.size-qty__btn').forEach(function (b) {
                b.addEventListener('click', function () {
                    setQty(getQty(idx, key) + parseInt(b.getAttribute('data-delta'), 10));
                });
            });
            qtyInput.addEventListener('change', function () { setQty(qtyInput.value); });
        });

        function setZoom(z) {
            if (!editSize) return;
            var c = getCrop(idx, editSize);
            c.zoom = Math.min(CROP_ZOOM_MAX, Math.max(CROP_ZOOM_MIN, z));
            syncCrop();
            saveCrops();
        }

        function setOrientation(turnDelta, tilt) {
            if (!editSize) return;
            var c = getCrop(idx, editSize);
            c.turns = normalizeTurns(c.turns + turnDelta);
            if (tilt !== undefined) c.tilt = tilt;
            setZoom(c.zoom);
        }

        stage.addEventListener('pointerdown', function (e) {
            if (!editing()) return;
            var c = getCrop(idx, editSize);
            var f = cropFrame(srcImg.width, srcImg.height, SIZE_CM[editSize], c);
            drag = { x: e.clientX, y: e.clientY, cx: f.cx, cy: f.cy };
            stage.setPointerCapture(e.pointerId);
            stage.classList.add('is-dragging');
        });

        /* Geser foto di dalam bingkai: foto ke kanan = tengah kotak bergeser ke kiri */
        stage.addEventListener('pointermove', function (e) {
            if (!drag || !editing()) return;
            var rect = stage.getBoundingClientRect();
            var c = getCrop(idx, editSize);
            var f = cropFrame(srcImg.width, srcImg.height, SIZE_CM[editSize], c);
            var dx = (e.clientX - drag.x) * (f.w / rect.width);
            var dy = (e.clientY - drag.y) * (f.h / rect.height);
            c.cx = drag.cx - (f.cos * dx + f.sin * dy) / srcImg.width;
            c.cy = drag.cy - (-f.sin * dx + f.cos * dy) / srcImg.height;
            f = cropFrame(srcImg.width, srcImg.height, SIZE_CM[editSize], c);
            c.cx = f.cx;
            c.cy = f.cy;
            drawStage();
            updateInfo();
        });

        function endDrag() {
            if (!drag) return;
            drag = null;
            stage.classList.remove('is-dragging');
            saveCrops();
        }
        stage.addEventListener('pointerup', endDrag);
        stage.addEventListener('pointercancel', endDrag);

        stage.addEventListener('wheel', function (e) {
            if (!editing()) return;
            e.preventDefault();
            setZoom(getCrop(idx, editSize).zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
        }, { passive: false });

        cropZoom.addEventListener('input', function () { setZoom(cropZoom.value / 100); });
        cropLeft.addEventListener('click', function () { setOrientation(-1); });
        cropRight.addEventListener('click', function () { setOrientation(1); });
        cropTiltToggle.addEventListener('change', function () {
            tiltOpenByPhoto[idx] = cropTiltToggle.checked;
            cropTiltControls.hidden = !cropTiltToggle.checked;
        });
        cropTilt.addEventListener('input', function () { setOrientation(0, Number(cropTilt.value)); });
        cropTiltReset.addEventListener('click', function () { setOrientation(0, 0); });

        cropReset.addEventListener('click', function () {
            if (!editSize) return;
            cropsAll[idx][editSize] = defaultCrop();
            setZoom(1);
        });

        /* Perkecil tepat sampai seluruh foto masuk kotak */
        cropFit.addEventListener('click', function () {
            if (!editSize || !srcImg) return;
            var c = getCrop(idx, editSize);
            var b = baseFrame(srcImg.width, srcImg.height, SIZE_CM[editSize]);
            var f = cropFrame(srcImg.width, srcImg.height, SIZE_CM[editSize], c);
            var w = Math.abs(f.cos) * srcImg.width + Math.abs(f.sin) * srcImg.height;
            var h = Math.abs(f.sin) * srcImg.width + Math.abs(f.cos) * srcImg.height;
            c.cx = c.cy = 0.5;
            setZoom(Math.min(1, b.w / w, b.h / h));
        });

        /* ----- Pindah antar foto ----- */
        function loadSrc(i) {
            if (srcImgs[i]) return Promise.resolve(srcImgs[i]);
            if (srcLoading[i]) return srcLoading[i];
            srcLoading[i] = loadImage(photos[i]).then(function (img) {
                srcImgs[i] = img;
                return img;
            }).finally(function () {
                delete srcLoading[i];
            });
            return srcLoading[i];
        }

        function renderNav() {
            if (!countEl) return;
            countEl.textContent = (idx + 1) + ' / ' + N;
            prevBtn.disabled = idx <= 0;
            nextPhotoBtn.disabled = idx >= N - 1;

            if (sameInfo) {
                sameInfo.textContent = bgState.same
                    ? 'Satu warna dipakai untuk semua ' + N + ' foto.'
                    : 'Warna di atas hanya untuk foto ' + (idx + 1) + ' dari ' + N +
                      '. Pindah foto dengan tombol ‹ › di preview.';
            }
        }

        function goPhoto(i) {
            if (i < 0 || i >= N || i === idx) return;
            endDrag();
            idx = i;
            preview.src = photos[idx];
            srcImg = srcImgs[idx] || null;
            ensureEdit();
            renderColor();
            renderNav();
            refreshPreview();
        }

        /* ----- Error ----- */
        function showError(text) {
            errorBoxes.forEach(function (box) {
                box.textContent = text;
                box.hidden = !text;
            });
        }

        /* ----- Tab & langkah ----- */
        function render() {
            var any = false;

            tabs.forEach(function (tab) {
                var step = tab.getAttribute('data-step');
                var on = stepOn(step);
                var check = tab.querySelector('.tab__check');
                var active = step === current;

                if (on) any = true;
                tab.classList.toggle('is-active', active);
                tab.setAttribute('aria-selected', active ? 'true' : 'false');
                check.classList.toggle('is-checked', on);
                check.setAttribute('aria-checked', on ? 'true' : 'false');
            });

            panels.forEach(function (panel) {
                panel.hidden = panel.getAttribute('data-panel') !== current;
            });

            nextBtns.forEach(function (btn) {
                btn.disabled = !any;
                btn.title = any ? '' : 'Centang minimal satu langkah';
            });

            syncCrop();
            refreshPreview();
        }

        function showStep(step) {
            current = step;
            showError('');
            render();
            if (urls[step] && window.history && history.replaceState) {
                try { history.replaceState(null, '', urls[step]); } catch (e) {}
            }
        }

        tabs.forEach(function (tab) {
            var step = tab.getAttribute('data-step');
            var check = tab.querySelector('.tab__check');

            function toggle(e) {
                e.preventDefault();
                e.stopPropagation();
                setStepOn(step, !stepOn(step));
                render();
            }

            tab.addEventListener('click', function () { showStep(step); });
            tab.addEventListener('keydown', function (e) {
                if (e.target === tab && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    showStep(step);
                }
            });
            check.addEventListener('click', toggle);
            check.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') toggle(e);
            });
        });

        /* ----- Pilih warna ----- */
        function selectCard(target) {
            colorCards.forEach(function (card) {
                var active = card === target;
                card.classList.toggle('is-active', active);
                card.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
        }

        /* Tampilkan warna milik foto yang sedang dilihat */
        function renderColor() {
            var val = colorOf(idx), match = null;
            colorCards.forEach(function (card) {
                if (card.getAttribute('data-color') === val) match = card;
            });
            if (match) {
                selectCard(match);
            } else if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                customInput.value = val;
                customSwatch.classList.add('has-color');
                customSwatch.style.background = val;
                selectCard(customCard);
            }
        }

        /* Terapkan warna: ke semua foto, atau hanya foto ini kalau "warna sama" dimatikan */
        function setColor(value) {
            if (bgState.same) storageSet(KEY_COLOR, value);
            else bgState.colors[idx] = value;
            saveBgs();
            renderColor();
            refreshPreview();
        }

        colorCards.forEach(function (card) {
            card.addEventListener('click', function () {
                if (card === customCard) {
                    customInput.click();
                    return;
                }
                setColor(card.getAttribute('data-color'));
            });
        });

        customInput.addEventListener('input', function () { setColor(customInput.value); });
        customInput.addEventListener('change', function () { setColor(customInput.value); });

        if (sameChk) {
            sameChk.checked = bgState.same;
            sameChk.addEventListener('change', function () {
                var cur = colorOf(idx);
                bgState.same = sameChk.checked;
                if (bgState.same) {
                    storageSet(KEY_COLOR, cur);       // semua foto ikut warna foto ini
                } else {
                    var g = globalColor();            // mulai dari warna yang sama, lalu boleh beda
                    for (var i = 0; i < N; i++) bgState.colors[i] = g;
                }
                saveBgs();
                renderColor();
                renderNav();
                refreshPreview();
            });
        }

        renderColor();
        renderNav();

        /* ----- Pilih baju formal (satu pilihan) ----- */
        function singleSelect(gridId, selector, onPick) {
            var grid = document.getElementById(gridId);
            if (!grid) return;
            var items = grid.querySelectorAll(selector);
            function pick(target) {
                items.forEach(function (item) {
                    var active = item === target;
                    item.classList.toggle('is-active', active);
                    item.setAttribute('aria-pressed', active ? 'true' : 'false');
                });
            }
            items.forEach(function (item) {
                item.addEventListener('click', function () {
                    pick(item);
                    if (onPick) onPick(item);
                });
            });
            return pick;
        }

        var bajuGrid = document.getElementById('bajuGrid');
        var formalCards = Array.from(bajuGrid.querySelectorAll('.baju-card'));
        var formalBatch = document.getElementById('formalBatch');
        var formalToggle = document.getElementById('formalToggle');
        var formalStatus = document.getElementById('formalStatus');
        var formalManual = document.getElementById('formalManual');
        var formalControls = document.getElementById('formalControls');
        var formalInputs = {
            size: document.getElementById('formalSize'),
            width: document.getElementById('formalWidth'),
            tilt: document.getElementById('formalTilt')
        };
        var savedFormal = readJson('snapas_formal');
        var formalStates = photos.map(function (_, i) {
            var saved = savedFormal[i] || {};
            return {
                active: saved.active === true,
                template: formalCards.some(function (card) { return card.dataset.baju === saved.template; })
                    ? saved.template : formalCards[0].dataset.baju,
                manual: false,
                transform: Object.assign(defaultFormalTransform(), saved.transform)
            };
        });
        var previewPaint = null;
        var garmentDrag = null;

        function defaultFormalTransform() {
            return { x: 0, y: 0, size: 1, width: 1, tilt: 0 };
        }

        function saveFormal() {
            storageSet('snapas_formal', JSON.stringify(formalStates));
        }

        function formalActive(i) {
            return stepOn('ganti-baju-formal') && (N === 1 || formalStates[i].active);
        }

        function syncFormal() {
            var state = formalStates[idx];
            var active = formalActive(idx);
            var globalOn = stepOn('ganti-baju-formal');
            formalBatch.hidden = N === 1;
            formalToggle.disabled = !globalOn;
            formalToggle.setAttribute('aria-pressed', String(state.active));
            formalToggle.textContent = (state.active ? 'Nonaktifkan' : 'Aktifkan') + ' Ganti Baju Formal';
            formalStatus.textContent = 'Foto ' + (idx + 1) + ' / ' + N + ' · ' +
                (!globalOn ? 'Fitur global nonaktif' : active ? 'Aktif' : 'Nonaktif');
            formalCards.forEach(function (card) {
                var selected = card.dataset.baju === state.template;
                card.disabled = !active;
                card.classList.toggle('is-active', selected);
                card.setAttribute('aria-pressed', String(selected));
            });
            formalManual.disabled = !active;
            formalManual.checked = state.manual;
            formalControls.hidden = !active || !state.manual;
            garmentPreview.classList.toggle('is-adjustable', active && state.manual && current === 'ganti-baju-formal');
            Object.keys(formalInputs).forEach(function (field) {
                var input = formalInputs[field];
                input.value = field === 'tilt' ? state.transform[field] : Math.round(state.transform[field] * 100);
                document.getElementById(input.id + 'Value').textContent = input.value + (field === 'tilt' ? '°' : '%');
            });
        }

        function updateGarment() {
            syncFormal();
            if (previewPaint) {
                previewPaint(garmentPreview, formalStates[idx].transform);
                syncCrop();
            }
        }

        formalToggle.addEventListener('click', function () {
            formalStates[idx].active = !formalStates[idx].active;
            saveFormal();
            refreshPreview();
        });
        singleSelect('bajuGrid', '.baju-card', function (item) {
            formalStates[idx].template = item.dataset.baju;
            saveFormal();
            refreshPreview();
        });
        formalManual.addEventListener('change', function () {
            formalStates[idx].manual = formalManual.checked;
            syncFormal();
        });
        Object.keys(formalInputs).forEach(function (field) {
            formalInputs[field].addEventListener('input', function () {
                formalStates[idx].transform[field] = Number(this.value) / (field === 'tilt' ? 1 : 100);
                saveFormal();
                updateGarment();
            });
        });
        document.getElementById('formalReset').addEventListener('click', function () {
            formalStates[idx].transform = defaultFormalTransform();
            saveFormal();
            updateGarment();
        });
        garmentPreview.addEventListener('pointerdown', function (e) {
            if (!e.isPrimary || e.button !== 0 || !garmentPreview.classList.contains('is-adjustable')) return;
            var transform = formalStates[idx].transform;
            var bounds = garmentPreview.getBoundingClientRect();
            garmentDrag = { i: idx, id: e.pointerId, x: e.clientX, y: e.clientY,
                startX: transform.x, startY: transform.y, w: bounds.width, h: bounds.height };
            garmentPreview.setPointerCapture(e.pointerId);
            garmentPreview.classList.add('is-dragging');
        });
        garmentPreview.addEventListener('pointermove', function (e) {
            if (!garmentDrag || garmentDrag.id !== e.pointerId || garmentDrag.i !== idx ||
                !garmentPreview.classList.contains('is-adjustable')) return;
            var transform = formalStates[idx].transform;
            transform.x = Math.max(-1, Math.min(1, garmentDrag.startX + (e.clientX - garmentDrag.x) / garmentDrag.w));
            transform.y = Math.max(-1, Math.min(1, garmentDrag.startY + (e.clientY - garmentDrag.y) / garmentDrag.h));
            updateGarment();
        });
        garmentPreview.addEventListener('lostpointercapture', function () {
            garmentDrag = null;
            garmentPreview.classList.remove('is-dragging');
            saveFormal();
        });

        /* ----- Proses gambar (dijalankan sekali, di akhir) ----- */
        function csrfToken() {
            var meta = document.querySelector('meta[name="csrf-token"]');
            return meta ? meta.getAttribute('content') : '';
        }

        /* rembg paling lama, jadi hasilnya disimpan per foto dan per warna */
        function requestBackground(i, color) {
            var hit = bgCache[i];
            if (hit && hit.color === color) return hit.promise;

            controller = new AbortController();

            var form = new FormData();
            form.append('photo', dataUrlToBlob(photos[i]), 'foto.jpg');
            form.append('color', color);

            var entry = { color: color };
            entry.promise = fetch(aiUrl, {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': csrfToken(), 'Accept': 'application/json' },
                body: form,
                signal: controller.signal
            }).then(function (res) {
                return res.json().catch(function () { return {}; }).then(function (body) {
                    if (!res.ok) {
                        throw new Error(body.message || ('Gagal memproses (kode ' + res.status + ').'));
                    }
                    return body.image;
                });
            }).catch(function (err) {
                if (bgCache[i] === entry) delete bgCache[i];
                throw err;
            });
            bgCache[i] = entry;
            return entry.promise;
        }

        function settingsKey() {
            var cropOn = stepOn('cetak-foto');
            var per = [];
            for (var i = 0; i < N; i++) {
                per.push([
                    photoEffects(i),
                    formalActive(i) ? formalStates[i].transform : null,
                    cropOn ? selectedSizes(i).map(function (k) {
                        var c = getCrop(i, k);
                        return [k, getQty(i, k), c.cx, c.cy, c.zoom, c.turns, c.tilt];
                    }) : null
                ]);
            }
            return JSON.stringify(per);
        }

        function photoEffects(i) {
            return [stepOn('ganti-background') ? colorOf(i) : null,
                formalActive(i) ? formalStates[i].template : null];
        }

        function prepareGarment(i, template) {
            var byTemplate = prepared[i] || (prepared[i] = {});
            if (byTemplate[template]) return byTemplate[template];
            var module = import(bajuGrid.dataset.module).catch(function () {
                throw new Error('Modul Ganti Baju Formal gagal dimuat.');
            });
            byTemplate[template] = Promise.all([module, loadSrc(i)]).then(function (parts) {
                return parts[0].prepareFormalWear(parts[1], template);
            }).catch(function (err) {
                delete byTemplate[template];
                throw new Error('Foto ' + (i + 1) + ': ' + err.message);
            });
            return byTemplate[template];
        }

        function refreshPreview() {
            syncFormal();
            var i = idx;
            var template = formalActive(i) ? formalStates[i].template : null;
            var key = JSON.stringify([i, template]);
            if (previewKey === key) {
                syncCrop(); // warna hanya mengubah padding Canvas
                return;
            }
            previewKey = key;
            var revision = ++previewRevision;
            previewPaint = null;
            var pending = !!template;
            previewStatus.hidden = !pending;
            previewStatus.textContent = pending ? 'Memproses pratinjau…' : '';
            srcImg = srcImgs[i] || null;
            preview.src = photos[i];
            syncCrop();
            var ready = false;
            loadSrc(i).then(function (img) {
                if (previewRevision !== revision || ready) return;
                srcImg = img;
                syncCrop();
            }).catch(function () {});
            if (!pending) return;
            prepareGarment(i, template).then(function (paint) {
                if (previewRevision !== revision) return;
                ready = true;
                previewPaint = paint;
                paint(garmentPreview, formalStates[i].transform);
                srcImg = garmentPreview;
                previewStatus.hidden = true;
                syncCrop();
            }).catch(function (err) {
                if (previewRevision !== revision) return;
                previewStatus.textContent = err.message;
            });
        }

        /* Segmentasikan foto asli saja. Pakaian ditambahkan setelah foreground tersedia. */
        function processPhoto(i) {
            var transform = Object.assign({}, formalStates[i].transform);
            var effects = photoEffects(i);
            var color = effects[0], template = effects[1];
            var useMask = color && layout.dataset.bgDriver !== 'gemini';
            var background = color ? requestBackground(i, useMask ? 'transparent' : color) : Promise.resolve(photos[i]);
            var garment = template ? prepareGarment(i, template) : Promise.resolve(null);
            return Promise.all([background, garment]).then(function (parts) {
                var src = parts[0], paint = parts[1];
                var fill = useMask && color !== 'transparent' ? color : null;
                if (!paint && !fill) return src;
                return loadImage(src).then(function (base) {
                    var canvas = document.createElement('canvas');
                    if (paint) {
                        paint(canvas, transform, base, fill);
                    } else {
                        canvas.width = base.width;
                        canvas.height = base.height;
                        var ctx = canvas.getContext('2d');
                        ctx.fillStyle = fill;
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                        ctx.drawImage(base, 0, 0);
                    }
                    return canvas.toDataURL(paint ? 'image/png' : 'image/jpeg', 0.95);
                });
            }).then(function (src) {
                if (!stepOn('cetak-foto')) {
                    return [{ photo: i, size: null, cm: null, qty: 1, image: src }];
                }
                var fill = fillFor(i);
                return Promise.all(selectedSizes(i).map(function (k) {
                    var c = getCrop(i, k);
                    var frame = { cx: c.cx, cy: c.cy, zoom: c.zoom, turns: c.turns, tilt: c.tilt };
                    return cropToSize(src, SIZE_CM[k], frame, fill).then(function (img) {
                        return { photo: i, size: k, cm: SIZE_CM[k], qty: getQty(i, k), image: img };
                    });
                }));
            });
        }

        /* Foto diproses satu per satu supaya komputer yang spesifikasinya rendah tidak kewalahan */
        function runPipeline(isStale, onProgress) {
            var all = [];
            var chain = Promise.resolve();

            photos.forEach(function (_, i) {
                chain = chain.then(function () {
                    if (isStale()) { var e = new Error('stale'); e.name = 'AbortError'; throw e; }
                    if (onProgress) onProgress(i);
                    return processPhoto(i).then(function (list) { all = all.concat(list); });
                });
            });

            return chain.then(function () { return all; });
        }

        /* ----- Popup hasil ----- */
        function isPng(src) { return /^data:image\/png/.test(src); }

        function resultFile(r) {
            return 'snapas-hasil' + (N > 1 ? '-foto' + (r.photo + 1) : '') +
                (r.size ? '-' + r.size : '') + '.' + (isPng(r.image) ? 'png' : 'jpg');
        }

        function resultCaption(r) {
            var parts = [];
            if (N > 1) parts.push('Foto ' + (r.photo + 1));
            if (r.cm) parts.push(fmtCm(r.cm[0]) + ' × ' + fmtCm(r.cm[1]) + ' cm  ×' + r.qty);
            return parts.join(' · ');
        }

        function showStatus(text, isError) {
            var p = document.createElement('p');
            p.className = 'modal__placeholder modal__placeholder--status' +
                (isError ? ' modal__placeholder--error' : '');
            p.textContent = text;
            resultBox.innerHTML = '';
            resultBox.classList.remove('has-image', 'is-transparent', 'is-multi');
            resultBox.appendChild(p);
        }

        function showResults() {
            resultBox.innerHTML = '';
            resultBox.classList.remove('has-image', 'is-transparent', 'is-multi');

            if (results.length === 1) {
                var img = document.createElement('img');
                img.src = results[0].image;
                img.alt = 'Hasil akhir';
                resultBox.classList.add('has-image');
                resultBox.classList.toggle('is-transparent', isPng(results[0].image));
                resultBox.appendChild(img);
                return;
            }

            resultBox.classList.add('is-multi');
            var grid = document.createElement('div');
            grid.className = 'result-grid';

            results.forEach(function (r) {
                var fig = document.createElement('figure');
                fig.className = 'result-item';

                var thumb = document.createElement('div');
                thumb.className = 'result-item__thumb' + (isPng(r.image) ? ' is-transparent' : '');
                var im = document.createElement('img');
                im.src = r.image;
                im.alt = '';
                thumb.appendChild(im);

                var cap = document.createElement('figcaption');
                cap.textContent = resultCaption(r);

                var save = document.createElement('a');
                save.className = 'result-item__save';
                save.href = r.image;
                save.download = resultFile(r);
                save.textContent = 'Simpan';

                fig.appendChild(thumb);
                fig.appendChild(cap);
                fig.appendChild(save);
                grid.appendChild(fig);
            });

            resultBox.appendChild(grid);
        }

        function setResultActions(enabled) {
            var multi = results.length > 1;

            printBtn.disabled = !enabled;
            printBtn.setAttribute('aria-disabled', enabled ? 'false' : 'true');
            saveBtn.setAttribute('aria-disabled', enabled ? 'false' : 'true');
            saveBtn.textContent = multi ? 'Simpan Semua' : 'Simpan';

            if (enabled && results.length === 1) {
                saveBtn.href = results[0].image;
                saveBtn.download = resultFile(results[0]);
            } else {
                saveBtn.href = '#';
            }
        }

        function downloadAll() {
            results.forEach(function (r, i) {
                setTimeout(function () {
                    var a = document.createElement('a');
                    a.href = r.image;
                    a.download = resultFile(r);
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                }, i * 400);
            });
        }

        /* Tiap foto harus punya minimal satu ukuran; kalau belum, pindah ke foto itu dan beri tahu */
        function checkSizesSet() {
            var bad = firstUnsetPhoto();
            if (bad === -1) return true;
            showStep('cetak-foto');
            goPhoto(bad);
            showError(N > 1
                ? 'Foto ' + (bad + 1) + ' dari ' + N + ' belum dipilih ukurannya. Pilih minimal satu ukuran untuk setiap foto.'
                : 'Pilih minimal satu ukuran foto.');
            return false;
        }

        function openModal() {
            /* Cropping dicentang tapi belum ada ukuran yang dipilih */
            if (stepOn('cetak-foto') && !checkSizesSet()) return;

            var key = settingsKey();
            var mine = ++runId;

            printBtn.hidden = !stepOn('cetak-foto');
            modal.hidden = false;
            document.body.classList.add('modal-open');
            closeBtn.focus();

            /* Pengaturan sama dengan hasil sebelumnya: pakai ulang */
            if (results.length && resultKey === key) {
                showResults();
                setResultActions(true);
                return;
            }

            results = [];
            setResultActions(false);
            showStatus('Memproses gambar, mohon tunggu...', false);

            runPipeline(function () { return mine !== runId; }, function (i) {
                if (N > 1) showStatus('Memproses foto ' + (i + 1) + ' dari ' + N + ', mohon tunggu...', false);
            }).then(function (list) {
                if (mine !== runId) return;
                results = list;
                resultKey = key;
                showResults();
                setResultActions(true);
            }).catch(function (err) {
                if (mine !== runId || (err && err.name === 'AbortError')) return;
                showStatus((err && err.message) || 'Gagal memproses gambar.', true);
            });
        }

        function closeModal() {
            runId++;
            if (controller) {
                controller.abort();
                controller = null;
            }
            modal.hidden = true;
            document.body.classList.remove('modal-open');
        }

        /* ----- Tombol Lanjut: ke langkah berikutnya yang dicentang, atau selesai ----- */
        function advance() {
            if (current === 'cetak-foto' && stepOn('cetak-foto') && !checkSizesSet()) return;

            var next = null;
            for (var i = STEPS.indexOf(current) + 1; i < STEPS.length; i++) {
                if (stepOn(STEPS[i])) { next = STEPS[i]; break; }
            }

            if (next) showStep(next);
            else openModal();
        }

        nextBtns.forEach(function (btn) { btn.addEventListener('click', advance); });
        closeBtn.addEventListener('click', closeModal);

        modal.addEventListener('click', function (e) {
            if (e.target === modal) closeModal();
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !modal.hidden) { closeModal(); return; }

            /* Panah kiri/kanan: pindah foto (kecuali sedang mengetik atau popup terbuka) */
            if (N > 1 && modal.hidden && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
                var tag = (e.target.tagName || '').toLowerCase();
                if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
                goPhoto(idx + (e.key === 'ArrowRight' ? 1 : -1));
            }
        });

        saveBtn.addEventListener('click', function (e) {
            if (saveBtn.getAttribute('aria-disabled') === 'true') {
                e.preventDefault();
                return;
            }
            /* Lebih dari satu gambar: unduh semuanya satu per satu */
            if (results.length > 1) {
                e.preventDefault();
                downloadAll();
            }
        });

        /* Cetak: buka layar cetak (print.js), tiap ukuran sebanyak jumlahnya */
        printBtn.addEventListener('click', function () {
            if (!results.length || !window.SnaPrint) return;
            window.SnaPrint.open(results);
        });

        render();
    }

    document.addEventListener('DOMContentLoaded', function () {
        initFit();
        initNavbar();
        initUpload();
        initWorkspace();
    });
})();
