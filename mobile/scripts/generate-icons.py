#!/usr/bin/env python3
"""Genera los íconos de la app SIG UAGRM Rutas (1024x1024)."""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
SIZE = 1024

BACKGROUND = "#0F172A"
PIN = "#38BDF8"


def draw_pin(draw: ImageDraw.ImageDraw, cx: float, cy: float, width: float, height: float, hole) -> None:
    """Dibuja un pin de mapa centrado en (cx, cy)."""
    radius = width / 2
    head_cy = cy - height * 0.16

    draw.ellipse(
        [cx - radius, head_cy - radius, cx + radius, head_cy + radius],
        fill=PIN,
    )

    tip_y = cy + height * 0.5
    shoulder_y = head_cy + radius * 0.55
    draw.polygon(
        [
            (cx - radius * 0.82, shoulder_y),
            (cx + radius * 0.82, shoulder_y),
            (cx, tip_y),
        ],
        fill=PIN,
    )

    hole_radius = radius * 0.38
    draw.ellipse(
        [
            cx - hole_radius,
            head_cy - hole_radius,
            cx + hole_radius,
            head_cy + hole_radius,
        ],
        fill=hole,
    )


def main() -> None:
    ASSETS.mkdir(parents=True, exist_ok=True)

    # Ícono principal (fondo oscuro, pin celeste).
    icon = Image.new("RGB", (SIZE, SIZE), BACKGROUND)
    draw_pin(ImageDraw.Draw(icon), SIZE / 2, SIZE * 0.5, 470, 620, BACKGROUND)
    icon.save(ASSETS / "icon.png")

    # Foreground del adaptive icon: transparente y dentro de la zona segura.
    adaptive = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw_pin(ImageDraw.Draw(adaptive), SIZE / 2, SIZE * 0.5, 360, 480, (0, 0, 0, 0))
    adaptive.save(ASSETS / "adaptive-icon.png")

    for name in ("icon.png", "adaptive-icon.png"):
        path = ASSETS / name
        print(f"{path} -> {path.stat().st_size} bytes")


if __name__ == "__main__":
    main()
