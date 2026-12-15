#!/usr/bin/env python3
"""Assembles the 9 official Pokémon TCG French set captures into public/reference-sets.jpg."""

import os
from PIL import Image, ImageDraw

FOLDER = os.path.join("assets", "reference-captures")
OUT_PATH = os.path.join("public", "reference-sets.jpg")

COLUMNS = [
    ["01-wizards.png", "04-nb-appel.png", "07-epee-bouclier.png"],
    ["02-ex.png", "05-xy.png", "08-ecarlate-violet.png"],
    ["03-dp-platine-hgss.png", "06-soleil-lune.png", "09-mega-evolution.png"],
]

GAP = 16
PAD = 16
MAX_WIDTH = 1400
JPEG_QUALITY = 80


def main() -> None:
    loaded = [
        [Image.open(os.path.join(FOLDER, filename)).convert("RGB") for filename in col]
        for col in COLUMNS
    ]

    col_widths = [max(im.width for im in col) for col in loaded]
    col_heights = [
        sum(im.height for im in col) + GAP * (len(col) - 1) for col in loaded
    ]

    total_w = PAD * 2 + sum(col_widths) + GAP * (len(COLUMNS) - 1)
    total_h = PAD * 2 + max(col_heights)

    canvas = Image.new("RGB", (total_w, total_h), (245, 246, 248))
    draw = ImageDraw.Draw(canvas)

    x = PAD
    for col_idx, col in enumerate(loaded):
        y = PAD
        for im in col:
            draw.rectangle(
                [x - 1, y - 1, x + im.width, y + im.height],
                outline=(215, 220, 226),
                width=1,
            )
            canvas.paste(im, (x, y))
            y += im.height + GAP
        x += col_widths[col_idx] + GAP

    if canvas.width > MAX_WIDTH:
        ratio = MAX_WIDTH / canvas.width
        canvas = canvas.resize(
            (MAX_WIDTH, int(canvas.height * ratio)), Image.Resampling.LANCZOS
        )

    canvas.save(OUT_PATH, format="JPEG", quality=JPEG_QUALITY, optimize=True)
    size_kb = os.path.getsize(OUT_PATH) / 1024
    print(f"Generated {OUT_PATH}: {canvas.width}x{canvas.height} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
