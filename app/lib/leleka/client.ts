// Compatibility exports. Internal modules import their specific API directly.
export { SUPABASE_URL, PUBLIC_KEY } from "./config";
export { supabase } from "./api/supabase";
export { action } from "./api/actions";
export { accountAction } from "./api/account";
export { upload, removeMedia } from "./api/media";
