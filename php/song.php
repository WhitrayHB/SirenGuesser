<?php
declare(strict_types=1);

namespace SirenGuesser;

// Only the catalogue ID crosses the trust boundary. Never proxy audio or accept a URL.
const UPSTREAM = 'https://monster-siren.hypergryph.com/api/song/';
const MAX_METADATA = 65536;
const CACHE_PREFIX = 'sirenguesser:msr:v2:';
const CACHE_TTL = 90;
const WINDOW = 10;
const MAX_MISSES = 60;

function validMedia(mixed $url): bool
{
    // Literal host, path segments without dots, no credentials, port, query or fragment.
    return is_string($url) && strlen($url) <= 2048 && preg_match(
        '~\Ahttps://res01\.hycdn\.cn/(?:[A-Za-z0-9_-]+/)*siren/audio/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+\.(?:mp3|wav)\z~',
        $url
    ) === 1;
}

function parseMetadata(string $cid, int $status, string $type, string $body): ?string
{
    if ($status !== 200 || strtolower(trim(explode(';', $type, 2)[0])) !== 'application/json'
        || strlen($body) > MAX_METADATA) {
        return null;
    }
    $meta = json_decode($body, true, 32);
    if (($meta['code'] ?? null) !== 0 || ($meta['data']['cid'] ?? null) !== $cid) {
        return null;
    }
    $url = $meta['data']['sourceUrl'] ?? null;
    return validMedia($url) ? $url : null;
}

function resolveTrack(string $cid): ?string
{
    $curl = curl_init(UPSTREAM . $cid);
    if ($curl === false) {
        return null;
    }
    $body = '';
    $options = [
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT => 7,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_USERAGENT => 'SirenGuesser/1.0 (music metadata)',
        CURLOPT_HTTPHEADER => ['Accept: application/json'],
        CURLOPT_WRITEFUNCTION => static function ($handle, string $part) use (&$body): int {
            if (strlen($body) + strlen($part) > MAX_METADATA) {
                return 0;
            }
            $body .= $part;
            return strlen($part);
        },
    ];
    if (defined('CURLOPT_PROTOCOLS_STR')) {
        $options[CURLOPT_PROTOCOLS_STR] = 'https';
    } else {
        $options[CURLOPT_PROTOCOLS] = CURLPROTO_HTTPS;
    }
    if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')) {
        $options[CURLOPT_SSL_OPTIONS] = CURLSSLOPT_NATIVE_CA;
    }
    if (!curl_setopt_array($curl, $options) || curl_exec($curl) !== true) {
        return null;
    }
    return parseMetadata($cid, (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE),
                         (string) curl_getinfo($curl, CURLINFO_CONTENT_TYPE), $body);
}

/** @return array{int,string} HTTP status and either a validated destination or a public error code. */
function requestTrack(string $method, string $query, callable $lookup, bool $shared): array
{
    if ($method !== 'GET' && $method !== 'HEAD') {
        return [405, 'method_not_allowed'];
    }
    // Check the wire format before PHP's query parser can hide duplicate parameters.
    if (strlen($query) !== 10 || preg_match('/\Acid=([0-9]{6})\z/', $query, $matches) !== 1) {
        return [400, 'invalid_cid'];
    }
    $cid = $matches[1];
    $ids = require __DIR__ . '/ids.php';
    if (!is_array($ids) || !$ids) {
        return [503, 'service_unavailable'];
    }
    if (!in_array($cid, $ids, true)) {
        return [404, 'unknown_track'];
    }

    $key = CACHE_PREFIX . $cid;
    if ($shared) {
        $cached = apcu_fetch($key);
        if (validMedia($cached)) {
            return [302, $cached];
        }
        // One bounded counter per time window per shared cache. No client-supplied IP keys.
        $counter = CACHE_PREFIX . 'miss:' . intdiv(time(), WINDOW);
        $misses = apcu_inc($counter, 1, $ok, 2 * WINDOW);
        if (!$ok || !is_int($misses)) {
            return [503, 'service_unavailable'];
        }
        if ($misses > MAX_MISSES) {
            return [429, 'rate_limited'];
        }
        // The lease outlives the 7s cURL timeout. Let it expire even on failure.
        if (!apcu_add($key . ':pending', true, 9)) {
            $cached = apcu_fetch($key);
            return validMedia($cached) ? [302, $cached] : [503, 'try_again'];
        }
    }

    $url = $lookup($cid);
    if (!validMedia($url)) {
        return [502, 'source_unavailable'];
    }
    if ($shared) {
        apcu_store($key, $url, CACHE_TTL);
    }
    return [302, $url];
}

function serve(): void
{
    ini_set('display_errors', '0');
    header('Cache-Control: no-store, max-age=0');
    header('Referrer-Policy: no-referrer');
    header('X-Content-Type-Options: nosniff');
    header('Cross-Origin-Resource-Policy: cross-origin');
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    $method = $_SERVER['REQUEST_METHOD'] ?? '';
    try {
        if (!empty($_SERVER['PATH_INFO'])) {
            [$status, $value] = [404, 'not_found'];
        } elseif (!extension_loaded('curl')) {
            [$status, $value] = [503, 'service_unavailable'];
        } else {
            $shared = function_exists('apcu_enabled') && apcu_enabled();
            [$status, $value] = requestTrack($method, $_SERVER['QUERY_STRING'] ?? '', resolveTrack(...), $shared);
        }
    } catch (\Throwable) {
        // Do not disclose local paths, exception text, upstream payloads or temporary URLs.
        error_log('SirenGuesser: resolver unavailable');
        [$status, $value] = [503, 'service_unavailable'];
    }
    if ($status === 302) {
        header('Location: ' . $value, true, 302);
        header('Content-Length: 0');
        return;
    }
    http_response_code($status);
    if ($status === 405) {
        header('Allow: GET, HEAD');
    }
    if ($status === 429 || $status === 503) {
        header('Retry-After: ' . WINDOW);
    }
    header('Content-Type: application/json; charset=utf-8');
    if ($method !== 'HEAD') {
        echo json_encode(['error' => $value]);
    }
}

define('SIREN_GUESSER_RESOLVER', true);
if (PHP_SAPI !== 'cli') {
    serve();
}
