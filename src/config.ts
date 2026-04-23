const CONFIG_DIR = `${Deno.env.get("HOME")}/.config/omo`;
const CONFIG_PATH = `${CONFIG_DIR}/config.json`;

export type Config = {
  username?: string;
  password?: string;
  deviceId?: string;
  accessToken?: string;
  accessTokenExpiresIn?: number;
  refreshToken?: string;
  refreshTokenExpiresIn?: number;
  laundryId?: string;
  laundryCode?: string;
};

export async function load(): Promise<Config> {
  try {
    return JSON.parse(await Deno.readTextFile(CONFIG_PATH));
  } catch (e) {
    if (e instanceof Deno.errors.NotFound) return {};
    throw e;
  }
}

export async function save(cfg: Config): Promise<void> {
  await Deno.mkdir(CONFIG_DIR, { recursive: true });
  await Deno.writeTextFile(CONFIG_PATH, JSON.stringify(cfg, null, 2));
  await Deno.chmod(CONFIG_PATH, 0o600);
}

export function generateDeviceId(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}
