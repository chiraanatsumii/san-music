"""
Backend Musik Coklat -> YouTube Music (audio saja).

Endpoint:
  GET /api/health               cek server hidup
  GET /api/search?q=..&limit=20 cari lagu di YouTube Music
  GET /api/charts?region=ID|US  tangga lagu (fallback ke pencarian)
  GET /api/stream/<videoId>     audio saja (tanpa video), mendukung Range/seek

Tidak ada video yang pernah dikirim ke browser: stream yang dipilih selalu
format "bestaudio", dan frontend hanya menampilkan cover + <audio>.
"""
import gzip
import os
import re
import shutil
import time
import threading
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse, parse_qs

import requests
from flask import Flask, Response, jsonify, request, send_from_directory, stream_with_context
from ytmusicapi import YTMusic
import yt_dlp

HERE = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.environ.get("STATIC_DIR", os.path.join(HERE, "..", "html"))
ALLOWED_ORIGINS = os.environ.get("ALLOWED_ORIGINS", "*")  # contoh: https://musikku.com
VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")

app = Flask(__name__, static_folder=None)
ytm = YTMusic()  # tanpa login, cukup untuk search & charts publik


def _ensure_js_runtime():
    """yt-dlp butuh node/deno/bun untuk membuka format audio; pakai node dari paket pip bila ada."""
    if shutil.which("node") or shutil.which("deno") or shutil.which("bun"):
        return
    try:
        import nodejs_wheel
        bindir = os.path.join(os.path.dirname(nodejs_wheel.__file__), "bin")
        if os.path.exists(os.path.join(bindir, "node")):
            os.environ["PATH"] = bindir + os.pathsep + os.environ.get("PATH", "")
    except ImportError:
        pass


_ensure_js_runtime()

# ---------- cache sederhana ----------
_cache, _lock = {}, threading.Lock()


def cache_get(key):
    with _lock:
        hit = _cache.get(key)
        if hit and hit[0] > time.time():
            return hit[1]
        _cache.pop(key, None)
    return None


def cache_set(key, value, ttl):
    with _lock:
        if len(_cache) > 2000:  # jaga memori
            _cache.clear()
        _cache[key] = (time.time() + ttl, value)


# ---------- CORS ----------
@app.after_request
def add_cors(resp):
    origin = request.headers.get("Origin", "")
    if ALLOWED_ORIGINS == "*":
        resp.headers["Access-Control-Allow-Origin"] = "*"
    elif origin and origin in [o.strip() for o in ALLOWED_ORIGINS.split(",")]:
        resp.headers["Access-Control-Allow-Origin"] = origin
        resp.headers["Vary"] = "Origin"
    resp.headers["Access-Control-Allow-Headers"] = "Range, Content-Type"
    resp.headers["Access-Control-Expose-Headers"] = "Content-Range, Accept-Ranges, Content-Length"
    return resp


# ---------- normalisasi data lagu ----------
def big_cover(thumbs, video_id=""):
    """Ambil cover terbesar; cover YouTube Music (googleusercontent) dinaikkan ke 544px persegi."""
    url = ""
    if thumbs:
        best = max(thumbs, key=lambda t: (t.get("width") or 0) * (t.get("height") or 0))
        url = best.get("url", "")
    if not url and video_id:
        return f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
    if "googleusercontent.com" in url or "ggpht.com" in url:
        url = re.sub(r"=w\d+-h\d+.*$", "=w544-h544-l90-rj", url)
    return url


def norm(item):
    vid = item.get("videoId")
    if not vid:
        return None
    artists = item.get("artists") or []
    artist = ", ".join(a.get("name", "") for a in artists if a.get("name")) or item.get("author") or "Unknown"
    dur = item.get("duration_seconds") or 0
    if not dur and item.get("duration"):
        try:
            parts = [int(x) for x in str(item["duration"]).split(":")]
            dur = sum(p * 60 ** i for i, p in enumerate(reversed(parts)))
        except ValueError:
            dur = 0
    return {
        "id": vid,
        "title": item.get("title") or "Tanpa judul",
        "artist": artist,
        "duration": int(dur),
        "cover": big_cover(item.get("thumbnails") or item.get("thumbnail"), vid),
    }


def dedupe(items, limit):
    seen, out = set(), []
    for it in items:
        n = norm(it) if "videoId" in it else it
        if n and n["id"] not in seen:
            seen.add(n["id"])
            out.append(n)
        if len(out) >= limit:
            break
    return out


def with_retry(fn, tries=3, base=0.6):
    """Ulangi panggilan ke YouTube Music bila gagal sementara (jaringan/limit)."""
    last = None
    for i in range(tries):
        try:
            return fn()
        except Exception as e:  # noqa: BLE001
            last = e
            if i < tries - 1:
                time.sleep(base * (2 ** i))
    raise last


def search_songs(q, limit):
    key = f"s:{q.lower()}:{limit}"
    hit = cache_get(key)
    if hit is not None:
        return hit
    res = with_retry(lambda: ytm.search(q, filter="songs", limit=limit))
    if len(res) < 3:  # beberapa kueri lebih cocok sebagai video musik
        res = res + with_retry(lambda: ytm.search(q, filter="videos", limit=limit))
    out = dedupe(res, limit)
    cache_set(key, out, 600)
    return out


CHART_QUERY = {
    "ID": "lagu indonesia terpopuler",
    "US": "top hits global songs",
}


def get_charts(region, limit=25):
    region = region.upper()
    key = f"c:{region}:{limit}"
    hit = cache_get(key)
    if hit is not None:
        return hit
    out = []
    try:
        ch = with_retry(lambda: ytm.get_charts(region), tries=2)
        raw = []
        for section in ("songs", "videos"):
            raw += (ch.get(section) or {}).get("items", []) if isinstance(ch.get(section), dict) else (ch.get(section) or [])
        out = dedupe(raw, limit)
    except Exception:
        out = []
    if len(out) < 8:  # chart kosong/berubah -> fallback pencarian
        out = dedupe(out + search_songs(CHART_QUERY.get(region, "top hits"), limit), limit)
    cache_set(key, out, 3600)
    return out


# ---------- resolusi audio (yt-dlp) ----------
class _YdlLogger:
    """Senyapkan spam log yt-dlp (mis. 'Sign in to confirm you're not a bot'); simpan ringkasannya."""

    def __init__(self):
        self.errors = []

    def debug(self, msg):
        pass

    def warning(self, msg):
        pass

    def error(self, msg):
        if "Sign in to confirm" in msg or "not a bot" in msg:
            if not self.errors:
                self.errors.append(msg)
        else:
            app.logger.error(msg)


def _cookies_from_env():
    """Cookies bisa dari YTDLP_COOKIES (path file), YTDLP_COOKIES_B64, atau YTDLP_COOKIES_CONTENT."""
    path = os.environ.get("YTDLP_COOKIES", "")
    content = os.environ.get("YTDLP_COOKIES_CONTENT", "")
    if not content and os.environ.get("YTDLP_COOKIES_B64"):
        import base64
        import zlib
        try:
            raw = "".join(os.environ["YTDLP_COOKIES_B64"].split())  # buang spasi/baris baru
            raw += "=" * (-len(raw) % 4)  # toleransi padding yang hilang
            data = base64.b64decode(raw)
            try:  # boleh base64 biasa atau base64 dari isi yang dikompres zlib
                data = zlib.decompress(data)
            except zlib.error:
                pass
            content = data.decode("utf-8", "replace")
        except Exception as e:  # noqa: BLE001
            app.logger.error("YTDLP_COOKIES_B64 tidak valid, diabaikan: %s", e)
    if content and "\n" not in content and "\\n" in content:
        content = content.replace("\\n", "\n")  # izinkan isi satu baris dengan \n
    if content:
        import tempfile
        if not content.lstrip().startswith("# Netscape"):
            app.logger.error("Isi cookies bukan format Netscape (cookies.txt); diabaikan.")
            return path
        path = os.path.join(tempfile.gettempdir(), "yt-dlp-cookies.txt")
        with open(path, "w", encoding="utf-8") as f:
            f.write(content)
    return path


COOKIES_FILE = _cookies_from_env()

YDL_OPTS = {
    "format": "bestaudio[ext=m4a]/bestaudio/best",
    "quiet": True,
    "no_warnings": True,
    "noplaylist": True,
    "skip_download": True,
    "socket_timeout": 20,
    # YouTube kini butuh runtime JS untuk membuka link audio; node/deno harus terpasang di server.
    "js_runtimes": {"deno": {}, "node": {}},
    "remote_components": ["ejs:github"],
}
if COOKIES_FILE:  # opsional, bila server kena "Sign in to confirm you're not a bot"
    YDL_OPTS["cookiefile"] = COOKIES_FILE
if os.environ.get("YTDLP_PROXY"):
    YDL_OPTS["proxy"] = os.environ["YTDLP_PROXY"]


# Urutan percobaan: bila satu cara klien YouTube gagal, coba cara lain otomatis.
# Urutan percobaan: bila satu cara gagal, coba cara lain otomatis (klien YouTube / alamat sumber berbeda).
M, W = "https://music.youtube.com/watch?v={}", "https://www.youtube.com/watch?v={}"
ATTEMPTS = [(None, M), (None, W), (["web_music"], M), (["tv"], W), (["android_vr"], W), (["web_safari"], W)]

_pool = ThreadPoolExecutor(max_workers=int(os.environ.get("RESOLVE_WORKERS", 3)))
_inflight = {}  # videoId -> Future (satu lagu hanya diproses sekali walau diminta banyak)
stats = {"resolved": 0, "failed": 0, "warmed": 0, "last_resolve_ms": 0, "last_error": ""}


def _extract(video_id, clients, url_tpl, fmt):
    opts = dict(YDL_OPTS)
    opts["logger"] = _YdlLogger()
    opts["format"] = fmt
    if clients:
        opts["extractor_args"] = {"youtube": {"player_client": clients}}
    with yt_dlp.YoutubeDL(opts) as ydl:
        return ydl.extract_info(url_tpl.format(video_id), download=False)


# Format dicoba berurutan: audio m4a -> audio apa saja -> gabungan terbaik.
FORMATS = [YDL_OPTS["format"], "ba/b", "b"]


def _is_bot_check(err):
    s = str(err).lower()
    return "sign in to confirm" in s or "not a bot" in s


BOT_CHECK_HINT = ("YouTube meminta verifikasi bot. Set YTDLP_COOKIES (file cookies.txt), "
                  "YTDLP_COOKIES_B64, atau YTDLP_PROXY di environment server.")


def _resolve_now(video_id):
    t0, last = time.time(), None
    for clients, tpl in ATTEMPTS:
        for fmt in FORMATS:
            try:
                info = _extract(video_id, clients, tpl, fmt)
                url = info.get("url")
                if not url:
                    raise RuntimeError("Tidak ada format audio")
                if not (urlparse(url).hostname or "").endswith("googlevideo.com"):
                    raise RuntimeError("Host audio tidak dikenal")
                ext = info.get("ext", "m4a")
                data = {
                    "url": url,
                    "headers": {k: v for k, v in (info.get("http_headers") or {}).items()
                                if k.lower() in ("user-agent", "accept", "accept-language")},
                    "mime": "audio/mp4" if ext in ("m4a", "mp4") else ("audio/webm" if ext == "webm" else f"audio/{ext}"),
                }
                try:  # link YouTube kedaluwarsa; hormati parameter expire
                    exp = int(parse_qs(urlparse(url).query).get("expire", [0])[0])
                    ttl = max(60, min(exp - time.time() - 300, 4 * 3600)) if exp else 3600
                except ValueError:
                    ttl = 3600
                cache_set(f"a:{video_id}", data, ttl)
                stats["resolved"] += 1
                stats["last_resolve_ms"] = int((time.time() - t0) * 1000)
                return data
            except Exception as e:  # noqa: BLE001
                last = e
                if _is_bot_check(e):
                    if not COOKIES_FILE:
                        stats["failed"] += 1
                        stats["last_error"] = BOT_CHECK_HINT
                        raise RuntimeError(BOT_CHECK_HINT)
                    break  # klien ini diblokir -> coba klien berikutnya
                if "format is not available" in str(e).lower():
                    continue  # coba format yang lebih longgar pada klien yang sama
                break  # error lain -> coba klien berikutnya
    stats["failed"] += 1
    stats["last_error"] = str(last)[:400] if last else "Gagal memproses audio"
    raise last or RuntimeError("Gagal memproses audio")


def _resolve_job(video_id):
    try:
        return _resolve_now(video_id)
    finally:
        with _lock:
            _inflight.pop(video_id, None)


def _submit(video_id):
    with _lock:
        fut = _inflight.get(video_id)
        if fut is None:
            fut = _pool.submit(_resolve_job, video_id)
            _inflight[video_id] = fut
    return fut


def resolve_audio(video_id):
    hit = cache_get(f"a:{video_id}")
    if hit:
        return hit
    return _submit(video_id).result(timeout=90)


def warm(video_ids):
    """Siapkan link audio di belakang layar agar lagu berikutnya langsung bunyi."""
    started = 0
    for vid in list(dict.fromkeys(video_ids))[:4]:
        if not VIDEO_ID_RE.match(vid) or cache_get(f"a:{vid}"):
            continue
        if len(_inflight) >= 6:  # jangan membanjiri YouTube / mengganggu lagu yang sedang diputar
            break
        _submit(vid)
        started += 1
    stats["warmed"] += started
    return started


# ---------- routes ----------
@app.route("/api/health")
def health():
    entries = 0
    if COOKIES_FILE and os.path.exists(COOKIES_FILE):
        with open(COOKIES_FILE, encoding="utf-8", errors="replace") as f:
            entries = sum(1 for line in f if line.strip() and not line.startswith("#"))
    return jsonify(ok=True, yt_dlp=yt_dlp.version.__version__, inflight=len(_inflight),
                   cookies=bool(COOKIES_FILE), cookies_entries=entries,
                   js_runtime=(shutil.which("node") or shutil.which("deno") or ""),
                   proxy=bool(os.environ.get("YTDLP_PROXY")), **stats)


@app.route("/api/warm")
def api_warm():
    ids = [x for x in (request.args.get("ids") or "").split(",") if x]
    return jsonify(started=warm(ids))


@app.route("/api/search")
def api_search():
    q = (request.args.get("q") or "").strip()
    if not q:
        return jsonify(items=[])
    limit = max(1, min(int(request.args.get("limit", 20) or 20), 40))
    try:
        return jsonify(items=search_songs(q[:120], limit))
    except Exception as e:
        return jsonify(error=str(e), items=[]), 502


@app.route("/api/charts")
def api_charts():
    region = (request.args.get("region") or "ID")[:2]
    try:
        return jsonify(items=get_charts(region))
    except Exception as e:
        return jsonify(error=str(e), items=[]), 502


# ---------- lirik (tersinkron dengan waktu lagu) ----------
LRCLIB = "https://lrclib.net/api"
LRC_TS = re.compile(r"\[(\d+):(\d+(?:[.:]\d+)?)\]")
_NOISE = re.compile(r"\s*[\(\[][^\)\]]*(official|video|audio|lyric|lirik|visualizer|mv|hd|4k|remaster|live)[^\)\]]*[\)\]]", re.I)


def clean_title(t):
    t = _NOISE.sub("", t or "")
    return re.sub(r"\s+", " ", t).strip(" -|")


def parse_lrc(text):
    """Ubah teks LRC ('[mm:ss.xx] kata') menjadi [{t: detik, text}]; baris kosong = bagian instrumental."""
    out = []
    for raw in (text or "").splitlines():
        stamps = LRC_TS.findall(raw)
        if not stamps:
            continue
        body = re.sub(r"\[[^\]]*\]|<\d+:\d+(?:[.:]\d+)?>", "", raw).strip()
        for mm, ss in stamps:
            out.append({"t": round(int(mm) * 60 + float(ss.replace(":", ".")), 2), "text": body})
    out.sort(key=lambda x: x["t"])
    clean = []
    for ln in out:  # gabungkan baris kosong berurutan
        if not ln["text"] and clean and not clean[-1]["text"]:
            continue
        clean.append(ln)
    while clean and not clean[-1]["text"]:  # buang jeda kosong di akhir lagu
        clean.pop()
    return clean


def plain_lines(text):
    return [{"text": x.strip()} for x in (text or "").splitlines()]


def _lrclib_pick(items, duration):
    best = None
    for it in items or []:
        if not (it.get("syncedLyrics") or it.get("plainLyrics")):
            continue
        gap = abs((it.get("duration") or 0) - duration) if duration else 0
        if duration and gap > 6:
            continue
        score = (0 if it.get("syncedLyrics") else 1, gap)
        if best is None or score < best[0]:
            best = (score, it)
    return best[1] if best else None


def lyrics_from_lrclib(title, artist, duration):
    hdr = {"User-Agent": "SanMusic/1.0 (lyrics lookup)"}
    first_artist = re.split(r",|&| feat\.? | ft\.? ", artist or "", flags=re.I)[0].strip()
    hit = None
    for art in dict.fromkeys([artist, first_artist]):
        if not art:
            continue
        params = {"track_name": title, "artist_name": art}
        if duration:
            params["duration"] = int(duration)
        r = requests.get(f"{LRCLIB}/get", params=params, headers=hdr, timeout=8)
        if r.status_code == 200:
            hit = r.json()
            break
    if not hit:
        queries = [{"track_name": title, "artist_name": first_artist},
                   {"q": f"{title} {first_artist}".strip()}]
        for params in queries:
            r = requests.get(f"{LRCLIB}/search", params=params, headers=hdr, timeout=8)
            if r.status_code == 200:
                hit = _lrclib_pick(r.json(), duration)
                if hit:
                    break
    if not hit:
        return None
    if hit.get("instrumental"):
        return {"found": True, "instrumental": True, "synced": False, "lines": [], "source": "lrclib"}
    if hit.get("syncedLyrics"):
        lines = parse_lrc(hit["syncedLyrics"])
        if lines:
            return {"found": True, "synced": True, "lines": lines, "source": "lrclib"}
    if hit.get("plainLyrics"):
        return {"found": True, "synced": False, "lines": plain_lines(hit["plainLyrics"]), "source": "lrclib"}
    return None


def lyrics_from_ytmusic(video_id):
    wp = ytm.get_watch_playlist(video_id)
    browse = wp.get("lyrics")
    if not browse:
        return None
    res = ytm.get_lyrics(browse, timestamps=True)
    if not res:
        return None
    data = res.get("lyrics") if isinstance(res, dict) else getattr(res, "lyrics", None)
    has_ts = res.get("hasTimestamps") if isinstance(res, dict) else getattr(res, "hasTimestamps", False)
    if has_ts and isinstance(data, list):
        lines = []
        for ln in data:
            text = (ln.get("text") if isinstance(ln, dict) else getattr(ln, "text", "")) or ""
            start = (ln.get("start_time") if isinstance(ln, dict) else getattr(ln, "start_time", 0)) or 0
            lines.append({"t": round(start / 1000.0, 2), "text": text.strip()})
        if lines:
            return {"found": True, "synced": True, "lines": lines, "source": "ytmusic"}
    if isinstance(data, str) and data.strip():
        return {"found": True, "synced": False, "lines": plain_lines(data), "source": "ytmusic"}
    return None


def get_lyrics(video_id, title, artist, duration):
    key = f"l:{video_id}:{title.lower()}:{artist.lower()}"
    hit = cache_get(key)
    if hit is not None:
        return hit
    result, failed = None, False
    for fn in (lambda: lyrics_from_lrclib(clean_title(title), artist, duration),
               lambda: lyrics_from_ytmusic(video_id) if VIDEO_ID_RE.match(video_id or "") else None):
        try:
            result = fn()
        except Exception as e:  # noqa: BLE001
            failed = True
            app.logger.warning("lirik gagal: %s", e)
            continue
        if result and result.get("synced"):
            break
        if result:  # lirik biasa: tetap coba sumber lain untuk versi tersinkron
            plain = result
            try:
                alt = lyrics_from_ytmusic(video_id) if result["source"] == "lrclib" and VIDEO_ID_RE.match(video_id or "") else None
            except Exception:  # noqa: BLE001
                alt = None
            if alt and alt.get("synced"):
                result = alt
            else:
                result = plain
            break
    if not result:
        result = {"found": False, "synced": False, "lines": []}
        cache_set(key, result, 60 if failed else 600)
    else:
        cache_set(key, result, 6 * 3600)
    return result


@app.route("/api/lyrics")
def api_lyrics():
    vid = (request.args.get("id") or "").strip()
    title = (request.args.get("title") or "").strip()[:200]
    artist = (request.args.get("artist") or "").strip()[:200]
    try:
        duration = int(float(request.args.get("duration") or 0))
    except ValueError:
        duration = 0
    if not title and not vid:
        return jsonify(found=False, synced=False, lines=[])
    try:
        return jsonify(get_lyrics(vid, title, artist, duration))
    except Exception as e:  # noqa: BLE001
        return jsonify(error=str(e), found=False, synced=False, lines=[]), 502


def open_upstream(info, rng):
    headers = dict(info["headers"])
    headers["Range"] = rng or "bytes=0-"
    proxy = os.environ.get("YTDLP_PROXY")
    proxies = {"http": proxy, "https": proxy} if proxy else None
    last = None
    for i in range(3):  # koneksi putus sesaat -> ulangi
        try:
            return requests.get(info["url"], headers=headers, stream=True,
                                timeout=(10, 30), proxies=proxies)
        except requests.RequestException as e:
            last = e
            time.sleep(0.4 * (i + 1))
    raise last


@app.route("/api/stream/<video_id>")
def api_stream(video_id):
    if not VIDEO_ID_RE.match(video_id):
        return jsonify(error="id tidak valid"), 400
    rng = request.headers.get("Range")
    try:
        info = resolve_audio(video_id)
        up = open_upstream(info, rng)
        if up.status_code in (403, 410):  # link basi -> ambil ulang sekali
            with _lock:
                _cache.pop(f"a:{video_id}", None)
            info = resolve_audio(video_id)
            up = open_upstream(info, rng)
    except Exception as e:
        return jsonify(error=str(e)), 502
    if up.status_code not in (200, 206):
        return jsonify(error=f"sumber audio menolak ({up.status_code})"), 502

    headers = {"Content-Type": info["mime"], "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600"}
    for h in ("Content-Length", "Content-Range"):
        if h in up.headers:
            headers[h] = up.headers[h]

    def body():
        try:
            for chunk in up.iter_content(64 * 1024):
                if chunk:
                    yield chunk
        finally:
            up.close()

    return Response(stream_with_context(body()), status=up.status_code, headers=headers)


# ---------- sajikan website (opsional, satu server untuk semuanya) ----------
def index_file():
    """Halaman utama: index.html, atau music-audius.html, atau file .html pertama di folder html/."""
    for name in ("index.html", "music-audius.html"):
        if os.path.exists(os.path.join(STATIC_DIR, name)):
            return name
    htmls = sorted(f for f in os.listdir(STATIC_DIR) if f.endswith(".html"))
    return htmls[0] if htmls else "index.html"


@app.route("/")
def index():
    return send_from_directory(STATIC_DIR, index_file())


@app.route("/<path:path>")
def static_files(path):
    if path.startswith("api/") or path.endswith((".sql", ".py")):
        return jsonify(error="not found"), 404
    return send_from_directory(STATIC_DIR, path)


@app.after_request
def no_cache_pages(resp):
    """Halaman, CSS, dan JS selalu diambil ulang supaya perubahan langsung terlihat."""
    if request.path == "/" or request.path.endswith((".html", ".css", ".js")):
        resp.headers["Cache-Control"] = "no-cache, must-revalidate"
    return resp


@app.after_request
def gzip_text(resp):
    """Kompres halaman, CSS, JS, dan balasan JSON agar lebih ringan (audio tidak disentuh)."""
    if request.method == "HEAD" or resp.status_code != 200:
        return resp
    if resp.headers.get("Content-Encoding") or request.path.startswith("/api/stream/"):
        return resp
    try:
        if request.accept_encodings["gzip"] <= 0:
            return resp
    except Exception:  # noqa: BLE001
        if "gzip" not in (request.headers.get("Accept-Encoding") or "").lower():
            return resp
    mime = resp.mimetype or ""
    if not (mime.startswith("text/") or mime in ("application/javascript", "application/json", "image/svg+xml")):
        return resp
    try:
        if resp.direct_passthrough:
            resp.direct_passthrough = False
        data = resp.get_data()
    except Exception:  # noqa: BLE001
        return resp
    if len(data) < 512:
        return resp
    packed = gzip.compress(data, compresslevel=6)
    if len(packed) >= len(data):
        return resp
    resp.set_data(packed)
    resp.headers["Content-Encoding"] = "gzip"
    resp.headers["Content-Length"] = str(len(packed))
    vary = resp.headers.get("Vary", "")
    parts = [p.strip() for p in vary.split(",") if p.strip()]
    if "Accept-Encoding" not in parts:
        parts.append("Accept-Encoding")
    resp.headers["Vary"] = ", ".join(parts)
    return resp


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 8080)))
