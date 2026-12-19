<?php
declare(strict_types=1);

$pdo1 = new PDO('sqlite:local.db');
$c1 = $pdo1->query('SELECT COUNT(*) FROM rubric_scores')->fetchColumn();

$pdo2 = new PDO('sqlite:backend-php/storage/dostluk_local.sqlite');
$c2 = $pdo2->query('SELECT COUNT(*) FROM rubric_scores')->fetchColumn();

echo "local.db rubric count: {$c1}\n";
echo "storage db rubric count: {$c2}\n";
