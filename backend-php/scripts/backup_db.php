<?php
declare(strict_types=1);

$src = __DIR__ . '/../storage/dostluk_local.sqlite';
$dest = __DIR__ . '/../storage/dostluk_local.sqlite.bak-pre-006';

if (!file_exists($src)) {
    echo "ERROR: Source database not found at {$src}\n";
    exit(1);
}

if (copy($src, $dest)) {
    echo "SUCCESS: Backup created at {$dest}. Size: " . filesize($dest) . " bytes\n";
} else {
    echo "ERROR: Failed to copy database.\n";
    exit(1);
}
