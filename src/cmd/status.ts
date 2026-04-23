import * as api from "../api.ts";

type ActiveMachine = {
  displayName: string;
  type: string;
  status: string;
  usageStatus: string;
  remainingTime: number | null;
  startUsageAt: string | null;
};

type ActiveOrder = {
  id: string;
  laundryName: string;
  totalPrice: number;
  status: string;
  machines: ActiveMachine[];
};

function fmtMMSS(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export async function run(_args: string[]): Promise<void> {
  const orders = await api.request<ActiveOrder[]>("/order/actives");
  if (orders.length === 0) {
    console.log("nenhum pedido ativo.");
    return;
  }
  for (const o of orders) {
    console.log(o.laundryName);
    console.log(`  pedido ${o.id}  R$ ${o.totalPrice.toFixed(2)}  ${o.status}`);
    for (const m of o.machines) {
      const rem = m.remainingTime != null ? `${fmtMMSS(m.remainingTime)} restante` : "-";
      console.log(`    ${m.displayName}  ${m.type}  ${m.usageStatus}  ${rem}`);
    }
  }
}
