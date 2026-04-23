import * as api from "../api.ts";

type OrderDetails = {
  id: string;
  displayId: string;
  paymentStatus: string;
  paymentMethod: string;
  totalPrice: number;
  subtotal: number;
  discountAmount: number;
  paidAt: string | null;
  createdAt: string;
  laundry: { name: string };
  orderItems: Array<{
    machineDisplayName: string;
    machineType: string;
    price: number;
    reservationMachine: {
      startAt: string;
      endAt: string;
      startUsageAt: string | null;
      endUsageAt: string | null;
      usageStatus: string;
      cycleDurationSec: number;
    } | null;
  }>;
  cardDetails: { brand: string; last_digits: string } | null;
};

function fmtDate(s: string | null): string {
  return s ? new Date(s).toLocaleString("pt-BR") : "-";
}

export async function run(args: string[]): Promise<void> {
  const id = args[0];
  if (!id) throw new Error("uso: omo order <orderId>");

  const o = await api.request<OrderDetails>(`/order/${id}/details`);
  console.log(`pedido #${o.displayId}`);
  console.log(`  id:         ${o.id}`);
  console.log(`  lavanderia: ${o.laundry.name}`);
  console.log(`  status:     ${o.paymentStatus}`);
  console.log(`  subtotal:   R$ ${o.subtotal.toFixed(2)}`);
  if (o.discountAmount > 0) console.log(`  desconto:   R$ ${o.discountAmount.toFixed(2)}`);
  console.log(`  total:      R$ ${o.totalPrice.toFixed(2)}`);
  const card = o.cardDetails ? ` ${o.cardDetails.brand} ••••${o.cardDetails.last_digits}` : "";
  console.log(`  pagamento:  ${o.paymentMethod}${card}`);
  console.log(`  criado:     ${fmtDate(o.createdAt)}`);
  console.log(`  pago:       ${fmtDate(o.paidAt)}`);
  console.log(`\n  máquinas:`);
  for (const it of o.orderItems) {
    const rm = it.reservationMachine;
    console.log(`    ${it.machineDisplayName} (${it.machineType})  R$ ${it.price.toFixed(2)}`);
    if (rm) {
      console.log(`      status:  ${rm.usageStatus}`);
      console.log(`      início:  ${fmtDate(rm.startUsageAt)}`);
      console.log(`      fim:     ${fmtDate(rm.endUsageAt)}`);
      console.log(`      ciclo:   ${Math.floor(rm.cycleDurationSec / 60)}min`);
    }
  }
}
