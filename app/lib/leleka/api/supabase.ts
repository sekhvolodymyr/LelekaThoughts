import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, PUBLIC_KEY } from "../config";

export const supabase = createClient(SUPABASE_URL, PUBLIC_KEY, {
  global: { headers: { "x-client-info": "leleka-web paid-content/1" } },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
