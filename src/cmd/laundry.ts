import * as api from "../api.ts";
import * as config from "../config.ts";

type Machine = {
  displayName: string;
  type: "WASHER" | "DRYER";
  status: string;
  cycleTime: number;
  price: { price: number };
  unavailable: { reason: string; code: string; timeLeft: number } | null;
};

type Laundry = {
  name: string;
  code: string;
  laundryAddress?: {
    street: string;
    number: number;
    neighborhood: string;
    city: string;
  };
  machines: { washers: Machine[]; dryers: Machine[] };
  isClosed: boolean;
  isBlocked: boolean;
};

function formatMachine(m: Machine): string {
  const name = m.displayName.padEnd(4);
  const price = `R$ ${m.price.price.toFixed(2)}`;
  if (m.unavailable) {
    return `  ${name}  ocupada   ${m.unavailable.timeLeft}min restantes   ${price}`;
  }
  return `  ${name}  livre     ciclo ${m.cycleTime}min              ${price}`;
}

export async function run(_args: string[]): Promise<void> {
  const cfg = await config.load();
  if (!cfg.laundryId) {
    throw new Error("nenhuma lavanderia pareada. use: omo pair <code>");
  }

  const l = await api.request<Laundry>(`/laundry/${cfg.laundryId}`);
  console.log(l.name);
  if (l.laundryAddress) {
    const a = l.laundryAddress;
    console.log(`${a.street}, ${a.number} — ${a.neighborhood}, ${a.city}`);
  }
  const status = l.isClosed ? "fechada" : l.isBlocked ? "bloqueada" : "aberta";
  console.log(`status: ${status}\n`);

  console.log("lavadoras:");
  l.machines.washers.forEach((m) => console.log(formatMachine(m)));
  console.log("\nsecadoras:");
  l.machines.dryers.forEach((m) => console.log(formatMachine(m)));
}
