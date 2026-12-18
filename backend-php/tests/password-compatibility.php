<?php
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/vendor/autoload.php';
require_once dirname(__DIR__) . '/lib/auth.php';

// Fixed Node.js crypto.scryptSync compatibility vector:
// password = "password", salt argument = 32 ASCII "a" hex characters, keylen = 64.
$saltHex = str_repeat('61', 16);
$derivedHex = '826fe92451014972449cce85a9bf65bdad52e296ccc524b2a0fb6c9f78d381a2'
    . '0d2d9b57ee658df79ef02a23b243435491f3472888874fb7705a2f90c0ed90d5';

if (!verifyStoredPassword('password', $saltHex . ':' . $derivedHex)) {
    fwrite(STDERR, "Legacy Node scrypt compatibility test failed.\n");
    exit(1);
}

$newHash = hashNewPassword('PHP-Password-Test-2026!');
if (!verifyStoredPassword('PHP-Password-Test-2026!', $newHash)) {
    fwrite(STDERR, "New PHP password hash verification test failed.\n");
    exit(1);
}

echo "Password compatibility tests passed.\n";
