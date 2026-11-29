import { supabase } from "./supabase";

export async function action(
  name: string,
  payload: Record<string, unknown> = {},
) {
  const { data, error } = await supabase.rpc("app_action", {
    action: name,
    payload,
  });
  if (error) throw new Error(error.message);
  return data;
}
