// A color is a string of the form #rrggbb, or #rrggbbaa where a function says
// so.

/** The channels of `hex` from 0 to 255: red, green, blue, and the alpha when `hex` has one. */
const channels = (hex) => hex.slice(1).match(/../g).map((digits) => Number.parseInt(digits, 16));

/** The color that `top`, of the form #rrggbbaa, shows over the opaque `bottom`, mixed in sRGB. */
export function composite(top, bottom) {
  const [r, g, b, a] = channels(top);
  const alpha = a / 255;
  const lower = channels(bottom);
  const mixed = [r, g, b].map((channel, i) => Math.round(alpha * channel + (1 - alpha) * lower[i]));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

/** The channels of the opaque `hex` in linear light, from 0 to 1 (the sRGB transfer function). */
function linearRgb(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`${hex} is not an opaque color of the form #rrggbb`);
  return channels(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
}

function luminance(hex) {
  const [r, g, b] = linearRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast ratio of the opaque colors `a` and `b`. */
export function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** The OKLab L, a, and b of the linear sRGB channels (Ottosson 2020). */
function oklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** The OKLCH lightness `l` and chroma `c` of the opaque color `hex`. */
export function oklch(hex) {
  const [l, a, b] = oklab(linearRgb(hex));
  return { l, c: Math.hypot(a, b) };
}

// Machado, Oliveira, and Fernandes (2009), severity 1.0, on linear RGB.
const SIMULATIONS = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

/** The linear sRGB channels as the `vision` sees them, clamped to 0..1. */
function simulate(rgb, vision) {
  if (vision === "normal") return rgb;
  return SIMULATIONS[vision].map((row) => Math.min(1, Math.max(0, row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2])));
}

/**
 * The OKLab distance × 100 of the opaque colors `a` and `b`, as the `vision`
 * sees them: "normal", "protan", "deutan", or "tritan".
 */
export function distance(a, b, vision) {
  const [p, q] = [a, b].map((hex) => oklab(simulate(linearRgb(hex), vision)));
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
