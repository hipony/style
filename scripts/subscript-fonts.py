"""Writes the subscript faces of src/fonts.

The @fontsource subsets of Crimson Pro and JetBrains Mono hold no
subscript glyphs. This script makes one WOFF file per face that the body
text and the code use. Each file holds the glyphs of U+2080 to U+2089
from the upstream font, plus a composite subscript minus (U+208B) and a
composite subscript n (U+2099), which the upstream fonts do not have.

A developer runs the script by hand when a source changes:

    python3 scripts/subscript-fonts.py [--sources DIR]

The script downloads the pinned sources and checks their SHA-256 values.
With --sources, it reads a source from DIR when DIR holds it, and
downloads a missing source into DIR. The build does not run the script.
The script needs fontTools. It writes WOFF 1, so it needs no Brotli
module.
"""

import argparse
import contextlib
import hashlib
import io
import sys
import tempfile
import urllib.request
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import (
    ROUND_XY_TO_GRID,
    UNSCALED_COMPONENT_OFFSET,
    Glyph,
    GlyphComponent,
)

CRIMSON = "https://raw.githubusercontent.com/Fonthausen/CrimsonPro/475ca6a0469ba2bd9c2a3bbf038957099392c04d"
JETBRAINS = "https://raw.githubusercontent.com/JetBrains/JetBrainsMono/v2.304"

# The pinned sources: a file name, its URL, and its SHA-256 value.
SOURCES = {
    "CrimsonPro-Regular.ttf": (
        f"{CRIMSON}/fonts/ttf/CrimsonPro-Regular.ttf",
        "c328c0eff9c9a0947d8e61efa9432ca17843863366580d4a0a16208fa0be5273",
    ),
    "CrimsonPro-Italic.ttf": (
        f"{CRIMSON}/fonts/ttf/CrimsonPro-Italic.ttf",
        "d4ff0049165cb0e7e6eef1a6425f64f0ef6e82dde12408ba425dbc3cf1aa3257",
    ),
    "CrimsonPro-SemiBold.ttf": (
        f"{CRIMSON}/fonts/ttf/CrimsonPro-SemiBold.ttf",
        "05ab1266a6bd35257b3064ffa4672d10747e263adfcd735c93f1592882a122d7",
    ),
    "JetBrainsMono-Regular.ttf": (
        f"{JETBRAINS}/fonts/ttf/JetBrainsMono-Regular.ttf",
        "a0bf60ef0f83c5ed4d7a75d45838548b1f6873372dfac88f71804491898d138f",
    ),
}

# The faces: the output file, the source file, the family name and its
# PostScript form, the advance rule, and the drop in em. A mono face keeps
# the fixed advance of the font for a composite. The upstream Crimson Pro
# subscript digits stand on the baseline, so each Crimson Pro face drops
# all its glyphs by 0.13 em, the drop of the JetBrains Mono subscripts
# (133 of 1000 units). The JetBrains Mono face keeps its upstream place.
CRIMSON_DROP = 0.13
FACES = [
    ("crimson-pro-subscripts-400.woff", "CrimsonPro-Regular.ttf", "Crimson Pro", "CrimsonPro", False, CRIMSON_DROP),
    ("crimson-pro-subscripts-400-italic.woff", "CrimsonPro-Italic.ttf", "Crimson Pro", "CrimsonPro", False, CRIMSON_DROP),
    ("crimson-pro-subscripts-600.woff", "CrimsonPro-SemiBold.ttf", "Crimson Pro", "CrimsonPro", False, CRIMSON_DROP),
    ("jetbrains-mono-subscripts-400.woff", "JetBrainsMono-Regular.ttf", "JetBrains Mono", "JetBrainsMono", True, 0),
]

DIGITS = list(range(0x2080, 0x208A))
MINUS, N = 0x208B, 0x2099
# Each composite: its code point, its glyph name, and the code point of
# its source glyph in the same font.
COMPOSITES = [(MINUS, "uni208B", 0x2212), (N, "uni2099", 0x006E)]
RANGE = range(0x2080, 0x209D)

# The name records that hold the family name: the family, the unique ID,
# the full name, the PostScript name, and the typographic family.
FAMILY_NAME_IDS = {1, 3, 4, 6, 16}
# The subset keeps the license and the credits, and drops the names of
# the features that it drops.
KEPT_NAME_IDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17]


def fail(message):
    raise SystemExit(f"subscript-fonts: {message}")


def fetch(name, sources):
    """Returns the bytes of a pinned source after the SHA-256 check.

    A downloaded source goes into the sources directory only after the
    check, so the directory holds no file with a wrong value.
    """
    url, sha256 = SOURCES[name]
    path = sources / name
    downloaded = not path.exists()
    if downloaded:
        print(f"download {url}")
        with urllib.request.urlopen(url, timeout=60) as response:
            data = response.read()
    else:
        data = path.read_bytes()
    actual = hashlib.sha256(data).hexdigest()
    if actual != sha256:
        fail(f"{name}: the SHA-256 value is {actual}, the pin is {sha256}")
    if downloaded:
        path.write_bytes(data)
    return data


def bounds(font, glyph):
    glyphs = font.getGlyphSet()
    pen = BoundsPen(glyphs)
    glyphs[glyph].draw(pen)
    return pen.bounds


def add_composites(font, face, mono):
    """Adds the subscript minus and n as composite glyphs.

    The scale and the vertical shift are those of the transform that maps
    `1` to `₁` in the same font, so ₙ sits on the baseline of the digits
    and ₋ sits at their middle.
    """
    cmap = font.getBestCmap()
    for code in DIGITS + [0x31] + [source for _, _, source in COMPOSITES]:
        if code not in cmap:
            fail(f"{face}: the source has no glyph for U+{code:04X}")
    _, one_bottom, _, one_top = bounds(font, cmap[0x31])
    _, sub_bottom, _, sub_top = bounds(font, cmap[0x2081])
    scale = (sub_top - sub_bottom) / (one_top - one_bottom)
    shift = sub_bottom - scale * one_bottom
    glyf, hmtx = font["glyf"], font["hmtx"]
    fixed = hmtx[cmap[0x2081]][0]
    for code, name, source in COMPOSITES:
        left, _, right, _ = bounds(font, cmap[source])
        if mono:
            advance = fixed
            dx = (advance - scale * (right - left)) / 2 - scale * left
        else:
            advance = round(scale * hmtx[cmap[source]][0])
            dx = 0
        component = GlyphComponent()
        component.glyphName = cmap[source]
        component.x, component.y = round(dx), round(shift)
        component.transform = [[scale, 0], [0, scale]]
        component.flags = ROUND_XY_TO_GRID | UNSCALED_COMPONENT_OFFSET
        glyph = Glyph()
        glyph.numberOfContours = -1
        glyph.components = [component]
        glyf[name] = glyph
        glyph.recalcBounds(glyf)
        hmtx[name] = (advance, glyph.xMin)
        for table in font["cmap"].tables:
            if table.isUnicode():
                table.cmap[code] = name


def lower(font, face, drop):
    """Moves every subscript glyph down by `drop` em.

    A simple glyph moves its points. A composite moves its components, so
    the scaled source glyph of ₙ or ₋ does not move. No subscript glyph
    may be a component of another, or it would move twice.
    """
    units = round(drop * font["head"].unitsPerEm)
    cmap = font.getBestCmap()
    glyf = font["glyf"]
    names = {cmap[code] for code in DIGITS + [MINUS, N]}
    for name in sorted(names):
        glyph = glyf[name]
        if glyph.isComposite():
            for component in glyph.components:
                if component.glyphName in names:
                    fail(f"{face}: the subscript glyph {name} holds the subscript glyph {component.glyphName}")
                component.y -= units
        else:
            glyph.coordinates.translate((0, -units))
        glyph.recalcBounds(glyf)


def rename(font, family, postscript):
    for record in font["name"].names:
        if record.nameID in FAMILY_NAME_IDS:
            text = record.toUnicode().replace(family, f"{family} Subscripts")
            record.string = text.replace(postscript, f"{postscript}Subscripts")


def subset(font):
    options = Options()
    # The sources hold no kerning between the subscript glyphs, and the
    # faces need no substitution, so the subset drops the layout tables.
    options.layout_features = []
    options.drop_tables += ["GDEF", "GPOS", "GSUB"]
    options.hinting = False
    options.name_IDs = KEPT_NAME_IDS
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=DIGITS + [MINUS, N])
    subsetter.subset(font)


# The drop of the subscript 1 below the baseline that each face must
# hold, in em. This table restates the design on its own: the Crimson
# Pro faces drop by 0.13 em (the place of the JetBrains Mono
# subscripts, 133 of 1000 units), and the JetBrains Mono face keeps the
# drop of its upstream subscripts. A drift between this table and the
# `drop` that `lower()` applies fails the check of the written face.
EXPECTED_DROPS = {
    "crimson-pro-subscripts-400.woff": 0.13,
    "crimson-pro-subscripts-400-italic.woff": 0.13,
    "crimson-pro-subscripts-600.woff": 0.13,
    "jetbrains-mono-subscripts-400.woff": 0.133,
}


def check(data, face):
    """Checks the bytes of a face before the script writes them: the cmap,
    the place of ₋ against ₁, and the drop of ₁ below the baseline."""
    font = TTFont(io.BytesIO(data))
    cmap = font.getBestCmap()
    missing = [f"U+{code:04X}" for code in DIGITS + [MINUS, N] if code not in cmap]
    if missing:
        fail(f"{face}: the face has no glyph for {', '.join(missing)}")
    outside = [f"U+{code:04X}" for code in sorted(cmap) if code not in RANGE]
    if outside:
        fail(f"{face}: the face maps {', '.join(outside)}, outside U+2080 to U+209C")
    _, minus_bottom, _, minus_top = bounds(font, cmap[MINUS])
    _, sub_bottom, _, sub_top = bounds(font, cmap[0x2081])
    if not (sub_bottom < minus_bottom and minus_top < sub_top):
        fail(f"{face}: the minus spans {minus_bottom:.0f} to {minus_top:.0f}, outside the subscript 1 at {sub_bottom:.0f} to {sub_top:.0f}")
    bottom = -EXPECTED_DROPS[face] * font["head"].unitsPerEm
    if abs(sub_bottom - bottom) > 1:
        fail(f"{face}: the bottom of the subscript 1 is at {sub_bottom:.0f}, not {EXPECTED_DROPS[face]} em below the baseline ({bottom:.0f})")


def build(source, face, family, postscript, mono, drop):
    font = TTFont(io.BytesIO(source), recalcTimestamp=False)
    if "fvar" in font:
        fail(f"{face}: the source is a variable font")
    add_composites(font, face, mono)
    lower(font, face, drop)
    subset(font)
    rename(font, family, postscript)
    font.flavor = "woff"
    out = io.BytesIO()
    font.save(out)
    data = out.getvalue()
    check(data, face)
    return data


def main():
    parser = argparse.ArgumentParser(description="Writes the subscript faces of src/fonts.")
    parser.add_argument("--sources", type=Path, help="a directory that holds or receives the pinned sources")
    args = parser.parse_args()
    out = Path(__file__).resolve().parent.parent / "src" / "fonts"
    # A temporary sources directory serves only a run without --sources.
    with contextlib.ExitStack() as stack:
        sources = args.sources
        if sources is None:
            sources = Path(stack.enter_context(tempfile.TemporaryDirectory()))
        sources.mkdir(parents=True, exist_ok=True)
        # Every face passes its check before the script writes a file.
        files = {face: build(fetch(source, sources), face, *rest) for face, source, *rest in FACES}
    out.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        (out / name).write_bytes(data)
        print(f"write src/fonts/{name} ({len(data)} bytes)")


if __name__ == "__main__":
    sys.exit(main())
