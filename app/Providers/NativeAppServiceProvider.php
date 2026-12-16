<?php

namespace App\Providers;

use Native\Desktop\Facades\Window;
use Native\Desktop\Facades\ChildProcess;
use Native\Desktop\Contracts\ProvidesPhpIni;

class NativeAppServiceProvider implements ProvidesPhpIni
{
    /**
     * Executed once the native application has been booted.
     * Use this method to open windows, register global shortcuts, etc.
     */
    public function boot(): void
    {
        Window::open()
            ->title('SnaPas')
            ->width(1280)
            ->height(800)
            ->minWidth(1000)
            ->minHeight(650);
        
        $extras = $_SERVER['NATIVEPHP_EXTRAS_PATH'] ?? getenv('NATIVEPHP_EXTRAS_PATH') ?: base_path('extras');
        $exe    = $extras . DIRECTORY_SEPARATOR . 'rembg_server' . DIRECTORY_SEPARATOR . 'rembg_server.exe';

        if (is_file($exe)) {
            ChildProcess::start(
                cmd: [$exe],
                alias: 'rembg',
                cwd: dirname($exe),
                env: [
                    'REMBG_MODEL'          => 'birefnet-general-lite',
                    'REMBG_POST_PROCESS'   => '0',
                    'U2NET_HOME'           => storage_path('app/rembg-models'),
                    'REMBG_BUNDLED_MODELS' => $extras . DIRECTORY_SEPARATOR . 'models',
                    'REMBG_LOG'            => storage_path('logs/rembg.log'),
                ],
            );
        }
    }

    /**
     * Return an array of php.ini directives to be set.
     */
    public function phpIni(): array
    {
        return [
        ];
    }
}
