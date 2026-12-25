/** Hue 0 to 360, saturation and value 0 to 1: the axes of the color picker. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

export function toHex({ h, s, v }: Hsv): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}

/** Reads "#rrggbb". */
export function toHsv(hex: string): Hsv {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  if (d === 0) return { h: 0, s: 0, v };
  const sector = v === r ? (g - b) / d + 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (sector % 6) * 60, s: d / v, v };
}
