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


def encode_adventure(project, asset_index, image_index, images, font_path, browser_ui=False):
    from PIL import Image, ImageDraw, ImageFont

    width, height = 256, 192
    world, rpg = project["world"], project["rpg"]
    game_map = world["maps"][0]["id"]
    font = ImageFont.truetype(str(font_path), 14)
    body = ImageFont.truetype(str(font_path), 13)
    large = ImageFont.truetype(str(font_path), 21)

    def draw_label(draw, text, x, y, face, color):
        draw.text((x, y), text, font=face, fill=color, stroke_width=0)

    def artwork(name, size, frame=None, transparent=False):
        offset_index = asset_index.get(name)
        canvas = Image.new("RGBA" if transparent else "RGB", size, (0, 0, 0, 0) if transparent else "#111c2b")
        if offset_index is None:
            return canvas
        w, h, cols, rows, offset, length = struct.unpack_from("<HHHHII", image_index, 4 + offset_index * 16)
        colors = [(c >> 11 << 3, (c >> 5 & 63) << 2, (c & 31) << 3, a)
                  for c, a in struct.iter_unpack("<HB", images[offset:offset + length])]
        art = Image.new("RGBA", (w, h))
        art.putdata(colors)
        if frame is not None:
            fw, fh = w // cols, h // rows
            x, y = frame % cols * fw, frame // cols * fh
            art = art.crop((x, y, x + fw, y + fh))
        art = art.resize(size, Image.Resampling.NEAREST)
        if transparent:
            return art
        canvas.paste(art, mask=art.getchannel("A"))
        return canvas

    def rgb565(image):
        return b"".join(struct.pack("<H", (r >> 3) << 11 | (g >> 2) << 5 | (b >> 3))
                        for r, g, b in image.getdata())

    def window(draw, box):
        draw.rectangle(box, fill="#14213f", outline="#e7bf78", width=2)
        x0, y0, x1, y1 = box
        draw.rectangle((x0+2,y0+2,x1-2,y1-2), outline="#846644")
        for x in (x0+1,x1-1):
            for y in (y0+1,y1-1):
                draw.rectangle((x-1,y-1,x+1,y+1),fill="#ffe5a7")

    presentation = b""
    if browser_ui:
        cover = artwork(world.get("title"), (width, height))
        draw = ImageDraw.Draw(cover)
        window(draw, (16, 9, 239, 61))
        title_text = project["name"] or "RPG"
        fitted = next((f for n in range(25,11,-1)
                       if (f := ImageFont.truetype(str(font_path), n)).getlength(title_text) <= 214), body)
        draw.text((128, 27), title_text, font=fitted, fill="#ffe4a2", anchor="mm")
        draw.text((128, 48), world.get("titleSubtitle", ""), font=body, fill="#e8c98d", anchor="mm")
        window(draw, (71, 125, 184, 184))
        for i, label in enumerate(("はじめから","つづきから","せってい")):
            draw.text((128, 135+i*18), label, font=font, fill="#f4ecd4", anchor="mm")
        title = rgb565(cover)

        enemies = rpg.get("enemies", [])
        if len(enemies) != 1:
            raise ValueError("Browser-style CYD battle requires exactly one enemy in the database")
        enemy = enemies[0]
        enemy_asset = enemy.get("asset")
        if enemy_asset not in asset_index:
            raise ValueError("Browser-style CYD battle requires enemy artwork")
        entry = asset_index[enemy_asset]
        _, _, cols, rows, _, _ = struct.unpack_from("<HHHHII", image_index, 4 + entry * 16)
        battle = artwork(world["maps"][0].get("battle") or world.get("battle"), (width, height))
        draw = ImageDraw.Draw(battle)
        window(draw, (3,4,252,28))
        window(draw, (3,125,79,188))
        window(draw, (82,125,252,188))
        draw_label(draw, enemy["name"] + " が現れた！", 10, 6, body, "#fdf0cf")
        command_font = ImageFont.truetype(str(font_path), 11)
        for i, label in enumerate(("たたかう","まほう","どうぐ","ぼうぎょ","にげる")):
            draw.text((16,134+i*11), label, font=command_font, fill="#f4ecd4", anchor="lm")
        actor = rpg["actors"][0]
        draw_label(draw, actor["name"], 89, 129, body, "#f4ecd4")
        draw_label(draw, "HP", 126, 129, body, "#f4ecd4")
        draw_label(draw, "MP", 192, 129, body, "#f4ecd4")
        hero = artwork(actor.get("asset"), (24,32), frame=4, transparent=True)
        battle.paste(hero, (12,82), hero)
        frames = []
        for i in range(3):
            patch = battle.crop((143,45,203,112))
            border = ImageDraw.Draw(patch)
            border.rectangle((0,0,59,66), outline="#b5aa83", width=1)
            art = artwork(enemy_asset, (56,63), frame=i%(cols*rows), transparent=True)
            patch.paste(art, (2,2), art)
            frames.append(rgb565(patch))
        presentation = rgb565(battle) + b"".join(frames)
    else:
        cover = artwork(world.get("title"), (width, height))
        shaded = Image.new("RGBA", cover.size)
        shade = ImageDraw.Draw(shaded)
        for y in range(height):
            opacity = max(0, 160 - y * 4, 155 - (height - y) * 6)
            shade.line((0, y, width, y), fill=(9, 16, 30, opacity))
        cover.paste(shaded, mask=shaded.getchannel("A"))
        draw = ImageDraw.Draw(cover)
        title_text = project["name"] or "RPG"
        fitted = large
        for size in range(21, 11, -1):
            fitted = ImageFont.truetype(str(font_path), size)
            if draw.textlength(title_text, font=fitted) <= 238:
                break
        while draw.textlength(title_text, font=fitted) > 238:
            title_text = title_text[:-1]
        left = round((width - draw.textlength(title_text, font=fitted)) / 2)
        draw.text((left, 19), title_text, font=fitted, fill="#fff2d0",
                  stroke_width=1, stroke_fill="#14202b")
        draw.line((44, 49, 211, 49), fill="#bca777")
        for x in (39, 216):
            draw.polygon(((x, 46), (x + 3, 49), (x, 52), (x - 3, 49)), fill="#ebc989")
        subtitle = world.get("titleSubtitle", "")
        if subtitle and font.getlength(subtitle) < 220:
            draw.text((128, 55), subtitle, font=font, fill="#f2d69b", anchor="mt",
                      stroke_width=1, stroke_fill="#122038")
        draw.rounded_rectangle((51, 151, 205, 179), radius=7, fill="#142133", outline="#c6a978")
        draw_label(draw, "A / START  はじめる", 59, 154, font, "#fff2b8")
        title = rgb565(cover)
    ending = rgb565(artwork(world.get("ending"), (width, height)))
    credit_lines = world.get("endingCredits") or [project["name"], "ご視聴ありがとうございました。"]
    if len(credit_lines) > 12:
        raise ValueError("Native ending supports up to 12 credit lines")
    roll = Image.new("1", (240, len(credit_lines) * 24))
    credit_draw = ImageDraw.Draw(roll)
    for y, line in enumerate(credit_lines):
        line = str(line)
        while font.getlength(line) > 230:
            line = line[:-1]
        draw_label(credit_draw, line, round((240 - font.getlength(line)) / 2), y * 24, font, 1)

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
    portraits = bytearray()
    for event in allowed:
        text = event["text"]
        actor_id = event.get("speakerActor", -1)
        speaker = rpg["actors"][actor_id] if 0 <= actor_id < len(rpg["actors"]) else {}
        portrait = event.get("portrait") or speaker.get("portrait")
        portrait_ordinal = 255
        if portrait in asset_index:
            portrait_ordinal = len(portraits) // 4608
            portraits.extend(rgb565(artwork(portrait, (48, 48))))
        focus = next((c for c in event.get("commands", []) if c.get("type") == "camera"), None)
        focus_x, focus_y = (focus["x"], focus["y"]) if focus else (255, 255)
        if event.get("trigger") == "touch" and not event.get("flag"):
            raise ValueError("Native automatic events need a completion flag")
        text_width = 171 if portrait_ordinal != 255 else 222
        text_x = 62 if portrait_ordinal != 255 else 8
        lines = []
        for paragraph in text.splitlines():
            current = ""
            for character in paragraph:
                if current and body.getlength(current + character) > text_width:
                    lines.append(current)
                    current = ""
                current += character
            lines.append(current)
        if not lines:
            lines = [""]
        pages = [lines[i:i + 2] for i in range(0, len(lines), 2)]
        if len(panels) // 1920 + len(pages) > 96:
            raise ValueError("Native adventure supports up to 96 dialogue pages")
        enemy = event.get("enemy", -1)
        opponent = {} if enemy < 0 else rpg["enemies"][enemy]
        hp = 0 if enemy < 0 else min(255, max(1, int(opponent.get("hp", 1))))
        enemy_attack = min(127, max(0, int(opponent.get("atk", 0))))
        events.extend(struct.pack("<BBBBIIBBBBBBBB", event["x"], event["y"], hp,
                                  (enemy_attack << 1) | int(event.get("effect") == "ending"),
                                  flags.get(event.get("requires"), 0), flags.get(event.get("flag"), 0),
                                  len(panels) // 1920, len(pages), portrait_ordinal,
                                  int(event.get("trigger") == "touch"), focus_x, focus_y,
                                  min(255, max(0, int(opponent.get("def", 0)))),
                                  min(99, max(0, int(event.get("rewardCount", 0))))
                                  if event.get("rewardItem") == 0 else 0))
        for page_index, page in enumerate(pages):
            box = Image.new("1", (240, 64))
            painter = ImageDraw.Draw(box)
            draw_label(painter, event.get("speaker", "")[:12], text_x, 1, font, 1)
            for row, line in enumerate(page):
                draw_label(painter, line, text_x, 17 + row * 15, body, 1)
            if page_index + 1 < len(pages):
                painter.polygon(((222, 53), (230, 53), (226, 58)), fill=1)
            panels.extend(box.tobytes())
    actor = rpg["actors"][0]
    stats = [min(255, max(minimum, int(actor.get(key, default))))
             for key, default, minimum in (("atk", 1, 1), ("hp", 20, 1), ("def", 0, 0))]
    header = bytes([len(allowed), *stats])
    header += struct.pack("<BBH", len(panels) // 1920, len(portraits) // 4608, roll.height)
    skill = (rpg.get("skills") or [{}])[0]
    item = (rpg.get("items") or [{}])[0]
    battle = (actor.get("mp", 0), skill.get("mp", 3), skill.get("power", 12),
              item.get("heal", 0))
    header += bytes(min(255, max(0, int(value))) for value in battle)
    return header + title + ending + events + panels + portraits + roll.tobytes() + presentation


def build(source, font_path=None, browser_ui=False):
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
        adventure = encode_adventure(project, asset_index, aidx, imag, font_path, browser_ui)
        adventure += struct.pack("<I", len(adventure))
    payload = mask + b"".join(table) + blob + adventure + foreground + background
    return HEADER.pack(b"S4N7" if browser_ui else b"S4N6" if adventure else b"S4N1", HEADER.size + len(payload), zlib.crc32(payload),
                       WIDTH, HEIGHT, sx*TILE+8, sy*TILE+14, actor_count, leader,
                       len(foreground)) + payload


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--adventure", action="store_true", help="Include title and RPG events")
    parser.add_argument("--browser-ui", action="store_true", help="Include CYD browser-style title and battle screens")
    parser.add_argument("--font", type=Path,
                        default=Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts/meiryo.ttc")
    args = parser.parse_args()
    if args.browser_ui and not args.adventure:
        parser.error("--browser-ui requires --adventure")
    result = build(args.source.read_bytes(), args.font if args.adventure else None, args.browser_ui)
    args.output.write_bytes(result)
    print(f"{args.output}: {len(result):,} bytes")
