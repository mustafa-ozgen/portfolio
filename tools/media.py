"""Medya dönüştürme: ham görsel/GIF/video -> web için WebP ve H.264 MP4.

Yalnızca ffmpeg ve ffprobe gerekir. Kaynak dosyalara hiçbir zaman dokunulmaz
ve hiçbir dosya kendi çözünürlüğünün üzerine büyütülmez.
"""
from __future__ import annotations

import json
import re
import subprocess
import unicodedata
from pathlib import Path

IMAGE_EXT = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff", ".tga", ".avif"}
VIDEO_EXT = {".mp4", ".mov", ".mkv", ".avi", ".webm", ".m4v", ".wmv", ".mpg", ".mpeg", ".gif"}
MEDIA_EXT = IMAGE_EXT | VIDEO_EXT

# Ayarlar değişirse sürümü artırın: tüm medya yeniden üretilir.
RECIPE = 1
IMAGE_LONG_EDGES = (640, 1280, 1920, 2560, 3840)
IMAGE_QUALITY = 84
# kısa kenar -> (CRF, en yüksek bit hızı kbit/s)
# 1080p üstü bilerek yok: galeride fark görülmüyor, site boyutunu hızla dolduruyor.
VIDEO_TIERS = {720: (21, 5000), 1080: (21, 9000)}
# Döngüler kendiliğinden yüklenir: kısa olan yüksek kalite alır, uzun olan hafif kalır.
LOOP_TIER, LOOP_MB, LOOP_RATES = 1080, 6, (4000, 14000)
# 02-loop.mp4, 03-loop-kure.mov; carboy-loop.mp4 gibi proje adları döngü sayılmaz
LOOP_NAME = re.compile(r"(\d+[-_. ]*)?loop(?![a-z])", re.I)
MAX_VIDEO_MB = 90  # GitHub tek dosyada 100 MB sınırı koyar
PREVIEW_SECONDS = 6


class MediaError(Exception):
    pass


def slugify(text: str) -> str:
    text = text.translate(str.maketrans("ıİğĞşŞçÇöÖüÜ", "iIgGsScCoOuU"))
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "medya"


def run(args: list) -> str:
    result = subprocess.run([str(a) for a in args], capture_output=True, text=True,
                            encoding="utf-8", errors="replace", stdin=subprocess.DEVNULL)
    if result.returncode:
        lines = result.stderr.strip().splitlines()
        raise MediaError(lines[-1] if lines else "ffmpeg hatası")
    return result.stdout


def ffmpeg(source: Path, target: Path, *options, before=()) -> None:
    """Önce geçici dosyaya yazar; yarıda kesilen iş bozuk çıktı bırakmaz."""
    temp = target.with_name("tmp-" + target.name)
    try:
        run(["ffmpeg", "-v", "error", "-nostdin", "-y", *before, "-i", source, *options, temp])
        temp.replace(target)
    finally:
        temp.unlink(missing_ok=True)


def probe(path: Path) -> dict:
    data = json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path]))
    video = next((s for s in data.get("streams", [])
                  if s["codec_type"] == "video" and not s.get("disposition", {}).get("attached_pic")), None)
    if not video or not video.get("width"):
        raise MediaError("okunabilir görüntü bulunamadı (animasyonlu WebP desteklenmez, GIF veya MP4 kullanın)")
    num, _, den = video.get("avg_frame_rate", "0/1").partition("/")
    return {
        "w": video["width"], "h": video["height"],
        "codec": video.get("codec_name"), "pix": video.get("pix_fmt"),
        "transfer": video.get("color_transfer"),
        "fps": float(num) / float(den or 1) if float(den or 1) else 0,
        "duration": float(data["format"].get("duration") or 0),
        "bitrate": int(data["format"].get("bit_rate") or 0),
        "audio": any(s["codec_type"] == "audio" for s in data["streams"]),
    }


def describe(folder: Path, name: str) -> dict:
    info = probe(folder / name)
    return {"file": name, "w": info["w"], "h": info["h"]}


def make_image(source: Path, folder: Path, stem: str) -> dict:
    info = probe(source)
    long_edge = max(info["w"], info["h"])
    top = min(long_edge, IMAGE_LONG_EDGES[-1])
    edges = [e for e in IMAGE_LONG_EDGES if e < top] + [top]
    files = []
    for edge in edges:
        name = f"{stem}-{edge}.webp"
        ffmpeg(source, folder / name, "-map", "0:v:0", "-frames:v", "1",
               "-vf", f"scale='if(gt(iw,ih),{edge},-1)':'if(gt(iw,ih),-1,{edge})':flags=lanczos",
               "-c:v", "libwebp", "-quality", IMAGE_QUALITY, "-compression_level", "5")
        files.append(describe(folder, name))
    return {"type": "image", "files": files}


def make_share(source: Path, target: Path, focus: str) -> None:
    """1200x630 oranında paylaşım görseli; küçük kaynak büyütülmez."""
    x, y = (int(part.rstrip("%")) / 100 for part in focus.split())
    crop = (f"crop='min(iw,ih*1200/630)':'min(ih,iw*630/1200)':'(iw-ow)*{x}':'(ih-oh)*{y}'")
    ffmpeg(source, target, "-frames:v", "1", "-vf", f"{crop},scale='min(1200,iw)':-2:flags=lanczos", "-q:v", "3")


def video_filter(info: dict, short: int) -> str:
    steps = []
    if info["transfer"] in ("smpte2084", "arib-std-b67"):  # HDR -> SDR
        steps += ["zscale=t=linear:npl=100", "format=gbrpf32le", "zscale=p=bt709",
                  "tonemap=hable:desat=0", "zscale=t=bt709:m=bt709:r=tv"]
    if info["fps"] > 60.5:
        steps.append("fps=60")
    even = short - short % 2
    steps.append(f"scale='if(gt(iw,ih),-2,{even})':'if(gt(iw,ih),{even},-2)':flags=lanczos")
    return ",".join(steps + ["setsar=1", "format=yuv420p"])


def make_video(source: Path, folder: Path, stem: str) -> dict:
    info = probe(source)
    is_gif = source.suffix.lower() == ".gif"
    if is_gif and info["duration"] <= 0.15:
        return make_image(source, folder, stem)
    named_loop = not is_gif and bool(LOOP_NAME.match(source.stem))
    is_loop = is_gif or named_loop
    short = min(info["w"], info["h"])
    # Tek sürüm: kaynağın izin verdiği en yüksek kalite (en fazla 1080p).
    tiers = [max((t for t in VIDEO_TIERS if t <= short), default=short)]
    if named_loop:
        tiers = [min(tiers[-1], LOOP_TIER)]
    files = []
    for tier in tiers:
        crf, maxrate = VIDEO_TIERS.get(tier, (20, 5000))
        if named_loop:
            low, high = LOOP_RATES
            maxrate = max(low, min(high, int(LOOP_MB * 8000 / max(info["duration"], 1))))
        if info["duration"]:
            maxrate = min(maxrate, int(MAX_VIDEO_MB * 8000 / info["duration"]) - 200)
        if maxrate < 500:
            raise MediaError("video çok uzun; YouTube bağlantısı kullanın veya kısaltın")
        name = f"{stem}-{tier}.mp4"
        reusable = (info["codec"] == "h264" and info["pix"] == "yuv420p" and tier == short
                    and 0 < info["bitrate"] / 1000 <= maxrate)
        if reusable:
            options = ["-c:v", "copy"]
        else:
            options = ["-vf", video_filter(info, tier), "-c:v", "libx264", "-preset", "slow",
                       "-crf", crf, "-maxrate", f"{maxrate}k", "-bufsize", f"{maxrate * 2}k"]
        options += ["-an"] if is_loop else ["-c:a", "aac", "-b:a", "160k", "-ac", "2"]
        ffmpeg(source, folder / name, "-map", "0:v:0", "-map", "0:a:0?", *options,
               "-map_metadata", "-1", "-movflags", "+faststart")
        files.append(describe(folder, name))
    item = {"type": "loop" if is_loop else "video", "files": files,
            "audio": info["audio"] and not is_loop, "duration": round(info["duration"], 1)}
    item["poster"] = make_poster(source, folder, stem, info)
    return item


def make_poster(source: Path, folder: Path, stem: str, info: dict) -> dict:
    """Siyah açılış karesi yerine, videonun içinden temsil gücü yüksek bir kare seçer."""
    name = f"{stem}-poster.webp"
    size = min(min(info["w"], info["h"]), 1080)
    ffmpeg(source, folder / name, "-map", "0:v:0", "-vf",
           "thumbnail=60," + video_filter(info, size), "-frames:v", "1",
           "-c:v", "libwebp", "-quality", "82",
           before=["-ss", f"{info['duration'] * 0.2:.2f}"])
    return describe(folder, name)


def make_preview(source: Path, folder: Path, start: float | None) -> dict:
    """Kartlarda ve proje duvarında dönen kısa, sessiz video."""
    info = probe(source)
    if start is None:
        start = info["duration"] * 0.2 if info["duration"] > PREVIEW_SECONDS * 1.3 else 0
    name = "preview.mp4"
    ffmpeg(source, folder / name, "-map", "0:v:0", "-an", "-t", PREVIEW_SECONDS,
           "-vf", video_filter({**info, "fps": info["fps"]}, min(720, info["w"], info["h"])),
           "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-maxrate", "2500k", "-bufsize", "5000k",
           "-map_metadata", "-1", "-movflags", "+faststart", before=["-ss", f"{start:.2f}"])
    return describe(folder, name)
