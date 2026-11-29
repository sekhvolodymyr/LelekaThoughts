"use client";
import { EMPTY, loadSnapshot, type Snapshot } from "@/lib/leleka/data/snapshot";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useRef,
} from "react";
import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { action } from "@/lib/leleka/api/actions";
import { supabase } from "@/lib/leleka/api/supabase";
import type { Profile, Thread, Notice, Conversation } from "@/lib/leleka/types";
import { translate, type Language } from "@/lib/leleka/i18n";
import { postMedia } from "@/lib/leleka/media";
import { listPosts } from "@/lib/leleka/api/posts";
import { refreshQueue } from "@/lib/leleka/refresh-queue";
import { normalizeTheme, type ThemeId } from "@/lib/leleka/themes";
type Context = Snapshot & {
  user: User | null;
  me: Profile | null;
  ready: boolean;
  loading: boolean;
  error: string;
  language: Language;
  theme: ThemeId;
  admin: boolean;
  setLanguage: (l: Language) => void;
  setTheme: (t: string) => void;
  t: (s: string) => string;
  refresh: () => Promise<void>;
  mutate: (name: string, p?: Record<string, unknown>) => Promise<any>;
  requireAuth: () => boolean;
  authOpen: boolean;
  setAuthOpen: (v: boolean) => void;
  loadMore: () => void;
  hasMore: boolean;
};
const Ctx = createContext<Context>(null!);
export function Provider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState(EMPTY),
    [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [language, setLang] = useState<Language>("uk"),
    [theme, setThemeState] = useState<ThemeId>("light"),
    [authOpen, setAuthOpen] = useState(false),
    [admin, setAdmin] = useState(false),
    [limit, setLimit] = useState(24),
    [hasMore, setHasMore] = useState(false);
  const t = useCallback((s: string) => translate(language, s), [language]);
  const setLanguage = useCallback((l: Language) => {
    setLang(l);
    localStorage.setItem("leleka.language", l);
    document.documentElement.lang = l;
  }, []);
  const setTheme = useCallback((value: string) => {
    const v = normalizeTheme(value);
    setThemeState(v);
    localStorage.setItem("leleka.theme", v);
    document.documentElement.dataset.theme = v;
  }, []);
  useEffect(() => {
    setLanguage((localStorage.getItem("leleka.language") as Language) || "uk");
    setTheme(localStorage.getItem("leleka.theme") || "light");
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user || null);
      setReady(true);
      if (event === "PASSWORD_RECOVERY") {
        setAuthOpen(true);
        sessionStorage.setItem("leleka.recovery", "1");
      }
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user || null);
      setReady(true);
    });
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => subscription.unsubscribe();
  }, [setLanguage, setTheme]);
  const dataOwner = useRef<string | null | undefined>(undefined);
  const key = `${user?.id || "anon"}:${limit}`;
  const currentKey = useRef(key);
  currentKey.current = key;
  const refreshData = useCallback(async () => {
    const requestedKey = key;
    setError("");
    try {
      const { snapshot, hasMore } = await loadSnapshot(user?.id || null, limit);
      if (currentKey.current !== requestedKey) return;
      dataOwner.current = user?.id || null;
      setHasMore(hasMore);
      setData(snapshot);
    } catch (e) {
      if (currentKey.current === requestedKey)
        setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (currentKey.current === requestedKey) setLoading(false);
    }
  }, [user, limit, key]);
  const scopes = useRef(new Set<string>());
  const loader = useRef(refreshData);
  loader.current = async () => {
    const pending = new Set(scopes.current);
    scopes.current.clear();
    if (pending.has("all")) {
      await refreshData();
      return;
    }
    const requestedKey = key;
    try {
      const patch: Partial<Snapshot> = {};
      await Promise.all([
        pending.has("posts")
          ? (async () => {
              const [p, th] = await Promise.all([
                listPosts({ limit }),
                supabase
                  .from("threads")
                  .select("*")
                  .order("created_at", { ascending: false })
                  .limit(100),
              ]);
              if (p.error || th.error) throw p.error || th.error;
              patch.posts = (p.data || []).map((x: any) => ({
                ...x,
                media: postMedia(x.media),
              }));
              patch.threads = (th.data || []) as Thread[];
            })()
          : Promise.resolve(),
        pending.has("private") && user
          ? (async () => {
              const [n, c, r] = await Promise.all([
                supabase
                  .from("notifications")
                  .select("*")
                  .order("created_at", { ascending: false })
                  .limit(100),
                supabase
                  .from("conversations")
                  .select("*")
                  .order("created_at", { ascending: false }),
                supabase
                  .from("message_reads")
                  .select("conversation_id,last_read_at"),
              ]);
              if (n.error || c.error || r.error)
                throw n.error || c.error || r.error;
              patch.notices = (n.data || []) as Notice[];
              patch.conversations = (c.data || []) as Conversation[];
              patch.reads = r.data || [];
            })()
          : Promise.resolve(),
      ]);
      if (currentKey.current === requestedKey)
        setData((previous) => ({ ...previous, ...patch }));
    } catch (e) {
      if (currentKey.current === requestedKey)
        setError(e instanceof Error ? e.message : String(e));
    }
  };
  const queue = useRef<ReturnType<typeof refreshQueue> | null>(null);
  const refresh = useCallback((scope = "all") => {
    scopes.current.add(scope);
    queue.current ??= refreshQueue(() => loader.current());
    return queue.current.request();
  }, []);
  useEffect(() => {
    return () => {
      queue.current?.stop();
      queue.current = null;
    };
  }, []);
  useEffect(() => {
    setData(EMPTY);
    setLoading(true);
  }, [user?.id]);
  useEffect(() => {
    if (ready) void refresh();
  }, [ready, key, refresh]);
  useEffect(() => {
    if (!ready) return;
    const channel = supabase
      .channel("leleka-updates")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "paid_previews" },
        () => void refresh("posts"),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "posts" },
        () => void refresh("posts"),
      );
    if (user) {
      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${user.id}`,
        },
        () => void refresh("private"),
      );
      supabase.rpc("my_admin_status").then(({ data }) => setAdmin(!!data));
    } else setAdmin(false);
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, ready, refresh]);
  const requireAuth = () => {
    if (!user) {
      setAuthOpen(true);
      return false;
    }
    return true;
  };
  const mutate = async (name: string, p: Record<string, unknown> = {}) => {
    if (!requireAuth()) return null;
    try {
      const result = await action(name, p);
      if (!["draft", "view_story", "upload_status"].includes(name))
        await refresh();
      return result;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
      throw e;
    }
  };
  const visibleData = dataOwner.current === (user?.id || null) ? data : EMPTY;
  const value: Context = {
    ...visibleData,
    user,
    me: visibleData.profiles.find((p) => p.id === user?.id) || null,
    ready,
    loading,
    error,
    language,
    theme,
    admin,
    setLanguage,
    setTheme,
    t,
    refresh,
    mutate,
    requireAuth,
    authOpen,
    setAuthOpen,
    loadMore: () => setLimit((n) => n + 24),
    hasMore,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useApp = () => useContext(Ctx);
