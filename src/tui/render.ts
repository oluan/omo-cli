import {
  box,
  c,
  CLEAR_DOWN,
  CLEAR_LINE_END,
  goto,
  HOME,
  padRight,
  truncate,
  visLen,
} from "./ansi.ts";
import type { ActiveMachine, Machine, Prompt, State } from "./state.ts";

export function render(s: State, cols: number, rows: number): string {
  let view: string;
  switch (s.mode) {
    case "history":
      view = renderHistory(s, cols, rows);
      break;
    case "orderDetail":
      view = renderOrderDetail(s, cols, rows);
      break;
    default:
      view = renderHome(s, cols, rows);
  }
  let out = HOME + view + CLEAR_DOWN;
  if (s.prompt) {
    out += renderPrompt(s.prompt, cols, rows);
  }
  return out;
}

function top(cols: number): string {
  return c.gray + box.tl + box.h.repeat(cols - 2) + box.tr + c.reset;
}
function bot(cols: number): string {
  return c.gray + box.bl + box.h.repeat(cols - 2) + box.br + c.reset;
}
function hr(cols: number): string {
  return c.gray + box.tLeft + box.h.repeat(cols - 2) + box.tRight + c.reset;
}
function lineOf(content: string, cols: number): string {
  const inner = padRight(truncate(content, cols - 2), cols - 2);
  return c.gray + box.v + c.reset + inner + c.gray + box.v + c.reset;
}
function emptyLineOf(cols: number): string {
  return lineOf("", cols);
}

function kb(label: string): string {
  return `${c.cyan}[${c.bold}${label}${c.reset}${c.cyan}]${c.reset}`;
}

function joinLines(lines: string[], rows: number): string {
  return lines.slice(0, rows).map((l) => l + CLEAR_LINE_END).join("\n");
}

function fmtMMSS(sec: number): string {
  const m = Math.floor(sec / 60);
  const r = sec % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

function renderHome(s: State, cols: number, rows: number): string {
  const lines: string[] = [];
  lines.push(top(cols));

  const title = `${c.bold}${c.cyan}OMO${c.reset}`;
  const who = s.user ? `${c.gray}·${c.reset} ${s.user.name}` : `${c.gray}· não logado${c.reset}`;
  const refreshing = s.refreshing ? ` ${c.dim}(atualizando…)${c.reset}` : "";
  const right = s.laundry
    ? `${c.bold}${s.laundry.code.toUpperCase()}${c.reset}  ${s.laundry.name} `
    : `${c.yellow}sem lavanderia${c.reset} `;
  const left = ` ${title} ${who}${refreshing}`;
  const gap = Math.max(1, (cols - 2) - visLen(left) - visLen(right));
  lines.push(lineOf(left + " ".repeat(gap) + right, cols));
  lines.push(hr(cols));

  if (!s.loggedIn) {
    lines.push(emptyLineOf(cols));
    lines.push(lineOf(`  ${c.yellow}você não está logado.${c.reset} aperte ${kb("l")} pra fazer login.`, cols));
    lines.push(emptyLineOf(cols));
  } else if (!s.laundry) {
    lines.push(emptyLineOf(cols));
    lines.push(lineOf(`  ${c.yellow}nenhuma lavanderia pareada.${c.reset} aperte ${kb("p")} e digite o código.`, cols));
    lines.push(emptyLineOf(cols));
  } else {
    lines.push(lineOf(` ${c.bold}LAVADORAS${c.reset}`, cols));
    for (const m of s.laundry.machines.washers) {
      lines.push(lineOf(`  ${formatMachine(m)}`, cols));
    }
    lines.push(emptyLineOf(cols));
    lines.push(lineOf(` ${c.bold}SECADORAS${c.reset}`, cols));
    for (const m of s.laundry.machines.dryers) {
      lines.push(lineOf(`  ${formatMachine(m)}`, cols));
    }
  }

  lines.push(hr(cols));
  lines.push(lineOf(` ${c.bold}PEDIDOS ATIVOS${c.reset}`, cols));
  if (s.actives.length === 0) {
    lines.push(lineOf(`  ${c.gray}nenhum pedido em andamento${c.reset}`, cols));
  } else {
    for (const o of s.actives) {
      for (const m of o.machines) {
        lines.push(lineOf(`  ${formatActive(m, o.id, s.activesFetchedAt, cols)}`, cols));
      }
    }
  }

  lines.push(hr(cols));
  const footerKeys = s.loggedIn
    ? ` ${kb("r")} refresh  ${kb("p")} pair  ${kb("h")} history  ${kb("o")} order  ${kb("u")} user  ${kb("q")} quit`
    : ` ${kb("l")} login  ${kb("q")} quit`;
  lines.push(lineOf(footerKeys, cols));
  if (s.status) {
    lines.push(lineOf(` ${c.yellow}${truncate(s.status, cols - 4)}${c.reset}`, cols));
  }
  lines.push(bot(cols));

  while (lines.length < rows) lines.push("");
  return joinLines(lines, rows);
}

function formatMachine(m: Machine): string {
  const dot = m.unavailable ? `${c.red}●${c.reset}` : `${c.green}○${c.reset}`;
  const name = `${c.bold}${padRight(m.displayName, 3)}${c.reset}`;
  const price = `R$ ${m.price.price.toFixed(2).replace(".", ",")}`;
  if (m.unavailable) {
    const t = m.unavailable.timeLeft;
    const col = t <= 5 ? c.red : t <= 15 ? c.yellow : c.reset;
    const label = m.unavailable.reason === "IN_USE" ? "em uso" : m.unavailable.reason.toLowerCase();
    return `${dot} ${name}  ${col}${label}${c.reset}  ${col}${t}min restantes${c.reset}  ${c.gray}${price}${c.reset}`;
  }
  return `${dot} ${name}  ${c.green}livre${c.reset}    ${c.gray}ciclo ${m.cycleTime}min · ${price}${c.reset}`;
}

function formatActive(m: ActiveMachine, orderId: string, fetchedAt: number, cols: number): string {
  const elapsed = Math.floor((Date.now() - fetchedAt) / 1000);
  const remaining = m.remainingTime != null ? Math.max(0, m.remainingTime - elapsed) : null;
  const typeAbbr = m.type === "WASHER" ? "lava" : "seca";

  const barW = Math.min(30, Math.max(10, cols - 60));
  let bar = c.gray + "░".repeat(barW) + c.reset;
  if (remaining != null && m.startUsageAt) {
    const startMs = new Date(m.startUsageAt).getTime();
    const elapsedSec = Math.max(0, (Date.now() - startMs) / 1000);
    const totalSec = elapsedSec + remaining;
    const progress = totalSec > 0 ? Math.min(1, elapsedSec / totalSec) : 0;
    const filled = Math.round(progress * barW);
    const col = remaining < 300 ? c.red : remaining < 600 ? c.yellow : c.green;
    bar = col + "█".repeat(filled) + c.gray + "░".repeat(barW - filled) + c.reset;
  }
  const timeStr = remaining != null ? fmtMMSS(remaining) : "--:--";
  const shortId = orderId.slice(0, 8);
  return `${c.bold}${padRight(m.displayName, 3)}${c.reset} ${c.gray}${typeAbbr}${c.reset}  ${padRight(m.usageStatus, 10)}  ${bar}  ${padRight(timeStr, 6)}  ${c.gray}#${shortId}${c.reset}`;
}

function renderHistory(s: State, cols: number, rows: number): string {
  const lines: string[] = [];
  lines.push(top(cols));
  lines.push(lineOf(` ${c.bold}${c.cyan}HISTÓRICO${c.reset}  ${c.gray}(${s.history.length} pedidos)${c.reset}`, cols));
  lines.push(hr(cols));

  const available = rows - 5;
  const cursor = s.historyCursor;
  const start = Math.max(0, Math.min(cursor - Math.floor(available / 2), s.history.length - available));
  const end = Math.min(s.history.length, start + available);

  for (let i = start; i < end; i++) {
    const e = s.history[i];
    const d = new Date(e.date);
    const dia = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
    const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const machines = e.machines.map((x) => x.displayName).join(",");
    const pay = e.paymentStatus ?? "-";
    const payCol = pay === "CONFIRMED" ? c.green : pay.includes("REFUND") ? c.yellow : c.gray;
    const marker = i === cursor ? `${c.cyan}▸${c.reset}` : " ";
    const row = ` ${marker} ${dia} ${c.gray}${hora}${c.reset}  ${c.bold}${padRight(machines, 8)}${c.reset}  ${payCol}${padRight(pay, 22)}${c.reset}  ${c.gray}#${e.id.slice(0, 8)}${c.reset}`;
    if (i === cursor) {
      lines.push(lineOf(`${c.invert}${padRight(row, cols - 2)}${c.reset}`, cols));
    } else {
      lines.push(lineOf(row, cols));
    }
  }

  while (lines.length < rows - 2) lines.push(emptyLineOf(cols));
  lines.push(hr(cols));
  lines.push(lineOf(` ${kb("j/k")} navegar  ${kb("↵")} detalhes  ${kb("esc")} voltar  ${kb("q")} sair`, cols));
  lines.push(bot(cols));

  return joinLines(lines, rows);
}

function renderOrderDetail(s: State, cols: number, rows: number): string {
  const lines: string[] = [];
  const o = s.orderDetail;
  lines.push(top(cols));
  if (!o) {
    lines.push(lineOf(` ${c.yellow}carregando...${c.reset}`, cols));
  } else {
    lines.push(lineOf(` ${c.bold}${c.cyan}PEDIDO #${o.displayId}${c.reset}`, cols));
    lines.push(hr(cols));
    const kv = (k: string, v: string) => lineOf(`  ${c.gray}${padRight(k, 11)}${c.reset}${v}`, cols);
    lines.push(kv("id:", o.id));
    lines.push(kv("lavanderia:", o.laundry.name));
    lines.push(kv("status:", o.paymentStatus === "CONFIRMED" ? `${c.green}${o.paymentStatus}${c.reset}` : o.paymentStatus));
    const totalStr = `R$ ${o.totalPrice.toFixed(2).replace(".", ",")}` +
      (o.discountAmount > 0 ? ` ${c.gray}(desconto R$ ${o.discountAmount.toFixed(2).replace(".", ",")})${c.reset}` : "");
    lines.push(kv("total:", totalStr));
    const card = o.cardDetails ? ` ${c.gray}·${c.reset} ${o.cardDetails.brand} ••••${o.cardDetails.last_digits}` : "";
    lines.push(kv("pagamento:", `${o.paymentMethod}${card}`));
    lines.push(kv("criado:", new Date(o.createdAt).toLocaleString("pt-BR")));
    lines.push(kv("pago:", o.paidAt ? new Date(o.paidAt).toLocaleString("pt-BR") : "-"));
    lines.push(hr(cols));
    lines.push(lineOf(`  ${c.bold}MÁQUINAS${c.reset}`, cols));
    for (const it of o.orderItems) {
      const rm = it.reservationMachine;
      lines.push(lineOf(
        `    ${c.bold}${it.machineDisplayName}${c.reset} ${c.gray}${it.machineType}${c.reset}  R$ ${it.price.toFixed(2).replace(".", ",")}`,
        cols,
      ));
      if (rm) {
        lines.push(lineOf(`      ${c.gray}status:${c.reset}  ${rm.usageStatus}`, cols));
        lines.push(lineOf(
          `      ${c.gray}início:${c.reset}  ${rm.startUsageAt ? new Date(rm.startUsageAt).toLocaleString("pt-BR") : "-"}`,
          cols,
        ));
        lines.push(lineOf(
          `      ${c.gray}fim:${c.reset}     ${rm.endUsageAt ? new Date(rm.endUsageAt).toLocaleString("pt-BR") : "-"}`,
          cols,
        ));
        lines.push(lineOf(`      ${c.gray}ciclo:${c.reset}   ${Math.floor(rm.cycleDurationSec / 60)}min`, cols));
      }
    }
  }
  while (lines.length < rows - 2) lines.push(emptyLineOf(cols));
  lines.push(hr(cols));
  lines.push(lineOf(` ${kb("esc")} voltar  ${kb("q")} sair`, cols));
  lines.push(bot(cols));
  return joinLines(lines, rows);
}

function renderPrompt(p: Prompt, cols: number, rows: number): string {
  const boxW = Math.min(cols - 4, 60);
  const inner = boxW - 2;
  const rowTop = Math.max(1, Math.floor((rows - 5) / 2));
  const colLeft = Math.max(1, Math.floor((cols - boxW) / 2));

  const value = p.hidden ? "•".repeat(p.value.length) : p.value;
  const cursor = `${c.invert} ${c.reset}`;
  const content = ` ${value}${cursor}`;

  let out = "";
  out += goto(rowTop, colLeft) + c.cyan + box.tl + box.h.repeat(inner) + box.tr + c.reset;
  out += goto(rowTop + 1, colLeft) + c.cyan + box.v + c.reset +
    padRight(` ${c.bold}${p.label}${c.reset}`, inner) + c.cyan + box.v + c.reset;
  out += goto(rowTop + 2, colLeft) + c.cyan + box.v + c.reset +
    padRight(content, inner) + c.cyan + box.v + c.reset;
  out += goto(rowTop + 3, colLeft) + c.cyan + box.v + c.reset +
    padRight(` ${c.gray}↵ confirmar  ·  esc cancelar${c.reset}`, inner) + c.cyan + box.v + c.reset;
  out += goto(rowTop + 4, colLeft) + c.cyan + box.bl + box.h.repeat(inner) + box.br + c.reset;
  return out;
}
