"""Rebuild the Fluent Reader app icon from a design SVG.

One command turns an Illustrator export into everything the app needs:

    python tools/icon-sync/sync-icon.py --target orange --install

Steps per run
  1. Edge headless renders the SVG on a transparent canvas (letterboxed, then
     cropped back to the artwork bounds, so any viewBox / any grid works).
  2. The artwork is fitted into a 256px tile using the margin the shipped
     icons already use, written as dist/icons/app-icon*.png.
  3. The same tile is packed into a multi-size .ico: 16-128px as 32bpp DIB
     frames plus a PNG frame for 256px. Explorer cannot read PNG-only small
     frames and silently falls back to the exe icon, so this matters.
  4. The progress-bar accent colour in local-patch/patch/patch.css is refreshed
     for that target, keeping "bar colour follows the logo" true by default.
  5. With --install the asar is repacked and installed, and the app restarted.

Re-run it whenever the SVG changes; use --watch to let it follow the file.
"""

from __future__ import annotations

import argparse
import io
import json
import re
import shutil
import struct
import subprocess
import sys
import time
from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[2]
CONFIG_PATH = Path(__file__).resolve().with_name("config.json")
BUILD_DIR = REPO / ".pack" / "icon-sync"
APP_DIR = Path(r"C:\Program Files\Fluent Reader")
ASAR = REPO / "node_modules" / ".bin" / "asar.cmd"
INSTALL_SCRIPT = REPO / ".pack" / "install.ps1"

SIZES = [16, 24, 32, 48, 64, 128, 256]
CSS_BEGIN = "/* logo-accent:{key} begin */"
CSS_END = "/* logo-accent:{key} end */"


def log(message: str) -> None:
    print(message, flush=True)


def load_config() -> dict:
    return json.loads(CONFIG_PATH.read_text(encoding="utf-8"))


def render_svg(svg: Path, canvas: int, edge: str) -> Image.Image:
    BUILD_DIR.mkdir(parents=True, exist_ok=True)
    staged = BUILD_DIR / "art.svg"
    shutil.copyfile(svg, staged)
    (BUILD_DIR / "wrap.html").write_text(
        "<!doctype html><meta charset=utf-8>"
        "<style>html,body{margin:0;padding:0;background:transparent}"
        "img{display:block;width:100vw;height:100vh;object-fit:contain}</style>"
        '<img src="art.svg">',
        encoding="utf-8",
    )
    shot = BUILD_DIR / "shot.png"
    if shot.exists():
        shot.unlink()
    args = [
        edge,
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--force-device-scale-factor=1",
        "--default-background-color=00000000",
        f"--screenshot={shot}",
        f"--window-size={canvas},{canvas}",
        (BUILD_DIR / "wrap.html").as_uri(),
    ]
    subprocess.run(args, check=True, capture_output=True)
    if not shot.exists():
        raise SystemExit("Edge produced no screenshot")
    art = Image.open(shot).convert("RGBA")
    box = art.getbbox()
    if not box:
        raise SystemExit("rendered SVG is empty (all transparent)")
    return art.crop(box)


def fit_art(art: Image.Image, size: int, margin: float) -> Image.Image:
    inner = max(1, round(size * (1 - 2 * margin)))
    scale = min(inner / art.width, inner / art.height)
    target = (max(1, round(art.width * scale)), max(1, round(art.height * scale)))
    scaled = art.resize(target, Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(scaled, ((size - target[0]) // 2, (size - target[1]) // 2), scaled)
    return canvas


def bmp_frame(img: Image.Image) -> bytes:
    width, height = img.size
    pixels = img.load()
    header = struct.pack("<IiiHHIIiiII", 40, width, height * 2, 1, 32, 0, width * height * 4, 0, 0, 0, 0)
    xor = bytearray()
    for y in range(height - 1, -1, -1):
        for x in range(width):
            r, g, b, a = pixels[x, y]
            xor += bytes((b, g, r, a))
    mask_stride = ((width + 31) // 32) * 4
    mask = bytearray()
    for y in range(height - 1, -1, -1):
        row = bytearray(mask_stride)
        for x in range(width):
            if pixels[x, y][3] == 0:
                row[x // 8] |= 0x80 >> (x % 8)
        mask += row
    return header + bytes(xor) + bytes(mask)


def write_ico(master: Image.Image, dest: Path) -> None:
    frames: list[tuple[int, bytes]] = []
    for size in SIZES:
        tile = master.resize((size, size), Image.LANCZOS)
        if size < 256:
            frames.append((size, bmp_frame(tile)))
        else:
            buf = io.BytesIO()
            tile.save(buf, format="PNG", optimize=True)
            frames.append((size, buf.getvalue()))

    offset = 6 + 16 * len(frames)
    directory = bytearray(struct.pack("<HHH", 0, 1, len(frames)))
    body = bytearray()
    for size, data in frames:
        directory += struct.pack(
            "<BBBBHHII",
            0 if size == 256 else size,
            0 if size == 256 else size,
            0,
            0,
            1,
            32,
            len(data),
            offset,
        )
        body += data
        offset += len(data)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(bytes(directory) + bytes(body))


def svg_palette(svg: Path) -> list[str]:
    text = svg.read_text(encoding="utf-8", errors="ignore")
    seen: list[str] = []
    for match in re.findall(r"#([0-9a-fA-F]{6})\b", text):
        hex_value = "#" + match.lower()
        if hex_value not in seen:
            seen.append(hex_value)
    return seen


def nearest(palette: list[str], colour: str) -> str | None:
    if not palette:
        return None

    def rgb(value: str) -> tuple[int, int, int]:
        value = value.lstrip("#")
        return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]

    base = rgb(colour)
    return min(palette, key=lambda c: sum((a - b) ** 2 for a, b in zip(rgb(c), base)))


def update_accent(key: str, accent: str) -> bool:
    css = REPO / "local-patch" / "patch" / "patch.css"
    text = css.read_text(encoding="utf-8")
    begin = CSS_BEGIN.format(key=key)
    end = CSS_END.format(key=key)
    block = (
        f"{begin}\n"
        f'html[data-fr-icon="{key}"] .fr-media > .fr-progress > i {{\n'
        f"    background: {accent};\n"
        f"}}\n"
        f"{end}"
    )
    if begin in text and end in text:
        pattern = re.compile(re.escape(begin) + r".*?" + re.escape(end), re.S)
        new_text = pattern.sub(block, text)
    else:
        new_text = text.rstrip() + "\n\n" + block + "\n"
    if new_text == text:
        return False
    css.write_text(new_text, encoding="utf-8", newline="\n")
    return True


def sync_icons(cfg: dict, target: str, svg_override: str | None, accent_override: str | None) -> dict:
    entry = dict(cfg["targets"][target])
    if svg_override:
        entry["svg"] = svg_override
    svg = Path(entry["svg"])
    if not svg.exists():
        raise SystemExit(f"SVG not found: {svg}")

    accent = accent_override or entry.get("accent")
    palette = svg_palette(svg)
    if accent_override:
        cfg["targets"][target]["accent"] = accent_override
        CONFIG_PATH.write_text(json.dumps(cfg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    if accent and palette and accent not in palette:
        suggestion = nearest(palette, accent)
        log(f"  ! accent {accent} is not in the SVG palette {palette} (nearest {suggestion})")

    art = render_svg(svg, int(cfg.get("canvas", 1200)), cfg.get("edge", ""))
    margin = float(cfg.get("margin", 14 / 256))
    tile = fit_art(art, 256, margin)
    png = REPO / entry["png"]
    png.parent.mkdir(parents=True, exist_ok=True)
    tile.save(png, optimize=True)
    ico = REPO / entry["ico"]
    write_ico(tile, ico)

    design_dir = Path(entry["designDir"])
    prefix = entry.get("designPrefix")
    if prefix and design_dir.exists():
        art.resize((1024, 1024), Image.LANCZOS).save(design_dir / f"{prefix}-1024.png", optimize=True)
        art.resize((256, 256), Image.LANCZOS).save(design_dir / f"{prefix}-256.png", optimize=True)

    changed_css = update_accent(entry["cssKey"], accent) if accent else False

    # quick eyeball strip: light and dark side by side
    preview = Image.new("RGB", (560, 300), (246, 246, 248))
    for idx, bg in enumerate(((246, 246, 248), (24, 24, 26))):
        panel = Image.new("RGBA", (280, 300), bg + (255,))
        panel.paste(tile, (12, 22), tile)
        preview.paste(panel.convert("RGB"), (idx * 280, 0))
    BUILD_DIR.mkdir(parents=True, exist_ok=True)
    (BUILD_DIR / "preview.png").parent.mkdir(parents=True, exist_ok=True)
    preview.save(BUILD_DIR / "preview.png")

    return {
        "target": target,
        "svg": str(svg),
        "png": str(png),
        "pngBytes": png.stat().st_size,
        "ico": str(ico),
        "icoBytes": ico.stat().st_size,
        "accent": accent,
        "accentCssUpdated": changed_css,
        "palette": palette,
        "preview": str(BUILD_DIR / "preview.png"),
    }


def bump_version() -> str:
    pattern = re.compile(r'("version"\s*:\s*")(\d+\.\d+\.\d+-wj\.)(\d+)(")')
    versions = []
    for name in ("package.json", ".pack/app/package.json"):
        path = REPO / name
        text = path.read_text(encoding="utf-8")
        match = pattern.search(text)
        if not match:
            raise SystemExit(f"cannot find a wj.N version in {name}")
        number = int(match.group(3)) + 1
        bumped = match.group(1) + match.group(2) + str(number) + match.group(4)
        path.write_text(text[: match.start()] + bumped + text[match.end() :], encoding="utf-8", newline="")
        versions.append(match.group(2) + str(number))
    return versions[0]


def install(restart: bool = True) -> None:
    subprocess.run(
        ["powershell", "-NoProfile", "-Command",
         "Get-Process -Name 'Fluent Reader' -ErrorAction SilentlyContinue | Stop-Process -Force"],
        check=False, capture_output=True,
    )
    time.sleep(2)
    icons = REPO / "dist" / "icons"
    target_dir = REPO / ".pack" / "app" / "dist" / "icons"
    target_dir.mkdir(parents=True, exist_ok=True)
    for name in ("app-icon.png", "app-icon.ico", "app-icon-orange.png", "app-icon-orange.ico"):
        source = icons / name
        if source.exists():
            shutil.copyfile(source, target_dir / name)
    subprocess.run(
        [str(ASAR), "pack", str(REPO / ".pack" / "app"), str(REPO / ".pack" / "app.asar"), "--unpack", "*.node"],
        check=True, capture_output=True,
    )
    subprocess.run(
        ["powershell", "-NoProfile", "-Command",
         "Start-Process powershell -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File','"
         + str(INSTALL_SCRIPT) + "' -Verb RunAs -Wait"],
        check=True, capture_output=True,
    )
    log(subprocess.run(
        ["powershell", "-NoProfile", "-Command", f"Get-Content '{REPO / '.pack' / 'install.log'}' -Tail 4"],
        capture_output=True, text=True,
    ).stdout.strip())
    if restart:
        subprocess.run(
            ["powershell", "-NoProfile", "-Command",
             f"Start-Process '{APP_DIR / 'Fluent Reader.exe'}'"],
            check=False, capture_output=True,
        )
        time.sleep(6)


def main() -> None:
    parser = argparse.ArgumentParser(description="Rebuild Fluent Reader icons from a design SVG.")
    parser.add_argument("--target", default="orange", choices=["orange", "blue"])
    parser.add_argument("--svg", help="override the SVG path from config.json")
    parser.add_argument("--accent", help="progress-bar colour, e.g. #ff6f00 (persisted to config.json)")
    parser.add_argument("--install", action="store_true", help="repack app.asar and install (needs UAC)")
    parser.add_argument("--bump", action="store_true", help="also bump the wj.N patch version")
    parser.add_argument("--watch", action="store_true", help="rerun whenever the SVG changes")
    args = parser.parse_args()

    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    def run_once() -> None:
        cfg = load_config()
        result = sync_icons(cfg, args.target, args.svg, args.accent)
        log(f"[{result['target']}] png {result['pngBytes']}B  ico {result['icoBytes']}B  accent {result['accent']}")
        log(f"  palette in svg: {' '.join(result['palette']) or '(none)'}")
        if result["accentCssUpdated"]:
            log("  patch.css accent refreshed")
        log(f"  preview: {result['preview']}")
        if args.bump:
            log(f"  version -> {bump_version()}")
        if args.install:
            install()
            log("  installed and restarted")

    run_once()
    if not args.watch:
        return

    cfg = load_config()
    watched = Path((args.svg or cfg["targets"][args.target]["svg"]))
    stamp = watched.stat().st_mtime
    log(f"watching {watched.name} — Ctrl+C to stop")
    while True:
        time.sleep(1.5)
        try:
            current = watched.stat().st_mtime
        except FileNotFoundError:
            continue
        if current != stamp:
            stamp = current
            log(f"change detected at {time.strftime('%H:%M:%S')}")
            time.sleep(0.6)  # let the editor finish writing
            run_once()
            s = watched.stat().st_mtime
            stamp = s


if __name__ == "__main__":
    main()
