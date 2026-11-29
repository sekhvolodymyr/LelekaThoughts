"use client";
import { listPosts } from "@/lib/leleka/api/posts";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/leleka/api/supabase";
import { type Post } from "@/lib/leleka/types";
import { useApp } from "@/components/leleka/provider";
import { Blank } from "@/components/leleka/ui";
import { PostCard } from "@/components/leleka/post-card";
import type { ComposeOptions } from "@/components/leleka/composer";
import { type PageProps } from "@/components/leleka/shared/page-props";
import { PageTitle } from "@/components/leleka/shared/page-title";

export function ThreadPage({
  id,
  focus,
  single = false,
  ...props
}: PageProps & { id: string; focus?: string; single?: boolean }) {
  const { t, posts, threads, series, refresh } = useApp();
  const [items, setItems] = useState<Post[]>([]),
    [busy, setBusy] = useState(true),
    [limit, setLimit] = useState(18),
    [error, setError] = useState(""),
    [title, setTitle] = useState("");
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    setBusy(true);
    (async () => {
      const { data, error } = await listPosts({
        limit,
        ...(single ? { id } : { threadId: id }),
      });
      if (error) throw error;
      if (active) {
        setItems(data || []);
        if (!single) {
          const { data: th } = await supabase
            .from("threads")
            .select("title")
            .eq("id", id)
            .maybeSingle();
          if (active) setTitle(th?.title || t("Ланцюжки"));
        }
      }
    })()
      .catch((e) => active && setError(e.message))
      .finally(() => active && setBusy(false));
    return () => {
      active = false;
    };
  }, [id, single, limit, posts]);
  useEffect(() => {
    if (focus && !busy) {
      const element = document.getElementById(`post-${focus}`);
      if (element) element.scrollIntoView({ block: "start" });
      else if (items.length === limit) setLimit((n) => n + 18);
    }
  }, [focus, busy, items.length, limit]);
  useEffect(() => {
    if (!sentinel.current || items.length < limit || busy) return;
    const observer = new IntersectionObserver((e) => {
      if (e[0].isIntersecting) setLimit((n) => n + 18);
    });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [items.length, limit, busy]);
  return (
    <>
      <PageTitle
        title={single ? t("Пост") : title || t("Ланцюжки")}
        back={() => props.navigate("/feed")}
      />
      {!single &&
        series
          .filter((s) => s.thread_id === id)
          .map((s) => (
            <button
              className="series-banner"
              key={s.id}
              onClick={() => props.navigate(`/series/${s.id}`)}
            >
              <span>{s.title}</span>
              {t("Дивитися процес")}
              <ArrowUpRight size={16} />
            </button>
          ))}
      {error && <p className="error-text section-pad">{error}</p>}
      {items.map((p) => (
        <div key={p.id}>
          <PostCard
            post={p}
            {...props}
            openComments={single || focus === p.id}
          />
        </div>
      ))}
      {busy && !items.length && <Blank title="Завантаження…" />}
      {!busy && !items.length && <Blank title="Немає результатів" />}
      <div ref={sentinel} />
      <ThreadContinue
        post={items.filter((p) => !p.deleted).at(-1)}
        compose={props.compose}
      />
    </>
  );
}
function ThreadContinue({
  post,
  compose,
}: {
  post?: Post;
  compose: (o: ComposeOptions) => void;
}) {
  const { user, t } = useApp();
  return post && post.author_id === user?.id ? (
    <div className="section-pad">
      <Button variant="outline" onClick={() => compose({ parent: post })}>
        <Plus size={17} />
        {t("Продовжити")}
      </Button>
    </div>
  ) : null;
}
