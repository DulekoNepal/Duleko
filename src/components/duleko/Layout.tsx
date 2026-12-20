import { useEffect } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, Briefcase, Globe, Home, MessageSquare, Moon, Sun, User, Users } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar } from "@/components/ui/avatar";
import { useI18n } from "@/lib/i18n";
import { useIsDark, useThemeChoice } from "@/lib/theme";
import { useGuestMode } from "@/hooks/use-guest-mode";
import { useSession } from "@/hooks/use-session";
import { countUnread, countUnreadMessages } from "@/lib/queries";
import { setAppBadge } from "@/lib/native-android";
import { clearAllAlerts } from "@/lib/phone-alerts";
import { supabase } from "@/lib/supabase";
import { cn, formatNumber } from "@/lib/utils";
import dulekoMark from "@/assets/duleko-mark.webp";


/**
 * The one language switch, used everywhere (app headers, auth, onboarding,
 * the welcome screen, the website header): shows the language you are in
 * and flips on tap. Each screen shows it exactly once.
 */
/**
 * One content width and side gutter for every app screen - page content,
 * page titles and the chat card all use these, so the left and right edges
 * line up exactly from Home to Work, Alerts, Profile and Chats.
 */
export const PAGE_WIDTH = "max-w-5xl";
export const PAGE_GUTTER = "px-4 lg:px-6";

export function LanguageToggleButton({ className }: { className?: string }) {
  const { lang, toggleLang, t } = useI18n();
  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label={lang === "en" ? t("switchToNepali") : t("switchToEnglish")}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-surface px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors duration-200 hover:bg-slate-50",
        className,
      )}
    >
      <Globe className="h-3.5 w-3.5" aria-hidden />
      {lang === "en" ? "EN" : "ने"}
    </button>
  );
}

/**
 * A small sun/moon that flips between Light and Dark - the icon shows the
 * look you're in. "Auto" (follow the phone) stays in Settings > Appearance.
 */
export function ThemeToggleButton({ className }: { className?: string }) {
  const { t } = useI18n();
  const dark = useIsDark();
  const [, setTheme] = useThemeChoice();
  const Icon = dark ? Moon : Sun;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={t("darkMode")}
      title={t("darkMode")}
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        setTheme(dark ? "light" : "dark", { x: box.left + box.width / 2, y: box.top + box.height / 2 });
      }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full p-1.5 text-slate-600 transition-colors duration-200 hover:bg-slate-50 hover:text-slate-900",
        className,
      )}
    >
      <Icon key={String(dark)} className="h-3.5 w-3.5 animate-[theme-icon-in_0.4s_ease-out]" aria-hidden />
    </button>
  );
}

/**
 * The bars' one quiet control: theme and language in a single pill -
 * [sun | EN] - instead of two loose buttons. `themeClassName` hides the
 * theme half where it lives elsewhere (the website's drawer on phones).
 */
export function HeaderToggles({ className, themeClassName }: { className?: string; themeClassName?: string }) {
  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center overflow-hidden rounded-full border border-slate-200 bg-surface",
        className,
      )}
    >
      <ThemeToggleButton className={cn("self-stretch rounded-none pl-2.5 pr-2", themeClassName)} />
      <span className={cn("h-3.5 w-px bg-slate-200", themeClassName)} aria-hidden />
      <LanguageToggleButton className="self-stretch rounded-none border-0 bg-transparent" />
    </div>
  );
}

export function AppHeader({
  title,
  subtitle,
  right,
  back,
  leading,
  below,
  gradient,
  logo = false,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
  back?: React.ReactNode;
  leading?: React.ReactNode;
  /** An extra row under the title/subtitle - e.g. Home's rating/trust line. */
  below?: React.ReactNode;
  /** A faint brand-tinted wash instead of plain white - reserved for the Home greeting, so the rest of the app stays neutral. */
  gradient?: boolean;
  /** Home only: the mark and "Duleko" instead of a text title, sized like
   * the website's own bar (SiteHeader) so the two homes look alike. */
  logo?: boolean;
}) {
  const { t } = useI18n();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Alerts has no tab of its own on phones: the bell sits in the header of
  // every top-level screen. Sub-pages (with a back button) and Alerts
  // itself leave it out.
  const showBell = !back && pathname !== "/notifications";
  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b pt-[var(--sat)] backdrop-blur",
        gradient
            ? "border-slate-200 bg-gradient-to-r from-brand-50/60 via-surface/95 to-surface/95"
            : "border-slate-200 bg-surface/95",
        // From md up the top bar (TopNav) is the one and only bar: this
        // becomes a plain page-title row that scrolls with the page, and a
        // header with nothing but the logo (Home) isn't shown at all.
        "md:static md:border-0 md:bg-transparent md:bg-none md:pt-0 md:backdrop-blur-none",
        logo && !subtitle && !right && !below && !back && "md:hidden",
      )}
    >
      <div className={cn("mx-auto md:pb-1 md:pt-5", PAGE_WIDTH, PAGE_GUTTER)}>
        {/* 64px on every phone screen, Home included - the same as the
            website's bar (SiteHeader). */}
        <div className="flex min-h-16 items-center gap-2 py-2 md:min-h-0 md:gap-3 md:py-0">
          {back}
          {leading}
          {logo ? (
            <div className="flex min-w-0 flex-1 items-center">
              {/* The top bar already shows the logo from md up. Like that
                  one, it goes to the website's home. */}
              <Link
                to="/"
                aria-label={t("siteHomeAria")}
                className="flex min-w-0 shrink items-center gap-2.5 rounded-xl md:hidden"
              >
                <img src={dulekoMark} alt="" className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-sm" />
                <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">{title}</h1>
              </Link>
              {subtitle && <p className="truncate text-xs text-slate-500 md:text-sm">{subtitle}</p>}
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 md:text-xl">
                {title}
              </h1>
              {subtitle && <p className="truncate text-xs text-slate-500 md:text-sm">{subtitle}</p>}
            </div>
          )}
          {right}
          {/* On every phone screen that uses this header - from md up they
              live in the top bar instead, so they're never shown twice. */}
          <HeaderToggles className="h-9 rounded-xl md:hidden" />
          {showBell && <AlertsBellButton className="md:hidden" />}
        </div>
        {below && <div className="pb-2">{below}</div>}
      </div>
    </header>
  );
}

export function PageContainer({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <main className={cn("mx-auto w-full pb-20 pt-3 md:pb-10", PAGE_WIDTH, PAGE_GUTTER, className)}>
      {children}
    </main>
  );
}

// The search bar at the top of Home/Search is enough on its own - no separate
// nav item for it (it's still reachable via /search, just not pinned here).
// Alerts is the bell in the headers (AlertsBellButton), not a tab.
// Community (8900) sits in the middle: everyone on Duleko, members only.
const NAV = [
  { to: "/home", key: "navHome", icon: Home },
  { to: "/work", key: "navMyWork", icon: Briefcase },
  { to: "/community", key: "navCommunity", icon: Users },
  { to: "/chats", key: "navMessages", icon: MessageSquare },
  { to: "/profile", key: "navProfile", icon: User },
] as const;

/**
 * Unread counts for the two badged nav items. Read-only and safe to call from
 * multiple components at once - react-query dedupes by queryKey, so
 * BottomNav and TopNav (both always mounted, just CSS-hidden per
 * breakpoint) share one cached result instead of firing duplicate requests.
 */
function useNavBadges() {
  const { profile } = useSession();

  const unread = useQuery({
    queryKey: ["unread", profile?.id],
    queryFn: () => countUnread(profile!.id),
    enabled: Boolean(profile?.id),
    refetchInterval: 60_000,
  });

  // Message notifications drive the Chats badge instead of Alerts - kept
  // as a separate count so the two badges never affect each other.
  const unreadMessages = useQuery({
    queryKey: ["unread-messages", profile?.id],
    queryFn: () => countUnreadMessages(profile!.id),
    enabled: Boolean(profile?.id),
    refetchInterval: 60_000,
  });

  return {
    notifications: unread.data ?? 0,
    chats: unreadMessages.data ?? 0,
    loaded: unread.isSuccess && unreadMessages.isSuccess,
  };
}

/**
 * Live badge updates the instant a notification arrives, from anywhere in
 * the app - not just while the Notifications/Chats screen itself is open.
 * Mount exactly once (in AppShell) - unlike useNavBadges, a realtime channel
 * isn't safe to open from multiple components at once: since BottomNav and
 * TopNav are both always mounted, giving each its own subscription
 * used to open two channels for the same topic, and Supabase's client
 * reuses the existing channel object for a repeated topic name - so the
 * second `.on()` call landed on an already-subscribed channel and threw.
 */
export function useNotificationsBadgeSync() {
  const { profile } = useSession();
  const queryClient = useQueryClient();
  const badges = useNavBadges();
  const total = profile?.id ? badges.notifications + badges.chats : 0;

  // Mirror the unread total onto the Android launcher icon. Once it's all
  // read, the phone's notifications about it are stale too.
  useEffect(() => {
    setAppBadge(total);
    if (badges.loaded && total === 0) clearAllAlerts();
  }, [total, badges.loaded]);

  useEffect(() => {
    if (!profile?.id) return;
    const channel = supabase
      .channel(`notifications-badge:${profile.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `profile_id=eq.${profile.id}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ["unread", profile.id] });
          queryClient.invalidateQueries({ queryKey: ["unread-messages", profile.id] });
          queryClient.invalidateQueries({ queryKey: ["notifications", profile.id] });
          // A worker may just have said a job is done: ask the hirer now.
          queryClient.invalidateQueries({ queryKey: ["engagements", "done-checks", profile.id] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.id, queryClient]);
}

function navBadgeFor(to: (typeof NAV)[number]["to"], badges: { notifications: number; chats: number }) {
  if (to === "/chats") return badges.chats;
  return 0;
}

/**
 * Alerts: a round bell with the unread count, at the right end of every
 * top-level phone header and of the desktop top bar.
 */
export function AlertsBellButton({ className }: { className?: string }) {
  const { t, lang } = useI18n();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { notifications } = useNavBadges();
  const active = pathname === "/notifications";
  return (
    <Link
      to="/notifications"
      aria-label={
        notifications > 0
          ? t("alertsButtonCount", { count: formatNumber(notifications, lang) })
          : t("alertsButton")
      }
      aria-current={active ? "page" : undefined}
      title={t("alertsButton")}
      className={cn(
        "relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-surface transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
        active ? "border-brand-300 text-brand-700" : "border-slate-200 text-slate-700 hover:bg-slate-50",
        className,
      )}
    >
      <Bell className="h-5 w-5" aria-hidden />
      {notifications > 0 && (
        <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] font-bold leading-[18px] text-white ring-2 ring-surface">
          {formatNumber(notifications > 9 ? "9+" : notifications, lang)}
        </span>
      )}
    </Link>
  );
}

/** Phones: a fixed tab bar at the bottom, hidden once the top bar takes over. */
export function BottomNav() {
  const { t, lang } = useI18n();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const badges = useNavBadges();

  // A full-screen chat thread hides the tab bar, like a normal chat app.
  if (pathname.startsWith("/chat/")) return null;

  return (
    <nav
      className="hide-with-keyboard fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-surface pb-[var(--sab)] md:hidden"
      aria-label={t("mainNavLabel")}
    >
      <div className="mx-auto flex max-w-3xl">
        {NAV.map(({ to, key, icon: Icon }) => {
          const active = pathname === to || pathname.startsWith(`${to}/`);
          const badge = navBadgeFor(to, badges);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-1 flex-col items-center gap-0.5 pb-1.5 pt-2 text-[11px] font-semibold transition-colors duration-200",
                active ? "text-brand-700" : "text-slate-500",
              )}
            >
              <span className="relative">
                <Icon
                  className={cn("h-6 w-6", active && "fill-brand-100")}
                  strokeWidth={active ? 2.25 : 1.9}
                  aria-hidden
                />
                {badge > 0 && (
                  <span className="absolute -right-2 -top-1.5 min-w-4 rounded-full bg-red-500 px-1 text-[10px] font-bold leading-4 text-white">
                    {formatNumber(badge > 9 ? "9+" : badge, lang)}
                  </span>
                )}
              </span>
              {t(key)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Tablets and up: a top navigation bar replaces the phone's bottom tab bar.
 * Its edges line up with the page content (PAGE_WIDTH), not the window.
 * The five sections sit in one pill track in the middle, the active one
 * raised (below lg only the active one shows its name); on the right are
 * theme + language, the bell, and either your photo (signed in) or a
 * Sign in button (guests). From lg the track sits
 * in the exact middle (a 1fr | auto | 1fr grid). Sticky in the page flow,
 * so nothing needs padding to clear it; screen headers become plain title
 * rows beneath it (see AppHeader).
 */
export function TopNav() {
  const { t, lang } = useI18n();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const badges = useNavBadges();
  const { profile } = useSession();
  const { isGuest, requestSignIn } = useGuestMode();

  return (
    <header className="sticky top-0 z-40 hidden border-b border-slate-200/70 bg-surface/80 pt-[var(--sat)] backdrop-blur-xl backdrop-saturate-150 md:block">
      <div
        className={cn(
          "mx-auto flex h-16 items-center gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr]",
          PAGE_WIDTH,
          PAGE_GUTTER,
        )}
      >
        {/* The logo goes to the website's home (the Android app, which has
            no website, is sent on to /home by the "/" route). */}
        <Link
          to="/"
          className="group flex shrink-0 items-center gap-2.5 justify-self-start rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          aria-label={t("siteHomeAria")}
        >
          <img
            src={dulekoMark}
            alt=""
            className="h-9 w-9 rounded-xl object-cover shadow-sm ring-1 ring-slate-200/80 transition-transform duration-200 group-hover:scale-105"
          />
          <span className="text-lg font-bold tracking-tight text-slate-900">
            {t("appName")}
            <span className="ml-2 hidden border-l border-slate-200 pl-2 text-sm font-semibold text-slate-400 xl:inline" lang="ne">
              डुलेको
            </span>
          </span>
        </Link>

        <nav
          className="flex flex-1 justify-center lg:flex-none"
          aria-label={t("mainNavLabel")}
        >
          <div className="flex items-center gap-0.5 rounded-full bg-slate-100/80 p-1 ring-1 ring-inset ring-slate-200/70">
            {NAV.map(({ to, key, icon: Icon }) => {
              const active = pathname === to || pathname.startsWith(`${to}/`);
              const badge = navBadgeFor(to, badges);
              const photo = to === "/profile" && profile ? profile : null;
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? "page" : undefined}
                  title={active ? undefined : t(key)}
                  className={cn(
                    "relative flex h-9 items-center gap-2 rounded-full text-sm outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-brand-500 lg:px-4",
                    active
                      ? "bg-surface px-3.5 font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200/80"
                      : "px-2.5 font-medium text-slate-500 hover:text-slate-900",
                  )}
                >
                  {photo ? (
                    <Avatar name={photo.full_name} src={photo.avatar_url} size={20} className="shrink-0" />
                  ) : (
                    <Icon
                      className={cn("h-[18px] w-[18px] shrink-0", active && "text-brand-700")}
                      strokeWidth={active ? 2.25 : 2}
                      aria-hidden
                    />
                  )}
                  {/* Five labels don't fit beside the logo on a tablet:
                      there only the open section is named, the rest are
                      icons (the name stays for screen readers and hover). */}
                  <span className={cn("whitespace-nowrap", !active && "sr-only lg:not-sr-only")}>{t(key)}</span>
                  {badge > 0 && (
                    <span className="min-w-[18px] rounded-full bg-red-500 px-1.5 text-center text-[10px] font-bold leading-[18px] text-white">
                      {formatNumber(badge > 9 ? "9+" : badge, lang)}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Theme + language, then the bell for members or Sign in for
            guests. It also balances the logo column so the track stays
            truly centred. */}
        <div className="flex shrink-0 items-center justify-end gap-2">
          <HeaderToggles className="h-9" />
          {isGuest || !profile ? (
            <button
              type="button"
              onClick={requestSignIn}
              className="inline-flex h-9 items-center whitespace-nowrap rounded-full bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              {t("signIn")}
            </button>
          ) : (
            <AlertsBellButton className="h-9 w-9 rounded-full" />
          )}
        </div>
      </div>
    </header>
  );
}
