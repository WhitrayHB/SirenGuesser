<?php
declare(strict_types=1);

namespace SirenGuesser;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__ . '/../php/song.php';

function check(bool $condition, string $message): void
{
    global $checks;
    if (!$condition) {
        throw new \RuntimeException($message);
    }
    ++$checks;
}

// Deterministic stand-in for the shared cache. Never touch an installed APCu instance.
function apcu_fetch(string $key): mixed
{
    return $GLOBALS['cache'][$key] ?? false;
}

function apcu_add(string $key, mixed $value, int $ttl): bool
{
    check($ttl > 7, 'lease must outlive the upstream request');
    if (isset($GLOBALS['cache'][$key])) {
        return false;
    }
    $GLOBALS['cache'][$key] = $value;
    return true;
}

function apcu_store(string $key, mixed $value, int $ttl): bool
{
    check($ttl === 90, 'bounded media TTL');
    $GLOBALS['cache'][$key] = $value;
    return true;
}

function apcu_inc(string $key, int $inc, &$ok, int $ttl): int|false
{
    check($ttl === 2 * WINDOW, 'bounded counter TTL');
    $ok = !$GLOBALS['counterFailure'];
    if (!$ok) {
        return false;
    }
    return $GLOBALS['cache'][$key] = (apcu_fetch($key) ?: 0) + $inc;
}

function time(): int
{
    return $GLOBALS['clock'];
}

$checks = $calls = 0;
$clock = 1000;
$counterFailure = false;
$cache = [];
$cid = '048713';
$query = "cid=$cid";
$media = 'https://res01.hycdn.cn/example/path/siren/audio/20200101/example.wav';
$load = static function (string $requested) use (&$calls, $cid, $media): string {
    check($requested === $cid, 'leading zero retained');
    ++$calls;
    return $media;
};

foreach (['', 'cid=48713', 'cid[]=048713', 'cid=048713&cid=048713', 'cid=048713&extra=1',
          'CID=048713', "cid=04871\n", 'cid=１２３４５６', 'cid=+48713'] as $bad) {
    check(requestTrack('GET', $bad, $load, false)[0] === 400, 'malformed query');
}
check(requestTrack('GET', 'cid=000000', $load, false)[0] === 404, 'catalogue membership');
foreach (['POST', 'PUT', 'OPTIONS', 'DELETE'] as $method) {
    check(requestTrack($method, $query, $load, false)[0] === 405, 'unexpected method');
}
check($calls === 0, 'invalid input may not trigger a lookup');
check(requestTrack('HEAD', $query, $load, false) === [302, $media], 'uncached HEAD');
check(validMedia(str_replace('.wav', '.mp3', $media)), 'mp3 support');
foreach ([[], null, 1, 'https://example.invalid/siren/audio/song.mp3',
          str_replace('https:', 'http:', $media), str_replace('res01.', 'other.', $media),
          str_replace('.cn/', '.cn.example.invalid/', $media), str_replace('.cn/', '.cn:443/', $media),
          str_replace('res01', 'user@res01', $media), str_replace('siren/audio', 'cover', $media),
          str_replace('example.wav', 'a.html', $media), str_replace('/path/', '/../', $media),
          $media . '?query=1', $media . '#fragment', $media . "\r\n", $media . "\0",
          str_replace('path', str_repeat('z', 2048), $media)] as $bad) {
    check(!validMedia($bad), 'unexpected media reference');
}
$json = json_encode(['code'=>0, 'data'=>['cid'=>$cid, 'sourceUrl'=>$media]]);
check(parseMetadata($cid, 200, 'application/json; charset=UTF-8', $json) === $media, 'expected metadata');
foreach ([[302,'application/json',$json], [200,'text/html',$json], [200,'application/json','bad'],
          [200,'application/json',str_replace($cid, '306858', $json)],
          [200,'application/json',str_replace('"code":0', '"code":1', $json)],
          [200,'application/json',$json . str_repeat(' ', MAX_METADATA)]] as $args) {
    check(parseMetadata($cid, ...$args) === null, 'bad metadata must fail closed');
}

$calls = 0;
check(requestTrack('GET', $query, $load, true) === [302,$media], 'first lookup');
check(requestTrack('GET', $query, $load, true) === [302,$media] && $calls === 1, 'cache hit');
$cache[CACHE_PREFIX . $cid] = 'https://example.invalid/file.wav';
check(requestTrack('GET', $query, $load, true)[0] === 503 && $calls === 1, 'recheck cached URL and respect lease');
$cache = [];
$fail = static fn(string $cid): ?string => null;
check(requestTrack('GET', $query, $fail, true)[0] === 502, 'unavailable upstream');
check(requestTrack('GET', $query, $load, true)[0] === 503 && $calls === 1, 'back off on failure');
$cache = [CACHE_PREFIX . 'miss:' . intdiv($clock, WINDOW) => MAX_MISSES];
check(requestTrack('GET', $query, $load, true)[0] === 429 && $calls === 1, 'outbound budget');
$clock += WINDOW;
check(requestTrack('GET', $query, $load, true)[0] === 302 && $calls === 2, 'fresh window');
$cache = [];
$counterFailure = true;
check(requestTrack('GET', $query, $load, true)[0] === 503 && $calls === 2, 'counter failure');

echo "Resolver checks passed ($checks). No network calls.\n";
