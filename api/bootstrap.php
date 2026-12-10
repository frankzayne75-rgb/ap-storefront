<?php
declare(strict_types=1);

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');

function ap_config(): array {
  static $cfg = null;
  if ($cfg !== null) return $cfg;
  $path = __DIR__ . '/config.php';
  if (!is_file($path)) {
    ap_json(503, ['ok' => false, 'error' => 'API not configured. Copy api/config.sample.php to api/config.php.']);
  }
  $cfg = require $path;
  return $cfg;
}

function ap_pdo(): PDO {
  static $pdo = null;
  if ($pdo instanceof PDO) return $pdo;
  $c = ap_config();
  $dsn = sprintf(
    'mysql:host=%s;dbname=%s;charset=%s',
    $c['db_host'],
    $c['db_name'],
    $c['db_charset'] ?? 'utf8mb4'
  );
  $pdo = new PDO($dsn, $c['db_user'], $c['db_pass'], [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  ]);
  return $pdo;
}

function ap_json(int $status, array $payload): void {
  http_response_code($status);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode($payload, JSON_UNESCAPED_SLASHES);
  exit;
}

function ap_body(): array {
  $raw = file_get_contents('php://input') ?: '';
  if ($raw === '') return $_POST ?: [];
  $data = json_decode($raw, true);
  return is_array($data) ? $data : [];
}

function ap_token(): string {
  return bin2hex(random_bytes(32));
}

function ap_set_session_cookie(string $token, int $days): void {
  $c = ap_config();
  $name = $c['cookie_name'] ?? 'ap_ar_sess';
  $secure = !empty($c['cookie_secure']);
  $expires = time() + ($days * 86400);
  setcookie($name, $token, [
    'expires' => $expires,
    'path' => '/',
    'secure' => $secure,
    'httponly' => true,
    'samesite' => 'Lax',
  ]);
  // Readable gate flag for early client boot (not a secret; session stays HttpOnly)
  setcookie('ap_ar_gate', '1', [
    'expires' => $expires,
    'path' => '/',
    'secure' => $secure,
    'httponly' => false,
    'samesite' => 'Lax',
  ]);
}

function ap_clear_session_cookie(): void {
  $c = ap_config();
  $name = $c['cookie_name'] ?? 'ap_ar_sess';
  $opts = [
    'expires' => time() - 3600,
    'path' => '/',
    'secure' => !empty($c['cookie_secure']),
    'httponly' => true,
    'samesite' => 'Lax',
  ];
  setcookie($name, '', $opts);
  $opts['httponly'] = false;
  setcookie('ap_ar_gate', '', $opts);
}

function ap_current_user(): ?array {
  $c = ap_config();
  $name = $c['cookie_name'] ?? 'ap_ar_sess';
  $token = $_COOKIE[$name] ?? '';
  if ($token === '' || !preg_match('/^[a-f0-9]{64}$/', $token)) return null;
  $pdo = ap_pdo();
  $stmt = $pdo->prepare(
    'SELECT u.id, u.email, u.name, s.token
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > NOW()
     LIMIT 1'
  );
  $stmt->execute([$token]);
  $row = $stmt->fetch();
  return $row ?: null;
}

function ap_require_user(): array {
  $user = ap_current_user();
  if (!$user) ap_json(401, ['ok' => false, 'error' => 'Please log in first.']);
  return $user;
}

function ap_redact_details(array $details): array {
  $phone = preg_replace('/\D+/', '', (string)($details['phone'] ?? '')) ?? '';
  return [
    'name' => substr((string)($details['name'] ?? ''), 0, 80),
    'email' => substr((string)($details['email'] ?? ''), 0, 120),
    'city' => substr((string)($details['city'] ?? ''), 0, 80),
    'state' => substr((string)($details['state'] ?? ''), 0, 40),
    'postcode' => substr((string)($details['postcode'] ?? ''), 0, 16),
    'country' => substr((string)($details['country'] ?? ''), 0, 40),
    'payment' => substr((string)($details['payment'] ?? ''), 0, 24),
    'phoneLast4' => substr($phone, -4),
    'addressOnFile' => trim((string)($details['address'] ?? '')) !== '',
  ];
}
