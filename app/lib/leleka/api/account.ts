import { supabase } from "./supabase";

const PUBLIC_ANON_JWT =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdscXNheXhqdnZua21oZWp1cWp6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQxNjk4MDEsImV4cCI6MjEwOTc0NTgwMX0.A0HZDgs3VJQ316kxIE0RHX1EraVAMYnqhZ38A19EDcs";
export async function accountAction(payload: Record<string, unknown>) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const response = await fetch("/api/account", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token || PUBLIC_ANON_JWT}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as {
    error?: string;
    session: { access_token: string; refresh_token: string };
    ok?: boolean;
  };
  if (!response.ok) throw new Error(data.error || "Не вдалося виконати дію");
  return data;
}
