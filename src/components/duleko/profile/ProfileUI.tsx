import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  BadgeCheck,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  MapPin,
  Pencil,
  Star,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { useCalendarNames, WEEKDAY_SHORT } from "@/components/duleko/AvailabilityCalendar";
import { SkillTile } from "@/components/duleko/SkillIcon";
import { VerifiedBadge, verificationTier } from "@/components/duleko/VerifiedBadge";
import { DulekoCover } from "./DulekoCover";
import { PlanBadge } from "@/components/duleko/payments/PlanBadge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PhotoLightbox } from "@/components/ui/photo-lightbox";
import { coverPlacesFor } from "@/lib/cover-places";
import { useI18n } from "@/lib/i18n";
import type { AvailabilityDay, Certificate, PlanId, Profile, Skill, UserSkillDetail } from "@/lib/types";
import { addDays, cn, formatDate, formatMoney, formatNumber, locationShort, skillName, toDateKey, todayKey } from "@/lib/utils";

/**
 * The pieces both profile pages are built from - your own (/profile) and
 * someone else's (/worker/...) - so the two always look like one design:
 * the header card, its numbers and status, the pinned tab bar, and the
 * section contents.
 */

// ---------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------

/** The header card. Edge to edge on a phone, a card from sm up. */
export function HeroCard({ lifted = false, children }: { lifted?: boolean; children: React.ReactNode }) {
  return (
    <section
      className={cn(
        "@container animate-in-up relative -mx-4 -mt-3 border-b border-slate-200 bg-surface sm:mx-0 sm:mt-0 sm:rounded-3xl sm:border sm:shadow-sm",
        // Lifted only while a menu in it is open, so the menu can spill
        // over the tab bar below - the pinned bar passes over it otherwise.
        lifted && "z-[25]",
      )}
    >
      {children}
    </section>
  );
}

/**
 * The cover: photos of the five famous places nearest the person's district,
 * a minute each and lit for the time of day (Duleko's own drawing until they
 * set a district - see DulekoCover). Just the picture and its time: the
 * badge level and the top skill or role sit under the name (HeroIdentity).
 * On the drawing, the tools along the path open whatever `onSkill` leads to.
 */
export function HeroCover({
  person,
  skills,
  onSkill,
}: {
  person: Pick<Profile, "id" | "district" | "is_verified" | "verified_skill_ids" | "staff_role">;
  /** Their skills in profile order - the drawing follows them (see DulekoCover). */
  skills: Skill[];
  onSkill?: (skillId: string) => void;
}) {
  return (
    <DulekoCover
      bare
      tier={verificationTier(person)}
      skills={skills}
      verifiedSkillIds={person.verified_skill_ids}
      places={coverPlacesFor(person.district, person.id)}
      onSkill={onSkill}
      className="h-28 sm:rounded-t-3xl @md:h-36 @2xl:h-44 @4xl:h-52"
    />
  );
}

/** Everything under the cover. */
export function HeroBody({ children }: { children: React.ReactNode }) {
  return <div className="px-4 pb-4 @2xl:px-6 @2xl:pb-5">{children}</div>;
}

/**
 * The photo pulled up into the cover, with whatever sits on its corner (a
 * camera button on your own, the online dot on someone else's), and the
 * actions using the room beside it. The photo sits in a plain white border
 * for everyone; the badge by the name and on the cover shows who is verified.
 */
export function HeroTopRow({
  name,
  src,
  badge,
  actions,
}: {
  name: string;
  src?: string | null;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const avatar = <Avatar name={name} src={src} size={112} className="h-22! w-22! @2xl:h-30! @2xl:w-30!" />;
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="relative -mt-12 shrink-0 rounded-full bg-surface p-1 shadow-sm @2xl:-mt-16">
        {/* A real photo opens full screen, for anyone; initials have nothing to show. */}
        {src ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={t("viewProfilePhoto", { name })}
            className="block cursor-zoom-in rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
          >
            {avatar}
          </button>
        ) : (
          avatar
        )}
        {badge}
      </div>
      {actions}
      <PhotoLightbox src={open ? (src ?? null) : null} alt={t("viewProfilePhoto", { name })} onClose={() => setOpen(false)} />
    </div>
  );
}

/** Text that is a link only when there is somewhere to go. */
function LineLink({ onClick, className, children }: { onClick?: () => void; className?: string; children: React.ReactNode }) {
  if (!onClick) return <span className={cn("min-w-0", className)}>{children}</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-w-0 rounded-sm text-left underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * Name, badge and plan; then what they do and how far Duleko has checked
 * them ("Electrician · Fully verified", or "Tech Lead · Duleko staff");
 * the headline; then where they are and when they joined. The skill and
 * the check level are shortcuts when `onSkill` / `onBadge` are given.
 */
export function HeroIdentity({
  person,
  plan,
  skills = [],
  onBadge,
  onSkill,
}: {
  /** Their paid plan, shown as a badge after the name (9000). */
  plan?: PlanId | null;
  /** Their skills in profile order: the first checked one (else the first) is named. */
  skills?: Skill[];
  onBadge?: () => void;
  onSkill?: (skillId: string) => void;
  person: Pick<
    Profile,
    | "full_name"
    | "bio"
    | "staff_role"
    | "staff_title_en"
    | "staff_title_ne"
    | "is_verified"
    | "verified_skill_ids"
    | "created_at"
    | "province"
    | "district"
    | "municipality"
    | "ward"
    | "locality"
  >;
}) {
  const { t, lang } = useI18n();
  const place = locationShort(person, lang);
  const tier = verificationTier(person);
  const staff = tier === "staff";
  const top = skills.find((s) => person.verified_skill_ids.includes(s.id)) ?? skills[0] ?? null;
  const role = lang === "ne" ? (person.staff_title_ne ?? person.staff_title_en) : person.staff_title_en;
  const lead = staff ? role : top ? skillName(top, lang) : null;
  const level = staff
    ? t("coverDulekoTeam")
    : tier === "full"
      ? t("fullyVerifiedLabel")
      : tier === "half"
        ? t("halfVerifiedLabel")
        : t("coverNotVerified");
  return (
    <div className="mt-3">
      {/* Wraps rather than truncates - a name is never cut short. */}
      <h2 className="flex min-w-0 items-center gap-2 text-xl font-bold leading-tight tracking-tight text-slate-900 @2xl:text-2xl">
        <span className="min-w-0 break-words">{person.full_name}</span>
        <VerifiedBadge
          staffRole={person.staff_role}
          verified={person.is_verified}
          skillVerified={person.verified_skill_ids.length > 0}
          size={22}
        />
        <PlanBadge plan={plan} className="text-[11px]" />
      </h2>
      <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm leading-5">
        {lead && (
          <>
            <LineLink
              onClick={!staff && top && onSkill ? () => onSkill(top.id) : undefined}
              className="font-semibold text-slate-800"
            >
              {lead}
            </LineLink>
            <span className="text-slate-300" aria-hidden>
              ·
            </span>
          </>
        )}
        <LineLink onClick={staff ? undefined : onBadge} className="text-slate-500">
          {level}
        </LineLink>
      </p>
      {person.bio && <p className="mt-2 text-[15px] leading-snug text-slate-700">{person.bio}</p>}
      <ul className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-500">
        <li className="inline-flex min-w-0 items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
          <span className={cn("min-w-0", !place && "italic")}>{place || t("profileNoPlace")}</span>
        </li>
        <li className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
          {t("profileJoined", { date: formatDate(person.created_at.slice(0, 10), lang) })}
        </li>
      </ul>
    </div>
  );
}

export interface StatItem {
  label: string;
  value: string;
  star?: boolean;
  onClick?: () => void;
}

/** The four numbers - each one a shortcut to where it comes from. Plain, no boxes. */
export function StatStrip({ items }: { items: StatItem[] }) {
  return (
    <ul className="grid grid-cols-4 divide-x divide-slate-100 px-2 py-1 @2xl:px-4">
      {items.map(({ label, value, star, onClick }) => (
        <li key={label} className="min-w-0 p-1">
          <button
            type="button"
            onClick={onClick}
            disabled={!onClick}
            className="flex h-full w-full flex-col items-center justify-center rounded-xl px-1 py-2 transition-colors enabled:hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            <span className="flex items-center gap-1 text-lg font-semibold tabular-nums leading-tight text-slate-900">
              {star && <Star className="h-3.5 w-3.5 fill-sun-400 text-sun-400" aria-hidden />}
              {value}
            </span>
            <span className="mt-0.5 max-w-full truncate text-xs text-slate-500">{label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Taking work or not, as a plain row: a small green dot when on, grey when
 * off. `children` sits on the right (your own switch).
 */
export function StatusStrip({
  on,
  title,
  hint,
  children,
}: {
  on: boolean;
  title: string;
  hint: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 @2xl:px-6">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span
            className={cn("h-2 w-2 shrink-0 rounded-full transition-colors", on ? "bg-brand-500" : "bg-slate-300")}
            aria-hidden
          />
          {title}
        </p>
        <p className="mt-0.5 pl-4 text-xs leading-snug text-slate-500">{hint}</p>
      </div>
      {children}
    </div>
  );
}

/**
 * The numbers and the status as bands across the whole card, split by thin
 * lines: stacked on a phone, side by side from @3xl. Last in the card, it
 * runs to the bottom edge; with something after it, a line closes it.
 */
export function HeroSummary({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mx-4 mt-4 grid grid-cols-1 divide-y divide-slate-100 border-t border-slate-100 last:-mb-4 [&:not(:last-child)]:border-b @2xl:-mx-6 @2xl:last:-mb-5 @3xl:grid-cols-2 @3xl:items-center @3xl:divide-x @3xl:divide-y-0">
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------
// The pinned tab bar
// ---------------------------------------------------------------------

/**
 * Switching tabs while scrolled down brings the new tab in from its top,
 * with the bar still pinned, instead of landing halfway down it. Call
 * `willSwitch()` before changing the tab.
 */
export function useStickyTabs(tab: string) {
  const barRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const pending = useRef(false);

  useEffect(() => {
    if (!pending.current) return;
    pending.current = false;
    const bar = barRef.current;
    const anchor = anchorRef.current;
    if (!bar || !anchor) return;
    const pinnedAt = parseFloat(getComputedStyle(bar).top) || 0;
    const top = anchor.getBoundingClientRect().top + window.scrollY - pinnedAt;
    if (window.scrollY > top) window.scrollTo({ top });
  }, [tab]);

  return {
    barRef,
    anchorRef,
    willSwitch: () => {
      pending.current = true;
    },
  };
}

export type StickyTabs = ReturnType<typeof useStickyTabs>;

/**
 * The tab row, pinned under the top bar while the page scrolls: 65px is
 * the phone header / tablet bar (64 + its border), 73px the desktop bar.
 */
export function StickyTabBar<T extends string>({
  tabs,
  active,
  onSelect,
  label,
  idPrefix,
  sticky,
}: {
  tabs: { id: T; label: string }[];
  active: T;
  onSelect: (id: T) => void;
  label: string;
  /** Tabs get `${idPrefix}-tab-${id}`; the panel is `${idPrefix}-panel`. */
  idPrefix: string;
  sticky: StickyTabs;
}) {
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

  // Arrow keys move between tabs, the way a tab row should behave.
  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const edge = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
    if (!step && edge == null) return;
    e.preventDefault();
    const next = tabs[edge ?? (index + step + tabs.length) % tabs.length];
    buttons.current[next.id]?.focus();
    onSelect(next.id);
  }

  return (
    <>
      <div ref={sticky.anchorRef} aria-hidden />
      <div
        ref={sticky.barRef}
        className="sticky top-[calc(65px+var(--sat))] z-20 -mx-4 bg-cream-50/90 px-4 py-2 backdrop-blur-md md:top-[65px] md:mx-0 md:px-0 lg:top-[73px]"
      >
        <div role="tablist" aria-label={label} className="flex gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1 md:max-w-xl">
          {tabs.map(({ id, label: tabLabel }, index) => {
            const selected = active === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  buttons.current[id] = el;
                }}
                type="button"
                role="tab"
                id={`${idPrefix}-tab-${id}`}
                aria-selected={selected}
                aria-controls={`${idPrefix}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => onSelect(id)}
                onKeyDown={(e) => onKeyDown(e, index)}
                className={cn(
                  "min-w-0 truncate rounded-xl py-2 font-semibold transition-all duration-200",
                  // Five tabs on a phone, or four on a small one: each as wide
                  // as its word, so a long one isn't cut short to keep them all equal.
                  tabs.length > 4
                    ? "flex-auto px-1.5 text-[12px] sm:flex-1 sm:px-2 sm:text-[13px]"
                    : "flex-1 px-2 text-[13px] max-[379px]:flex-auto max-[379px]:px-1 max-[379px]:text-[12px]",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
                  selected
                    ? "bg-surface text-slate-900 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-200"
                    : "text-slate-500 hover:bg-surface/60 hover:text-slate-800",
                )}
              >
                {tabLabel}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------

/**
 * The Overview cards. Phone: one column, in the order the cards' `order-*`
 * classes give. Tablet (@2xl): two side by side, and a card with
 * `@2xl:col-span-2` takes the whole row. Wide (@3xl): each ProfileColumn
 * becomes a real column - the facts' one narrower - and the order resets.
 */
export function ProfileColumns({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-3 md:gap-4 @2xl:grid-cols-2 @2xl:items-start @3xl:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
      {children}
    </div>
  );
}

/** Its cards join the outer grid until it's wide enough for two real columns. */
export function ProfileColumn({ children }: { children: React.ReactNode }) {
  return <div className="contents @3xl:flex @3xl:min-w-0 @3xl:flex-col @3xl:gap-4">{children}</div>;
}

/** The small "Edit" / "Add" at the right of a section's heading. */
export function SectionAction({ icon: Icon = Pencil, label, onClick }: { icon?: LucideIcon; label: string; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="-my-1.5 h-8 shrink-0 rounded-full px-2.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
      onClick={onClick}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {label}
    </Button>
  );
}

/** A dashed "nothing here yet - add it" tile, used by every empty section of your own profile. */
export function EmptyPrompt({ icon: Icon, title, hint, onClick }: { icon: LucideIcon; title: string; hint?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-xl border border-dashed border-slate-300 p-3 text-left transition-colors hover:border-brand-400 hover:bg-brand-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition-colors group-hover:bg-brand-100 group-hover:text-brand-700">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-slate-900">{title}</span>
        {hint && <span className="block text-xs leading-snug text-slate-500">{hint}</span>}
      </span>
    </button>
  );
}

/** Nothing here yet, on someone else's profile - quiet, not a prompt. */
export function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="text-sm italic text-slate-400">{children}</p>;
}

/** Placeholder rows while a section's rows load. */
export function SectionSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton h-12 rounded-xl" />
      ))}
    </div>
  );
}

/** An intro that folds to a few lines when long; the full text is a tap away. */
export function AboutText({ text }: { text: string }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 320 || text.split("\n").length > 5;
  return (
    <>
      <p className={cn("whitespace-pre-line text-[15px] leading-7 text-slate-700", long && !expanded && "line-clamp-4")}>{text}</p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="mt-1 text-sm font-semibold text-brand-700 hover:underline"
        >
          {expanded ? t("showLess") : t("seeMore")}
        </button>
      )}
    </>
  );
}

/** The soft inset tile skills and facts sit in. */
const TILE = "min-w-0 rounded-xl bg-slate-50 ring-1 ring-inset ring-slate-200/70";

/**
 * Facts as small tiles, two to a row. Use FactTile inside; give `wide` to
 * the long ones (a place, a phone) and to an odd one out at the end.
 */
export const FACT_GRID = "grid grid-cols-2 gap-2";

/** One fact as a small tile, in a FACT_GRID. `wide` takes the whole row. */
export function FactTile({
  icon: Icon,
  label,
  wide = false,
  children,
}: {
  icon: LucideIcon;
  label: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn(TILE, "px-3 py-2.5", wide && "col-span-2")}>
      <dt className="flex min-w-0 items-start gap-1.5 text-xs leading-4 text-slate-500">
        <Icon className="h-3.5 w-3.5 shrink-0 translate-y-px text-slate-400" aria-hidden />
        {/* Wraps on a narrow phone rather than cutting "Highest education" short. */}
        <span className="min-w-0">{label}</span>
      </dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-900">{children}</dd>
    </div>
  );
}

/**
 * Skills as tiles, each with its price: one column on a phone, two once
 * the card has room. On your own profile (`onRateMissing`) a missing price
 * is a shortcut to set one; on someone else's it just says so.
 */
export function SkillTiles({ skills, onRateMissing }: { skills: UserSkillDetail[]; onRateMissing?: () => void }) {
  const { t, lang } = useI18n();
  return (
    <div className="@container">
      <ul className="grid grid-cols-1 gap-2 @md:grid-cols-2">
        {skills.map((s) => {
          const label = s.id === "other" && s.custom_label ? s.custom_label : skillName(s, lang);
          return (
            <li key={s.id} className={cn(TILE, "flex items-center gap-3 p-2.5")}>
              <SkillTile skillId={s.id} category={s.category} className="h-10 w-10" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{label}</p>
                {s.custom_note && <p className="line-clamp-2 text-xs text-slate-500">{s.custom_note}</p>}
              </div>
              {s.rate_amount != null ? (
                <p className="shrink-0 text-right leading-tight">
                  <span className="block text-sm font-bold tabular-nums text-brand-800">{formatMoney(s.rate_amount, lang)}</span>
                  {s.rate_unit && <span className="block text-[11px] text-slate-500">/ {s.rate_unit}</span>}
                </p>
              ) : onRateMissing ? (
                <button
                  type="button"
                  onClick={onRateMissing}
                  className="shrink-0 rounded-full border border-dashed border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-500 transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                >
                  {t("rateNotSet")}
                </button>
              ) : (
                <span className="shrink-0 text-[11px] text-slate-400">{t("rateNotSet")}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Why a certificate wasn't accepted, as one sentence. */
function certReason(c: Certificate, t: ReturnType<typeof useI18n>["t"]): string | null {
  switch (c.rejection_code) {
    case "unclear":
      return t("kycReasonUnclear");
    case "name_mismatch":
      return t("certReasonNameMismatch");
    case "not_valid":
      return t("certReasonNotValid");
    default:
      return null;
  }
}

/**
 * Certificates, each opening its file and showing whether Duleko checked
 * it. `onRemove` adds a delete button and means it's your own profile:
 * only you see "Being checked" and why one wasn't accepted.
 */
export function CertificateList({
  certificates,
  skills = [],
  onRemove,
}: {
  certificates: Certificate[];
  /** The person's skills, to name the one each certificate proves. */
  skills?: Skill[];
  onRemove?: (certificate: Certificate) => void;
}) {
  const { t, lang } = useI18n();
  const own = Boolean(onRemove);
  return (
    <ul className="-my-1 divide-y divide-slate-100">
      {certificates.map((c) => {
        const Icon = c.file_type === "application/pdf" ? FileText : ImageIcon;
        const skill = skills.find((s) => s.id === c.skill_id);
        return (
          <li key={c.id} className="group flex min-w-0 items-center gap-3 py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sun-400/15 text-sun-500">
              <Icon className="h-4 w-4" aria-hidden />
            </span>
            <a
              href={c.file_url}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 flex-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              <span className="flex items-center gap-1 text-sm font-semibold text-slate-900 group-hover:text-brand-700">
                <span className="truncate">{c.title}</span>
                <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" aria-hidden />
              </span>
              <span className="block text-xs text-slate-500">
                {[skill && skillName(skill, lang), formatDate(c.created_at.slice(0, 10), lang)].filter(Boolean).join(" · ")}
              </span>
              {c.status === "approved" ? (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                  <BadgeCheck className="h-3 w-3" aria-hidden />
                  {t("certStatusApproved")}
                </span>
              ) : own && c.status === "pending" ? (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                  <Clock className="h-3 w-3" aria-hidden />
                  {t("certStatusPending")}
                </span>
              ) : own && c.status === "rejected" ? (
                <span className="mt-1 block text-[11px] leading-snug text-red-600">
                  <span className="font-semibold">{t("certStatusRejected")}</span>
                  {" · "}
                  {[certReason(c, t), c.rejection_note].filter(Boolean).join(" ")}
                </span>
              ) : null}
            </a>
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(c)}
                aria-label={`${t("delete")}: ${c.title}`}
                title={t("delete")}
                className="shrink-0 rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A run of busy days back to back: days you marked, or one job's days. */
interface BusyStretch {
  jobId: string | null;
  days: string[];
}

/** Busy days from today on, joined into stretches - "16-18 Poush" is one entry, not three. */
function busyStretches(days: AvailabilityDay[]): BusyStretch[] {
  const today = todayKey();
  const booked = days.filter((d) => d.status === "booked" && d.day >= today).sort((a, b) => a.day.localeCompare(b.day));
  const out: BusyStretch[] = [];
  for (const d of booked) {
    const last = out[out.length - 1];
    const lastDay = last?.days[last.days.length - 1];
    const follows = lastDay && toDateKey(addDays(new Date(`${lastDay}T00:00:00`), 1)) === d.day;
    if (last && follows && last.jobId === (d.engagement_id ?? null)) last.days.push(d.day);
    else out.push({ jobId: d.engagement_id ?? null, days: [d.day] });
  }
  return out;
}

/**
 * "10 days marked busy" and what's coming up, a stretch per row: when, how
 * long, how soon. On your own profile a row clears with one tap, and a
 * job's row opens that job.
 */
export function BusyDaysSummary({
  days,
  emptyText,
  hint,
  onClear,
  linkJobs = false,
  limit = 6,
}: {
  days: AvailabilityDay[];
  emptyText: string;
  hint?: string;
  /** Your own profile: marks every day of a stretch free again. */
  onClear?: (days: string[]) => void;
  /** Your own profile: a job's row links to it on My Work. */
  linkJobs?: boolean;
  limit?: number;
}) {
  const { t, lang } = useI18n();
  const { partsOf, monthName, monthShort } = useCalendarNames();
  const busyCount = days.filter((d) => d.status === "booked" && d.day >= todayKey()).length;
  const stretches = busyStretches(days);
  const shown = stretches.slice(0, limit);
  const laterDays = stretches.slice(limit).reduce((sum, s) => sum + s.days.length, 0);
  const thisYear = partsOf(new Date()).year;
  const todayMs = new Date(`${todayKey()}T00:00:00`).getTime();

  // "Wed 8 Poush", or "Wed 8 – Thu 9 Poush", or "Fri 30 Poush – Sun 2 Magh".
  const span = (from: string, to: string) => {
    const a = new Date(`${from}T00:00:00`);
    const b = new Date(`${to}T00:00:00`);
    const pa = partsOf(a);
    const pb = partsOf(b);
    const day = (d: Date, p: { day: number }) => `${WEEKDAY_SHORT[lang][d.getDay()]} ${formatNumber(p.day, lang)}`;
    const month = (p: { month: number; year: number }) =>
      `${monthName(p.month)}${p.year !== thisYear ? ` ${formatNumber(p.year, lang)}` : ""}`;
    if (from === to) return `${day(a, pa)} ${month(pa)}`;
    if (pa.month === pb.month && pa.year === pb.year) return `${day(a, pa)} – ${day(b, pb)} ${month(pb)}`;
    return `${day(a, pa)} ${month(pa)} – ${day(b, pb)} ${month(pb)}`;
  };
  const soon = (from: string) => {
    const n = Math.round((new Date(`${from}T00:00:00`).getTime() - todayMs) / 86_400_000);
    if (n <= 0) return t("dayToday");
    if (n === 1) return t("calendarTomorrow");
    return t("calendarInDays", { count: formatNumber(n, lang) });
  };

  return (
    <>
      <p className="text-sm font-semibold text-slate-900">
        {busyCount === 1
          ? t("daysMarkedBusyOne")
          : busyCount > 0
            ? t("daysMarkedBusy", { count: formatNumber(busyCount, lang) })
            : emptyText}
      </p>
      {hint && <p className="mt-1 text-xs leading-relaxed text-slate-500">{hint}</p>}

      {shown.length === 0 ? (
        onClear && (
          <div className="mt-3.5 flex items-start gap-3 rounded-xl bg-brand-50 px-3.5 py-3">
            <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
            <p className="text-xs leading-relaxed text-brand-800">{t("calendarEmptyHint")}</p>
          </div>
        )
      ) : (
        <>
          <h4 className="mb-1 mt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {t("profileBusyUpcoming")}
          </h4>
          <ul className="divide-y divide-slate-100">
            {shown.map((s) => {
              const first = s.days[0];
              const last = s.days[s.days.length - 1];
              const p = partsOf(new Date(`${first}T00:00:00`));
              const job = s.jobId != null;
              // "Busy" on your own calendar (you marked it), "Booked" on someone else's.
              const title = job ? t("calendarJobConfirmed") : onClear ? t("busyShort") : t("bookedDay");
              return (
                <li key={first} className="flex items-center gap-3 py-2.5">
                  <div
                    className={cn(
                      "flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl leading-none",
                      job ? "bg-amber-100 text-amber-900 dark:bg-amber-200" : "bg-slate-800 text-surface dark:bg-slate-300 dark:text-slate-900",
                    )}
                  >
                    <span className="text-base font-bold tabular-nums">{formatNumber(p.day, lang)}</span>
                    <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide opacity-80">
                      {monthShort(p.month)}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      {job && <Briefcase className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden />}
                      <span className="truncate">{title}</span>
                      {s.days.length > 1 && (
                        <span className="shrink-0 rounded-full bg-slate-100 px-1.5 text-[11px] font-semibold leading-5 text-slate-600">
                          {t("calendarDays", { count: formatNumber(s.days.length, lang) })}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {span(first, last)} · <span className="text-slate-600">{soon(first)}</span>
                    </p>
                  </div>
                  {job && linkJobs ? (
                    <Link
                      to="/work"
                      search={{ role: "worker", job: s.jobId! }}
                      aria-label={t("calendarOpenJob")}
                      title={t("calendarOpenJob")}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden />
                    </Link>
                  ) : !job && onClear ? (
                    <button
                      type="button"
                      onClick={() => onClear(s.days)}
                      aria-label={`${t("calendarMarkFree")}: ${span(first, last)}`}
                      title={t("calendarMarkFree")}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {laterDays > 0 && (
            <p className="mt-1 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
              {t("calendarMoreLater", { count: formatNumber(laterDays, lang) })}
            </p>
          )}
        </>
      )}
    </>
  );
}
