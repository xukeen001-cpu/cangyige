from __future__ import annotations

import argparse
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


def source_characters(root: Path) -> set[str]:
    characters = set(chr(codepoint) for codepoint in range(32, 127))
    characters.update("，。；：！？、（）《》【】「」『』·｜…—年月日時分男女命運臺灣藏易閣")
    for directory in (root / "src", root / "server"):
        for path in directory.rglob("*"):
            if path.suffix.lower() not in {".ts", ".tsx", ".mjs", ".json", ".html", ".css"}:
                continue
            characters.update(path.read_text(encoding="utf-8"))
    return characters


def main() -> None:
    parser = argparse.ArgumentParser(description="Build the Traditional Chinese PDF font used by the 399 report.")
    parser.add_argument("input_font", type=Path)
    parser.add_argument("output_font", type=Path)
    arguments = parser.parse_args()

    root = Path(__file__).resolve().parents[1]
    font = TTFont(arguments.input_font)
    if "fvar" in font:
        axes = {axis.axisTag: axis.defaultValue for axis in font["fvar"].axes}
        axes["wght"] = 400
        font = instantiateVariableFont(font, axes, inplace=False)

    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.name_legacy = True
    options.name_languages = ["*"]
    options.notdef_glyph = True
    options.recommended_glyphs = True
    options.recalc_average_width = True
    options.recalc_max_context = True

    subsetter = subset.Subsetter(options=options)
    subsetter.populate(text="".join(source_characters(root)))
    subsetter.subset(font)
    arguments.output_font.parent.mkdir(parents=True, exist_ok=True)
    font.save(arguments.output_font)


if __name__ == "__main__":
    main()
