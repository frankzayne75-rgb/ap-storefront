<?php
declare(strict_types=1);
/**
 * One-time schema installer. Open /api/install.php in the browser after config.php is set.
 * Deletes itself logically by requiring a confirm query: ?run=1
 */
require __DIR__ . '/bootstrap.php';

if (($_GET['run'] ?? '') !== '1') {
  ap_json(200, [
    'ok' => true,
    'message' => 'Add ?run=1 to apply schema.sql to your configured MySQL database.',
  ]);
}

$sql = file_get_contents(__DIR__ . '/schema.sql');
if ($sql === false) ap_json(500, ['ok' => false, 'error' => 'schema.sql missing']);
$pdo = ap_pdo();
$pdo->exec($sql);
ap_json(200, ['ok' => true, 'message' => 'Database tables created/verified.']);
