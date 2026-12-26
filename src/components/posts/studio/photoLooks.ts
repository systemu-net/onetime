import type { Insight } from "./insight";

type Color = [number, number, number];
type Grade = {
  name: string;
  tones?: Color[];
  saturation: number;
  grain?: number;
};
export type Look = Grade & { lift: number; contrast: number; crop: number };

// Equally spaced shadow-to-highlight stops. Keep some of the source chroma
// around that curve, from none (Noir) to a full, cool-biased boost (Vivid).
const grades: Grade[] = [
  { name: "Vivid", saturation: 1.38,
    tones: [[0, 6, 26], [23, 55, 88], [124, 151, 164], [224, 226, 213], [255, 255, 255]] },
  { name: "Film", saturation: 0.64, grain: 9,
    tones: [[31, 42, 43], [79, 97, 89], [159, 153, 133], [214, 199, 168], [255, 243, 217]] },
  { name: "Golden", saturation: 0.86,
    tones: [[30, 5, 19], [115, 47, 37], [208, 129, 61], [255, 209, 135], [255, 252, 224]] },
  { name: "Noir", saturation: 0,
    tones: [[0, 0, 0], [38, 38, 38], [144, 144, 144], [223, 223, 223], [255, 255, 255]] },
  { name: "Prism", saturation: 0.26,
    tones: [[13, 7, 44], [45, 65, 195], [71, 199, 247], [255, 111, 118], [255, 247, 202]] },
];

export function looks(info: Insight, avatar: boolean): Look[] {
  const lift = Math.max(-20, Math.min(25, (126 - info.light) * 0.4));
  const contrast = Math.max(-0.05, Math.min(0.18, (58 - info.contrast) / 160));
  if (avatar) return [
    { name: lift > 10 ? "Brighten" : lift < -10 ? "Soft light" : "Balanced",
      lift, contrast, saturation: info.color < 70 ? 1.06 : 1.015, crop: 0 },
    { name: "Professional", lift: lift + 7, contrast: contrast + 0.06, saturation: 0.94, crop: 1 },
  ];

  return grades.map(grade => ({ ...grade, lift, contrast, crop: 0 }));
}

export function recommended(info: Insight, subject: string) {
  return subject === "gameplay" || subject === "artwork" ? "Prism"
    : subject === "food" ? "Golden"
    : subject === "portrait" ? "Film"
    : info.color < 16 && info.contrast > 40 ? "Noir"
    : info.light < 75 ? "Golden" : "Vivid";
}

// Compute the curves once per render, not for each pixel of a 2048px export.
function toneCurve(look: Look) {
  const curve = new Float32Array(256 * 3);
  const { tones } = look;
  for (let value = 0; value <= 255; value++) {
    const midtones = 1 - ((value - 128) / 128) ** 2;
    const level = value + (look.lift + (value - 128) * look.contrast) * midtones;
    if (!tones) {
      curve.fill(level, value * 3, value * 3 + 3);
      continue;
    }
    const pos = Math.min(1, Math.max(0, level / 255)) * (tones.length - 1);
    const i = Math.min(Math.floor(pos), tones.length - 2);
    for (let channel = 0; channel < 3; channel++) {
      const start = tones[i][channel];
      curve[value * 3 + channel] = start + (tones[i + 1][channel] - start) * (pos - i);
    }
  }
  return curve;
}

export function applyLook(pixels: Uint8ClampedArray, look: Look, strength: number) {
  const mix = Math.min(100, Math.max(0, strength)) / 100;
  if (!mix) return;
  const curve = toneCurve(look);
  let seed = 42;
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const luma = pixels[i] * 0.2126 + pixels[i + 1] * 0.7152 + pixels[i + 2] * 0.0722;
    const offset = Math.round(luma) * 3;
    let grain = 0;
    if (look.grain) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      grain = (seed / 0x80000000 - 1) * look.grain;
    }
    for (let channel = 0; channel < 3; channel++) {
      const original = pixels[i + channel];
      const graded = curve[offset + channel] + (original - luma) * look.saturation + grain;
      pixels[i + channel] = original + (Math.min(255, Math.max(0, graded)) - original) * mix;
    }
  }
}
