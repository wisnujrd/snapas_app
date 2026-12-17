@extends('app')

@section('title', $label . ' - SnaPas')
@section('page_class', 'page--bleed')

@section('content')
    @php
        $urls = [];
        foreach (array_keys(config('snapas.sections')) as $s) {
            $urls[$s] = route($s . '.uploaded');
        }
        $initial = array_key_exists($section, $urls) ? $section : 'ganti-background';
    @endphp

    <div class="bg-layout fit" id="bgLayout"
         data-initial="{{ $initial }}"
         data-upload-url="{{ route('ganti-background.upload') }}"
         data-ai-url="{{ route('ai.ganti-background') }}"
         data-bg-driver="{{ config('services.bg.driver') }}"
         data-urls='@json($urls)'>

        <div class="preview-column">
            <div class="preview" id="previewBox">
                <p class="preview__placeholder">[Preview Image]</p>
            </div>
            <div class="crop-orient" id="cropOrient" hidden>
                <div class="crop-orient__buttons">
                    <button type="button" class="crop-reset crop-icon" id="cropLeft" title="Putar 90° berlawanan arah jarum jam" aria-label="Putar 90° berlawanan arah jarum jam">
                        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="M3 12a9 9 0 1 1 9 9M3 5v7h7"/>
                        </svg>
                    </button>
                    <button type="button" class="crop-reset crop-icon" id="cropRight" title="Putar 90° searah jarum jam" aria-label="Putar 90° searah jarum jam">
                        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="M21 12a9 9 0 1 0-9 9m9-16v7h-7"/>
                        </svg>
                    </button>
                </div>
                <div class="crop-orient__tilt" id="cropTiltControls" hidden>
                    <input type="range" id="cropTilt" min="-45" max="45" step="0.1" value="0" aria-label="Sudut kemiringan dalam derajat">
                    <output class="crop-tilt__val" id="cropTiltValue" for="cropTilt" aria-live="off">0,0°</output>
                    <button type="button" class="crop-reset crop-icon crop-icon--small" id="cropTiltReset" title="Reset kemiringan" aria-label="Reset kemiringan">
                        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="M3 12a9 9 0 1 1 2.7 6.5M3 5v7h7"/>
                        </svg>
                    </button>
                </div>
            </div>
        </div>

        {{-- Langkah 1: Ganti Background --}}
        <section class="panel panel--tabbed" data-panel="ganti-background" {{ $initial === 'ganti-background' ? '' : 'hidden' }}>
            @include('partials.tabs', ['active' => 'ganti-background'])

            <div class="panel__body">
                <div class="color-grid" id="colorGrid">
                    <button type="button" class="color-card is-active" data-color="#d12323" aria-pressed="true">
                        <span class="color-card__swatch swatch--red"></span>
                        <span class="color-card__label">Merah</span>
                    </button>
                    <button type="button" class="color-card" data-color="#2a1ed3" aria-pressed="false">
                        <span class="color-card__swatch swatch--blue"></span>
                        <span class="color-card__label">Biru</span>
                    </button>
                    <button type="button" class="color-card" data-color="#f1f127" aria-pressed="false">
                        <span class="color-card__swatch swatch--yellow"></span>
                        <span class="color-card__label">Kuning</span>
                    </button>
                    <button type="button" class="color-card" data-color="#ffffff" aria-pressed="false">
                        <span class="color-card__swatch swatch--white"></span>
                        <span class="color-card__label">Putih</span>
                    </button>
                    <button type="button" class="color-card" id="customCard" aria-pressed="false">
                        <span class="color-card__swatch swatch--icon" id="customSwatch">
                            <img src="{{ asset('assets/palette.svg') }}" alt="" width="85" height="85">
                        </span>
                        <span class="color-card__label">Custom</span>
                    </button>
                    <input type="color" id="customColor" class="visually-hidden" value="#ffffff" tabindex="-1" aria-label="Pilih warna custom">
                    <button type="button" class="color-card" data-color="transparent" aria-pressed="false">
                        <span class="color-card__swatch swatch--transparent"></span>
                        <span class="color-card__label">Transparan</span>
                    </button>
                </div>

                <div class="panel__footer">
                    <p class="panel__error" role="alert" hidden></p>
                    <button type="button" class="btn-next">Lanjut</button>
                </div>
            </div>
        </section>

        {{-- Langkah 2: Ganti Baju Formal --}}
        <section class="panel panel--tabbed" data-panel="ganti-baju-formal" {{ $initial === 'ganti-baju-formal' ? '' : 'hidden' }}>
            @include('partials.tabs', ['active' => 'ganti-baju-formal'])

            <div class="panel__body">
                <div class="formal-batch" id="formalBatch" hidden>
                    <button type="button" class="crop-reset" id="formalToggle">Aktifkan Ganti Baju Formal</button>
                    <span id="formalStatus" role="status"></span>
                </div>
                <div class="color-grid" id="bajuGrid" data-module="{{ asset('assets/js/formal-wear.mjs') }}">
                    @foreach (['laki-1' => 'Laki-laki 1', 'laki-2' => 'Laki-laki 2', 'wanita-2' => 'Wanita 2'] as $key => $name)
                        <button type="button" class="baju-card {{ $loop->first ? 'is-active' : '' }}"
                                data-baju="{{ $key }}" aria-pressed="{{ $loop->first ? 'true' : 'false' }}">
                            <img src="{{ asset('assets/img/baju/' . $key . '.webp') }}" alt="">
                            <span class="baju-card__label">{{ $name }}</span>
                        </button>
                    @endforeach
                </div>
                <div class="formal-adjust">
                    <label class="crop-tilt-toggle">
                        <input type="checkbox" id="formalManual" aria-controls="formalControls">
                        Penyesuaian manual
                    </label>
                    <div id="formalControls" class="formal-controls" hidden>
                        <p class="crop-hint">Geser pakaian langsung pada pratinjau.</p>
                        <label>Ukuran <input type="range" id="formalSize" min="50" max="180" value="100"><output id="formalSizeValue"></output></label>
                        <label>Lebar <input type="range" id="formalWidth" min="50" max="180" value="100"><output id="formalWidthValue"></output></label>
                        <label>Kemiringan <input type="range" id="formalTilt" min="-30" max="30" step="1" value="0"><output id="formalTiltValue"></output></label>
                        <button type="button" class="crop-reset" id="formalReset">Reset otomatis</button>
                    </div>
                </div>

                <div class="panel__footer">
                    <p class="panel__note">Gunakan pasfoto satu orang menghadap depan dengan bahu terlihat.</p>
                    <p class="panel__error" role="alert" hidden></p>
                    <button type="button" class="btn-next">Lanjut</button>
                </div>
            </div>
        </section>

        {{-- Langkah 3: Cropping Foto --}}
        <section class="panel panel--tabbed" data-panel="cetak-foto" {{ $initial === 'cetak-foto' ? '' : 'hidden' }}>
            @include('partials.tabs', ['active' => 'cetak-foto'])

            <div class="panel__body panel__body--crop">
                <h2 class="crop-title">Ukuran Foto</h2>
                <div class="size-grid" id="sizeGrid">
                    @foreach (['2R' => '2R', '4x6' => '4×6', '3x4' => '3×4', '2x3' => '2×3'] as $key => $name)
                        <div class="size-item" data-size="{{ $key }}">
                            <div class="size-btn" role="button" tabindex="0" aria-pressed="false">
                                <span class="size-btn__label">{{ $name }}</span>
                                <span class="size-btn__check" role="checkbox" aria-checked="false" tabindex="0"
                                      aria-label="Pakai ukuran {{ $name }}">
                                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
                                         stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <rect x="4" y="4" width="16" height="16" rx="2"/>
                                        <path class="tab__tick" d="M8 12l3 3 5-6"/>
                                    </svg>
                                </span>
                            </div>
                            <div class="size-qty">
                                <button type="button" class="size-qty__btn" data-delta="-1" aria-label="Kurangi jumlah">−</button>
                                <input type="number" class="size-qty__input" min="1" max="99" value="1"
                                       inputmode="numeric" aria-label="Jumlah foto {{ $name }}">
                                <button type="button" class="size-qty__btn" data-delta="1" aria-label="Tambah jumlah">+</button>
                            </div>
                        </div>
                    @endforeach
                </div>
                <div class="crop-tools" id="cropTools" hidden>
                    <p class="crop-hint">Geser foto di preview. Gunakan scroll atau slider untuk mengatur zoom.</p>
                    <div class="crop-zoom">
                        <label for="cropZoom">Zoom</label>
                        <input type="range" id="cropZoom" min="100" max="400" value="100" step="1">
                        <button type="button" class="crop-reset" id="cropReset">Reset</button>
                    </div>
                    <label class="crop-tilt-toggle">
                        <input type="checkbox" id="cropTiltToggle" aria-controls="cropTiltControls" autocomplete="off">
                        Atur kemiringan
                    </label>
                    <p class="crop-info" id="cropInfo"></p>
                </div>
                <div class="panel__footer">
                    <p class="panel__error" role="alert" hidden></p>
                    <button type="button" class="btn-next">Lanjut</button>
                </div>
            </div>
        </section>
    </div>

    <div class="modal-overlay" id="confirmModal" hidden>
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
            <div class="modal__result" id="resultBox">
                <p class="modal__placeholder">[Result Image]</p>
            </div>
            <div class="modal__side">
                <h2 class="modal__title" id="modalTitle">Lanjut...</h2>
                <button type="button" class="modal__btn modal__btn--primary" id="printBtn">Cetak Foto</button>
                <a href="#" class="modal__btn" id="saveBtn" download="snapas-hasil.jpg">Simpan</a>
                <button type="button" class="modal__close" id="closeBtn">Tutup</button>
            </div>
        </div>
    </div>
@endsection
