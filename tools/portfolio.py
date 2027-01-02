#!/usr/bin/env python3
"""Portfolyo aracı.

    python tools/portfolio.py new      Soru sorarak yeni proje oluşturur
    python tools/portfolio.py build    Medyayı dönüştürür, siteyi günceller
    python tools/portfolio.py check    Eksik ve hataları listeler, dosya değiştirmez
    python tools/portfolio.py serve    Siteyi http://127.0.0.1:8000 adresinde açar

Ayrıntılar: README.md
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import re
import shutil
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import media
import pages
from pages import write_text

ROOT = Path(__file__).resolve().parent.parent
PROJECTS = ROOT / "projects"
RESOURCES = ROOT / "resources"
COVER_NAMES = {"cover", "kapak", "thumbnail"}
WORKERS = 3  # x264 zaten çok çekirdek kullanır
SITE_LIMIT_MB = 1000  # GitHub Pages sınırı


def read_json(path: Path, default=None):
    if default is not None and not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as error:
        raise SystemExit(f"HATA  {path.relative_to(ROOT)} satır {error.lineno}: {error.msg}")


def write_json(path: Path, data) -> None:
    write_text(path, json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def natural(name: str):
    return [int(part) if part.isdigit() else part for part in re.split(r"(\d+)", name.lower())]


def categories() -> dict:
    """Alt kategori -> üst grup eşlemesi."""
    return {key: group["id"] for group in read_json(RESOURCES / "categories.json")["groups"]
            for key in group["categories"]}


def template(title: str, category: str) -> dict:
    both = {"tr": "", "en": ""}
    return {
        "draft": True, "order": 100, "category": category,
        "title": {"tr": title, "en": title}, "subtitle": dict(both),
        "client": "", "year": "", "role": dict(both),
        "summary": dict(both), "tools": [], "tech": [], "link": "", "focus": "50% 50%", "captions": {},
    }


def project_dirs() -> list[Path]:
    return sorted(p for p in PROJECTS.iterdir()
                  if p.is_dir() and ((p / "project.json").exists() or (p / "source").is_dir()))


def source_files(folder: Path) -> list[Path]:
    source = folder / "source"
    if not source.is_dir():
        return []
    return sorted((p for p in source.iterdir() if p.is_file() and p.suffix.lower() in media.MEDIA_EXT),
                  key=lambda p: natural(p.name))


def item_files(item: dict) -> set[str]:
    names = {f["file"] for f in item.get("files", [])}
    if item.get("poster"):
        names.add(item["poster"]["file"])
    return names


# --- Medya -----------------------------------------------------------------

def convert(folder: Path, source: Path) -> dict:
    stat = source.stat()
    stem = media.slugify(f"{source.stem}-{source.suffix[1:]}")
    maker = media.make_video if source.suffix.lower() in media.VIDEO_EXT else media.make_image
    item = maker(source, folder / "media", stem)
    return {"src": source.name, "sig": [media.RECIPE, stat.st_size, int(stat.st_mtime)], **item}


def build_media(folders: list[Path], force: bool, prune: bool) -> list[str]:
    errors, jobs, state = [], [], {}
    for folder in folders:
        index = read_json(folder / "media" / "index.json", {"items": []})
        old = {item["src"]: item for item in index["items"]}
        sources = source_files(folder)
        (folder / "media").mkdir(exist_ok=True)
        stems = {}
        for source in sources:
            stem = media.slugify(f"{source.stem}-{source.suffix[1:]}")
            if stem in stems:
                errors.append(f"{folder.name}: {source.name} ve {stems[stem]} aynı ada dönüşüyor, birini yeniden adlandırın")
                continue
            stems[stem] = source.name
            stat = source.stat()
            done = old.get(source.name)
            fresh = (done and done["sig"] == [media.RECIPE, stat.st_size, int(stat.st_mtime)]
                     and all((folder / "media" / f).exists() for f in item_files(done)))
            if force or not fresh:
                jobs.append((folder, source))
        missing = sorted(set(old) - {s.name for s in sources})
        if missing and sources and prune:
            for name in missing:
                for file in item_files(old.pop(name)):
                    (folder / "media" / file).unlink(missing_ok=True)
        elif missing and sources:
            print(f"BİLGİ {folder.name}: kaynağı olmayan medya korunuyor ({', '.join(missing)}). Silmek için: build --prune")
        state[folder] = {"index": index, "old": old, "force": force}

    def work(job):
        folder, source = job
        try:
            return folder, source, convert(folder, source), None
        except (media.MediaError, OSError) as error:
            return folder, source, None, str(error)

    with ThreadPoolExecutor(WORKERS) as pool:
        for number, (folder, source, item, error) in enumerate(pool.map(work, jobs), 1):
            print(f"[{number}/{len(jobs)}] {folder.name}/{source.name}  {'HATA' if error else 'tamam'}", flush=True)
            if error:
                errors.append(f"{folder.name}/{source.name}: {error}")
            else:
                state[folder]["old"][source.name] = item

    def finish(folder):
        current = state[folder]
        items = sorted(current["old"].values(), key=lambda i: natural(i["src"]))
        index = {"items": items, "og": current["index"].get("og")}
        try:
            index["preview"] = build_preview(folder, items, current)
        except media.MediaError as error:
            errors.append(f"{folder.name}: önizleme üretilemedi: {error}")
        write_json(folder / "media" / "index.json", {k: v for k, v in index.items() if v or k == "items"})

    with ThreadPoolExecutor(WORKERS) as pool:
        list(pool.map(finish, folders))
    return errors


def build_preview(folder: Path, items: list[dict], current: dict) -> dict | None:
    """Önizleme varsayılan olarak ilk videodan, video yoksa ilk GIF'ten üretilir."""
    wanted = read_json(folder / "project.json", {}).get("preview", {})
    moving = [i for i in items if i["type"] != "image"]
    pick = next((i for i in moving if i["src"] == wanted.get("file")), None) \
        or next((i for i in moving if i["type"] == "video"), None) or next(iter(moving), None)
    if not pick:
        return None
    signature = [pick["src"], pick["sig"], wanted.get("start")]
    previous = current["index"].get("preview")
    source = folder / "source" / pick["src"]
    # Kaynak yoksa --force da eskisini korur: sıkıştırılmış kopyadan yeniden üretmek kalite kaybettirir.
    if previous and previous.get("sig") == signature and not (current["force"] and source.exists()) \
            and (folder / "media" / previous["file"]).exists():
        return previous
    if not source.exists():
        source = folder / "media" / pick["files"][-1]["file"]
    return {**media.make_preview(source, folder / "media", wanted.get("start")), "sig": signature}


# --- Site verisi -----------------------------------------------------------

def is_cover(item: dict) -> bool:
    return item["type"] == "image" and Path(item["src"]).stem.lower() in COVER_NAMES


def cover_of(items: list[dict]) -> list[dict]:
    cover = next((i for i in items if is_cover(i)), None) or next((i for i in items if i["type"] == "image"), None)
    if cover:
        return cover["files"]
    return [items[0]["poster"]] if items else []


def half_translated(value, path: str = "") -> list[str]:
    """{ tr, en } alanlarından yalnızca biri dolu olanlar."""
    if isinstance(value, dict) and value and set(value) <= {"tr", "en"}:
        return [path] if bool(value.get("tr")) != bool(value.get("en")) else []
    pairs = value.items() if isinstance(value, dict) else enumerate(value, 1) if isinstance(value, list) else ()
    return [hit for key, item in pairs for hit in half_translated(item, f"{path}.{key}" if path else str(key))]


def load_projects() -> tuple[list[dict], list[str], list[str]]:
    groups, published, errors, warnings = categories(), [], [], []
    catalog = read_json(RESOURCES / "tools.json")
    errors += [f"resources/tools.json: {key} için name ve iki dilde about gerekli" for key, tool in catalog.items()
               if not (tool.get("name") and all(tool.get("about", {}).get(lang) for lang in ("tr", "en")))]
    errors += [f"resources/tools.json: eksik logo resources/tools/{tool['icon']}" for tool in catalog.values()
               if tool.get("icon") and not (RESOURCES / "tools" / tool["icon"]).exists()]
    for group in read_json(RESOURCES / "info.json")["toolGroups"]:
        unknown = [key for key in group["tools"] if key not in catalog]
        if unknown:
            raise SystemExit(f"resources/info.json: toolGroups içinde tanımsız program: {', '.join(unknown)}. "
                             "Önce resources/tools.json'a ekleyin.")
    errors += [f"resources/info.json: eksik logo resources/logos/{logo['file']}"
               for logo in read_json(RESOURCES / "info.json")["logos"].values() if logo and not (RESOURCES / "logos" / logo["file"]).exists()]
    for folder in project_dirs():
        name = folder.name
        if not (folder / "project.json").exists():
            errors.append(f"{name}: project.json yok; 'build' komutu taslağını oluşturur")
            continue
        data = read_json(folder / "project.json")
        if data.get("draft"):
            warnings.append(f"{name}: taslak, sitede görünmüyor (hazır olunca \"draft\": false yapın)")
            continue
        problems = []
        if media.slugify(name) != name:
            problems.append("klasör adı küçük harf, rakam ve tire içermeli")
        if data.get("category") not in groups:
            problems.append(f"kategori geçersiz: {data.get('category')!r}. Seçenekler: {', '.join(groups)}")
        if not all(data.get("title", {}).get(lang) for lang in ("tr", "en")):
            problems.append("title için tr ve en gerekli")
        items = read_json(folder / "media" / "index.json", {"items": []})
        cover = cover_of(items["items"])
        if not cover:
            problems.append("medya yok; source klasörüne dosya ekleyip build çalıştırın")
        if data.get("link") and not data["link"].startswith("https://"):
            problems.append("link https:// ile başlamalı")
        focus = data.get("focus") or "50% 50%"
        if not re.fullmatch(r"\d{1,3}% \d{1,3}%", focus):
            problems.append('focus "yatay% dikey%" olmalı, örneğin "50% 20%"')
        if not isinstance(data.get("order", 100), (int, float)):
            problems.append("order tırnaksız bir sayı olmalı")
        unknown = [str(key) for key in data.get("tools", []) if not isinstance(key, str) or key not in catalog]
        if unknown:
            problems.append(f"tools içinde tanımsız program: {', '.join(unknown)}. Önce resources/tools.json'a ekleyin; "
                            f"tanımlı olanlar: {', '.join(catalog)}")
        if problems:
            errors += [f"{name}: {p}" for p in problems]
            continue
        for field in ("subtitle", "summary"):
            if not all(data.get(field, {}).get(lang) for lang in ("tr", "en")):
                warnings.append(f"{name}: {field} metni eksik")
        warnings += [f"{name}: {path} yalnızca bir dilde dolu" for path in half_translated(data)
                     if path not in ("title", "subtitle", "summary")]
        published.append({
            "slug": name, "category": data["category"], "group": groups[data["category"]],
            "order": data.get("order", 100),
            "title": data["title"], "subtitle": data.get("subtitle", {}), "client": data.get("client", ""),
            "year": data.get("year", ""), "tools": [catalog[key]["name"] for key in data.get("tools", [])] + data.get("tech", []),
            "cover": cover, "focus": focus, "preview": items.get("preview", {}).get("file"),
            "_data": data,
        })
    published.sort(key=lambda p: (p["order"], p["slug"]))
    return published, errors, warnings


def make_share_images(projects: list[dict]) -> list[str]:
    """Bağlantı paylaşımlarında görünen media/og.jpg; WebP'yi her uygulama göstermiyor."""
    errors = []
    for project in projects:
        folder = PROJECTS / project["slug"] / "media"
        index = read_json(folder / "index.json")
        cover = next((f for f in project["cover"] if f["w"] >= 1200), project["cover"][-1])
        stat = [media.RECIPE, cover["file"], cover["w"], cover["h"], project["focus"],
                next((i["sig"] for i in index["items"] if cover["file"] in item_files(i)), None)]
        if index.get("og") == stat and (folder / "og.jpg").exists():
            continue
        try:
            media.make_share(folder / cover["file"], folder / "og.jpg", project["focus"])
        except media.MediaError as error:
            errors.append(f"{project['slug']}: paylaşım görseli üretilemedi: {error}")
            continue
        write_json(folder / "index.json", {**index, "og": stat})
    return errors


def write_site(projects: list[dict]) -> None:
    write_json(RESOURCES / "projects.json",
               {"projects": [{k: v for k, v in p.items() if not k.startswith("_")} for p in projects]})
    site = pages.Site(ROOT, projects, read_json(RESOURCES / "info.json"), read_json(RESOURCES / "categories.json")["groups"],
                      read_json(RESOURCES / "tools.json"))
    site.build()
    site.remove_stale()
    site.write_sitemap()
    site.write_llms()


def report(errors: list[str], warnings: list[str], count: int) -> int:
    for line in warnings:
        print("UYARI", line)
    for line in errors:
        print("HATA ", line)
    size = sum(f.stat().st_size for p in PROJECTS.glob("*/media") for f in p.iterdir()) / 1048576
    print(f"\n{count} proje yayında, site medyası {size:.0f} MB / {SITE_LIMIT_MB} MB")
    if size > SITE_LIMIT_MB * 0.8:
        print("UYARI GitHub Pages sınırına yaklaşıldı; uzun videoları YouTube bağlantısına taşıyın.")
    return 1 if errors else 0


# --- Komutlar --------------------------------------------------------------

def cmd_new(_args) -> int:
    title = input("Proje adı: ").strip()
    if not title:
        raise SystemExit("Proje adı boş olamaz.")
    slug = media.slugify(title)
    folder = PROJECTS / slug
    if folder.exists():
        raise SystemExit(f"projects/{slug} zaten var.")
    options = list(categories())
    for number, key in enumerate(options, 1):
        print(f"  {number}. {key}")
    choice = input("Kategori numarası: ").strip()
    if not choice.isdigit() or not 1 <= int(choice) <= len(options):
        raise SystemExit("Geçersiz kategori numarası.")
    (folder / "source").mkdir(parents=True)
    write_json(folder / "project.json", template(title, options[int(choice) - 1]))
    print(f"\nOluşturuldu: projects/{slug}\n"
          f"1. Ham dosyaları projects/{slug}/source içine koyun (kapak için: cover.png)\n"
          f"2. projects/{slug}/project.json metinlerini doldurun, \"draft\": false yapın\n"
          f"3. python tools/portfolio.py build")
    return 0


def cmd_build(args) -> int:
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            raise SystemExit(f"{tool} bulunamadı. Kurulum: winget install Gyan.FFmpeg")
    folders = project_dirs()
    if args.project:
        folders = [f for f in folders if f.name == args.project]
        if not folders:
            raise SystemExit(f"Proje bulunamadı: {args.project}")
    for folder in folders:
        if not (folder / "project.json").exists():
            title = folder.name.replace("-", " ").replace("_", " ").title()
            write_json(folder / "project.json", template(title, next(iter(categories()))))
            print(f"BİLGİ {folder.name}: project.json taslağı oluşturuldu")
    media_errors = build_media(folders, args.force, args.prune)
    projects, errors, warnings = load_projects()
    media_errors += make_share_images(projects)
    write_site(projects)
    return report(media_errors + errors, warnings, len(projects))


def cmd_check(_args) -> int:
    projects, errors, warnings = load_projects()
    for project in projects:
        folder = PROJECTS / project["slug"]
        index = read_json(folder / "media" / "index.json")
        for item in index["items"]:
            errors += [f"{folder.name}: eksik dosya media/{f}" for f in sorted(item_files(item))
                       if not (folder / "media" / f).exists()]
        known = {i["src"] for i in index["items"]}
        warnings += [f"{folder.name}: {s.name} henüz dönüştürülmedi" for s in source_files(folder) if s.name not in known]
        for page in (ROOT / "work", ROOT / "tr" / "work"):
            if not (page / folder.name / "index.html").exists():
                errors.append(f"{folder.name}: proje sayfası yok, build çalıştırın")
        if not (folder / "media" / "og.jpg").exists():
            errors.append(f"{folder.name}: paylaşım görseli yok, build çalıştırın")
    return report(errors, warnings, len(projects))


def cmd_serve(args) -> int:
    class Handler(http.server.SimpleHTTPRequestHandler):
        # Bazı Windows kurulumları .js için text/plain döndürür; modüller o zaman çalışmaz.
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                          ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
                          ".webp": "image/webp", ".mp4": "video/mp4", ".webmanifest": "application/manifest+json"}

        def end_headers(self):  # değişiklikler yenileyince hemen görünsün
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

        def log_message(self, *_args):
            pass

    handler = functools.partial(Handler, directory=str(ROOT))
    with http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"http://127.0.0.1:{args.port}  (durdurmak için Ctrl+C)", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0


def main() -> int:
    if not sys.stdin.isatty():
        sys.stdin.reconfigure(encoding="utf-8")
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("new").set_defaults(run=cmd_new)
    build = commands.add_parser("build")
    build.add_argument("project", nargs="?", help="yalnızca bu projenin medyasını dönüştür")
    build.add_argument("--force", action="store_true", help="her şeyi yeniden dönüştür")
    build.add_argument("--prune", action="store_true", help="kaynağı silinen medyayı siteden kaldır")
    build.set_defaults(run=cmd_build)
    commands.add_parser("check").set_defaults(run=cmd_check)
    serve = commands.add_parser("serve")
    serve.add_argument("--port", type=int, default=8000)
    serve.set_defaults(run=cmd_serve)
    args = parser.parse_args()
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
