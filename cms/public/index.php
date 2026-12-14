<?php
declare(strict_types=1);
$config = require __DIR__ . '/../includes/config.php';
require __DIR__ . '/../includes/db.php';
require __DIR__ . '/../includes/auth.php';
require __DIR__ . '/../includes/util.php';
cms_session_start();

$error = '';
$pdo = null;
$dbOk = false;
try {
    $pdo = db($config);
    $dbOk = true;
    ensure_bootstrap_admin($pdo, $config);
} catch (Throwable $e) {
    $error = 'Database not connected yet. Check cms/includes/config.local.php and MySQL.';
}

if (current_user()) redirect('/dashboard.php');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!$dbOk || !$pdo) {
        $error = 'Cannot log in until database is connected.';
    } elseif (!csrf_check($_POST['csrf'] ?? null)) {
        $error = 'Session expired. Try again.';
    } else {
        $ok = login($pdo, post('username'), (string)($_POST['password'] ?? ''));
        if ($ok) redirect('/dashboard.php');
        $error = 'Wrong username or password.';
    }
}
$token = csrf_token();
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>Farewell CMS</title>
  <link rel="stylesheet" href="/admin.css">
</head>
<body>
  <main class="page">
    <div class="card login-card">
      <p class="label">Farewell / Howdy</p>
      <h1>CMS login</h1>
      <p class="muted">Admin only. Public site stays static.</p>
      <?php if ($error): ?><p class="notice error"><?= e($error) ?></p><?php endif; ?>
      <form method="post" class="stack">
        <input type="hidden" name="csrf" value="<?= e($token) ?>">
        <label class="field"><span>Username</span><input name="username" autocomplete="username" required></label>
        <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
        <button class="button" type="submit" <?= $dbOk ? '' : 'disabled' ?>>Log in</button>
      </form>
      <p class="muted small">DB status: <?= $dbOk ? 'connected' : 'not connected' ?></p>
    </div>
  </main>
</body>
</html>
