import { supabase } from "./supabase";
import { SUPABASE_URL, PUBLIC_KEY } from "../config";

export async function billingAction(
  action: string,
  payload: Record<string, unknown> = {},
) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw Error("Увійдіть до акаунта");
  const response = await fetch(`${SUPABASE_URL}/functions/v1/billing`, {
    method: "POST",
    headers: {
      apikey: PUBLIC_KEY,
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, ...payload }),
  });
  const data = (await response.json()) as Record<string, any>;
  if (!response.ok) throw Error(data.error || "Платіжний сервіс ще готується");
  return data;
}
export const price = (cents: number) =>
  new Intl.NumberFormat("uk-UA", {
    style: "currency",
    currency: "UAH",
    maximumFractionDigits: 2,
  }).format(cents / 100);
