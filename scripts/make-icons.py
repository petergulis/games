#!/usr/bin/env python3
"""Vyrobí jednoduché PNG ikony Pop-it bez ďalších knižníc."""
import struct
import zlib
from pathlib import Path

def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

def write_png(path: Path, size: int) -> None:
    rows = []
    cx = cy = size / 2
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            dx = (x + 0.5 - cx) / size
            dy = (y + 0.5 - cy) / size
            r = (dx * dx + dy * dy) ** 0.5
            # krémové pozadie, mätový kruh, koralová bodka
            if r < 0.46:
                pr, pg, pb = 191, 227, 212
            else:
                pr, pg, pb = 255, 246, 232
            # koralová gulička
            if (dx + 0.02) ** 2 + (dy + 0.04) ** 2 < 0.12 ** 2:
                pr, pg, pb = 244, 162, 154
            # biely lesk
            if (dx + 0.06) ** 2 + (dy + 0.1) ** 2 < 0.035 ** 2:
                pr, pg, pb = 255, 255, 255
            row.extend((pr, pg, pb, 255))
        rows.append(bytes(row))
    raw = b"".join(rows)
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)

def main() -> None:
    roots = [
        Path("/workspace/apps/portal/public/icons"),
        Path("/workspace/apps/pop-it/public/icons"),
    ]
    for root in roots:
        root.mkdir(parents=True, exist_ok=True)
        write_png(root / "icon-192.png", 192)
        write_png(root / "icon-512.png", 512)
        write_png(root / "apple-touch-icon.png", 180)

if __name__ == "__main__":
    main()
