<?php

namespace App\Http\Controllers;

use App\Services\GeminiBackgroundService;
use App\Services\RembgBackgroundService;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class BackgroundController extends Controller
{
    public function replace(Request $request): JsonResponse
    {
        $data = $request->validate([
            'photo' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:8192'],
            'color' => ['required', 'regex:/^(#[0-9a-fA-F]{6}|transparent)$/i'],
        ]);
        set_time_limit(150);

        $color = strtolower($data['color']);
        $useGemini = config('services.bg.driver') === 'gemini';

        if ($useGemini && $color === 'transparent') {
            return response()->json(['message' => 'Background transparan hanya tersedia dengan rembg.'], 422);
        }

        $service = $useGemini
            ? app(GeminiBackgroundService::class)
            : app(RembgBackgroundService::class);

        try {
            $result = $service->replaceBackground($request->file('photo'), $color);
        } catch (ConnectionException $e) {
            return response()->json(['message' => 'Tidak bisa terhubung ke layanan pemrosesan (koneksi atau waktu habis).'], 504);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }

        return response()->json(['image' => 'data:' . $result['mime'] . ';base64,' . $result['data']]);
    }
}