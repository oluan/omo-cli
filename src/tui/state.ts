import * as api from "../api.ts";
import * as config from "../config.ts";
import type { Config } from "../config.ts";

export type Mode = "home" | "history" | "orderDetail";

export type User = {
  name: string;
  email: string;
  document: string;
  phoneRegion: number;
  phoneNumber: string;
  verified: boolean;
  hasReservation: boolean;
};

export type Machine = {
  id: string;
  displayName: string;
  type: "WASHER" | "DRYER";
  status: string;
  cycleTime: number;
  price: { price: number };
  unavailable: { reason: string; code: string; timeLeft: number } | null;
};

export type Laundry = {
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

export type ActiveMachine = {
  id: string;
  displayName: string;
  type: string;
  usageStatus: string;
  status: string;
  remainingTime: number | null;
  startUsageAt: string | null;
};

export type ActiveOrder = {
  id: string;
  laundryName: string;
  totalPrice: number;
  status: string;
  machines: ActiveMachine[];
};

export type HistoryEntry = {
  id: string;
  period: string;
  date: string;
  status: string;
  paymentStatus?: string;
  laundryName: string;
  machines: Array<{ displayName: string; type: string }>;
};

type HistoricGroup = {
  period: string;
  data: Array<Omit<HistoryEntry, "period">>;
};

export type OrderDetails = {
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

export type Prompt = {
  label: string;
  value: string;
  hidden: boolean;
  onSubmit: (value: string) => Promise<void> | void;
};

export type State = {
  mode: Mode;
  user?: User;
  laundry?: Laundry;
  actives: ActiveOrder[];
  activesFetchedAt: number;
  history: HistoryEntry[];
  historyCursor: number;
  orderDetail?: OrderDetails;
  prompt: Prompt | null;
  status: string | null;
  cfg: Config;
  loggedIn: boolean;
  refreshing: boolean;
};

export async function createState(): Promise<State> {
  const cfg = await config.load();
  return {
    mode: "home",
    actives: [],
    activesFetchedAt: 0,
    history: [],
    historyCursor: 0,
    prompt: null,
    status: null,
    cfg,
    loggedIn: !!cfg.accessToken,
    refreshing: false,
  };
}

export async function refreshAll(s: State): Promise<void> {
  s.refreshing = true;
  try {
    const cfg = await config.load();
    s.cfg = cfg;
    if (!cfg.accessToken || !cfg.username || !cfg.password) {
      s.loggedIn = false;
      return;
    }
    const [user, actives] = await Promise.all([
      api.request<User>("/user"),
      api.request<ActiveOrder[]>("/order/actives"),
    ]);
    s.user = user;
    s.actives = actives;
    s.activesFetchedAt = Date.now();
    s.loggedIn = true;
    if (cfg.laundryId) {
      s.laundry = await api.request<Laundry>(`/laundry/${cfg.laundryId}`);
    }
    s.status = null;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    s.status = msg;
    if (/logado|login|token|unauthoriz/i.test(msg)) s.loggedIn = false;
  } finally {
    s.refreshing = false;
  }
}

export async function loadHistory(s: State): Promise<void> {
  const groups = await api.request<HistoricGroup[]>("/order/historic");
  s.history = groups.flatMap((g) => g.data.map((o) => ({ ...o, period: g.period })));
  s.historyCursor = 0;
}

export async function loadOrderDetail(s: State, id: string): Promise<void> {
  s.orderDetail = await api.request<OrderDetails>(`/order/${id}/details`);
}
