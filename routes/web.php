<?php

use App\Http\Controllers\BackgroundController;
use Illuminate\Support\Facades\Route;

foreach (config('snapas.sections') as $slug => $label) {
    $data = ['section' => $slug, 'label' => $label];

    Route::view("/{$slug}", 'pages.upload', $data)->name("{$slug}.upload");
    Route::view("/{$slug}/uploaded", 'pages.uploaded', $data)->name("{$slug}.uploaded");
}

Route::post('/ai/ganti-background', [BackgroundController::class, 'replace'])
    ->middleware('throttle:10,1')
    ->name('ai.ganti-background');

Route::redirect('/', '/ganti-background');