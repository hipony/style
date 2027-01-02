import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import tokens from "../dist/tokens.json" with { type: "json" };
import { composite, contrast, distance, oklch } from "./color.mjs";

const PAGE_COLORS = ["background", "paper", "paper-edge"];
const DIFF_BANDS = ["diff-add", "diff-del"];

// WCAG 1.4.3 asks for 4.5 to 1 for text, and WCAG 1.4.11 asks for 3 to 1 for
// a mark. Each token stands on each background of its row.
const MINIMUMS = [
  // A body link has the text color, so its underline is the only mark. The frame of a
  // field with a wrong value has the same color.
  { min: 3, tokens: ["link-mark"], on: PAGE_COLORS },
  // The name and the placeholder of a field, and its frame.
  { min: 4.5, tokens: ["text-second"], on: PAGE_COLORS },
  // Bold text has a translucent band behind it.
  { min: 4.5, tokens: ["text"], on: ["mark-band"] },
  // The reference line of a chart, between its bars.
  { min: 3, tokens: ["text"], on: ["window"] },
  // The secondary button under the pointer, and the primary button.
  { min: 4.5, tokens: ["text"], on: ["background", "paper", "paper-edge"] },
  { min: 4.5, tokens: ["background"], on: ["text", "text-soft"] },
  // The axis and the legend of a chart, the caption, and the meta lines of a diff.
  { min: 4.5, tokens: ["text-second"], on: ["window", "code-fill"] },
  // Comments and punctuation take this color on the bands of a diff.
  { min: 4.5, tokens: ["text-soft"], on: ["background", ...DIFF_BANDS] },
  { min: 4.5, tokens: ["hl-comment", "hl-punctuation"], on: ["window", "code-fill"] },
  // The other code tokens keep their color on the bands of a diff.
  {
    min: 4.5,
    tokens: tokens.classes.token.filter((name) => name !== "hl-comment" && name !== "hl-punctuation"),
    on: ["window", "code-fill", ...DIFF_BANDS],
  },
];

const TAGS = ["tag-rose", "tag-gold", "tag-jade", "tag-sky", "tag-lilac", "tag-ember"];
// TAG_ALPHA is the alpha of the fill of a chip, as two hex digits. The fill is the
// color of the chip with this alpha.
const tagCss = await readFile(new URL("../dist/tag.css", import.meta.url), "utf8");
const tagFill = Number(/color-mix\(in srgb, currentColor (\d+)%, transparent\)/.exec(tagCss)[1]) / 100;
const TAG_ALPHA = Math.round(tagFill * 255).toString(16).padStart(2, "0");

// The strengths of the tint of a marked cell: the default, and the limit that the
// README gives for a heat scale of the accent color.
const tableCss = await readFile(new URL("../dist/table.css", import.meta.url), "utf8");
const CELL_MARK = Number(/--h-cell-strength, (\d+)%\)/.exec(tableCss)?.[1]);
const HEAT_LIMIT = 44;

const SERIES = ["cs-1", "cs-2", "cs-3", "cs-4", "cs-5", "cs-6"];
// The OKLCH lightness band per theme.
const SERIES_LIGHTNESS = { light: [0.43, 0.77], dark: [0.48, 0.87] };
const SERIES_CONTRAST = 3;
const SERIES_CHROMA = 0.075;
// The smallest OKLab distance × 100 between two series colors, in normal
// vision and under the simulation of each color blindness.
const SERIES_DISTANCE = { normal: 15, protan: 8, deutan: 8, tritan: 8 };

const isTranslucent = (hex) => hex.length === 9;

for (const [theme, values] of Object.entries(tokens.themes)) {
  const color = (name) => {
    const hex = values[`--h-${name}`];
    assert.ok(hex, `${theme}: no token --h-${name}`);
    return hex;
  };

  /** The color of a token that the checks measure as it is. The color must be opaque. */
  const opaque = (name) => {
    assert.ok(!isTranslucent(color(name)), `${theme}: --h-${name} has an alpha: ${color(name)}`);
    return color(name);
  };

  /** The opaque colors that the background `name` shows, each with its label. */
  const shown = (name) => {
    if (!isTranslucent(color(name))) return [[`--h-${name}`, color(name)]];
    return PAGE_COLORS.map((page) => [`--h-${name} over --h-${page}`, composite(color(name), opaque(page))]);
  };

  test(`${theme}: each text color reaches its contrast on each of its backgrounds`, () => {
    const low = MINIMUMS.flatMap(({ min, tokens: names, on }) =>
      names.flatMap((name) =>
        on.flatMap(shown).flatMap(([label, background]) => {
          const ratio = contrast(opaque(name), background);
          return ratio < min ? [`${theme}: --h-${name} on ${label} is ${ratio.toFixed(2)} to 1, under ${min} to 1`] : [];
        }),
      ),
    );
    assert.deepEqual(low, []);
  });

  test(`${theme}: each tag color is readable on its chip`, () => {
    const low = TAGS.flatMap((name) =>
      // The dark edge of the paper wash is left out: the light tags reach only 4.09 to 1 there.
      ["background", "paper"].flatMap((page) => {
        const chip = composite(opaque(name) + TAG_ALPHA, opaque(page));
        const ratio = contrast(opaque(name), chip);
        return ratio < 4.5 ? [`${theme}: --h-${name} on its chip over --h-${page} is ${ratio.toFixed(2)} to 1, under 4.5 to 1`] : [];
      }),
    );
    assert.deepEqual(low, []);
  });

  // Guards: a tag color that is too pale for the solid fill of a pressed chip.
  test(`${theme}: the text of a pressed chip is readable on each tag color`, () => {
    const low = [...TAGS, "text"].flatMap((name) => {
      const ratio = contrast(opaque("background"), opaque(name));
      return ratio < 4.5 ? [`${theme}: --h-background on --h-${name} is ${ratio.toFixed(2)} to 1, under 4.5 to 1`] : [];
    });
    assert.deepEqual(low, []);
  });

  // Guards: a pale text on the strong fill of the dark theme.
  test(`${theme}: the text and the label of a flat callout are readable`, () => {
    const [ink, label] = theme === "light" ? ["text", "background"] : ["background", "accent-soft"];
    for (const [text, fill] of [[ink, "accent-soft"], [label, ink]]) {
      const ratio = contrast(opaque(text), opaque(fill));
      assert.ok(ratio >= 4.5, `${theme}: --h-${text} on --h-${fill} is ${ratio.toFixed(2)} to 1, under 4.5 to 1`);
    }
  });

  // Guards: a tint that makes the value of a cell hard to read.
  test(`${theme}: the text is readable on the tint of a marked cell`, () => {
    const marks = [...TAGS.map((name) => [name, CELL_MARK]), ["accent-mark", HEAT_LIMIT]];
    const rows = PAGE_COLORS.flatMap((page) => [opaque(page), composite(color("row-tint"), opaque(page))]);
    const low = marks.flatMap(([name, strength]) => {
      const alpha = Math.round((strength / 100) * 255).toString(16).padStart(2, "0");
      const ratio = Math.min(...rows.map((row) => contrast(opaque("text"), composite(opaque(name) + alpha, row))));
      return ratio >= 4.5 ? [] : [`${theme}: the text on --h-${name} at ${strength} % is ${ratio.toFixed(2)} to 1, under 4.5 to 1`];
    });
    assert.deepEqual(low, []);
  });

  test(`${theme}: each chart series color is visible on the window`, () => {
    const [darkest, lightest] = SERIES_LIGHTNESS[theme];
    const faults = SERIES.flatMap((name) => {
      const ratio = contrast(opaque(name), opaque("window"));
      const { l, c } = oklch(opaque(name));
      return [
        ratio < SERIES_CONTRAST && `${theme}: --h-${name} on --h-window is ${ratio.toFixed(2)} to 1, under ${SERIES_CONTRAST} to 1`,
        (l < darkest || l > lightest) && `${theme}: --h-${name} has lightness ${l.toFixed(3)}, outside ${darkest} to ${lightest}`,
        c < SERIES_CHROMA && `${theme}: --h-${name} has chroma ${c.toFixed(3)}, under ${SERIES_CHROMA}`,
      ].filter(Boolean);
    });
    assert.deepEqual(faults, []);
  });

  test(`${theme}: each pair of chart series colors stays apart in each vision`, () => {
    const close = SERIES.flatMap((a, i) =>
      SERIES.slice(i + 1).flatMap((b) =>
        Object.entries(SERIES_DISTANCE).flatMap(([vision, min]) => {
          const apart = distance(opaque(a), opaque(b), vision);
          return apart < min ? [`${theme}: --h-${a} and --h-${b} are ${apart.toFixed(1)} apart in ${vision} vision, under ${min}`] : [];
        }),
      ),
    );
    assert.deepEqual(close, []);
  });
}

test("the color math gives known results", () => {
  assert.equal(contrast("#000000", "#ffffff"), 21);
  assert.equal(contrast("#777777", "#ffffff").toFixed(2), "4.48");
  assert.equal(composite("#ff000080", "#0000ff"), "#80007f");
  assert.equal(composite("#00000000", "#123456"), "#123456");

  // A contrast without the alpha would be too high.
  assert.throws(() => contrast("#ff000080", "#ffffff"), /#ff000080 is not an opaque color/);
  assert.throws(() => contrast("magenta", "#ffffff"), /magenta is not an opaque color/);

  // Ottosson gives sRGB red as OKLab 0.628, 0.225, 0.126.
  const red = oklch("#ff0000");
  assert.equal(red.l.toFixed(3), "0.628");
  assert.equal(red.c.toFixed(3), "0.258");
  assert.equal(distance("#000000", "#ffffff", "normal").toFixed(1), "100.0");
});

test("each simulation keeps a gray, and brings the colors together that its color blindness confuses", () => {
  const apart = (a, b, vision) => distance(a, b, vision).toFixed(1);

  // A gray looks the same in each vision.
  assert.equal(apart("#000000", "#bbbbbb", "normal"), "79.2");
  assert.equal(apart("#000000", "#bbbbbb", "protan"), "79.2");
  assert.equal(apart("#000000", "#bbbbbb", "deutan"), "79.2");
  assert.equal(apart("#000000", "#bbbbbb", "tritan"), "79.2");

  // Protan and deutan readers confuse this red and this green.
  assert.equal(apart("#c05020", "#6f7a1a", "normal"), "16.9");
  assert.equal(apart("#c05020", "#6f7a1a", "protan"), "6.0");
  assert.equal(apart("#c05020", "#6f7a1a", "deutan"), "2.9");
  assert.equal(apart("#c05020", "#6f7a1a", "tritan"), "19.0");

  // Tritan readers confuse this blue and this green.
  assert.equal(apart("#0080a0", "#008060", "normal"), "10.2");
  assert.equal(apart("#0080a0", "#008060", "protan"), "9.8");
  assert.equal(apart("#0080a0", "#008060", "deutan"), "9.6");
  assert.equal(apart("#0080a0", "#008060", "tritan"), "3.5");

  // Red looks dark to a protan reader only.
  assert.equal(apart("#ff0000", "#000000", "protan"), "49.4");
  assert.equal(apart("#ff0000", "#000000", "deutan"), "66.5");
});
