export const ESC = "\x1b[";

export const HOME = `${ESC}H`;
export const CLEAR_DOWN = `${ESC}J`;
export const CLEAR_LINE_END = `${ESC}K`;
export const HIDE_CURSOR = `${ESC}?25l`;
export const SHOW_CURSOR = `${ESC}?25h`;
export const ALT_ON = `${ESC}?1049h`;
export const ALT_OFF = `${ESC}?1049l`;

export function goto(row: number, col: number): string {
  return `${ESC}${row};${col}H`;
}

export const c = {
  reset: `${ESC}0m`,
  bold: `${ESC}1m`,
  dim: `${ESC}2m`,
  invert: `${ESC}7m`,
  red: `${ESC}31m`,
  green: `${ESC}32m`,
  yellow: `${ESC}33m`,
  blue: `${ESC}34m`,
  magenta: `${ESC}35m`,
  cyan: `${ESC}36m`,
  gray: `${ESC}90m`,
  brightGreen: `${ESC}92m`,
};

export const box = {
  tl: "┌", tr: "┐", bl: "└", br: "┘",
  h: "─", v: "│",
  tLeft: "├", tRight: "┤",
};

const ANSI_RE = /\x1b\[[0-9;?]*[a-zA-Z]/g;

export function visLen(s: string): number {
  return [...s.replace(ANSI_RE, "")].length;
}

export function padRight(s: string, n: number): string {
  const pad = n - visLen(s);
  return pad > 0 ? s + " ".repeat(pad) : s;
}

export function truncate(s: string, n: number): string {
  if (visLen(s) <= n) return s;
  let out = "";
  let len = 0;
  let i = 0;
  while (i < s.length && len < n - 1) {
    if (s[i] === "\x1b") {
      const rest = s.slice(i);
      const m = rest.match(/^\x1b\[[0-9;?]*[a-zA-Z]/);
      if (m) {
        out += m[0];
        i += m[0].length;
        continue;
      }
    }
    out += s[i];
    i++;
    len++;
  }
  return out + "…";
}
