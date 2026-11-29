"use client";
import { listPosts } from "@/lib/leleka/api/posts";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { type Post } from "@/lib/leleka/types";
import { useApp } from "@/components/leleka/provider";
import { Blank } from "@/components/leleka/ui";
import { PostCard } from "@/components/leleka/post-card";
import { type PageProps } from "@/components/leleka/shared/page-props";
import { PageTitle } from "@/components/leleka/shared/page-title";

export function SavedPage(props: PageProps) {
  const { t, saves, posts } = useApp();
  const [items, setItems] = useState<Post[]>([]);
  useEffect(() => {
    if (saves.length)
      listPosts({ ids: saves, limit: 100 }).then(({ data, error }) => {
        if (error) toast.error(error.message);
        else setItems(data || []);
      });
    else setItems([]);
  }, [saves, posts]);
  return (
    <>
      <PageTitle title={t("Збережене")} />
      {items.length ? (
        items.map((p) => <PostCard key={p.id} post={p} {...props} />)
      ) : (
        <Blank description="Збережіть пост або ланцюжок, щоб повернутися до нього." />
      )}
    </>
  );
}
