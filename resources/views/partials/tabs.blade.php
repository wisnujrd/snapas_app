@php
    $tabs = [
        'ganti-background'  => 'Ganti Background',
        'ganti-baju-formal' => 'Ganti Baju Formal',
        'cetak-foto'        => 'Cropping Foto',
    ];
@endphp
<nav class="tabs-card" role="tablist" aria-label="Langkah">
    @foreach ($tabs as $key => $name)
        <div class="tab {{ $active === $key ? 'is-active' : '' }}" role="tab" tabindex="0" data-step="{{ $key }}"
             aria-selected="{{ $active === $key ? 'true' : 'false' }}">
            <span class="tab__label">{{ $name }}</span>
            <span class="tab__check" role="checkbox" aria-checked="false" tabindex="0"
                  aria-label="Pakai langkah {{ $name }}">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"
                     stroke-linecap="round" stroke-linejoin="round">
                    <rect x="4" y="4" width="16" height="16" rx="2"/>
                    <path class="tab__tick" d="M8 12l3 3 5-6"/>
                </svg>
            </span>
        </div>
    @endforeach
</nav>