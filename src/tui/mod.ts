import * as api from "../api.ts";
import * as config from "../config.ts";
import { ALT_OFF, ALT_ON, HIDE_CURSOR, SHOW_CURSOR } from "./ansi.ts";
import { type Key, keys } from "./input.ts";
import { render } from "./render.ts";
import {
  createState,
  loadHistory,
  loadOrderDetail,
  type Prompt,
  refreshAll,
  type State,
} from "./state.ts";

const encoder = new TextEncoder();
function write(s: string): void {
  Deno.stdout.writeSync(encoder.encode(s));
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function runTUI(): Promise<void> {
  if (!Deno.stdin.isTerminal()) {
    console.error("TUI precisa de um TTY. use um subcomando (omo --help).");
    Deno.exit(1);
  }

  const state = await createState();
  let quit = false;

  write(ALT_ON + HIDE_CURSOR);
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    try {
      Deno.stdin.setRaw(false);
    } catch { /* ignore */ }
    write(SHOW_CURSOR + ALT_OFF);
  };
  const onSignal = () => {
    cleanup();
    Deno.exit(130);
  };
  Deno.addSignalListener("SIGINT", onSignal);
  Deno.addSignalListener("SIGTERM", onSignal);

  const draw = () => {
    const { columns, rows } = Deno.consoleSize();
    write(render(state, columns, rows));
  };

  const drawLoop = async () => {
    while (!quit) {
      draw();
      await sleep(250);
    }
  };

  const refreshLoop = async () => {
    await refreshAll(state);
    while (!quit) {
      await sleep(5000);
      if (quit) break;
      await refreshAll(state);
    }
  };

  const inputLoop = async () => {
    for await (const key of keys()) {
      if (quit) break;
      const done = await handleKey(state, key);
      if (done) {
        quit = true;
        break;
      }
    }
  };

  try {
    await Promise.race([drawLoop(), refreshLoop(), inputLoop()]);
    quit = true;
    await sleep(50);
  } finally {
    cleanup();
    try {
      Deno.removeSignalListener("SIGINT", onSignal);
      Deno.removeSignalListener("SIGTERM", onSignal);
    } catch { /* ignore */ }
  }
}

async function handleKey(s: State, key: Key): Promise<boolean> {
  if (s.prompt) return handlePromptKey(s, key);

  if (key.name === "q" || key.name === "ctrl-c") return true;
  if (key.name === "r") {
    refreshAll(s);
    return false;
  }

  switch (s.mode) {
    case "home":
      return handleHomeKey(s, key);
    case "history":
      return handleHistoryKey(s, key);
    case "orderDetail":
      return handleOrderDetailKey(s, key);
  }
  return false;
}

function openPrompt(
  s: State,
  label: string,
  onSubmit: (v: string) => Promise<void> | void,
  hidden = false,
) {
  s.prompt = { label, value: "", hidden, onSubmit };
}

async function handleHomeKey(s: State, key: Key): Promise<boolean> {
  if (!s.loggedIn) {
    if (key.name === "l") startLoginFlow(s);
    return false;
  }
  switch (key.name) {
    case "p":
      openPrompt(s, "código da lavanderia:", async (v) => {
        const code = v.trim().toUpperCase();
        if (!code) return;
        const data = await api.request<{ laundry: { id: string; code: string; name: string } }>(
          `/laundry/${code}/unlock`,
          { method: "POST" },
        );
        s.cfg = { ...s.cfg, laundryId: data.laundry.id, laundryCode: data.laundry.code };
        await config.save(s.cfg);
        s.status = `pareado: ${data.laundry.name}`;
        await refreshAll(s);
      });
      return false;
    case "h":
      s.mode = "history";
      try {
        await loadHistory(s);
      } catch (e) {
        s.status = e instanceof Error ? e.message : String(e);
      }
      return false;
    case "o":
      openPrompt(s, "id do pedido:", async (v) => {
        const id = v.trim();
        if (!id) return;
        await loadOrderDetail(s, id);
        s.mode = "orderDetail";
      });
      return false;
    case "u":
      s.status = s.user
        ? `${s.user.name} · ${s.user.email} · ${s.user.document} · +${s.user.phoneRegion} ${s.user.phoneNumber}`
        : "sem usuário";
      return false;
    case "l":
      startLoginFlow(s);
      return false;
  }
  return false;
}

async function handleHistoryKey(s: State, key: Key): Promise<boolean> {
  switch (key.name) {
    case "j":
    case "down":
      s.historyCursor = Math.min(s.historyCursor + 1, Math.max(0, s.history.length - 1));
      break;
    case "k":
    case "up":
      s.historyCursor = Math.max(s.historyCursor - 1, 0);
      break;
    case "g":
      s.historyCursor = 0;
      break;
    case "G":
      s.historyCursor = Math.max(0, s.history.length - 1);
      break;
    case "enter": {
      const e = s.history[s.historyCursor];
      if (e) {
        try {
          await loadOrderDetail(s, e.id);
          s.mode = "orderDetail";
        } catch (err) {
          s.status = err instanceof Error ? err.message : String(err);
        }
      }
      break;
    }
    case "escape":
      s.mode = "home";
      break;
  }
  return false;
}

function handleOrderDetailKey(s: State, key: Key): boolean {
  if (key.name === "escape" || key.name === "h") {
    s.mode = "home";
    s.orderDetail = undefined;
  }
  return false;
}

async function handlePromptKey(s: State, key: Key): Promise<boolean> {
  const p = s.prompt!;
  switch (key.name) {
    case "ctrl-c":
      return true;
    case "escape":
      s.prompt = null;
      return false;
    case "enter": {
      const v = p.value;
      s.prompt = null;
      try {
        await p.onSubmit(v);
      } catch (e) {
        s.status = e instanceof Error ? e.message : String(e);
      }
      return false;
    }
    case "backspace":
      p.value = p.value.slice(0, -1);
      return false;
  }

  if (key.raw.length >= 1 && !key.raw.startsWith("\x1b") && key.raw >= " ") {
    p.value += key.raw;
  }
  return false;
}

function startLoginFlow(s: State) {
  openPrompt(s, "CPF:", async (username) => {
    const u = username.trim();
    if (!u) return;
    const exists = await api.checkUsername(u);
    if (!exists) throw new Error("CPF não encontrado");
    openPrompt(s, `senha (para ${u}):`, async (password) => {
      if (!password) return;
      const deviceId = s.cfg.deviceId ?? config.generateDeviceId();
      const tokens = await api.login(u, password, deviceId);
      s.cfg = { ...s.cfg, username: u, password, deviceId, ...tokens };
      await config.save(s.cfg);
      s.loggedIn = true;
      s.status = `logado como ${u}`;
      await refreshAll(s);
    }, true);
  });
}
