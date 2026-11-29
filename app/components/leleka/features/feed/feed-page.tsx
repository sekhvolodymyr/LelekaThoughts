"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { type Post } from "@/lib/leleka/types";
import { useApp } from "@/components/leleka/provider";
import { Avatar, Blank } from "@/components/leleka/ui";
import { PostCard } from "@/components/leleka/post-card";
import { StoryStrip } from "@/components/leleka/stories";
import { type PageProps } from "@/components/leleka/shared/page-props";
import { PageTitle } from "@/components/leleka/shared/page-title";

export function Feed(props: PageProps) {
  const {
    t,
    posts,
    loading,
    error,
    refresh,
    me,
    follows,
    user,
    hasMore,
    loadMore,
  } = useApp();
  const [tab, setTab] = useState("for-you");
  const sentinel = useRef<HTMLDivElement>(null);
  const visible = useMemo(() => {
    const list = posts.filter((p) => !p.deleted || p.thread_id);
    if (tab === "following")
      return list.filter(
        (p) =>
          follows.some(
            (f) => f.follower_id === user?.id && f.following_id === p.author_id,
          ) ||
          p.reposts?.some((r) =>
            follows.some(
              (f) => f.follower_id === user?.id && f.following_id === r.user_id,
            ),
          ),
      );
    return [...list].sort((a, b) => {
      const match = (p: Post) =>
        p.topics.some((topic) => me?.interests.includes(topic)) ? 1 : 0;
      return (
        match(b) - match(a) ||
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [posts, tab, me, follows, user]);
  useEffect(() => {
    if (!sentinel.current || !hasMore || loading) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { rootMargin: "160px" },
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [hasMore, posts.length, loading]);
  return (
    <>
      <PageTitle title={t("Стрічка")} />
      <div className="tabs feed-tabs">
        <button
          className={tab === "for-you" ? "selected" : ""}
          onClick={() => setTab("for-you")}
        >
          {t("Для тебе")}
        </button>
        <button
          className={tab === "following" ? "selected" : ""}
          onClick={() => setTab("following")}
        >
          {t("Підписки")}
        </button>
      </div>
      <StoryStrip
        onCreate={() => props.compose({ kind: "story" })}
        onOpen={props.openStories}
      />
      <button className="inline-composer" onClick={() => props.compose({})}>
        <Avatar profile={me} />
        <span>{t("З чого починається твоя ідея?")}</span>
        <Plus size={19} />
      </button>
      {error ? (
        <Blank title="Не вдалося завантажити дані" description={error}>
          <Button onClick={() => void refresh()}>{t("Спробувати ще")}</Button>
        </Blank>
      ) : loading ? (
        <div className="loading-feed">
          {[1, 2].map((i) => (
            <div key={i}>
              <Skeleton className="h-10 w-40" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-56 w-full" />
            </div>
          ))}
        </div>
      ) : visible.length ? (
        visible.map((p) => <PostCard key={p.id} post={p} {...props} />)
      ) : (
        <Blank
          description={
            tab === "following"
              ? "Підписуйтесь на креаторів, щоб бачити їхні пости тут."
              : "Додайте першу публікацію"
          }
        />
      )}
      {hasMore && (
        <div ref={sentinel} className="load-more">
          <Button variant="ghost" onClick={loadMore}>
            {t("Завантажити ще")}
          </Button>
        </div>
      )}
    </>
  );
}
