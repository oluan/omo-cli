import * as api from "../api.ts";

type User = {
  email: string;
  phoneRegion: number;
  phoneNumber: string;
  document: string;
  name: string;
  verified: boolean;
  orders: Array<{
    laundry: { type: string };
    orderItems: Array<{ machine: { displayName: string; cycleTime: number } }>;
  }>;
  hasReservation: boolean;
};

export async function run(_args: string[]): Promise<void> {
  const u = await api.request<User>("/user");
  console.log(`nome:       ${u.name}`);
  console.log(`email:      ${u.email}`);
  console.log(`documento:  ${u.document}`);
  console.log(`telefone:   +${u.phoneRegion} ${u.phoneNumber}`);
  console.log(`verificado: ${u.verified ? "sim" : "não"}`);
  if (u.hasReservation && u.orders.length > 0) {
    console.log("\nreservas ativas:");
    for (const o of u.orders) {
      const machines = o.orderItems
        .map((i) => `${i.machine.displayName} (${i.machine.cycleTime}min)`)
        .join(", ");
      console.log(`  ${o.laundry.type}  ${machines}`);
    }
  }
}
