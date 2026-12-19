<?php
declare(strict_types=1);

$pdo = new PDO('sqlite:' . __DIR__ . '/../storage/dostluk_local.sqlite');
$stmt = $pdo->query("PRAGMA table_info(schema_migrations)");
print_r($stmt->fetchAll(PDO::FETCH_ASSOC));

$rows = $pdo->query("SELECT * FROM schema_migrations")->fetchAll(PDO::FETCH_ASSOC);
print_r($rows);
