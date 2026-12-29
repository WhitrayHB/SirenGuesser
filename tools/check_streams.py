"""Check a single byte per playback link, keeping normal TLS and system proxy settings."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from http.client import HTTPSConnection, HTTPException
import json
from pathlib import Path
import ssl
import threading
import time
from urllib.parse import urlsplit
from urllib.request import getproxies, proxy_bypass

CACHE = Path(__file__).resolve().parents[1] / ".cache" / "streams-checked.json"
THREAD = threading.local()
PROXY = urlsplit(getproxies().get("https", ""))
TLS = ssl.create_default_context()


def check_url(url):
    if (not url.startswith(("https://static.prts.wiki/music/music/",
                            "https://torappu.prts.wiki/assets/audio/music/"))
            or not url.endswith((".mp3", ".wav"))):
        raise ValueError("Unexpected playback source")


def probe(url):
    check_url(url)
    parts = urlsplit(url)
    if not hasattr(THREAD, "hosts"):
        THREAD.hosts = {}
    hosts = THREAD.hosts
    host = parts.hostname
    for attempt in range(2):
        time.sleep(.4)
        if host not in hosts:
            if PROXY.hostname and not proxy_bypass(host):
                if PROXY.scheme != "http":
                    raise ValueError("Unsupported proxy protocol")
                conn = HTTPSConnection(PROXY.hostname, PROXY.port or 80, timeout=9, context=TLS)
                conn.set_tunnel(host, 443)
            else:
                conn = HTTPSConnection(host, timeout=9, context=TLS)
            hosts[host] = conn
        conn = hosts[host]
        try:
            conn.request("GET", parts.path, headers={"Range":"bytes=64-64", "User-Agent":"SirenGuesser/1.0 (stream check)"})
            with conn.getresponse() as res:
                if res.status == 429:
                    raise ValueError("Rate limited, stop checking")
                if res.status == 206 and res.headers.get("Content-Type", "").startswith("audio/") and res.headers.get("Content-Range","").startswith("bytes 64-64/"):
                    return 206 if len(res.read(1)) == 1 else 0
                if res.status in (404,410):
                    if res.length is not None and res.length <= 2048:
                        res.read()
                    else:
                        hosts.pop(host).close()
                    return res.status
                hosts.pop(host).close()
                if res.status < 500:
                    return 0
        except (HTTPException, OSError):
            hosts.pop(host).close()
        if not attempt:
            time.sleep(.8)
    return 0


def working_streams(candidates, refresh=False):
    cache = {} if refresh or not CACHE.exists() else json.loads(CACHE.read_text("utf-8"))
    CACHE.parent.mkdir(exist_ok=True)
    results = {}

    def first_live(item):
        row = {}
        for url in item:
            code = cache.get(url) or probe(url)
            row[url] = code
            if code == 206:
                return [url], row
        return [], row

    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = {pool.submit(first_live, options): file for file, options in candidates.items()}
        try:
            for i, task in enumerate(as_completed(futures), 1):
                valid, checked = task.result()
                cache.update(checked)
                if valid:
                    results[futures[task]] = valid
                if i % 25 == 0:
                    print(f"{i}/{len(futures)} checked, {len(results)} playable", flush=True)
                    CACHE.write_text(json.dumps(cache, indent=2), "utf-8")
        finally:
            for task in futures:
                task.cancel()
            CACHE.write_text(json.dumps(cache, indent=2), "utf-8")
    if not results:
        raise ValueError("No valid audio streams found, previous catalogue unchanged")
    return {key:results[key] for key in candidates if key in results}
