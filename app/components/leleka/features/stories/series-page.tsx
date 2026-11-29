"use client";
import { MediaThumb } from "@/components/leleka/private-media";
import { validMedia } from "@/lib/leleka/media";
import { useEffect, useState } from "react";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/leleka/api/supabase";
import { type Story } from "@/lib/leleka/types";
import { useApp } from "@/components/leleka/provider";
import { Blank } from "@/components/leleka/ui";
import { type PageProps } from "@/components/leleka/shared/page-props";
import { PageTitle } from "@/components/leleka/shared/page-title";

export function SeriesPage({ id, ...props }: PageProps & { id: string }) {
  const { series, stories, profiles, t } = useApp();
  const [collection, setCollection] = useState(series.find((s) => s.id === id));
  const [items, setItems] = useState<Story[]>(
    stories.filter((s) => validMedia(s.media) && s.series_id === id),
  );
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([
      supabase.from("series").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("stories")
        .select("*")
        .eq("series_id", id)
        .order("created_at"),
    ]).then(([s, st]) => {
      if (s.error || st.error) setError(s.error?.message || st.error!.message);
      setCollection(s.data as any);
      setItems((st.data || []).filter((s) => validMedia(s.media)));
    });
  }, [id, series, stories]);
  return (
    <>
      <PageTitle
        title={collection?.title || t("Серії")}
        back={() => props.navigate("/feed")}
      />
      {error && <p className="error-text">{error}</p>}
      {collection && (
        <section className="section-pad">
          <p className="muted">
            {profiles.find((p) => p.id === collection.author_id)?.display_name}
          </p>
          {collection.thread_id && (
            <Button
              variant="outline"
              onClick={() => props.navigate(`/thread/${collection.thread_id}`)}
            >
              <Link2 size={17} />
              {t("Читати ланцюжок")}
            </Button>
          )}
          <div className="series-grid">
            {items.map((s, i) => (
              <button
                key={s.id}
                onClick={() => props.openStories(items.slice(i))}
              >
                <MediaThumb media={s.media} alt={s.caption || t("Сторіс")} />
                <span>
                  {i + 1}. {s.caption}
                </span>
              </button>
            ))}
          </div>
          {!items.length && <Blank />}
        </section>
      )}
    </>
  );
}
