"use client";
import { useEffect, useRef, useState } from "react";
import { Send, Plus, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/leleka/api/supabase";
import type { Message } from "@/lib/leleka/types";
import { useApp } from "./provider";
import { Avatar, Blank, Modal } from "./ui";
import { PageTitle } from "@/components/leleka/shared/page-title";
import { type PageProps } from "@/components/leleka/shared/page-props";
export function MessagesPage({
  path,
  ...props
}: PageProps & { path: string[] }) {
  const { t, user, profiles, conversations, mutate, language, requireAuth } =
    useApp();
  const mode = path[0] || "",
    target = path[1];
  const [items, setItems] = useState<Message[]>([]),
    [text, setText] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [newOpen, setNewOpen] = useState(false),
    [query, setQuery] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const selected =
    mode === "chat"
      ? conversations.find((c) => c.id === target)
      : mode === "to"
        ? conversations.find(
            (c) => c.member_a === target || c.member_b === target,
          )
        : undefined;
  const recipient =
    mode === "to"
      ? target
      : selected?.member_a === user?.id
        ? selected?.member_b
        : selected?.member_a;
  const person = profiles.find((p) => p.id === recipient);
  const sharing = mode === "share-post" || mode === "share-series";
  const pending = selected?.status === "pending",
    incoming = pending && selected.initiator !== user?.id;
  useEffect(() => {
    setError("");
    setItems([]);
    setText("");
    if (!user || !selected) return;
    let active = true;
    const load = async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", selected.id)
        .order("created_at", { ascending: false })
        .limit(300);
      if (!active) return;
      if (error) setError(error.message);
      else {
        setItems((data || []).reverse());
        void mutate("read_chat", { id: selected.id }).catch(() => {});
      }
    };
    void load();
    const channel = supabase
      .channel(`chat:${selected.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${selected.id}`,
        },
        () => void load(),
      )
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [selected?.id, user?.id]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [items.length]);
  useEffect(() => {
    if (!recipient || !user) return;
    setText(
      localStorage.getItem(`leleka.message.v1:${user.id}:${recipient}`) || "",
    );
    const sync = () => setError(!navigator.onLine ? t("Немає інтернету") : "");
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, [recipient, user?.id]);
  const change = (value: string) => {
    setText(value);
    if (user && recipient)
      localStorage.setItem(`leleka.message.v1:${user.id}:${recipient}`, value);
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth() || !recipient) return;
    if (!navigator.onLine) {
      setError(t("Немає інтернету"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await mutate("send", {
        recipient_id: recipient,
        body: text,
      });
      change("");
      if (result) {
        const { data } = await supabase
          .from("messages")
          .select("*")
          .eq("conversation_id", result.id)
          .order("created_at", { ascending: false })
          .limit(300);
        setItems((data || []).reverse());
        props.navigate(`/messages/chat/${result.id}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const pick = async (id: string) => {
    setNewOpen(false);
    if (sharing) {
      setBusy(true);
      try {
        const result = await mutate("send", {
          recipient_id: id,
          body: t(mode === "share-post" ? "Поширити пост" : "Поширити серію"),
          ...(mode === "share-post"
            ? { share_post: target }
            : { share_series: target }),
        });
        if (result) props.navigate(`/messages/chat/${result.id}`);
      } catch {
      } finally {
        setBusy(false);
      }
    } else props.navigate(`/messages/to/${id}`);
  };
  const candidates = profiles.filter(
    (p) =>
      p.id !== user?.id &&
      !p.is_demo &&
      (p.display_name + " " + p.username)
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        title={person?.display_name || t("Повідомлення")}
        back={recipient ? () => props.navigate("/messages") : undefined}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("Новий діалог")}
          onClick={() => setNewOpen(true)}
        >
          <Plus size={21} />
        </Button>
      </PageTitle>
      {recipient ? (
        <div className="chat-view">
          <div className="chat-person">
            <Avatar profile={person} size={35} />
            <span>@{person?.username || t("Видалений користувач")}</span>
          </div>
          {pending && (
            <div className="request-banner">
              <strong>
                {t(incoming ? "Запит на спілкування" : "Очікує на прийняття")}
              </strong>
              {incoming && (
                <div className="inline">
                  <Button
                    size="sm"
                    onClick={() =>
                      void mutate("accept_chat", {
                        id: selected.id,
                        accept: true,
                      }).catch(() => {})
                    }
                  >
                    {t("Прийняти")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void mutate("accept_chat", {
                        id: selected.id,
                        accept: false,
                      }).catch(() => {})
                    }
                  >
                    {t("Відхилити")}
                  </Button>
                </div>
              )}
            </div>
          )}
          <div className="chat-history" aria-live="polite">
            {items.map((m) => (
              <div
                className={
                  m.sender_id === user?.id
                    ? "chat-message mine"
                    : "chat-message"
                }
                key={m.id}
              >
                <p>{m.body}</p>
                {m.share_post && (
                  <button
                    className="chat-share"
                    onClick={() => props.navigate(`/post/${m.share_post}`)}
                  >
                    {t("Пост")} ↗
                  </button>
                )}
                {m.share_series && (
                  <button
                    className="chat-share"
                    onClick={() => props.navigate(`/series/${m.share_series}`)}
                  >
                    {t("Серія сторіс")} ↗
                  </button>
                )}
                <time>
                  {new Date(m.created_at).toLocaleTimeString(
                    language === "uk" ? "uk-UA" : "en-GB",
                    { hour: "2-digit", minute: "2-digit" },
                  )}
                </time>
              </div>
            ))}
            {!items.length && <Blank title="Новий діалог" />}
            <div ref={bottom} />
          </div>
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
          {selected?.status === "declined" ? (
            <p className="muted section-pad">{t("Запит відхилено")}</p>
          ) : (
            <form className="message-form" onSubmit={send}>
              <textarea
                aria-label={t("Напишіть повідомлення…")}
                placeholder={t("Напишіть повідомлення…")}
                value={text}
                maxLength={4000}
                rows={2}
                onChange={(e) => change(e.target.value)}
                disabled={!!pending && (!!incoming || items.length > 0)}
              />
              <Button
                type="submit"
                size="icon"
                disabled={
                  busy ||
                  !text.trim() ||
                  (!!pending && (!!incoming || items.length > 0))
                }
                aria-label={t("Надіслати")}
              >
                <Send size={19} />
              </Button>
            </form>
          )}
        </div>
      ) : (
        <>
          {sharing && (
            <div className="section-pad">
              <p>
                {t(mode === "share-post" ? "Поширити пост" : "Поширити серію")}
              </p>
              <input
                aria-label={t("Пошук")}
                placeholder={t("Пошук…")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {candidates.map((p) => (
                <button
                  className="conversation-row"
                  disabled={busy}
                  key={p.id}
                  onClick={() => void pick(p.id)}
                >
                  <Avatar profile={p} />
                  <strong>{p.display_name}</strong>
                </button>
              ))}
            </div>
          )}
          {!sharing &&
            conversations.map((c) => {
              const other = c.member_a === user?.id ? c.member_b : c.member_a;
              const p = profiles.find((p) => p.id === other);
              return (
                <button
                  className="conversation-row"
                  key={c.id}
                  onClick={() => props.navigate(`/messages/chat/${c.id}`)}
                >
                  <Avatar profile={p} />
                  <div>
                    <strong>
                      {p?.display_name || t("Видалений користувач")}
                    </strong>
                    <small>
                      {c.status === "pending"
                        ? t(
                            c.initiator === user?.id
                              ? "Очікує на прийняття"
                              : "Запит на спілкування",
                          )
                        : `@${p?.username || "deleted"}`}
                    </small>
                  </div>
                  <MessageCircle size={18} />
                </button>
              );
            })}
          {!sharing && !conversations.length && (
            <Blank
              title="Новий діалог"
              description="Почніть із пошуку людини або відкрийте її профіль."
            >
              <Button onClick={() => setNewOpen(true)}>
                {t("Новий діалог")}
              </Button>
            </Blank>
          )}
        </>
      )}
      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title={t("Новий діалог")}
      >
        <input
          aria-label={t("Пошук")}
          placeholder={t("Пошук…")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="recipient-list">
          {candidates.map((p) => (
            <button
              className="conversation-row"
              key={p.id}
              onClick={() => void pick(p.id)}
            >
              <Avatar profile={p} />
              <div>
                <strong>{p.display_name}</strong>
                <small>@{p.username}</small>
              </div>
            </button>
          ))}
          {!candidates.length && <Blank title="Немає результатів" />}
        </div>
      </Modal>
    </>
  );
}
