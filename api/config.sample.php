<?php
/**
 * Copy this file to config.php on Hostinger and fill in your MySQL details from hPanel → Databases.
 * Never commit config.php (it is gitignored).
 */
return [
  'driver' => 'mysql', // mysql
  'db_host' => 'localhost',
  'db_name' => 'YOUR_DATABASE_NAME',
  'db_user' => 'YOUR_DATABASE_USER',
  'db_pass' => 'YOUR_DATABASE_PASSWORD',
  'db_charset' => 'utf8mb4',
  'session_days' => 14,
  'cookie_name' => 'ap_ar_sess',
  // Set true only behind HTTPS
  'cookie_secure' => true,
];
