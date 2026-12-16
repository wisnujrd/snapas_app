<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class GeminiBackgroundService
{
    /**
     * Mengganti background foto dengan warna polos.
     *
     * @return array{mime: string, data: string} data = base64 gambar hasil
     */
    public function replaceBackground(UploadedFile $photo, string $hex): array
    {
        $key = config('services.gemini.key');

        if (! $key) {
            throw new RuntimeException('GEMINI_API_KEY belum diisi di file .env.');
        }

        $url = rtrim(config('services.gemini.base_url'), '/')
            . '/models/' . config('services.gemini.model') . ':generateContent';

        $prompt = "Using the provided photo, replace only the background with a flat, uniform studio background in the exact color {$hex}. "
            . "Preserve the person's face, hair, body, pose, clothing, edges, and framing as faithfully as possible. "
            . "Do not alter the person. Return the edited image only.";

        $response = Http::withHeaders(['x-goog-api-key' => $key])
            ->timeout(120)
            ->acceptJson()
            ->post($url, [
                'contents' => [[
                    'parts' => [
                        ['text' => $prompt],
                        ['inline_data' => [
                            'mime_type' => $photo->getMimeType() ?: 'image/jpeg',
                            'data'      => base64_encode(file_get_contents($photo->getRealPath())),
                        ]],
                    ],
                ]],
                'generationConfig' => [
                    'responseModalities' => ['TEXT', 'IMAGE'],
                ],
            ]);

        if ($response->failed()) {
            Log::warning('Gemini gagal', [
                'status' => $response->status(),
                'body'   => $response->body(),
            ]);

            $detail = $response->json('error.message') ?: 'tanpa detail';
            throw new RuntimeException("Google menolak permintaan (kode {$response->status()}): {$detail}");
        }

        // Penamaan field di respons bisa camelCase atau snake_case, jadi dua-duanya dicek.
        foreach ($response->json('candidates.0.content.parts', []) as $part) {
            $inline = $part['inlineData'] ?? $part['inline_data'] ?? null;

            if ($inline && ! empty($inline['data'])) {
                return [
                    'mime' => $inline['mimeType'] ?? $inline['mime_type'] ?? 'image/png',
                    'data' => $inline['data'],
                ];
            }
        }

        $block = $response->json('promptFeedback.blockReason');

        throw new RuntimeException(
            $block
                ? "Permintaan diblokir oleh Google ({$block})."
                : 'Google tidak mengembalikan gambar. Coba lagi atau pakai foto lain.'
        );
    }
}