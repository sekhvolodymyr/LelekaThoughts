"use client";
import { listPosts } from "@/lib/leleka/api/posts";
import { useEffect, useState } from "react";
import { ArrowUpRight, Search, Link2 } from "lucide-react";
import { supabase } from "@/lib/leleka/api/supabase";
import { useApp } from "@/components/leleka/provider";
import { Blank } from "@/components/leleka/ui";
import { PostCard } from "@/components/leleka/post-card";
import { type PageProps } from "@/components/leleka/shared/page-props";
import { PageTitle } from "@/components/leleka/shared/page-title";
import { PersonRow } from "@/components/leleka/shared/person-row";

export function SearchPage(props: PageProps) {
  const { t, profiles, posts, threads, series, stories, language } = useApp();
  const [query, setQuery] = useState(""),
    [tab, setTab] = useState("people"),
    [results, setResults] = useState<any[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setBusy(true);
      setError("");
      try {
        const cleaned = query.trim().replace(/[%_,()]/g, " ");
        let request: any;
        if (tab === "people")
          request = supabase
            .from("profiles")
            .select("*")
            .or(
              `display_name.ilike.%${cleaned}%,username.ilike.%${cleaned.replace(/^@/, "")}%`,
            )
            .limit(40);
        else if (tab === "posts")
          request = listPosts({ text: cleaned, limit: 40 });
        else
          request = supabase
            .from(tab === "threads" ? "threads" : "series")
            .select("*")
            .ilike("title", `%${cleaned}%`)
            .limit(40);
        const { data, error } = await request;
        if (error) throw error;
        if (active) setResults(data || []);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setBusy(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, tab]);
  return (
    <>
      <PageTitle title={t("Пошук")} />
      <div className="search-box">
        <Search size={19} />
        <input
          autoFocus
          aria-label={t("Пошук")}
          placeholder={t("Пошук…")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="tabs">
        {["people", "posts", "threads", "series"].map((v, i) => (
          <button
            key={v}
            className={tab === v ? "selected" : ""}
            onClick={() => setTab(v)}
          >
            {t(["Люди", "Пости", "Ланцюжки", "Серії"][i])}
          </button>
        ))}
      </div>
      {error && (
        <p className="error-text section-pad" role="alert">
          {error}
        </p>
      )}
      {busy ? (
        <Blank title="Завантаження…" />
      ) : results.length ? (
        <div className={tab === "posts" ? "" : "section-pad"}>
          {results.map((item) =>
            tab === "people" ? (
              <PersonRow
                key={item.id}
                person={item}
                navigate={props.navigate}
              />
            ) : tab === "posts" ? (
              <PostCard key={item.id} post={item} {...props} />
            ) : (
              <button
                className="collection-row"
                key={item.id}
                onClick={() =>
                  props.navigate(
                    `/${tab === "threads" ? "thread" : "series"}/${item.id}`,
                  )
                }
              >
                <Link2 size={20} />
                <div>
                  <strong>{item.title}</strong>
                  <small>
                    {
                      profiles.find((p) => p.id === item.author_id)
                        ?.display_name
                    }
                  </small>
                </div>
                <ArrowUpRight size={17} />
              </button>
            ),
          )}
        </div>
      ) : (
        <Blank title="Немає результатів" />
      )}
    </>
  );
}
