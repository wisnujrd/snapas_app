/* =========================================================
   SnaPas — Layar Cetak (gaya Photoshop Print)
   Pakai:  SnaPrint.open(results)
   results = [{ size, cm:[lebar,tinggi], qty, image(dataURL) }, ...]
   File ini mandiri: CSS dan markup-nya disuntik sendiri.
   ========================================================= */
(function () {
    'use strict';

    var PAPERS = [
        { id: '10x15',  name: '10 × 15 cm',      w: 10,   h: 15 },
        { id: '5r',     name: '5R (12,7 × 17,8)', w: 12.7, h: 17.8 },
        { id: 'a5',     name: 'A5 (14,8 × 21)',   w: 14.8, h: 21 },
        { id: 'a4',     name: 'A4 (21 × 29,7)',   w: 21,   h: 29.7 },
        { id: 'a3',     name: 'A3 (29,7 × 42)',   w: 29.7, h: 42 },
        { id: 'custom', name: 'Kustom…',          w: 10,   h: 15 }
    ];
    var KEY_PREFS = 'snapas_print_prefs';
    var EPS = 1e-6;

    var S = {
        paperId: '10x15', cw: 10, ch: 15, orient: 'p',
        gap: 0.5, margin: 0.5, copies: 1, unit: 'cm',
        mode: 'all', box: true, cut: false, center: false,
        items: [], pages: 1, page: 0, sel: null, scale: 20
    };
    var root, els = {}, built = false, photoEls = {}, drag = null, imgCache = {};

    /* ---------- util ---------- */
    function $(sel, ctx) { return (ctx || root).querySelector(sel); }
    function num(v, fb) {
        var n = parseFloat(String(v).replace(',', '.'));
        return isFinite(n) ? n : fb;
    }
    function r2(n) { return Math.round(n * 100) / 100; }
    function fmt(cm) {
        var v = S.unit === 'mm' ? cm * 10 : cm;
        return (Math.round(v * 100) / 100).toString().replace('.', ',');
    }
    function parseUnit(v, fb) {
        var n = num(v, null);
        if (n === null) return fb;
        return S.unit === 'mm' ? n / 10 : n;
    }
    function PW() {
        var a = Math.min(S.cw, S.ch), b = Math.max(S.cw, S.ch);
        return S.orient === 'l' ? b : a;
    }
    function PH() {
        var a = Math.min(S.cw, S.ch), b = Math.max(S.cw, S.ch);
        return S.orient === 'l' ? a : b;
    }
    function savePrefs() {
        try {
            sessionStorage.setItem(KEY_PREFS, JSON.stringify({
                paperId: S.paperId, cw: S.cw, ch: S.ch, orient: S.orient,
                gap: S.gap, margin: S.margin, unit: S.unit, mode: S.mode, cut: S.cut
            }));
        } catch (e) {}
    }
    function loadPrefs() {
        try {
            var p = JSON.parse(sessionStorage.getItem(KEY_PREFS) || 'null');
            if (p) for (var k in p) if (p.hasOwnProperty(k)) S[k] = p[k];
        } catch (e) {}
    }
    function loadImg(src) {
        if (!imgCache[src]) {
            imgCache[src] = new Promise(function (res, rej) {
                var im = new Image();
                im.onload = function () { res(im); };
                im.onerror = rej;
                im.src = src;
            });
        }
        return imgCache[src];
    }

    /* ---------- CSS + markup ---------- */
    var CSS = [
        '.pp{position:fixed;inset:0;z-index:2000;display:none;flex-direction:column;background:#111928;color:#fff;font-weight:700;font-size:14px;line-height:1.3}',
        '.pp.is-open{display:flex}',
        '.pp *{box-sizing:border-box}',
        '.pp__head{display:flex;align-items:center;justify-content:space-between;padding:12px 20px;background:#050a1c;border-bottom:1px solid #2d5d87}',
        '.pp__title{font-size:18px;font-weight:900}',
        '.pp__body{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 350px;min-height:0}',
        '.pp__stage{display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px;min-width:0;min-height:0;background:#0b1220}',
        '.pp__paperbox{flex:1;width:100%;min-height:0;display:flex;align-items:center;justify-content:center}',
        '.pp__paper{position:relative;flex:none;background:#fff;box-shadow:0 6px 30px rgba(0,0,0,.55);touch-action:none;user-select:none}',
        '.pp__margin{position:absolute;border:1px dashed rgba(30,168,209,.45);pointer-events:none}',
        '.pp__photo{position:absolute;overflow:hidden;cursor:grab;background:#e8e8e8}',
        '.pp__photo img{position:absolute;left:50%;top:50%;pointer-events:none;max-width:none;-webkit-user-drag:none}',
        '.pp__photo.is-sel{outline:2px solid #6fe0d6;outline-offset:-2px;z-index:2}',
        '.pp__photo.is-bad{outline:2px solid #d12323;outline-offset:-2px}',
        '.pp__bbox{position:absolute;border:1px dashed #1ea8d1;pointer-events:none;z-index:5}',
        '.pp__bbox i{position:absolute;width:7px;height:7px;background:#fff;border:1px solid #1ea8d1}',
        '.pp__nav{display:flex;align-items:center;gap:12px;font-size:13px;color:#858d9c}',
        '.pp__nav button{width:32px;height:28px;border-radius:6px;border:1px solid #2d5d87;background:#132136}',
        '.pp__nav button:disabled{opacity:.35;cursor:default}',
        '.pp__warn{min-height:18px;font-size:12.5px;color:#ff8a8a;text-align:center}',
        '.pp__hint{font-size:12px;color:#858d9c;text-align:center}',
        '.pp__panel{overflow:auto;padding:14px;background:#050a1c;border-left:1px solid #2d5d87;display:flex;flex-direction:column;gap:12px}',
        '.pp__grp{border:1px solid #2d5d87;border-radius:10px;padding:10px 12px 12px;display:flex;flex-direction:column;gap:8px}',
        '.pp__grp>legend{padding:0 6px;font-size:12px;color:#6fe0d6;font-weight:900}',
        '.pp__row{display:flex;align-items:center;justify-content:space-between;gap:10px}',
        '.pp__row label{color:#cfd6e4;font-weight:700}',
        '.pp input[type=text],.pp select{width:120px;height:30px;padding:0 8px;border-radius:6px;border:1px solid #2d5d87;background:#132136;color:#fff;font:inherit;font-weight:700}',
        '.pp input:disabled,.pp select:disabled{opacity:.45}',
        '.pp input[type=checkbox]{width:16px;height:16px;accent-color:#6fe0d6}',
        '.pp__seg{display:flex;border:1px solid #2d5d87;border-radius:8px;overflow:hidden}',
        '.pp__seg button{flex:1;height:30px;padding:0 10px;background:#132136;border:0;font-weight:700;color:#cfd6e4}',
        '.pp__seg button.is-on{background:#1ea8d1;color:#fff}',
        '.pp__btn{height:34px;padding:0 14px;border-radius:8px;border:1px solid #2d5d87;background:#132136;font-weight:900}',
        '.pp__btn:hover{background:#1a2d49}',
        '.pp__btn--main{background:#1ea8d1;border-color:#1ea8d1;color:#fff}',
        '.pp__btn--main:hover{background:#2bb8e2}',
        '.pp__foot{display:flex;justify-content:flex-end;gap:10px;padding:12px 20px;background:#050a1c;border-top:1px solid #2d5d87}',
        '.pp__note{font-size:12px;color:#858d9c;font-weight:600}',
        '#snapPrintOut{display:none}',
        '@media (max-width:900px){.pp__body{grid-template-columns:1fr;grid-template-rows:minmax(260px,45%) 1fr}.pp__panel{border-left:0;border-top:1px solid #2d5d87}}',
        '@media print{',
        ' body>*:not(#snapPrintOut){display:none!important}',
        ' html,body{background:#fff!important;margin:0!important;padding:0!important;overflow:visible!important;height:auto!important}',
        ' #snapPrintOut{display:block!important}',
        ' .pp-sheet{position:relative;overflow:hidden;page-break-after:always;break-after:page;background:#fff}',
        ' .pp-sheet:last-child{page-break-after:auto;break-after:auto}',
        ' .pp-ph{position:absolute;overflow:hidden}',
        ' .pp-ph img{position:absolute;left:50%;top:50%;max-width:none}',
        '}'
    ].join('\n');

    var HTML = [
        '<div class="pp__head"><div class="pp__title">Cetak Foto</div>',
        ' <button type="button" class="pp__btn" data-a="cancel">Tutup</button></div>',
        '<div class="pp__body">',
        ' <div class="pp__stage">',
        '  <div class="pp__paperbox" data-r="box"><div class="pp__paper" data-r="paper"></div></div>',
        '  <div class="pp__nav"><button type="button" data-a="prev" aria-label="Halaman sebelumnya">‹</button>',
        '   <span data-r="pageinfo">Halaman 1 / 1</span>',
        '   <button type="button" data-a="next" aria-label="Halaman berikutnya">›</button></div>',
        '  <div class="pp__warn" data-r="warn"></div>',
        '  <div class="pp__hint">Tarik foto di kertas untuk menggeser. Panah keyboard = geser halus (Shift = lebih jauh).</div>',
        ' </div>',
        ' <div class="pp__panel">',
        '  <fieldset class="pp__grp"><legend>Kertas</legend>',
        '   <div class="pp__row"><label>Ukuran</label><select data-r="paper-sel"></select></div>',
        '   <div class="pp__row" data-r="custom-row"><label>Lebar × Tinggi (cm)</label>',
        '    <span><input type="text" data-r="cw" style="width:56px" inputmode="decimal"> × <input type="text" data-r="ch" style="width:56px" inputmode="decimal"></span></div>',
        '   <div class="pp__row"><label>Orientasi</label><div class="pp__seg" style="width:120px">',
        '    <button type="button" data-o="p">Tegak</button><button type="button" data-o="l">Datar</button></div></div>',
        '   <div class="pp__row"><label>Salinan</label><input type="text" data-r="copies" value="1" inputmode="numeric"></div>',
        '  </fieldset>',
        '  <fieldset class="pp__grp"><legend>Susunan otomatis</legend>',
        '   <div class="pp__row"><label>Jarak antar foto</label><input type="text" data-r="gap" inputmode="decimal"></div>',
        '   <div class="pp__row"><label>Margin kertas</label><input type="text" data-r="margin" inputmode="decimal"></div>',
        '   <button type="button" class="pp__btn" data-a="arrange">Susun ulang</button>',
        '   <div class="pp__note">Ganti kertas, orientasi, jarak, atau margin menyusun ulang semua foto dan menghapus geseran manual.</div>',
        '  </fieldset>',
        '  <fieldset class="pp__grp"><legend>Posisi</legend>',
        '   <div class="pp__row"><label>Geser</label><div class="pp__seg" style="width:170px">',
        '    <button type="button" data-m="all">Semua</button><button type="button" data-m="one">Satu foto</button></div></div>',
        '   <div class="pp__row"><label for="ppCenter">Tengah kertas</label><input type="checkbox" id="ppCenter" data-r="center"></div>',
        '   <div class="pp__row"><label>Atas</label><input type="text" data-r="top" inputmode="decimal"></div>',
        '   <div class="pp__row"><label>Kiri</label><input type="text" data-r="left" inputmode="decimal"></div>',
        '   <div class="pp__row"><label>Satuan</label><select data-r="unit"><option value="cm">cm</option><option value="mm">mm</option></select></div>',
        '  </fieldset>',
        '  <fieldset class="pp__grp"><legend>Ukuran cetak</legend>',
        '   <div class="pp__row"><label>Skala</label><input type="text" value="100%" disabled></div>',
        '   <div class="pp__row"><label>Tinggi</label><input type="text" data-r="bh" disabled></div>',
        '   <div class="pp__row"><label>Lebar</label><input type="text" data-r="bw" disabled></div>',
        '   <div class="pp__note">Skala selalu 100%. Ukuran foto sudah dipatok dalam cm saat crop, jadi tidak diubah di sini.</div>',
        '  </fieldset>',
        '  <fieldset class="pp__grp"><legend>Tampilan &amp; foto</legend>',
        '   <div class="pp__row"><label for="ppBox">Tampilkan kotak batas</label><input type="checkbox" id="ppBox" data-r="box-chk"></div>',
        '   <div class="pp__row"><label for="ppCut">Garis potong tipis (cetak)</label><input type="checkbox" id="ppCut" data-r="cut"></div>',
        '   <button type="button" class="pp__btn" data-a="rotate">Putar foto terpilih 90°</button>',
        '  </fieldset>',
        ' </div>',
        '</div>',
        '<div class="pp__foot">',
        ' <button type="button" class="pp__btn" data-a="cancel">Batal</button>',
        ' <button type="button" class="pp__btn" data-a="pdf">Simpan PDF</button>',
        ' <button type="button" class="pp__btn pp__btn--main" data-a="print">Cetak…</button>',
        '</div>'
    ].join('\n');

    function build() {
        if (built) return;
        var st = document.createElement('style');
        st.id = 'snapPrintCss';
        st.textContent = CSS;
        document.head.appendChild(st);

        root = document.createElement('div');
        root.className = 'pp';
        root.id = 'snapPrint';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-label', 'Cetak foto');
        root.innerHTML = HTML;
        document.body.appendChild(root);

        els.box = $('[data-r=box]');
        els.paper = $('[data-r=paper]');
        els.warn = $('[data-r=warn]');
        els.pageinfo = $('[data-r=pageinfo]');
        els.sel = $('[data-r=paper-sel]');
        els.customRow = $('[data-r=custom-row]');
        ['cw', 'ch', 'copies', 'gap', 'margin', 'top', 'left', 'bh', 'bw', 'unit', 'center', 'cut'].forEach(function (k) {
            els[k] = $('[data-r=' + k + ']');
        });
        els.boxChk = $('[data-r=box-chk]');

        PAPERS.forEach(function (p) {
            var o = document.createElement('option');
            o.value = p.id; o.textContent = p.name;
            els.sel.appendChild(o);
        });

        bind();
        built = true;
    }

    /* ---------- susun otomatis ---------- */
    function arrange() {
        var W = PW(), H = PH(), m = S.margin, g = S.gap;
        var aw = Math.max(W - 2 * m, 1), ah = Math.max(H - 2 * m, 1);
        var pages = [{ rows: [] }];

        function pageH(pg) {
            var h = 0;
            pg.rows.forEach(function (r, i) { h += r.h + (i ? g : 0); });
            return h;
        }
        S.items.forEach(function (it) {
            var pg = pages[pages.length - 1];
            var row = pg.rows[pg.rows.length - 1];
            if (row && row.its.length && row.w + g + it.w <= aw + EPS) {
                row.its.push(it); row.w += g + it.w; row.h = Math.max(row.h, it.h);
                return;
            }
            if (row && pageH(pg) + g + it.h > ah + EPS) {
                pg = { rows: [] }; pages.push(pg); row = null;
            }
            pg.rows.push({ its: [it], w: it.w, h: it.h });
        });

        pages.forEach(function (pg, pi) {
            var gw = 0;
            pg.rows.forEach(function (r) { gw = Math.max(gw, r.w); });
            var y = m;
            pg.rows.forEach(function (r) {
                var x = (W - r.w) / 2;
                r.its.forEach(function (it) {
                    it.page = pi; it.x = r2(x); it.y = r2(y);
                    x += it.w + g;
                });
                y += r.h + g;
            });
        });
        S.pages = pages.length;
        if (S.page >= S.pages) S.page = S.pages - 1;
        S.center = false;
    }

    function makeItems(results) {
        var out = [], id = 0;
        results.forEach(function (r) {
            var q = Math.max(1, parseInt(r.qty, 10) || 1);
            for (var i = 0; i < q; i++) {
                out.push({
                    id: ++id, img: r.image, ow: r.cm[0], oh: r.cm[1], rot: 0,
                    w: r.cm[0], h: r.cm[1], x: 0, y: 0, page: 0, label: r.size
                });
            }
        });
        return out;
    }

    /* ---------- render ---------- */
    function pageItems() {
        return S.items.filter(function (it) { return it.page === S.page; });
    }
    function target() {
        if (S.mode === 'one') {
            var it = S.items.filter(function (i) { return i.id === S.sel; })[0];
            return it ? [it] : [];
        }
        return pageItems();
    }
    function bounds(list) {
        if (!list.length) return null;
        var x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
        list.forEach(function (it) {
            x1 = Math.min(x1, it.x); y1 = Math.min(y1, it.y);
            x2 = Math.max(x2, it.x + it.w); y2 = Math.max(y2, it.y + it.h);
        });
        return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }

    function fitScale() {
        var bw = els.box.clientWidth - 8, bh = els.box.clientHeight - 8;
        if (bw < 40 || bh < 40) return;
        S.scale = Math.max(2, Math.min(bw / PW(), bh / PH()));
    }

    function styleRot(img, it) {
        var k = S.scale;
        img.style.width = it.ow * k + 'px';
        img.style.height = it.oh * k + 'px';
        img.style.transform = 'translate(-50%,-50%) rotate(' + it.rot + 'deg)';
    }

    function layoutPaper() {
        fitScale();
        var k = S.scale;
        els.paper.style.width = PW() * k + 'px';
        els.paper.style.height = PH() * k + 'px';
    }

    function renderPhotos() {
        // buang elemen halaman lain, buat yang belum ada
        var keep = {};
        pageItems().forEach(function (it) { keep[it.id] = true; });
        Object.keys(photoEls).forEach(function (id) {
            if (!keep[id]) { photoEls[id].remove(); delete photoEls[id]; }
        });
        pageItems().forEach(function (it) {
            if (!photoEls[it.id]) {
                var d = document.createElement('div');
                d.className = 'pp__photo';
                d.dataset.id = it.id;
                var im = document.createElement('img');
                im.src = it.img; im.alt = ''; im.draggable = false;
                d.appendChild(im);
                els.paper.appendChild(d);
                photoEls[it.id] = d;
            }
        });
        position();
    }

    function badSet() {
        var bad = {}, W = PW(), H = PH();
        S.items.forEach(function (a) {
            if (a.x < -EPS || a.y < -EPS || a.x + a.w > W + EPS || a.y + a.h > H + EPS) bad[a.id] = 'out';
        });
        for (var i = 0; i < S.items.length; i++) {
            for (var j = i + 1; j < S.items.length; j++) {
                var a = S.items[i], b = S.items[j];
                if (a.page !== b.page) continue;
                if (a.x < b.x + b.w - 0.005 && b.x < a.x + a.w - 0.005 &&
                    a.y < b.y + b.h - 0.005 && b.y < a.y + a.h - 0.005) {
                    bad[a.id] = bad[a.id] || 'overlap'; bad[b.id] = bad[b.id] || 'overlap';
                }
            }
        }
        return bad;
    }

    function position() {
        var k = S.scale, bad = badSet();
        pageItems().forEach(function (it) {
            var d = photoEls[it.id];
            if (!d) return;
            d.style.left = it.x * k + 'px';
            d.style.top = it.y * k + 'px';
            d.style.width = it.w * k + 'px';
            d.style.height = it.h * k + 'px';
            styleRot(d.firstChild, it);
            d.classList.toggle('is-sel', it.id === S.sel);
            d.classList.toggle('is-bad', !!bad[it.id]);
        });

        // kotak margin
        var mg = els.paper.querySelector('.pp__margin');
        if (!mg) { mg = document.createElement('div'); mg.className = 'pp__margin'; els.paper.appendChild(mg); }
        mg.style.left = mg.style.top = S.margin * k + 'px';
        mg.style.width = Math.max(0, PW() - 2 * S.margin) * k + 'px';
        mg.style.height = Math.max(0, PH() - 2 * S.margin) * k + 'px';

        // bounding box
        var bb = els.paper.querySelector('.pp__bbox');
        var b = bounds(target());
        if (!S.box || !b) { if (bb) bb.remove(); }
        else {
            if (!bb) {
                bb = document.createElement('div'); bb.className = 'pp__bbox';
                ['0 0', '50% 0', '100% 0', '0 50%', '100% 50%', '0 100%', '50% 100%', '100% 100%'].forEach(function (p) {
                    var i = document.createElement('i'), xy = p.split(' ');
                    i.style.left = 'calc(' + xy[0] + ' - 4px)'; i.style.top = 'calc(' + xy[1] + ' - 4px)';
                    bb.appendChild(i);
                });
                els.paper.appendChild(bb);
            }
            bb.style.left = b.x * k + 'px'; bb.style.top = b.y * k + 'px';
            bb.style.width = b.w * k + 'px'; bb.style.height = b.h * k + 'px';
        }

        // field angka
        var tb = bounds(target());
        var dis = !tb || S.center;
        els.top.disabled = els.left.disabled = !tb || S.center;
        els.top.value = tb ? fmt(tb.y) : '';
        els.left.value = tb ? fmt(tb.x) : '';
        els.bh.value = tb ? fmt(tb.h) : '';
        els.bw.value = tb ? fmt(tb.w) : '';
        els.center.disabled = !tb;
        els.center.checked = S.center && !!tb;

        // peringatan
        var nOut = 0, nOv = 0;
        Object.keys(bad).forEach(function (id) { bad[id] === 'out' ? nOut++ : nOv++; });
        var msg = [];
        if (nOut) msg.push(nOut + ' foto keluar dari kertas (bagian itu terpotong)');
        if (nOv) msg.push(nOv + ' foto saling tumpuk');
        els.warn.textContent = msg.join(' · ');
        els.pageinfo.textContent = 'Halaman ' + (S.page + 1) + ' / ' + S.pages;
        $('[data-a=prev]').disabled = S.page <= 0;
        $('[data-a=next]').disabled = S.page >= S.pages - 1;
    }

    function syncControls() {
        els.sel.value = S.paperId;
        els.customRow.style.display = S.paperId === 'custom' ? '' : 'none';
        els.cw.value = String(S.cw).replace('.', ',');
        els.ch.value = String(S.ch).replace('.', ',');
        els.gap.value = fmt(S.gap);
        els.margin.value = fmt(S.margin);
        els.copies.value = S.copies;
        els.unit.value = S.unit;
        els.boxChk.checked = S.box;
        els.cut.checked = S.cut;
        root.querySelectorAll('[data-o]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.o === S.orient); });
        root.querySelectorAll('[data-m]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.m === S.mode); });
    }

    function renderAll() {
        layoutPaper();
        Object.keys(photoEls).forEach(function (id) { photoEls[id].remove(); delete photoEls[id]; });
        renderPhotos();
        syncControls();
    }

    function rearrange() {
        arrange();
        renderAll();
        savePrefs();
    }

    /* ---------- interaksi ---------- */
    function moveTargets(list, dx, dy) {
        list.forEach(function (it) { it.x = r2(it.x + dx); it.y = r2(it.y + dy); });
    }

    function bind() {
        root.addEventListener('click', function (e) {
            var b = e.target.closest('[data-a],[data-o],[data-m]');
            if (!b) return;
            if (b.dataset.o) { S.orient = b.dataset.o; rearrange(); return; }
            if (b.dataset.m) { S.mode = b.dataset.m; S.center = false; syncControls(); position(); savePrefs(); return; }
            switch (b.dataset.a) {
                case 'cancel': close(); break;
                case 'arrange': rearrange(); break;
                case 'prev': S.page = Math.max(0, S.page - 1); S.sel = null; renderPhotos(); break;
                case 'next': S.page = Math.min(S.pages - 1, S.page + 1); S.sel = null; renderPhotos(); break;
                case 'rotate': rotateSel(); break;
                case 'print': doPrint(); break;
                case 'pdf': doPdf(b); break;
            }
        });

        els.sel.addEventListener('change', function () {
            S.paperId = els.sel.value;
            var p = PAPERS.filter(function (x) { return x.id === S.paperId; })[0];
            if (S.paperId !== 'custom') { S.cw = p.w; S.ch = p.h; }
            rearrange();
        });
        function commitCustom() {
            S.cw = Math.max(3, num(els.cw.value, S.cw));
            S.ch = Math.max(3, num(els.ch.value, S.ch));
            rearrange();
        }
        els.cw.addEventListener('change', commitCustom);
        els.ch.addEventListener('change', commitCustom);
        els.gap.addEventListener('change', function () { S.gap = Math.max(0, parseUnit(els.gap.value, S.gap)); rearrange(); });
        els.margin.addEventListener('change', function () { S.margin = Math.max(0, parseUnit(els.margin.value, S.margin)); rearrange(); });
        els.copies.addEventListener('change', function () {
            S.copies = Math.min(99, Math.max(1, parseInt(els.copies.value, 10) || 1));
            els.copies.value = S.copies;
        });
        els.unit.addEventListener('change', function () { S.unit = els.unit.value; syncControls(); position(); savePrefs(); });
        els.boxChk.addEventListener('change', function () { S.box = els.boxChk.checked; position(); });
        els.cut.addEventListener('change', function () { S.cut = els.cut.checked; savePrefs(); });

        els.center.addEventListener('change', function () {
            var t = target(), b = bounds(t);
            S.center = els.center.checked;
            if (S.center && b) {
                moveTargets(t, (PW() - b.w) / 2 - b.x, (PH() - b.h) / 2 - b.y);
            }
            position();
        });
        function commitPos() {
            var t = target(), b = bounds(t);
            if (!b) return;
            var ny = parseUnit(els.top.value, b.y), nx = parseUnit(els.left.value, b.x);
            moveTargets(t, nx - b.x, ny - b.y);
            position();
        }
        els.top.addEventListener('change', commitPos);
        els.left.addEventListener('change', commitPos);

        // tarik foto
        els.paper.addEventListener('pointerdown', function (e) {
            var d = e.target.closest('.pp__photo');
            if (!d) { if (S.mode === 'one') { S.sel = null; position(); } return; }
            var id = parseInt(d.dataset.id, 10);
            S.sel = id;
            var list = S.mode === 'one'
                ? S.items.filter(function (i) { return i.id === id; })
                : pageItems();
            drag = {
                sx: e.clientX, sy: e.clientY,
                list: list, orig: list.map(function (i) { return { x: i.x, y: i.y }; }),
                moved: false
            };
            try { els.paper.setPointerCapture(e.pointerId); } catch (er) {}
            d.style.cursor = 'grabbing';
            position();
            e.preventDefault();
        });
        els.paper.addEventListener('pointermove', function (e) {
            if (!drag) return;
            var dx = (e.clientX - drag.sx) / S.scale, dy = (e.clientY - drag.sy) / S.scale;
            if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 0.02) return;
            drag.moved = true;
            S.center = false;
            drag.list.forEach(function (it, i) {
                it.x = r2(drag.orig[i].x + dx);
                it.y = r2(drag.orig[i].y + dy);
            });
            position();
        });
        function endDrag(e) {
            if (!drag) return;
            drag = null;
            Object.keys(photoEls).forEach(function (id) { photoEls[id].style.cursor = ''; });
            try { els.paper.releasePointerCapture(e.pointerId); } catch (er) {}
        }
        els.paper.addEventListener('pointerup', endDrag);
        els.paper.addEventListener('pointercancel', endDrag);

        document.addEventListener('keydown', onKey);
        window.addEventListener('resize', function () { if (root.classList.contains('is-open')) { layoutPaper(); position(); } });
    }

    function onKey(e) {
        if (!root.classList.contains('is-open')) return;
        if (e.key === 'Escape') { close(); return; }
        var tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
        var step = e.shiftKey ? 0.5 : 0.1, dx = 0, dy = 0;
        if (e.key === 'ArrowLeft') dx = -step;
        else if (e.key === 'ArrowRight') dx = step;
        else if (e.key === 'ArrowUp') dy = -step;
        else if (e.key === 'ArrowDown') dy = step;
        else return;
        e.preventDefault();
        S.center = false;
        moveTargets(target(), dx, dy);
        position();
    }

    function rotateSel() {
        var it = S.items.filter(function (i) { return i.id === S.sel; })[0];
        if (!it) { els.warn.textContent = 'Klik satu foto dulu, lalu putar.'; return; }
        var cx = it.x + it.w / 2, cy = it.y + it.h / 2;
        it.rot = it.rot ? 0 : 90;
        it.w = it.rot ? it.oh : it.ow;
        it.h = it.rot ? it.ow : it.oh;
        it.x = r2(cx - it.w / 2); it.y = r2(cy - it.h / 2);
        position();
    }

    /* ---------- cetak (jendela sistem) ---------- */
    function doPrint() {
        var out = document.getElementById('snapPrintOut');
        if (out) out.remove();
        var pst = document.getElementById('snapPrintPage');
        if (pst) pst.remove();

        var W = PW(), H = PH();
        pst = document.createElement('style');
        pst.id = 'snapPrintPage';
        pst.textContent = '@page{size:' + W + 'cm ' + H + 'cm;margin:0}';
        document.head.appendChild(pst);

        out = document.createElement('div');
        out.id = 'snapPrintOut';
        for (var c = 0; c < S.copies; c++) {
            for (var p = 0; p < S.pages; p++) {
                var sh = document.createElement('div');
                sh.className = 'pp-sheet';
                sh.style.width = W + 'cm';
                sh.style.height = H + 'cm';
                S.items.filter(function (it) { return it.page === p; }).forEach(function (it) {
                    var d = document.createElement('div');
                    d.className = 'pp-ph';
                    d.style.cssText = 'left:' + it.x + 'cm;top:' + it.y + 'cm;width:' + it.w + 'cm;height:' + it.h + 'cm;' +
                        (S.cut ? 'outline:0.2pt solid #888;' : '');
                    var im = document.createElement('img');
                    im.src = it.img;
                    im.style.cssText = 'width:' + it.ow + 'cm;height:' + it.oh + 'cm;transform:translate(-50%,-50%) rotate(' + it.rot + 'deg)';
                    d.appendChild(im);
                    sh.appendChild(d);
                });
                out.appendChild(sh);
            }
        }
        document.body.appendChild(out);

        var imgs = out.querySelectorAll('img'), left = imgs.length;
        function go() { window.print(); }
        if (!left) return go();
        var fired = false;
        function one() { if (!fired && --left <= 0) { fired = true; go(); } }
        Array.prototype.forEach.call(imgs, function (im) {
            if (im.complete) one(); else { im.onload = one; im.onerror = one; }
        });
    }

    /* ---------- PDF (tanpa pustaka luar) ---------- */
    function rasterize(it) {
        var key = it.img + '|' + it.rot;
        if (rasterize.cache[key]) return rasterize.cache[key];
        rasterize.cache[key] = loadImg(it.img).then(function (im) {
            var rot = it.rot === 90, w = rot ? im.naturalHeight : im.naturalWidth, h = rot ? im.naturalWidth : im.naturalHeight;
            var cv = document.createElement('canvas');
            cv.width = w; cv.height = h;
            var cx = cv.getContext('2d');
            cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h);
            if (rot) { cx.translate(w, 0); cx.rotate(Math.PI / 2); }
            cx.drawImage(im, 0, 0);
            var b64 = cv.toDataURL('image/jpeg', 0.95).split(',')[1];
            var bin = atob(b64), bytes = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            return { bytes: bytes, w: w, h: h };
        });
        return rasterize.cache[key];
    }
    rasterize.cache = {};

    function buildPdf() {
        var keys = [], uniq = {};
        S.items.forEach(function (it) {
            var k = it.img + '|' + it.rot;
            if (!uniq.hasOwnProperty(k)) { uniq[k] = keys.length; keys.push(it); }
        });
        return Promise.all(keys.map(rasterize)).then(function (imgs) {
            var K = 72 / 2.54, W = PW() * K, H = PH() * K;
            var chunks = [], offsets = [], len = 0;
            function put(x) {
                var b = typeof x === 'string' ? strBytes(x) : x;
                chunks.push(b); len += b.length;
            }
            function strBytes(s) {
                var b = new Uint8Array(s.length);
                for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255;
                return b;
            }
            function f(n) { return (Math.round(n * 1000) / 1000).toString(); }
            function obj(n, body) { offsets[n] = len; put(n + ' 0 obj\n'); put(body); put('\nendobj\n'); }

            var sheets = [];
            for (var c = 0; c < S.copies; c++) for (var p = 0; p < S.pages; p++) sheets.push(p);
            var nImg = imgs.length, base = 3 + nImg;
            var kids = sheets.map(function (_, i) { return (base + i * 2) + ' 0 R'; }).join(' ');

            put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
            obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
            obj(2, '<< /Type /Pages /Kids [' + kids + '] /Count ' + sheets.length + ' >>');

            imgs.forEach(function (im, i) {
                var n = 3 + i;
                offsets[n] = len;
                put(n + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h +
                    ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>\nstream\n');
                put(im.bytes);
                put('\nendstream\nendobj\n');
            });

            var xo = keys.map(function (_, i) { return '/I' + i + ' ' + (3 + i) + ' 0 R'; }).join(' ');
            sheets.forEach(function (p, i) {
                var pn = base + i * 2, cn = pn + 1, s = '';
                S.items.filter(function (it) { return it.page === p; }).forEach(function (it) {
                    var idx = uniq[it.img + '|' + it.rot];
                    var w = it.w * K, h = it.h * K, x = it.x * K, y = H - (it.y + it.h) * K;
                    s += 'q ' + f(w) + ' 0 0 ' + f(h) + ' ' + f(x) + ' ' + f(y) + ' cm /I' + idx + ' Do Q\n';
                    if (S.cut) s += 'q 0.5 G 0.25 w ' + f(x) + ' ' + f(y) + ' ' + f(w) + ' ' + f(h) + ' re S Q\n';
                });
                obj(pn, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f(W) + ' ' + f(H) + '] /Resources << /XObject << ' + xo + ' >> >> /Contents ' + cn + ' 0 R >>');
                obj(cn, '<< /Length ' + s.length + ' >>\nstream\n' + s + 'endstream');
            });

            var total = base + sheets.length * 2, xrefAt = len, x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
            for (var n = 1; n < total; n++) x += ('0000000000' + offsets[n]).slice(-10) + ' 00000 n \n';
            put(x + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xrefAt + '\n%%EOF');
            return new Blob(chunks, { type: 'application/pdf' });
        });
    }

    function doPdf(btn) {
        var old = btn.textContent;
        btn.disabled = true; btn.textContent = 'Membuat PDF…';
        buildPdf().then(function (blob) {
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'snapas-cetak.pdf';
            document.body.appendChild(a);
            a.click();
            setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
        }).catch(function () {
            els.warn.textContent = 'Gagal membuat PDF.';
        }).then(function () {
            btn.disabled = false; btn.textContent = old;
        });
    }

    /* ---------- buka / tutup ---------- */
    function open(results) {
        build();
        loadPrefs();
        var p = PAPERS.filter(function (x) { return x.id === S.paperId; })[0] || PAPERS[0];
        if (S.paperId !== 'custom') { S.cw = p.w; S.ch = p.h; }
        S.items = makeItems(results || []);
        S.page = 0; S.sel = null; S.center = false; S.copies = 1;
        root.classList.add('is-open');
        document.documentElement.style.overflow = 'hidden';
        arrange();
        // tunggu layout supaya ukuran kotak kertas terbaca
        requestAnimationFrame(function () { renderAll(); });
    }

    function close() {
        if (!root) return;
        root.classList.remove('is-open');
        document.documentElement.style.overflow = '';
    }

    window.SnaPrint = { open: open, close: close, _state: S, _pdf: function () { build(); return buildPdf(); } };
})();
