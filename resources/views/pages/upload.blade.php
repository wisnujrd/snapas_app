@extends('app')

@section('title', $label . ' - SnaPas')

@section('content')
    <div class="dropzone fit" id="dropzone" data-next="{{ route($section . '.uploaded') }}">
        <div class="dropzone__icon">
            <img src="{{ asset('assets/upload.svg') }}" alt="" width="89" height="65">
        </div>
        <h1 class="dropzone__title">Upload Gambar</h1>
        <p class="dropzone__hint">Tarik kesini atau klik untuk mencari</p>
        <button type="button" class="dropzone__btn" id="uploadBtn">Upload</button>
        <input type="file" id="fileInput" accept="image/*" hidden>
        <p class="dropzone__error" id="uploadError" role="alert" hidden></p>
    </div>
@endsection