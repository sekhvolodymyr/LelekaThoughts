"use client";
import { useEffect, useState } from "react";
import {
  Home,
  Search,
  Bell,
  Mail,
  Bookmark,
  UserRound,
  Plus,
  Palette,
  Globe,
  Menu,
  Settings,
  Shield,
  WifiOff,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { Provider, useApp } from "./provider";
import { Avatar, Blank, Stork, Modal } from "./ui";
import { AuthDialog } from "./auth";
import { BillingPage } from "./billing";
import { ThemePicker } from "./theme-picker";
import { THEMES } from "@/lib/leleka/themes";
import { Composer, type ComposeOptions } from "./composer";
import { StoryViewer } from "./stories";
import { Feed } from "@/components/leleka/features/feed/feed-page";
import { SearchPage } from "@/components/leleka/features/search/search-page";
import { ProfilePage } from "@/components/leleka/features/profile/profile-page";
import { ThreadPage } from "@/components/leleka/features/threads/thread-page";
import { SeriesPage } from "@/components/leleka/features/stories/series-page";
import { SavedPage } from "@/components/leleka/features/saved/saved-page";
import { NotificationsPage } from "@/components/leleka/features/notifications/notifications-page";
import { SettingsPage } from "@/components/leleka/features/settings/settings-page";
import { AdminPage } from "@/components/leleka/features/admin/admin-page";
import { PersonRow } from "@/components/leleka/shared/person-row";
import { MessagesPage } from "./messages";
import { MyBlog } from "./my-blog";
import type { Story } from "@/lib/leleka/types";
const NAV = [
  ["feed", "Стрічка", Home],
  ["search", "Пошук", Search],
  ["notifications", "Сповіщення", Bell],
  ["messages", "Повідомлення", Mail],
  ["saved", "Збережене", Bookmark],
  ["blog", "Мій блог", BookOpen],
  ["profile", "Профіль", UserRound],
] as const;
function Shell() {
  const app = useApp();
  const {
    t,
    user,
    me,
    profiles,
    threads,
    notices,
    theme,
    language,
    setLanguage,
    setAuthOpen,
    requireAuth,
    admin,
    loading,
  } = app;
  const [path, setPath] = useState("/feed"),
    [drawer, setDrawer] = useState(false),
    [composeOptions, setComposeOptions] = useState<ComposeOptions | null>(null),
    [storyItems, setStoryItems] = useState<Story[] | null>(null),
    [about, setAbout] = useState(false),
    [themeOpen, setThemeOpen] = useState(false),
    [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => {
      const route = location.hash.slice(1);
      setPath(route.startsWith("/") ? route : "/feed");
      setDrawer(false);
    };
    sync();
    window.addEventListener("hashchange", sync);
    const network = () => setOnline(navigator.onLine);
    network();
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
    };
  }, []);
  const navigate = (next: string) => {
    location.hash = next;
    setPath(next);
    setDrawer(false);
    window.scrollTo({ top: 0 });
  };
  const compose = (options: ComposeOptions) => {
    if (requireAuth()) setComposeOptions(options);
  };
  const parts = path.split("/").filter(Boolean),
    page = parts[0] || "feed";
  const protectedPage =
    [
      "notifications",
      "messages",
      "saved",
      "settings",
      "admin",
      "billing",
      "blog",
    ].includes(page) ||
    (page === "profile" && !parts[1]);
  const props = { navigate, compose, openStories: setStoryItems };
  const unread = notices.filter((n) => !n.read);
  const mine = threads.filter((th) => th.author_id === user?.id).slice(0, 7);
  return (
    <div
      className="app-layout"
      data-ready={app.ready && !loading ? "true" : "false"}
      inert={!app.ready}
    >
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {drawer && (
        <button
          className="drawer-backdrop"
          aria-label={t("Закрити")}
          onClick={() => setDrawer(false)}
        />
      )}
      <aside className={drawer ? "sidebar open" : "sidebar"}>
        <a className="brand" href="#/feed" onClick={() => navigate("/feed")}>
          <Stork />
          <span>LelekaThoughts</span>
        </a>
        <Button className="create-button" size="lg" onClick={() => compose({})}>
          <Plus size={20} />
          {t("Створити")}
        </Button>
        <nav className="main-nav" aria-label="Main navigation">
          {NAV.map(([key, label, Icon]) => (
            <button
              key={key}
              className={page === key ? "nav-item selected" : "nav-item"}
              onClick={() =>
                navigate(
                  key === "profile" && user ? `/profile/${user.id}` : `/${key}`,
                )
              }
            >
              <Icon size={21} />
              <span>{t(label)}</span>
              {(key === "notifications" || key === "messages") &&
                unread.some((n) =>
                  key === "messages"
                    ? n.kind === "message"
                    : n.kind !== "message",
                ) && <i className="unread-dot" />}
            </button>
          ))}
        </nav>
        <section className="my-threads">
          <h2>{t("Мої ланцюжки")}</h2>
          {mine.length ? (
            mine.map((th) => (
              <button
                className="sidebar-thread"
                key={th.id}
                onClick={() => navigate(`/thread/${th.id}`)}
              >
                <span className="thread-mark" />
                <span>{th.title}</span>
              </button>
            ))
          ) : (
            <p>
              {t(
                "Створіть перший ланцюжок через «Продовжити» під власним постом.",
              )}
            </p>
          )}
        </section>
        <div className="sidebar-bottom">
          <button className="utility-row" onClick={() => navigate("/billing")}>
            <Bookmark size={20} />
            <span>{t("Підписки та покупки")}</span>
          </button>
          <button
            className="utility-row"
            onClick={() => setThemeOpen(true)}
            aria-haspopup="dialog"
          >
            <Palette size={20} />
            <span>{t("Тема")}</span>
            <span className="current-theme">
              <i
                style={{
                  background: THEMES.find((option) => option.id === theme)!
                    .preview,
                }}
              />
              {t(THEMES.find((option) => option.id === theme)!.label)}
            </span>
          </button>
          <button
            className="utility-row"
            onClick={() => setLanguage(language === "uk" ? "en" : "uk")}
          >
            <Globe size={20} />
            <span>{language === "uk" ? "Українська" : "English"}</span>
            <span className="language-arrow">⌄</span>
          </button>
          {admin && (
            <button className="utility-row" onClick={() => navigate("/admin")}>
              <Shield size={19} />
              {t("Адмінпанель")}
            </button>
          )}
          <div className="account-row">
            {me ? (
              <>
                <button onClick={() => navigate(`/profile/${me.id}`)}>
                  <Avatar profile={me} size={37} />
                </button>
                <button
                  className="account-name"
                  onClick={() => navigate(`/profile/${me.id}`)}
                >
                  <strong>{me.display_name}</strong>
                  <small>@{me.username}</small>
                </button>
                <button
                  aria-label={t("Налаштування")}
                  onClick={() => navigate("/settings")}
                >
                  <Settings size={18} />
                </button>
              </>
            ) : (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setAuthOpen(true)}
              >
                <UserRound size={18} />
                {t("Увійти")}
              </Button>
            )}
          </div>
        </div>
      </aside>
      <div className="mobile-header">
        <button aria-label={t("Відкрити меню")} onClick={() => setDrawer(true)}>
          <Menu size={22} />
        </button>
        <a href="#/feed" className="mobile-brand">
          <Stork />
          <span>LelekaThoughts</span>
        </a>
        <button aria-label={t("Створити")} onClick={() => compose({})}>
          <Plus size={23} />
        </button>
      </div>
      <main key={user?.id || "anon"} className="main-feed" id="main-content">
        {!online && (
          <div className="offline-banner">
            <WifiOff size={16} />
            {t("Немає інтернету")}
          </div>
        )}
        {protectedPage && !user ? (
          <>
            <header className="page-title">
              <h1>{t(NAV.find((n) => n[0] === page)?.[1] || "Профіль")}</h1>
            </header>
            <Blank title="Увійдіть, щоб долучитися">
              <Button onClick={() => setAuthOpen(true)}>{t("Увійти")}</Button>
            </Blank>
          </>
        ) : page === "feed" ? (
          <Feed {...props} />
        ) : page === "search" ? (
          <SearchPage {...props} />
        ) : page === "profile" ? (
          <ProfilePage id={parts[1] || user!.id} {...props} />
        ) : page === "thread" ? (
          <ThreadPage
            key={parts[1]}
            id={parts[1]}
            focus={parts[2]}
            {...props}
          />
        ) : page === "post" ? (
          <ThreadPage key={parts[1]} id={parts[1]} single {...props} />
        ) : page === "series" ? (
          <SeriesPage id={parts[1]} {...props} />
        ) : page === "saved" ? (
          <SavedPage {...props} />
        ) : page === "notifications" ? (
          <NotificationsPage {...props} />
        ) : page === "messages" ? (
          <MessagesPage path={parts.slice(1)} {...props} />
        ) : page === "blog" ? (
          <MyBlog key={user?.id} />
        ) : page === "billing" ? (
          <BillingPage />
        ) : page === "settings" ? (
          <SettingsPage {...props} />
        ) : page === "admin" ? (
          <AdminPage {...props} />
        ) : (
          <Feed {...props} />
        )}
      </main>
      <aside className="right-rail">
        <button className="rail-search" onClick={() => navigate("/search")}>
          <Search size={19} />
          <span>{t("Пошук креаторів")}</span>
        </button>
        <section>
          <h2>{t("Знайди своїх")}</h2>
          {profiles
            .filter(
              (p) =>
                p.id !== user?.id &&
                !app.follows.some(
                  (f) => f.follower_id === user?.id && f.following_id === p.id,
                ),
            )
            .slice(0, 3)
            .map((p) => (
              <PersonRow key={p.id} person={p} navigate={navigate} />
            ))}
          {!loading && !profiles.length && (
            <p className="muted">{t("Розкажіть про свою ідею")}</p>
          )}
        </section>
        <section className="interests-section">
          <h2>{t("Твої інтереси")}</h2>
          <div className="topic-options">
            {(me?.interests.length
              ? me.interests
              : ["Фото", "Дизайн", "Музика"]
            ).map((topic) => (
              <button
                className="chip"
                key={topic}
                onClick={() =>
                  user ? navigate("/settings") : setAuthOpen(true)
                }
              >
                {t(topic)}
              </button>
            ))}
          </div>
        </section>
        <div className="rail-footer">
          <button onClick={() => setAbout(true)}>
            {t("Про LelekaThoughts")}
          </button>
          <span>© {new Date().getFullYear()} LelekaThoughts</span>
        </div>
      </aside>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {NAV.filter((n) =>
          ["feed", "search", "notifications", "messages", "profile"].includes(
            n[0],
          ),
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            aria-label={t(label)}
            className={page === key ? "active" : ""}
            onClick={() =>
              navigate(
                key === "profile" && user ? `/profile/${user.id}` : `/${key}`,
              )
            }
          >
            <Icon size={23} />
            {key === "messages" && unread.some((n) => n.kind === "message") && (
              <i className="unread-dot" />
            )}
          </button>
        ))}
      </nav>
      <Modal
        open={themeOpen}
        onClose={() => setThemeOpen(false)}
        title={t("Оформлення")}
      >
        <ThemePicker />
        <Button onClick={() => setThemeOpen(false)}>{t("Готово")}</Button>
      </Modal>
      <AuthDialog />
      {composeOptions && (
        <Composer
          options={composeOptions}
          onClose={() => setComposeOptions(null)}
          onPublished={(id) => {
            setComposeOptions(null);
            if (id) navigate(`/post/${id}`);
          }}
        />
      )}
      {storyItems && (
        <StoryViewer
          items={storyItems}
          onClose={() => setStoryItems(null)}
          navigate={navigate}
        />
      )}
      <Modal
        open={about}
        onClose={() => setAbout(false)}
        title="LelekaThoughts"
      >
        <p>
          {language === "uk"
            ? "Місце, де ідеї стають історіями. Діліться творчим процесом, продовжуйте думки в ланцюжках і знаходьте своїх людей."
            : "A place where ideas become stories. Share your creative process, develop ideas in threads, and find your people."}
        </p>
        <p className="muted">
          {language === "uk"
            ? "Від 16 років. Приклади профілів і публікацій позначені як демонстраційні."
            : "Ages 16+. Example profiles and posts are marked as demo content."}
        </p>
      </Modal>
      <Toaster position="bottom-center" />
    </div>
  );
}
export default function LelekaApp() {
  return (
    <Provider>
      <Shell />
    </Provider>
  );
}
