"use client";
import { CreatorSubscription } from "@/components/leleka/billing";
import { MediaThumb } from "@/components/leleka/private-media";
import { listPosts } from "@/lib/leleka/api/posts";
import { validMedia } from "@/lib/leleka/media";
import { useEffect, useState } from "react";
import { ArrowUpRight, Link2, Settings, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/lib/leleka/api/supabase";
import { type Profile, type Post } from "@/lib/leleka/types";
import { useApp } from "@/components/leleka/provider";
import { Avatar, Blank, Modal } from "@/components/leleka/ui";
import { PostCard } from "@/components/leleka/post-card";
import { type PageProps } from "@/components/leleka/shared/page-props";
import { PageTitle } from "@/components/leleka/shared/page-title";

export function ProfilePage({ id, ...props }: PageProps & { id: string }) {
  const app = useApp();
  const {
    t,
    user,
    profiles,
    follows,
    series,
    stories,
    threads,
    mutate,
    language,
    blocks,
  } = app;
  const [tab, setTab] = useState("posts"),
    [person, setPerson] = useState<Profile | null>(null),
    [items, setItems] = useState<Post[]>([]),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [report, setReport] = useState(false),
    [reason, setReason] = useState("");
  const own = id === user?.id;
  useEffect(() => {
    let active = true;
    setBusy(true);
    setError("");
    (async () => {
      const { data: person, error: pError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (pError) throw pError;
      let request: any = listPosts({ authorId: id, limit: 100 });
      if (tab === "reposts") {
        const { data: rs } = await supabase
          .from("reposts")
          .select("post_id")
          .eq("user_id", id);
        request = listPosts({
          ids: (rs || []).map((r) => r.post_id),
          limit: 100,
        });
      }
      const { data, error } = await request;
      if (error) throw error;
      if (active) {
        setPerson(person);
        setItems(data || []);
      }
    })()
      .catch((e) => active && setError(e.message))
      .finally(() => active && setBusy(false));
    return () => {
      active = false;
    };
  }, [id, tab, app.posts, profiles]);
  if (busy && !person) return <Blank title="Завантаження…" />;
  if (!person) return <Blank title="Немає результатів" description={error} />;
  const followed = follows.some(
      (f) => f.follower_id === user?.id && f.following_id === id,
    ),
    collections = series.filter((s) => s.author_id === id);
  const sorted = [...items].sort(
    (a, b) =>
      Number(b.id === person.pinned_post) - Number(a.id === person.pinned_post),
  );
  return (
    <>
      <PageTitle
        title={person.display_name}
        back={() => props.navigate("/feed")}
      >
        {own && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("Налаштування")}
            onClick={() => props.navigate("/settings")}
          >
            <Settings size={20} />
          </Button>
        )}
      </PageTitle>
      <section className="profile-header">
        <CreatorSubscription creatorId={id} />
        <div className="profile-top">
          <Avatar profile={person} size={80} />
          <div>
            <h2>{person.display_name}</h2>
            <p className="muted">@{person.username}</p>
          </div>
        </div>
        {person.is_demo && (
          <span className="demo-label">{t("Демонстраційний профіль")}</span>
        )}
        <p className="profile-bio">{person.bio}</p>
        {person.website && (
          <a
            className="text-link"
            href={person.website}
            target="_blank"
            rel="noreferrer"
          >
            {person.website.replace(/^https?:\/\//, "")}
            <ArrowUpRight size={14} />
          </a>
        )}
        <div className="profile-counts">
          <span>
            <strong>
              {follows.filter((f) => f.following_id === id).length}
            </strong>{" "}
            {t("Підписники")}
          </span>
          <span>
            <strong>
              {follows.filter((f) => f.follower_id === id).length}
            </strong>{" "}
            {t("Підписки профілю")}
          </span>
        </div>
        <div className="profile-buttons">
          {own ? (
            <Button
              variant="outline"
              onClick={() => props.navigate("/settings")}
            >
              {t("Редагувати")}
            </Button>
          ) : (
            <>
              <Button
                onClick={() => void mutate("follow", { id }).catch(() => {})}
              >
                {t(followed ? "Ви підписані" : "Підписатися")}
              </Button>
              {!person.is_demo && (
                <Button
                  variant="outline"
                  onClick={() => props.navigate(`/messages/to/${id}`)}
                >
                  {t("Повідомлення")}
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={() => {
                  if (app.requireAuth()) setReport(true);
                }}
                aria-label={t("Поскаржитися")}
              >
                <Flag size={17} />
              </Button>
              <Button
                variant="ghost"
                onClick={() => void mutate("block", { id }).catch(() => {})}
              >
                {t(blocks.includes(id) ? "Розблокувати" : "Заблокувати")}
              </Button>
            </>
          )}
        </div>
        {collections.length > 0 && (
          <div className="series-shelf">
            {collections.map((s) => (
              <button
                key={s.id}
                onClick={() => props.navigate(`/series/${s.id}`)}
              >
                <div className="series-cover">
                  {stories.find(
                    (st) => validMedia(st.media) && st.series_id === s.id,
                  )?.media.src ? (
                    <MediaThumb
                      media={
                        stories.find(
                          (st) => validMedia(st.media) && st.series_id === s.id,
                        )!.media
                      }
                      alt=""
                    />
                  ) : (
                    <Link2 />
                  )}
                </div>
                <span>{s.title}</span>
              </button>
            ))}
          </div>
        )}
      </section>
      <div className="tabs">
        {["posts", "threads", "reposts"].map((v, i) => (
          <button
            key={v}
            className={tab === v ? "selected" : ""}
            onClick={() => setTab(v)}
          >
            {t(["Пости", "Ланцюжки", "Репости"][i])}
          </button>
        ))}
      </div>
      {error && <p className="error-text">{error}</p>}
      {tab === "threads" ? (
        <div className="section-pad">
          {threads
            .filter((th) => th.author_id === id)
            .map((th) => (
              <button
                className="collection-row"
                key={th.id}
                onClick={() => props.navigate(`/thread/${th.id}`)}
              >
                <Link2 size={20} />
                <div>
                  <strong>{th.title}</strong>
                  <small>{th.topics.map(t).join(" · ")}</small>
                </div>
                <ArrowUpRight size={18} />
              </button>
            ))}
        </div>
      ) : (
        sorted.map((p) => <PostCard key={p.id} post={p} {...props} />)
      )}
      {!busy &&
        (tab === "threads"
          ? !threads.some((th) => th.author_id === id)
          : !items.length) && <Blank />}
      <Modal
        open={report}
        onClose={() => setReport(false)}
        title={t("Поскаржитися")}
      >
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await mutate("report", { id, target_type: "profile", reason });
              setReport(false);
              toast.success(t("Скаргу надіслано"));
            } catch {}
          }}
        >
          <textarea
            required
            maxLength={1000}
            aria-label={t("Поскаржитися")}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button type="submit">{t("Надіслати")}</Button>
        </form>
      </Modal>
    </>
  );
}
