"""Build a one-map CYD native preview from a verified Studio dotGP."""
from pathlib import Path
import argparse
import struct
import zlib

HEADER = struct.Struct("<4sIIHHHHBBH")
ACTOR = struct.Struct("<hhhHHBBHI")
WIDTH, HEIGHT, TILE = 480, 320, 16
MASK_BYTES = (WIDTH // TILE) * (HEIGHT // TILE) * 32


def build(source, actor_height=24):
    if not 24 <= actor_height <= 40:
        raise ValueError("CYD character height must be 24-40 pixels")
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
    if any(layer[8 + size * 2 + 2::3]):
        raise ValueError("Overhead layers are outside the first native preview")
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
        # Scale only walking characters. Keep their foot/ground anchor fixed.
        walking = rows == 4 and cols in (3, 4)
        if walking:
            new_w = max(16, (dw * actor_height + dh // 2) // dh)
            if not 1 <= new_w <= 48:
                raise ValueError("Scaled actor exceeds CYD width")
            x -= (new_w - dw) // 2
            y -= actor_height - dh
            dw, dh = new_w, actor_height
        animate = role == 0 and walking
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

    payload = mask + b"".join(table) + blob + background
    return HEADER.pack(b"S4N1", HEADER.size + len(payload), zlib.crc32(payload),
                       WIDTH, HEIGHT, sx*TILE+8, sy*TILE+14, actor_count, leader,
                       0) + payload


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--actor-height", type=int, default=24)
    args = parser.parse_args()
    result = build(args.source.read_bytes(), args.actor_height)
    args.output.write_bytes(result)
    print(f"{args.output}: {len(result):,} bytes")
