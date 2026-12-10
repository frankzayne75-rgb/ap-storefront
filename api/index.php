<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uri = $_SERVER['REQUEST_URI'] ?? '/';
$path = parse_url($uri, PHP_URL_PATH) ?: '/';
$path = preg_replace('#^/api#', '', $path) ?: '/';
$path = rtrim($path, '/') ?: '/';

try {
  if ($method === 'GET' && $path === '/health') {
    // Config presence check without dumping secrets
    $configured = is_file(__DIR__ . '/config.php');
    if (!$configured) {
      ap_json(200, ['ok' => true, 'db' => false, 'message' => 'API online; configure config.php']);
    }
    ap_pdo()->query('SELECT 1');
    ap_json(200, ['ok' => true, 'db' => true]);
  }

  if ($method === 'POST' && $path === '/register') {
    $b = ap_body();
    $email = strtolower(trim((string)($b['email'] ?? '')));
    $name = trim((string)($b['name'] ?? ''));
    $password = (string)($b['password'] ?? '');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) ap_json(400, ['ok' => false, 'error' => 'Enter a valid email.']);
    if (strlen($password) < 8) ap_json(400, ['ok' => false, 'error' => 'Password must be at least 8 characters.']);
    if ($name === '') $name = explode('@', $email)[0];
    $pdo = ap_pdo();
    $exists = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $exists->execute([$email]);
    if ($exists->fetch()) ap_json(409, ['ok' => false, 'error' => 'An account with that email already exists.']);
    $hash = password_hash($password, PASSWORD_DEFAULT);
    $pdo->prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)')->execute([$email, $name, $hash]);
    $userId = (int)$pdo->lastInsertId();
    $c = ap_config();
    $days = (int)($c['session_days'] ?? 14);
    $token = ap_token();
    $pdo->prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))')
      ->execute([$token, $userId, $days]);
    $pdo->prepare('INSERT INTO carts (user_id, items_json) VALUES (?, ?)')->execute([$userId, '[]']);
    ap_set_session_cookie($token, $days);
    ap_json(201, ['ok' => true, 'user' => ['email' => $email, 'name' => $name]]);
  }

  if ($method === 'POST' && $path === '/login') {
    $b = ap_body();
    $email = strtolower(trim((string)($b['email'] ?? '')));
    $password = (string)($b['password'] ?? '');
    $pdo = ap_pdo();
    $stmt = $pdo->prepare('SELECT id, email, name, password_hash FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $row = $stmt->fetch();
    if (!$row || !password_verify($password, $row['password_hash'])) {
      ap_json(401, ['ok' => false, 'error' => 'Incorrect email or password.']);
    }
    $c = ap_config();
    $days = (int)($c['session_days'] ?? 14);
    $token = ap_token();
    $pdo->prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))')
      ->execute([$token, (int)$row['id'], $days]);
    ap_set_session_cookie($token, $days);
    ap_json(200, ['ok' => true, 'user' => ['email' => $row['email'], 'name' => $row['name']]]);
  }

  if ($method === 'POST' && $path === '/logout') {
    $c = ap_config();
    $name = $c['cookie_name'] ?? 'ap_ar_sess';
    $token = $_COOKIE[$name] ?? '';
    if ($token !== '') {
      try {
        ap_pdo()->prepare('DELETE FROM sessions WHERE token = ?')->execute([$token]);
      } catch (Throwable $e) {}
    }
    ap_clear_session_cookie();
    ap_json(200, ['ok' => true]);
  }

  if ($method === 'GET' && $path === '/me') {
    $user = ap_current_user();
    if (!$user) ap_json(200, ['ok' => true, 'user' => null]);
    ap_json(200, ['ok' => true, 'user' => ['email' => $user['email'], 'name' => $user['name']]]);
  }

  if ($method === 'GET' && $path === '/cart') {
    $user = ap_require_user();
    $stmt = ap_pdo()->prepare('SELECT items_json FROM carts WHERE user_id = ? LIMIT 1');
    $stmt->execute([(int)$user['id']]);
    $row = $stmt->fetch();
    $items = $row ? json_decode($row['items_json'] ?: '[]', true) : [];
    if (!is_array($items)) $items = [];
    ap_json(200, ['ok' => true, 'items' => $items]);
  }

  if ($method === 'PUT' && $path === '/cart') {
    $user = ap_require_user();
    $b = ap_body();
    $items = $b['items'] ?? [];
    if (!is_array($items)) $items = [];
    $json = json_encode(array_values($items), JSON_UNESCAPED_SLASHES);
    $pdo = ap_pdo();
    $pdo->prepare(
      'INSERT INTO carts (user_id, items_json) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE items_json = VALUES(items_json)'
    )->execute([(int)$user['id'], $json]);
    ap_json(200, ['ok' => true]);
  }

  if ($method === 'GET' && $path === '/orders') {
    $user = ap_require_user();
    $stmt = ap_pdo()->prepare(
      'SELECT public_id, items_json, details_json, subtotal, shipping, total, status, created_at
       FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 100'
    );
    $stmt->execute([(int)$user['id']]);
    $out = [];
    foreach ($stmt->fetchAll() as $row) {
      $out[] = [
        'id' => $row['public_id'],
        'items' => json_decode($row['items_json'] ?: '[]', true) ?: [],
        'details' => json_decode($row['details_json'] ?: '{}', true) ?: [],
        'subtotal' => (float)$row['subtotal'],
        'shipping' => (float)$row['shipping'],
        'total' => (float)$row['total'],
        'status' => $row['status'],
        'createdAt' => strtotime($row['created_at']) * 1000,
      ];
    }
    ap_json(200, ['ok' => true, 'orders' => $out]);
  }

  if ($method === 'POST' && $path === '/orders') {
    $user = ap_require_user();
    $b = ap_body();
    $items = $b['items'] ?? [];
    if (!is_array($items) || !$items) ap_json(400, ['ok' => false, 'error' => 'Your cart is empty.']);
    $details = ap_redact_details(is_array($b['details'] ?? null) ? $b['details'] : []);
    $subtotal = (float)($b['subtotal'] ?? 0);
    $shipping = (float)($b['shipping'] ?? 0);
    $total = (float)($b['total'] ?? ($subtotal + $shipping));
    $publicId = 'AR-' . strtoupper(bin2hex(random_bytes(4)));
    $pdo = ap_pdo();
    $pdo->prepare(
      'INSERT INTO orders (public_id, user_id, items_json, details_json, subtotal, shipping, total, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )->execute([
      $publicId,
      (int)$user['id'],
      json_encode(array_values($items), JSON_UNESCAPED_SLASHES),
      json_encode($details, JSON_UNESCAPED_SLASHES),
      $subtotal,
      $shipping,
      $total,
      'Processing',
    ]);
    $pdo->prepare(
      'INSERT INTO carts (user_id, items_json) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE items_json = VALUES(items_json)'
    )->execute([(int)$user['id'], '[]']);
    ap_json(201, [
      'ok' => true,
      'order' => [
        'id' => $publicId,
        'items' => array_values($items),
        'details' => $details,
        'subtotal' => $subtotal,
        'shipping' => $shipping,
        'total' => $total,
        'status' => 'Processing',
        'createdAt' => (int)(microtime(true) * 1000),
      ],
    ]);
  }

  if ($method === 'POST' && $path === '/contact') {
    $user = ap_current_user();
    $b = ap_body();
    $name = trim((string)($b['name'] ?? ($user['name'] ?? '')));
    $email = strtolower(trim((string)($b['email'] ?? ($user['email'] ?? ''))));
    $subject = trim((string)($b['subject'] ?? ''));
    $message = trim((string)($b['message'] ?? ''));
    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) ap_json(400, ['ok' => false, 'error' => 'Name and valid email required.']);
    if (strlen($message) < 5) ap_json(400, ['ok' => false, 'error' => 'Please write a longer message.']);
    $publicId = 'MSG-' . strtoupper(bin2hex(random_bytes(4)));
    ap_pdo()->prepare(
      'INSERT INTO messages (public_id, user_id, name, email, subject, body) VALUES (?, ?, ?, ?, ?, ?)'
    )->execute([
      $publicId,
      $user ? (int)$user['id'] : null,
      substr($name, 0, 120),
      substr($email, 0, 190),
      substr($subject, 0, 200),
      substr($message, 0, 4000),
    ]);
    ap_json(201, ['ok' => true, 'id' => $publicId]);
  }

  ap_json(404, ['ok' => false, 'error' => 'Not found']);
} catch (Throwable $e) {
  ap_json(500, ['ok' => false, 'error' => 'Server error']);
}
