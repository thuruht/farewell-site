<?php
declare(strict_types=1);

// Copy to config.local.php (ideally outside webroot on InfinityFree) and fill values.
$APP_CONFIG = [
    'db_host' => '127.0.0.1',
    'db_name' => 'farewell_cms',
    'db_user' => 'root',
    'db_pass' => '',
    'db_charset' => 'utf8mb4',

    // Admin bootstrap (used only when users table is empty)
    'admin_username' => 'admin',
    'admin_password' => 'change-me',

    // Where the static site snapshot lives (repo public/)
    'public_data_dir' => realpath(__DIR__ . '/../../public/data') ?: (__DIR__ . '/../../public/data'),
    'public_img_dir' => realpath(__DIR__ . '/../../public/img') ?: (__DIR__ . '/../../public/img'),
    'timezone' => 'America/Chicago',
];

$local = __DIR__ . '/config.local.php';
if (is_file($local)) {
    $localConfig = require $local;
    if (is_array($localConfig)) {
        $APP_CONFIG = array_merge($APP_CONFIG, $localConfig);
    }
}

return $APP_CONFIG;
