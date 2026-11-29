"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/lib/leleka/api/supabase";
import { upload } from "@/lib/leleka/api/media";
import { accountAction } from "@/lib/leleka/api/account";
import { TOPICS } from "@/lib/leleka/types";
import { useApp } from "@/components/leleka/provider";
import { ThemePicker } from "@/components/leleka/theme-picker";
import { Avatar, Blank, FormField, Modal } from "@/components/leleka/ui";
import { type PageProps } from "@/components/leleka/shared/page-props";
import { PageTitle } from "@/components/leleka/shared/page-title";

export function SettingsPage({ navigate }: PageProps) {
  const {
    me,
    t,
    user,
    language,
    theme,
    setLanguage,
    mutate,
    blocks,
    profiles,
  } = useApp();
  const [name, setName] = useState(me?.display_name || ""),
    [bio, setBio] = useState(me?.bio || ""),
    [website, setWebsite] = useState(me?.website || ""),
    [interests, setInterests] = useState(me?.interests || []),
    [busy, setBusy] = useState(false),
    [deleting, setDeleting] = useState(false),
    [password, setPassword] = useState(""),
    [deleteText, setDeleteText] = useState(""),
    [error, setError] = useState("");
  if (!me || !user) return <Blank title="Увійдіть, щоб долучитися" />;
  return (
    <>
      <PageTitle
        title={t("Налаштування")}
        back={() => navigate(`/profile/${me.id}`)}
      />
      <form
        className="form-stack section-pad"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await mutate("profile", {
              display_name: name,
              bio,
              website,
              interests,
              language,
              theme,
            });
            toast.success(t("Збережено"));
          } catch {
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="profile-avatar-edit">
          <Avatar profile={me} size={72} />
          <label className="upload-button">
            {t("Фото")}
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const media = await upload(file, user.id);
                  await mutate("profile", { avatar: media.src });
                  toast.success(t("Збережено"));
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : String(e));
                }
              }}
            />
          </label>
        </div>
        <FormField label={t("Ім’я")}>
          <input
            required
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
          />
        </FormField>
        <FormField label={t("Біо")}>
          <textarea
            value={bio}
            maxLength={240}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
          />
        </FormField>
        <FormField label={t("Посилання")}>
          <input
            type="url"
            value={website}
            maxLength={500}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://"
          />
        </FormField>
        <fieldset>
          <legend>{t("Ваші теми")}</legend>
          <div className="topic-options">
            {TOPICS.map((topic) => (
              <button
                type="button"
                className={interests.includes(topic) ? "chip active" : "chip"}
                aria-pressed={interests.includes(topic)}
                key={topic}
                onClick={() =>
                  setInterests((v) =>
                    v.includes(topic)
                      ? v.filter((x) => x !== topic)
                      : [...v, topic],
                  )
                }
              >
                {t(topic)}
              </button>
            ))}
          </div>
        </fieldset>
        <FormField label={t("Мова")}>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as any)}
          >
            <option value="uk">Українська</option>
            <option value="en">English</option>
          </select>
        </FormField>
        <ThemePicker />
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate("/billing")}
        >
          {t("Монетизація та покупки")}
        </Button>
        <Button type="submit" disabled={busy}>
          {t(busy ? "Зберігаємо…" : "Зберегти")}
        </Button>
        {blocks.length > 0 && (
          <section>
            <h2>{t("Заблоковані користувачі")}</h2>
            {blocks.map((id) => (
              <div className="person-row" key={id}>
                <span>
                  {profiles.find((p) => p.id === id)?.display_name || id}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void mutate("block", { id }).catch(() => {})}
                >
                  {t("Розблокувати")}
                </Button>
              </div>
            ))}
          </section>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            void supabase.auth.signOut().then(() => navigate("/feed"))
          }
        >
          {t("Вийти")}
        </Button>
        <button
          type="button"
          className="danger-link"
          onClick={() => setDeleting(true)}
        >
          {t("Видалити акаунт")}
        </button>
      </form>
      <Modal
        open={deleting}
        onClose={() => setDeleting(false)}
        title={t("Видалити акаунт")}
        description={
          language === "uk"
            ? "Профіль, пости й медіа будуть видалені. Співрозмовники збережуть історію чатів."
            : "Your profile, posts and media will be deleted. Other people keep their chat history."
        }
      >
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              if (password) {
                const { error } = await supabase.auth.signInWithPassword({
                  email: user.email!,
                  password,
                });
                if (error) throw error;
              }
              await accountAction({ action: "delete_account" });
              await supabase.auth.signOut();
              setDeleting(false);
              navigate("/feed");
            } catch (e) {
              setError(e instanceof Error ? e.message : String(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <FormField label={t("Пароль")}>
            <input
              type="password"
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>
          <p className="muted">
            {language === "uk"
              ? "Для входу через Google або код повторно увійдіть перед видаленням. Для підтвердження введіть DELETE."
              : "For Google or email-code accounts, sign in again first. Type DELETE to confirm."}
          </p>
          <input
            required
            pattern="DELETE"
            aria-label="DELETE"
            placeholder="DELETE"
            value={deleteText}
            onChange={(e) => setDeleteText(e.target.value)}
          />
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <Button
            type="submit"
            variant="destructive"
            disabled={busy || deleteText !== "DELETE"}
          >
            {t("Видалити акаунт")}
          </Button>
        </form>
      </Modal>
    </>
  );
}
