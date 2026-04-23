import * as config from "./config.ts";

const BASE_URL = "https://api.machine-guardian.com";

const BASE_HEADERS: Record<string, string> = {
  "accept": "application/json, text/plain, */*",
  "ngrok-skip-browser-warning": "69420",
  "origin": "https://machine-guardian.com",
  "referer": "https://machine-guardian.com/",
  "x-app-os-version": "0.0.0",
  "x-app-platform": "web",
  "x-app-version": "1.7.0",
};

type Envelope<T> = {
  data: T;
  message: string;
  success: boolean;
  errors: unknown;
  expected_error: boolean;
};

export type LoginResponse = {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  refreshTokenExpiresIn: number;
};

type RawOpts = { method?: string; body?: unknown; token?: string };

async function raw<T>(path: string, opts: RawOpts = {}): Promise<T> {
  const { method = "GET", body, token } = opts;
  const headers: Record<string, string> = { ...BASE_HEADERS };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers["authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: Envelope<T>;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  if (!json.success) throw new Error(json.message || `HTTP ${res.status}`);
  return json.data;
}

export function checkUsername(username: string): Promise<boolean> {
  return raw<boolean>("/auth/check-username", { method: "POST", body: { username } });
}

export function login(username: string, password: string, deviceId: string): Promise<LoginResponse> {
  return raw<LoginResponse>("/auth/login", {
    method: "POST",
    body: { username, password, deviceId },
  });
}

async function ensureToken(): Promise<string> {
  let cfg = await config.load();
  const now = Math.floor(Date.now() / 1000);
  const expired = !cfg.accessToken || (cfg.accessTokenExpiresIn ?? 0) <= now + 60;
  if (expired) {
    if (!cfg.username || !cfg.password || !cfg.deviceId) {
      throw new Error("não logado. rode: omo login");
    }
    const tokens = await login(cfg.username, cfg.password, cfg.deviceId);
    cfg = { ...cfg, ...tokens };
    await config.save(cfg);
  }
  return cfg.accessToken!;
}

export type RequestOpts = { method?: string; body?: unknown };

export async function request<T>(path: string, opts: RequestOpts = {}): Promise<T> {
  const token = await ensureToken();
  return raw<T>(path, { ...opts, token });
}
