import { describe, expect, it } from 'vitest';
import { toHex, toHsv } from './color';

describe('color', () => {
  it('reads the axes of known colors', () => {
    expect(toHsv('#ff0000')).toEqual({ h: 0, s: 1, v: 1 });
    expect(toHsv('#00ff00')).toEqual({ h: 120, s: 1, v: 1 });
    expect(toHsv('#0000ff')).toEqual({ h: 240, s: 1, v: 1 });
    expect(toHsv('#000000')).toEqual({ h: 0, s: 0, v: 0 });
  });

  it('gives back the color it read', () => {
    for (const hex of ['#3987e5', '#d95926', '#199e70', '#d55181', '#a5a50e', '#cc77df', '#ffffff', '#010203']) {
      expect(toHex(toHsv(hex))).toBe(hex);
    }
  });

  it('closes the hue circle', () => {
    expect(toHex({ h: 360, s: 1, v: 1 })).toBe('#ff0000');
  });
});
