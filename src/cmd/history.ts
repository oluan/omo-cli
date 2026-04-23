import * as api from "../api.ts";

type HistoricGroup = {
  period: string;
  data: Array<{
    id: string;
    status: string;
    paymentStatus?: string;
    date: string;
    laundryName: string;
    machines: Array<{ displayName: string; type: string }>;
  }>;
};

export async function run(_args: string[]): Promise<void> {
  const groups = await api.request<HistoricGroup[]>("/order/historic");
  for (const g of groups) {
    console.log(`\n${g.period}`);
    for (const o of g.data) {
      const d = new Date(o.date);
      const hhmm = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      const machines = o.machines.map((x) => x.displayName).join(",");
      const pay = o.paymentStatus ?? "-";
      console.log(`  ${hhmm}  ${machines.padEnd(8)}  ${pay.padEnd(22)}  ${o.id}`);
    }
  }
}
