<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;

class RembgBackgroundService
{
    /** $color: hex seperti #d12323, atau "transparent". */
    public function replaceBackground(UploadedFile $photo, string $color): array
    {
        $base = rtrim(config('services.rembg.url'), '/');

        try {
            $response = Http::timeout(120)
                ->withBody(file_get_contents($photo->getRealPath()), 'application/octet-stream')
                ->post($base . '/remove?color=' . urlencode($color));
        } catch (ConnectionException $e) {
            throw new RuntimeException('Server rembg belum berjalan. Jalankan ai/start-rembg.bat lalu coba lagi.');
        }

        if ($response->failed()) {
            Log::warning('rembg gagal', ['status' => $response->status(), 'body' => $response->body()]);
            throw new RuntimeException('Pemrosesan gambar gagal: ' . Str::limit($response->body(), 150));
        }

        $mime = $response->header('Content-Type') ?: 'image/jpeg';

        return ['mime' => $mime, 'data' => base64_encode($response->body())];
    }
}