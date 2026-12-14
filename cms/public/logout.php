<?php
declare(strict_types=1);
$config = require __DIR__ . '/../includes/config.php';
require __DIR__ . '/../includes/auth.php';
logout();
redirect('/index.php');
