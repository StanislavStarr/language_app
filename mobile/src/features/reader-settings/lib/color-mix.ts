type Rgb = { red: number; green: number; blue: number };

const HEX_RADIX = 16;
const CHANNEL_MAX = 255;

function parseHex(color: string): Rgb {
  const value = Number.parseInt(color.slice(1), HEX_RADIX);
  return {
    red: (value >> 16) & CHANNEL_MAX,
    green: (value >> 8) & CHANNEL_MAX,
    blue: value & CHANNEL_MAX,
  };
}

function mixChannel(base: number, over: number, share: number): number {
  return Math.round(base * (1 - share) + over * share);
}

export function mixHex(base: string, over: string, share: number): Rgb {
  const from = parseHex(base);
  const to = parseHex(over);
  return {
    red: mixChannel(from.red, to.red, share),
    green: mixChannel(from.green, to.green, share),
    blue: mixChannel(from.blue, to.blue, share),
  };
}

export function darkenRgb({ red, green, blue }: Rgb, share: number): Rgb {
  return {
    red: Math.round(red * (1 - share)),
    green: Math.round(green * (1 - share)),
    blue: Math.round(blue * (1 - share)),
  };
}

export function toRgba({ red, green, blue }: Rgb, alpha: number): string {
  return `rgba(${String(red)}, ${String(green)}, ${String(blue)}, ${String(alpha)})`;
}
