"use client";
import { Plus } from "lucide-react";
import { type Profile } from "@/lib/leleka/types";
import { useApp } from "@/components/leleka/provider";
import { Avatar } from "@/components/leleka/ui";
import { type Navigate } from "@/components/leleka/post-card";

export function PersonRow({
  person,
  navigate,
}: {
  person: Profile;
  navigate: Navigate;
}) {
  const { follows, user, t, mutate } = useApp();
  const followed = follows.some(
    (f) => f.follower_id === user?.id && f.following_id === person.id,
  );
  return (
    <div className="person-row">
      <button onClick={() => navigate(`/profile/${person.id}`)}>
        <Avatar profile={person} size={44} />
      </button>
      <button
        className="person-row-text"
        onClick={() => navigate(`/profile/${person.id}`)}
      >
        <strong>{person.display_name}</strong>
        <small>{person.interests.join(", ") || `@${person.username}`}</small>
      </button>
      {user?.id !== person.id && (
        <button
          className={followed ? "follow-small active" : "follow-small"}
          aria-label={t(followed ? "Ви підписані" : "Підписатися")}
          onClick={() =>
            void mutate("follow", { id: person.id }).catch(() => {})
          }
        >
          {followed ? "✓" : <Plus size={17} />}
        </button>
      )}
    </div>
  );
}
