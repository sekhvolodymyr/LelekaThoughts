"use client";
import { useMemo } from "react";
import { CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type Notice } from "@/lib/leleka/types";
import { useApp } from "@/components/leleka/provider";
import { Avatar, Blank, ago } from "@/components/leleka/ui";
import { type PageProps } from "@/components/leleka/shared/page-props";
import { PageTitle } from "@/components/leleka/shared/page-title";

export function NotificationsPage({ navigate }: PageProps) {
  const { t, notices, profiles, mutate, language } = useApp();
  const groups = useMemo(() => {
    const map = new Map<string, Notice[]>();
    notices.forEach((n) => {
      const key = n.kind + ":" + n.target + ":" + n.created_at.slice(0, 10);
      map.set(key, [...(map.get(key) || []), n]);
    });
    return [...map.values()];
  }, [notices]);
  const verbs: Record<string, [string, string]> = {
    like: ["вподобали ваш пост", "liked your post"],
    repost: ["поширили ваш пост", "reposted your post"],
    comment: ["прокоментували ваш пост", "commented on your post"],
    reply: ["відповіли на ваш коментар", "replied to your comment"],
    follow: ["підписалися на вас", "followed you"],
    message: ["надіслали повідомлення", "sent you a message"],
  };
  return (
    <>
      <PageTitle title={t("Сповіщення")}>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("Прочитати все")}
          onClick={() => void mutate("read_notifications").catch(() => {})}
        >
          <CheckCheck size={20} />
        </Button>
      </PageTitle>
      {groups.map((group) => {
        const n = group[0],
          people = [...new Set(group.map((x) => x.actor_id))],
          first = profiles.find((p) => p.id === n.actor_id);
        return (
          <button
            className={`notice-row ${group.some((n) => !n.read) ? "unread" : ""}`}
            key={n.id}
            onClick={() =>
              navigate(
                n.kind === "follow"
                  ? `/profile/${n.actor_id}`
                  : n.kind === "message"
                    ? `/messages/chat/${n.target}`
                    : `/post/${n.target}`,
              )
            }
          >
            <Avatar profile={first} />
            <div>
              <p>
                <strong>
                  {first?.display_name || "Leleka"}
                  {people.length > 1
                    ? language === "uk"
                      ? ` та ще ${people.length - 1}`
                      : ` and ${people.length - 1} others`
                    : ""}
                </strong>{" "}
                {verbs[n.kind]?.[language === "uk" ? 0 : 1]}
              </p>
              <small>{ago(n.created_at, language)}</small>
            </div>
            {group.some((n) => !n.read) && <i className="unread-dot" />}
          </button>
        );
      })}
      {!groups.length && <Blank title="Немає нових сповіщень" />}
    </>
  );
}
