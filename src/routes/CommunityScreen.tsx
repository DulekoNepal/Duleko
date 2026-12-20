import { useEffect, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Loader2, Search, Users, X } from "lucide-react";
import { AppHeader, PageContainer } from "@/components/duleko/Layout";
import { SignInRequiredScreen } from "@/components/duleko/SignInGate";
import { VerifiedBadge } from "@/components/duleko/VerifiedBadge";
import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState } from "@/components/ui/states";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/lib/i18n";
import { districtLabel, municipalityLabel } from "@/lib/nepal";
import { listCommunity, type CommunityKind } from "@/lib/queries";
import { skillName } from "@/lib/utils";
import type { CommunityPerson } from "@/lib/types";

const PAGE = 30;
type KindChoice = "all" | CommunityKind;

/**
 * The Duleko community (8900): everyone on Duleko, hiring and working,
 * for members only - the place to find people you know and add them as
 * friends. Skill lists and search show only workers; this shows all.
 * No distances here, just the district and municipality on the profile.
 */
export function CommunityScreen() {
  const { t } = useI18n();
  const { profile } = useSession();
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<KindChoice>("all");

  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const id = window.setTimeout(() => setQuery(typed.trim()), 300);
    return () => window.clearTimeout(id);
  }, [typed]);

  const people = useInfiniteQuery({
    queryKey: ["community", query, kind],
    queryFn: ({ pageParam }) =>
      listCommunity({ query, kind: kind === "all" ? null : kind, limit: PAGE, offset: pageParam * PAGE }),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length < PAGE ? undefined : all.length),
    enabled: Boolean(profile),
  });

  if (!profile) return <SignInRequiredScreen title={t("communityTitle")} />;

  const items = people.data?.pages.flat() ?? [];

  return (
    <>
      <AppHeader
        title={t("communityTitle")}
        back={
          <button
            type="button"
            onClick={() => window.history.back()}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label={t("back")}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        }
      />
      <PageContainer className="space-y-3 pt-2 md:pt-5">
        <p className="text-sm text-slate-600">{t("communityBlurb")}</p>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={t("communitySearch")}
              aria-label={t("communitySearch")}
              className="h-11 pl-9 pr-9"
              autoComplete="off"
              maxLength={80}
            />
            {typed && (
              <button
                type="button"
                onClick={() => setTyped("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100"
                aria-label={t("activityClearSearch")}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Segmented
            label={t("communityTitle")}
            value={kind}
            onChange={(next) => setKind(next)}
            options={[
              { value: "all", label: t("communityAll") },
              { value: "workers", label: t("communityWorkers") },
              { value: "hiring", label: t("communityHiring") },
            ]}
          />
        </div>

        {people.isLoading ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-surface">
            <ul className="divide-y divide-slate-100">
              {Array.from({ length: 6 }).map((_, i) => (
                <li key={i} className="flex items-center gap-3 px-3.5 py-2.5">
                  <div className="skeleton h-10 w-10 shrink-0 rounded-full" />
                  <div className="min-w-0 flex-1">
                    <div className="skeleton h-4 w-36" />
                    <div className="skeleton mt-2 h-3 w-44 max-w-full" />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : items.length === 0 ? (
          <EmptyState icon={<Users className="h-8 w-8" />} title={t("communityEmpty")} hint={t("communityEmptyHint")} />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-sm">
            <ul className="divide-y divide-slate-100">
              {items.map((person) => (
                <CommunityRow key={person.id} person={person} />
              ))}
            </ul>
            {people.hasNextPage && (
              <div className="border-t border-slate-100 bg-slate-50/70">
                <button
                  type="button"
                  onClick={() => people.fetchNextPage()}
                  disabled={people.isFetchingNextPage}
                  className="flex w-full items-center justify-center gap-2 px-4 py-2.5 text-[13px] font-semibold text-brand-700 transition-colors hover:bg-brand-50 hover:text-brand-800 disabled:opacity-60"
                >
                  {people.isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                  {t("loadMore")}
                </button>
              </div>
            )}
          </div>
        )}
      </PageContainer>
    </>
  );
}

function CommunityRow({ person }: { person: CommunityPerson }) {
  const { t, lang } = useI18n();
  const place = [municipalityLabel(person.district, person.municipality, lang), districtLabel(person.district, lang)]
    .filter(Boolean)
    .join(", ");
  const what = person.offers_work
    ? (person.skills ?? []).slice(0, 2).map((s) => skillName(s, lang)).join(" · ")
    : t("communityHiring");

  return (
    <li>
      <Link
        to="/worker/$workerId"
        params={{ workerId: person.id }}
        className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600 sm:px-4"
      >
        <Avatar name={person.full_name} src={person.avatar_url} size={40} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1">
            <span className="truncate text-sm font-semibold text-slate-900">{person.full_name}</span>
            <VerifiedBadge staffRole={person.staff_role} verified={person.is_verified} skillVerified={person.skill_verified} />
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
            {what && (
              <span className={person.offers_work ? "truncate text-slate-600" : "shrink-0 font-medium text-accent-600"}>{what}</span>
            )}
            {what && place && (
              <span className="shrink-0 text-slate-300" aria-hidden>
                ·
              </span>
            )}
            {place && <span className="truncate">{place}</span>}
          </span>
        </span>
        {person.is_friend && (
          <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
            {t("communityFriend")}
          </span>
        )}
      </Link>
    </li>
  );
}
