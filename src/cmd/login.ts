import * as api from "../api.ts";
import * as config from "../config.ts";

export async function run(_args: string[]): Promise<void> {
  const cfg = await config.load();
  const username = prompt("CPF:", cfg.username ?? "")?.trim();
  if (!username) throw new Error("CPF obrigatório");

  const exists = await api.checkUsername(username);
  if (!exists) throw new Error("CPF não encontrado");

  const password = prompt("Senha:")?.trim();
  if (!password) throw new Error("senha obrigatória");

  const deviceId = cfg.deviceId ?? config.generateDeviceId();
  const tokens = await api.login(username, password, deviceId);

  await config.save({ ...cfg, username, password, deviceId, ...tokens });
  console.log(`logado como ${username}`);
  console.log(`config: ~/.config/omo/config.json`);
}
