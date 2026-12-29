"""Optional integration check. Run with a local PHP CLI or an HTTPS endpoint."""
import argparse
import http.client
import os
from pathlib import Path
import re
import socket
import subprocess
import time
from urllib.parse import urlsplit
from urllib.request import getproxies, build_opener, HTTPRedirectHandler, Request

ROOT = Path(__file__).resolve().parents[1]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def check(endpoint, local=False):
    parsed = urlsplit(endpoint)
    if not local and (parsed.scheme != 'https' or not parsed.hostname or parsed.username
                      or parsed.password or parsed.query or parsed.fragment):
        raise ValueError("Provide an HTTPS endpoint without credentials or parameters")
    cases = []
    if local:
        cases += [
            ("GET", "", 400), ("GET", "?cid=1", 400), ("GET", "?cid[]=048713", 400),
            ("GET", "?cid=048713&cid=306858", 400), ("HEAD", "?cid=1", 400),
            ("GET", "?cid=000000", 404), ("POST", "?cid=048713", 405),
            ("GET", "/ids.php", 404),
        ]
    cases += [("GET", "?cid=306858", 302), ("HEAD", "?cid=048713", 302)]
    for method, query, expected in cases:
        host = parsed.hostname
        if parsed.scheme == "https":
            proxy = urlsplit(getproxies().get("https", ""))
            if proxy.hostname:
                conn = http.client.HTTPSConnection(proxy.hostname, proxy.port or 80, timeout=20)
                conn.set_tunnel(host, parsed.port or 443)
            else:
                conn = http.client.HTTPSConnection(host, parsed.port or 443, timeout=20)
        elif host == "127.0.0.1":
            conn = http.client.HTTPConnection(host, parsed.port, timeout=20)
        else:
            raise ValueError("Use HTTPS")
        try:
            path = query if query.startswith("/") else parsed.path + query
            conn.request(method, path)
            response = conn.getresponse()
            print(method, query, response.status, flush=True)
            assert response.status == expected, f"expected {expected}, received {response.status}"
            body = response.read(512)
            if local and path != "/ids.php":
                assert "no-store" in response.getheader("Cache-Control", "")
                assert response.getheader("X-Content-Type-Options") == "nosniff"
            if expected != 302:
                assert response.getheader("Location") is None
                if method == "HEAD" or path == "/ids.php":
                    assert not body
                else:
                    assert re.fullmatch(rb'\{"error":"[a-z_]+"\}', body)
                if expected == 405:
                    assert response.getheader("Allow") == "GET, HEAD"
            if expected == 302:
                assert not body
                media = response.getheader("Location")
                if not media or not re.fullmatch(r'https://res01\.hycdn\.cn/(?:[A-Za-z0-9_-]+/)*siren/audio/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+\.(?:mp3|wav)', media):
                    raise ValueError("Unexpected media destination")
                with build_opener(NoRedirect).open(Request(media, headers={"Range": "bytes=100-100"}), timeout=18) as sound:
                    assert sound.status == 206 and sound.headers["Content-Type"].startswith("audio/")
                    assert sound.headers["Content-Range"].startswith("bytes 100-100/") and len(sound.read(1)) == 1
                    print("  CDN supports audio seek", sound.status, flush=True)
        finally:
            conn.close()


def main():
    args = argparse.ArgumentParser()
    args.add_argument("--php", default="php")
    args.add_argument("--endpoint")
    options = args.parse_args()
    if options.endpoint:
        return check(options.endpoint)
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    address = f"127.0.0.1:{port}"
    cmd = [options.php]
    if (Path(options.php).parent / "ext" / "php_curl.dll").is_file() and options.php != "php":
        cmd += ["-n", "-d", "extension_dir=" + str(Path(options.php).resolve().parent / "ext"), "-d", "extension=curl"]
    env = os.environ.copy()
    if getproxies().get("https"):
        env.setdefault("https_proxy", getproxies()["https"])
    server = subprocess.Popen(cmd + ["-S", address, "-t", str(ROOT / "php")], env=env,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(40):
            try:
                with socket.create_connection(("127.0.0.1", port), .2):
                    break
            except OSError:
                time.sleep(.1)
        check("http://" + address + "/song.php", local=True)
    finally:
        server.terminate()
        server.wait(timeout=5)


if __name__ == "__main__":
    main()
