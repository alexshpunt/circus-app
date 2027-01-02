"""Draw the tent of Circus as a Windows icon: icon.py <edition.js> <icon>. The shapes come from src/circus.js, and the
file in src/ of the edition has the color of the tent and, for the development app, the color of its DEV plate."""

import re
import sys
from pathlib import Path
from PIL import Image, ImageDraw

SIZES = (16, 20, 24, 32, 36, 40, 48, 64, 72, 96, 128, 256)
SMOOTH = 8  # Each size is drawn this many times larger and then reduced.

SRC = Path(__file__).parent.parent / "src"
edition, target = sys.argv[1:]

source = (SRC / "circus.js").read_text(encoding="utf-8")
colors = dict(re.findall(r"exports\.(tent|plate) = '(#\w+)'", (SRC / edition).read_text(encoding="utf-8")))
mark = source[source.index("const mark"):source.index("const logo")]
paths = re.findall(r'<path fill="(#\w+)" d="([^"]+)"', mark)
nose = re.search(r'<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="(#\w+)"', mark)
if len(paths) != 2 or not nose:
    sys.exit("The tent in src/circus.js has a new form. Update windows/icon.py.")
paths[0] = (colors["tent"], paths[0][1])
nose_x, nose_y, nose_radius = (float(value) for value in nose.groups()[:3])
nose_fill = nose[4]


def outline(path):
    """The points of an SVG path with the absolute commands M, L, H, V, Q and Z."""
    points = []
    for command, values in re.findall(r"([A-Z])([^A-Z]*)", path):
        numbers = [float(n) for n in re.findall(r"-?[\d.]+", values)]
        if command == "H":
            points += [(x, points[-1][1]) for x in numbers]
        elif command == "V":
            points += [(points[-1][0], y) for y in numbers]
        elif command in "ML":
            points += zip(numbers[::2], numbers[1::2])
        elif command == "Q":
            for i in range(0, len(numbers), 4):
                (x, y), (a, b, u, v) = points[-1], numbers[i:i + 4]
                for t in (step / 24 for step in range(1, 25)):
                    s = 1 - t
                    points.append((s * s * x + 2 * s * t * a + t * t * u, s * s * y + 2 * s * t * b + t * t * v))
        elif command != "Z":
            sys.exit(f"windows/icon.py cannot draw the path command {command}.")
    return points


def add_plate(image, size, fill):
    """Put a plate with the letters DEV into the lower right corner. Its unit is a whole number of pixels, because the
    letters are only 5 units high and would blur at the sizes of the taskbar."""
    unit = max(1, round(size / 18)) * SMOOTH
    left, top = image.width - 13 * unit, image.height - 7 * unit
    gap = max(1, round(size / 32)) * SMOOTH

    def plate(canvas, grow, color):
        box = (left - grow, top - grow, image.width - 1 + grow, image.height - 1 + grow)
        canvas.rounded_rectangle(box, 1.5 * unit + grow, color)

    # A clear line between the tent and the plate keeps them apart on each background.
    alpha = image.getchannel("A")
    plate(ImageDraw.Draw(alpha), gap, 0)
    image.putalpha(alpha)
    canvas = ImageDraw.Draw(image)
    plate(canvas, 0, fill)

    def shape(color, *points):
        # Pillow paints the last pixel of an edge too.
        xs, ys = [x for x, _ in points], [y for _, y in points]
        canvas.polygon([(left + (1 + x) * unit - (x == max(xs)), top + (1 + y) * unit - (y == max(ys))) for x, y in points], color)

    shape("white", (0, 0), (2, 0), (3, 1), (3, 4), (2, 5), (0, 5))
    shape(fill, (1, 1), (1.7, 1), (2, 1.3), (2, 3.7), (1.7, 4), (1, 4))
    shape("white", (4, 0), (7, 0), (7, 1), (5, 1), (5, 2), (6.7, 2), (6.7, 3), (5, 3), (5, 4), (7, 4), (7, 5), (4, 5))
    shape("white", (8, 0), (9, 0), (9.5, 3.2), (10, 0), (11, 0), (10, 5), (9, 5))


def draw(size):
    side = size * SMOOTH
    image = Image.new("RGBA", (side, side))
    canvas = ImageDraw.Draw(image)
    # The tent is 30 units wide and 28 high, with its center at (16, 15). It fills the width of the icon.
    scale = side / 30
    place = lambda x, y: (side / 2 + (x - 16) * scale, side / 2 + (y - 15) * scale)
    for fill, path in paths:
        canvas.polygon([place(*point) for point in outline(path)], fill)
    if "plate" in colors:
        # It covers the nose, except for a red sliver at some sizes, so the nose stays away.
        add_plate(image, size, colors["plate"])
    else:
        canvas.ellipse((*place(nose_x - nose_radius, nose_y - nose_radius),
                        *place(nose_x + nose_radius, nose_y + nose_radius)), nose_fill)
    return image.resize((size, size), Image.Resampling.BOX)


icons = [draw(size) for size in SIZES]
icons[-1].save(target, format="ICO", append_images=icons[:-1], sizes=[(size, size) for size in SIZES])
