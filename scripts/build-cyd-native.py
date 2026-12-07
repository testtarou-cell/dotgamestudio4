"""Build a one-map CYD native preview from a verified Studio dotGP."""
from pathlib import Path
import argparse
import json
import os
import struct
import zlib

HEADER = struct.Struct("<4sIIHHHHBBH")
ACTOR = struct.Struct("<hhhHHBBHI")
WIDTH, HEIGHT, TILE = 480, 320, 16
MASK_BYTES = (WIDTH // TILE) * (HEIGHT // TILE) * 32


def encode_foreground(pixels):
    if not any(pixels[2::3]):
        return b""
    offsets = []
    runs = bytearray()
    for y in range(HEIGHT):
        offsets.append(len(runs))
        for x in range(WIDTH):
            i = (y * WIDTH + x) * 3
            if pixels[i + 2]:
                runs.extend(struct.pack("<H", x))
                runs.extend(pixels[i:i + 3])
    offsets.append(len(runs))
    if len(runs) + 2 * (HEIGHT + 1) > 32768:
        raise ValueError("CYD foreground exceeds the 32 KiB memory budget")
    return struct.pack(f"<{HEIGHT + 1}H", *offsets) + runs


def encode_adventure(project, asset_index, image_index, images, font_path):
    from PIL import Image, ImageDraw, ImageFont

    width, height = 256, 192
    world, rpg = project["world"], project["rpg"]
    game_map = world["maps"][0]["id"]
    font = ImageFont.truetype(str(font_path), 14)
    large = ImageFont.truetype(str(font_path), 22)

    def draw_label(draw, text, x, y, face, color):
        draw.text((x, y), text, font=face, fill=color, stroke_width=0)

    cover = Image.new("RGB", (width, height), "#111c2b")
    cover_id = asset_index.get(world.get("title"))
    if cover_id is not None:
        w, h, _, _, offset, length = struct.unpack_from("<HHHHII", image_index, 4 + cover_id * 16)
        colors = [(c >> 11 << 3, (c >> 5 & 63) << 2, (c & 31) << 3, a)
                  for c, a in struct.iter_unpack("<HB", images[offset:offset + length])]
        art = Image.new("RGBA", (w, h))
        art.putdata(colors)
        art = art.resize((width, height), Image.Resampling.NEAREST)
        cover.paste(art, mask=art.getchannel("A"))
    draw = ImageDraw.Draw(cover)
    draw.rectangle((10, 14, 246, 51), fill="#101e2c", outline="#bca777")
    draw_label(draw, project["name"][:10], 19, 19, large, "#fff2b8")
    draw.rectangle((25, 147, 230, 178), fill="#101e2c", outline="#bca777")
    draw_label(draw, "A / START  はじめる", 62, 153, font, "#fff2b8")
    title = b"".join(struct.pack("<H", (r >> 3) << 11 | (g >> 2) << 5 | (b >> 3))
                     for r, g, b in cover.getdata())

    allowed = [e for e in project.get("events", []) + rpg.get("eventRules", [])
               if (e.get("map") or "main") == game_map and e.get("text")]
    if len(allowed) > 24:
        raise ValueError("Native adventure supports up to 24 text events")
    flags = {flag: 1 << i for i, flag in enumerate(
        sorted({e[key] for e in allowed for key in ("flag", "requires") if e.get(key)})
    )}
    if len(flags) > 32:
        raise ValueError("Native adventure supports up to 32 story flags")
    events = bytearray()
    panels = bytearray()
    for event in allowed:
        text = event["text"]
        lines = [line[i:i + 16] for line in text.splitlines() for i in range(0, len(line), 16)]
        if not lines:
            lines = [""]
        pages = [lines[i:i + 3] for i in range(0, len(lines), 3)]
        if len(panels) // 1920 + len(pages) > 96:
            raise ValueError("Native adventure supports up to 96 dialogue pages")
        enemy = event.get("enemy", -1)
        hp = 0 if enemy < 0 else min(255, max(1, int(rpg["enemies"][enemy].get("hp", 1))))
        events.extend(struct.pack("<BBBBIIBB", event["x"], event["y"], hp,
                                  int(event.get("effect") == "ending"),
                                  flags.get(event.get("requires"), 0), flags.get(event.get("flag"), 0),
                                  len(panels) // 1920, len(pages)))
        for page in pages:
            box = Image.new("1", (240, 64))
            painter = ImageDraw.Draw(box)
            draw_label(painter, event.get("speaker", "")[:16], 8, 1, font, 1)
            for row, line in enumerate(page):
                draw_label(painter, line, 8, 17 + row * 15, font, 1)
            panels.extend(box.tobytes())
    return struct.pack("<BBH", len(allowed), min(255, max(1, int(rpg["actors"][0].get("atk", 1)))), 0) + title + events + panels


def build(source, font_path=None):
    magic, total, count = struct.unpack_from("<4sII", source)
    if magic != b"R3P1" or total != len(source) or not 1 <= count <= 16:
        raise ValueError("Invalid dotGP header")
    parts = {}
    offset = 12 + 16 * count
    for i in range(count):
        tag, start, length, crc = struct.unpack_from("<4sIII", source, 12 + i * 16)
        data = source[start:start + length]
        if tag in parts or start != offset or len(data) != length or zlib.crc32(data) != crc:
            raise ValueError(f"Invalid section {tag!r}")
        parts[tag] = data
        offset += length
    if offset != len(source):
        raise ValueError("Unexpected trailing bytes")

    layer = parts[b"LAYR"]
    size = WIDTH * HEIGHT
    if len(layer) != 8 + size * 5 or struct.unpack_from("<II", layer) != (1, size * 5):
        raise ValueError("Native preview currently requires exactly one 480x320 map")
    foreground = encode_foreground(layer[8 + size * 2:])
    background = layer[8:8 + size * 2]
    maps = parts[b"MAPS"]
    if len(maps) != 8 + 604 + MASK_BYTES or struct.unpack_from("<II", maps) != (1, 604 + MASK_BYTES):
        raise ValueError("Unsupported collision layout")
    mask = maps[8 + 604:]
    map_id, sx, sy, mode = struct.unpack("<4B", parts[b"INIT"])
    if map_id or mode & ~1 or sx >= 30 or sy >= 20:
        raise ValueError("Unsupported starting map or mode")

    records = parts[b"ACTR"]
    maps_count, first, actor_count, omitted = struct.unpack_from("<IIHH", records)
    if maps_count != 1 or first or omitted or not 1 <= actor_count <= 16 or len(records) != 12 + actor_count * 16:
        raise ValueError("Unsupported actor layout")
    blob = bytearray()
    table = []
    leader = None
    aidx, imag = parts[b"AIDX"], parts[b"IMAG"]
    for i in range(actor_count):
        image, frame, x, y, depth, dw, dh, role, reserved = struct.unpack_from(
            "<HHhhhHHBB", records, 12 + i * 16
        )
        w, h, cols, rows, index, length = struct.unpack_from("<HHHHII", aidx, 4 + image * 16)
        if not cols or not rows or w % cols or h % rows or frame >= cols * rows or length != w*h*3 or index+length > len(imag):
            raise ValueError("Invalid sprite")
        fw, fh = w // cols, h // rows
        if not 1 <= dw <= 48 or not 1 <= dh <= 64 or not 1 <= fw <= 64 or not 1 <= fh <= 64:
            raise ValueError("Sprite exceeds CYD limits")
        if role == 0:
            if leader is not None:
                raise ValueError("Multiple protagonists")
            leader = i
        animate = role == 0 and rows == 4 and cols in (3, 4)
        frames = range(cols*rows) if animate else (frame,)
        table.append(ACTOR.pack(x, y, depth, dw, dh, cols if animate else 1,
                                rows if animate else 1, 0, len(blob)))
        for f in frames:
            ox, oy = (f % cols)*fw, (f // cols)*fh
            for dy in range(dh):
                sy1 = oy + ((2*dy + 1)*fh)//(2*dh)
                for dx in range(dw):
                    sx1 = ox + ((2*dx + 1)*fw)//(2*dw)
                    off = index + (sy1*w+sx1)*3
                    blob += imag[off:off+3]
    if leader is None or len(blob) > 100000:
        raise ValueError("Missing protagonist or sprite memory budget exceeded")

    adventure = b""
    if font_path is not None:
        project = json.loads(parts[b"PROJ"])
        asset_index = {a["id"]: i for i, a in enumerate(project["rpg"]["assets"])}
        adventure = encode_adventure(project, asset_index, aidx, imag, font_path)
        adventure += struct.pack("<I", len(adventure))
    payload = mask + b"".join(table) + blob + adventure + foreground + background
    return HEADER.pack(b"S4N2" if adventure else b"S4N1", HEADER.size + len(payload), zlib.crc32(payload),
                       WIDTH, HEIGHT, sx*TILE+8, sy*TILE+14, actor_count, leader,
                       len(foreground)) + payload


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--adventure", action="store_true", help="Include title and RPG events")
    parser.add_argument("--font", type=Path,
                        default=Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts/meiryo.ttc")
    args = parser.parse_args()
    result = build(args.source.read_bytes(), args.font if args.adventure else None)
    args.output.write_bytes(result)
    print(f"{args.output}: {len(result):,} bytes")
