import * as login from "./src/cmd/login.ts";
import * as me from "./src/cmd/me.ts";
import * as pair from "./src/cmd/pair.ts";
import * as laundry from "./src/cmd/laundry.ts";
import * as status from "./src/cmd/status.ts";
import * as history from "./src/cmd/history.ts";
import * as order from "./src/cmd/order.ts";

const commands: Record<string, { run: (args: string[]) => Promise<void>; desc: string }> = {
  login: { run: login.run, desc: "faz login e salva credenciais" },
  me: { run: me.run, desc: "mostra dados do usuário logado" },
  pair: { run: pair.run, desc: "<code> — pareia com uma lavanderia" },
  laundry: { run: laundry.run, desc: "mostra a lavanderia atual (máquinas, preços, status)" },
  status: { run: status.run, desc: "mostra pedidos ativos com countdown" },
  history: { run: history.run, desc: "mostra histórico de pedidos" },
  order: { run: order.run, desc: "<id> — mostra detalhes de um pedido" },
};

function usage(): never {
  console.error("uso: omo [comando] [args]\n");
  console.error("sem comando abre a TUI interativa.\n");
  console.error("comandos (scriptáveis):");
  for (const [name, { desc }] of Object.entries(commands)) {
    console.error(`  ${name.padEnd(8)} ${desc}`);
  }
  Deno.exit(1);
}

const [cmd, ...args] = Deno.args;

if (!cmd) {
  const { runTUI } = await import("./src/tui/mod.ts");
  await runTUI();
  Deno.exit(0);
}

if (cmd === "-h" || cmd === "--help") usage();
if (!(cmd in commands)) usage();

try {
  await commands[cmd].run(args);
} catch (e) {
  console.error("erro:", e instanceof Error ? e.message : e);
  Deno.exit(1);
}
