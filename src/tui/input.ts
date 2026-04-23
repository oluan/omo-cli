export type Key = {
  raw: string;
  name: string;
};

export async function* keys(): AsyncGenerator<Key> {
  Deno.stdin.setRaw(true);
  try {
    const buf = new Uint8Array(32);
    while (true) {
      const n = await Deno.stdin.read(buf);
      if (n === null) return;
      const raw = new TextDecoder().decode(buf.slice(0, n));
      yield parse(raw);
    }
  } finally {
    try {
      Deno.stdin.setRaw(false);
    } catch { /* ignore */ }
  }
}

function parse(raw: string): Key {
  switch (raw) {
    case "\r":
    case "\n":
      return { raw, name: "enter" };
    case "\x1b":
      return { raw, name: "escape" };
    case "\x03":
      return { raw, name: "ctrl-c" };
    case "\x04":
      return { raw, name: "ctrl-d" };
    case "\x7f":
    case "\x08":
      return { raw, name: "backspace" };
    case "\t":
      return { raw, name: "tab" };
    case " ":
      return { raw, name: "space" };
    case "\x1b[A":
      return { raw, name: "up" };
    case "\x1b[B":
      return { raw, name: "down" };
    case "\x1b[C":
      return { raw, name: "right" };
    case "\x1b[D":
      return { raw, name: "left" };
  }
  if (raw.length === 1 && raw >= " ") return { raw, name: raw };
  return { raw, name: raw };
}
