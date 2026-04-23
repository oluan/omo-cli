import * as api from "../api.ts";
import * as config from "../config.ts";

type UnlockResponse = {
  laundry: { id: string; code: string; name: string };
};

export async function run(args: string[]): Promise<void> {
  const code = args[0]?.trim().toUpperCase();
  if (!code) throw new Error("uso: omo pair <CODE>");

  const data = await api.request<UnlockResponse>(`/laundry/${code}/unlock`, { method: "POST" });

  const cfg = await config.load();
  await config.save({
    ...cfg,
    laundryId: data.laundry.id,
    laundryCode: data.laundry.code,
  });
  console.log(`pareado: ${data.laundry.name}`);
  console.log(`id:      ${data.laundry.id}`);
}
