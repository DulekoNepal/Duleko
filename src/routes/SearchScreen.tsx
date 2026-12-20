import { useEffect, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  Search as SearchIcon,
  SlidersHorizontal,
  Sparkles,
  Star,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { AppHeader, PageContainer } from "@/components/duleko/Layout";
import { WorkerList, WorkerListSkeleton, WorkerRow } from "@/components/duleko/WorkerList";
import { LocationConsentDialog } from "@/components/duleko/LocationConsentDialog";
import { RequestWorkDialog } from "@/components/duleko/RequestWorkDialog";
import { SkillIcon } from "@/components/duleko/SkillIcon";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useI18n, type StringKey } from "@/lib/i18n";
import { useSession } from "@/hooks/use-session";
import { useGuestMode } from "@/hooks/use-guest-mode";
import { usePresence } from "@/hooks/use-presence";
import { useToast } from "@/hooks/use-toast";
import { SEARCH_PAGE, getCallableNumbers, listSkills, searchWorkers } from "@/lib/queries";
import { getCurrentPosition } from "@/lib/geolocation";
import { ALL_DISTRICTS, districtLabel, provinceOfDistrict } from "@/lib/nepal";
import { errorMessage } from "@/lib/supabase";
import { addDays, cn, formatDate, formatNumber, locationLine, skillName, toDateKey, todayKey } from "@/lib/utils";
import type { Skill, WorkerCardData } from "@/lib/types";
import { useMyLocation } from "@/hooks/use-my-location";
import { useHomeArea } from "@/hooks/use-home-area";

export interface SearchFilters {
  skill?: string;
  q?: string;
  district?: string;
  day?: string;
  available?: boolean;
  sort?: "relevance" | "rating" | "newest" | "nearest";
}

type Sort = NonNullable<SearchFilters["sort"]>;

const SORTS: { value: Sort; labelKey: StringKey; icon: LucideIcon }[] = [
  { value: "relevance", labelKey: "sortRelevance", icon: Sparkles },
  { value: "rating", labelKey: "sortRating", icon: Star },
  { value: "newest", labelKey: "sortNewest", icon: Clock },
  { value: "nearest", labelKey: "nearestSort", icon: Navigation },
];

export function SearchScreen() {
  const { t, lang } = useI18n();
  const { profile } = useSession();
  const myLocation = useMyLocation();
  const { requestSignIn } = useGuestMode();
  const { toast } = useToast();
  const navigate = useNavigate();
  const filters = useSearch({ from: "/search" }) as SearchFilters;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [queryText, setQueryText] = useState(filters.q ?? "");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationConsentOpen, setLocationConsentOpen] = useState(false);
  const [requestFor, setRequestFor] = useState<WorkerCardData | null>(null);

  const skills = useQuery({ queryKey: ["skills"], queryFn: listSkills, staleTime: 30 * 60_000 });

  // Keep the box in step when the query changes from outside it (a chip,
  // "clear all", the browser's back button).
  useEffect(() => {
    setQueryText(filters.q ?? "");
  }, [filters.q]);

  // Search is nationwide by default, same as any real search - a district
  // filter only applies once the user explicitly picks one.
  const district = filters.district;
  // Where "nearest" starts from when there's no distance to go by.
  const [homeArea] = useHomeArea();
  const nearDistrict = homeArea ?? profile?.district ?? null;
  const nearProvince = provinceOfDistrict(nearDistrict)?.id ?? profile?.province ?? null;

  function requestNearest(silent = false) {
    setLocating(true);
    getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        update({ sort: "nearest" });
      },
      () => {
        setLocating(false);
        // A silent attempt (arriving from a skill tile) should quietly fall
        // back to relevance rather than nag with an error toast.
        if (!silent) toast(t("locationPermissionDenied"), "error");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  // Coming in from "browse by skill" on Home: everyone with the skill,
  // anywhere, nearest first (6500). A member's distances come from an
  // already-shared location or a quiet GPS prompt; without one - and for
  // guests, who never get distances (6100) - "nearest" falls back to the
  // Home area's district, then its province, then the rest of Nepal.
  useEffect(() => {
    if (!filters.skill || filters.sort) return;
    if (profile && myLocation) setCoords({ lat: myLocation.lat, lng: myLocation.lng });
    else if (profile) requestNearest(true);
    update({ sort: "nearest" });
    // Only meant to run once, right when a skill-only link is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.skill]);

  // search_workers already took a limit and an offset; nothing ever sent
  // an offset, so results were silently capped at the first page.
  const results = useInfiniteQuery({
    queryKey: [
      "workers",
      "search",
      filters,
      district,
      filters.sort === "nearest" ? [coords, nearDistrict, nearProvince] : null,
    ],
    queryFn: ({ pageParam }) =>
      searchWorkers({
        skill: filters.skill ?? null,
        query: filters.q ?? null,
        district: district ?? null,
        day: filters.day ?? null,
        availableOnly: filters.available ?? false,
        sort: filters.sort ?? "relevance",
        limit: SEARCH_PAGE,
        offset: pageParam * SEARCH_PAGE,
        lat: filters.sort === "nearest" ? coords?.lat : null,
        lng: filters.sort === "nearest" ? coords?.lng : null,
        nearDistrict,
        nearProvince,
      }),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length < SEARCH_PAGE ? undefined : all.length),
    // Hold "nearest" only while a location is actually on its way.
    enabled: filters.sort !== "nearest" || Boolean(coords) || !locating,
  });

  const workers = results.data?.pages.flat() ?? [];
  const online = usePresence(workers.map((w) => w.id));

  // Numbers for the Call buttons, a page at a time. RLS hands back only
  // the people this viewer may call; the rest get a Request button.
  const workerIds = workers.map((w) => w.id).filter((id) => id !== profile?.id);
  const callable = useQuery({
    queryKey: ["callable-numbers", profile?.id, workerIds],
    queryFn: () => getCallableNumbers(workerIds),
    enabled: Boolean(profile) && workerIds.length > 0,
    staleTime: 5 * 60_000,
    placeholderData: (previous) => previous,
  });

  function update(patch: Partial<SearchFilters>) {
    navigate({ to: "/search", search: { ...filters, ...patch } as SearchFilters });
  }

  function clearAll() {
    setQueryText("");
    navigate({ to: "/search", search: {} as SearchFilters });
  }

  function chooseSort(next: Sort) {
    // Duleko's own explanation first - the browser's native prompt follows
    // only after someone taps "Allow Location".
    if (next === "nearest") {
      // Distances are for signed-in members (6100).
      if (!profile) requestSignIn();
      else setLocationConsentOpen(true);
    } else update({ sort: next });
  }

  const activeSkill = skills.data?.find((s) => s.id === filters.skill);
  const hasFilters = Boolean(filters.skill || filters.q || filters.district || filters.day || filters.available);
  // Counted on the Filters button - the refinements that live in the panel.
  const panelFilterCount = [filters.district, filters.day, filters.available].filter(Boolean).length;
  const waitingForLocation = filters.sort === "nearest" && !coords && locating;

  const pills: { key: string; label: React.ReactNode; onRemove: () => void }[] = [
    filters.q && {
      key: "q",
      label: (
        <>
          <SearchIcon className="h-3.5 w-3.5" aria-hidden />
          {t("searchFor", { q: filters.q })}
        </>
      ),
      onRemove: () => update({ q: undefined }),
    },
    activeSkill && {
      key: "skill",
      label: (
        <>
          <SkillIcon skillId={activeSkill.id} category={activeSkill.category} className="h-3.5 w-3.5" />
          {skillName(activeSkill, lang)}
        </>
      ),
      onRemove: () => update({ skill: undefined }),
    },
    filters.district && {
      key: "district",
      label: (
        <>
          <MapPin className="h-3.5 w-3.5" aria-hidden />
          {districtLabel(filters.district, lang)}
        </>
      ),
      onRemove: () => update({ district: undefined }),
    },
    filters.day && {
      key: "day",
      label: (
        <>
          <CalendarDays className="h-3.5 w-3.5" aria-hidden />
          {formatDate(filters.day, lang)}
        </>
      ),
      onRemove: () => update({ day: undefined }),
    },
    filters.available && {
      key: "available",
      label: (
        <>
          <span className="h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden />
          {t("availableOnly")}
        </>
      ),
      onRemove: () => update({ available: undefined }),
    },
  ].filter(Boolean) as { key: string; label: React.ReactNode; onRemove: () => void }[];

  const countLabel = results.hasNextPage
    ? t("resultsCountMore", { count: formatNumber(workers.length, lang) })
    : t("resultsCount", { count: formatNumber(workers.length, lang) });

  const panelProps = {
    filters,
    skills: skills.data ?? [],
    locating,
    onUpdate: update,
    onSort: chooseSort,
  };

  return (
    <>
      <AppHeader
        title={activeSkill ? skillName(activeSkill, lang) : t("search")}
        subtitle={district ? districtLabel(district, lang) : undefined}
      />

      <PageContainer className="space-y-3 md:space-y-4">
        {/* ---- Search box ------------------------------------------------- */}
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: queryText.trim() || undefined });
          }}
        >
          <div className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-surface px-3 shadow-sm transition-all focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
            <SearchIcon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
            <input
              type="search"
              enterKeyHint="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("search")}
              className="h-full min-w-0 flex-1 bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => {
                  setQueryText("");
                  if (filters.q) update({ q: undefined });
                }}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label={t("clearSearch")}
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            )}
          </div>
        </form>

        <SkillChips skills={skills.data ?? []} active={filters.skill} onPick={(id) => update({ skill: id })} />

        <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start lg:gap-4">
          {/* ---- Desktop: filters beside the results ---------------------- */}
          <aside className="hidden lg:sticky lg:top-20 lg:block">
            <div className="rounded-2xl border border-slate-200 bg-surface p-3 shadow-sm">
              <h2 className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <SlidersHorizontal className="h-3.5 w-3.5 text-brand-700" aria-hidden />
                {t("filters")}
              </h2>
              <FilterPanel {...panelProps} sortLayout="stack" />
              {hasFilters && (
                <Button variant="outline" size="sm" className="h-8 w-full text-[13px]" onClick={clearAll}>
                  {t("clearFilters")}
                </Button>
              )}
            </div>
          </aside>

          <div className="min-w-0 space-y-3">
            {/* ---- Count, and Filters below desktop ----------------------- */}
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-slate-700">
                {results.isLoading || waitingForLocation ? (
                  <span className="skeleton inline-block h-4 w-24" />
                ) : (
                  countLabel
                )}
                {locating && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                    {t("locatingYou")}
                  </span>
                )}
              </p>
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-surface px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
                {t("filters")}
                {panelFilterCount > 0 && (
                  <span className="min-w-4.5 rounded-full bg-brand-700 px-1 text-center text-[10px] font-bold leading-[18px] text-white">
                    {formatNumber(panelFilterCount, lang)}
                  </span>
                )}
              </button>
            </div>

            {/* ---- What's applied, each removable ----------------------- */}
            {pills.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {pills.map((pill) => (
                  <span
                    key={pill.key}
                    className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-surface py-0.5 pl-2.5 pr-0.5 text-xs text-slate-700"
                  >
                    <span className="inline-flex min-w-0 items-center gap-1.5 truncate">{pill.label}</span>
                    <button
                      type="button"
                      onClick={pill.onRemove}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      aria-label={t("clearFilters")}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </span>
                ))}
                {pills.length > 1 && (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="px-1 text-xs font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
                  >
                    {t("clearAll")}
                  </button>
                )}
              </div>
            )}

            {/* ---- Results ------------------------------------------------ */}
            {results.isLoading || waitingForLocation ? (
              <WorkerListSkeleton rows={5} />
            ) : results.isError ? (
              <ErrorState
                message={errorMessage(results.error)}
                onRetry={() => results.refetch()}
                retryLabel={t("retry")}
              />
            ) : workers.length === 0 ? (
              <EmptyState
                icon={<Users className="h-8 w-8" />}
                title={t("noResults")}
                hint={t("noResultsHint")}
                action={
                  hasFilters ? (
                    <Button variant="outline" size="sm" onClick={clearAll}>
                      {t("clearFilters")}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <WorkerList
                footer={
                  results.hasNextPage ? (
                    <button
                      type="button"
                      onClick={() => results.fetchNextPage()}
                      disabled={results.isFetchingNextPage}
                      className="flex w-full items-center justify-center gap-2 px-4 py-2.5 text-[13px] font-semibold text-brand-700 transition-colors hover:bg-brand-50 hover:text-brand-800 disabled:opacity-60"
                    >
                      {results.isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                      {t("loadMore")}
                    </button>
                  ) : undefined
                }
              >
                {workers.map((worker) => (
                  <WorkerRow
                    key={worker.id}
                    worker={worker}
                    online={online[worker.id]}
                    showAvailability={!filters.available}
                    phone={callable.data?.[worker.id] ?? null}
                    onCallSignIn={profile ? undefined : requestSignIn}
                    onRequest={
                      worker.id === profile?.id
                        ? undefined
                        : () => (profile ? setRequestFor(worker) : requestSignIn())
                    }
                  />
                ))}
              </WorkerList>
            )}
          </div>
        </div>
      </PageContainer>

      {/* ---- Phones & tablets: the same filters as a bottom sheet ------- */}
      <Dialog
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title={t("filters")}
        footer={
          <div className="flex gap-2">
            {hasFilters && (
              <Button variant="outline" className="flex-1" onClick={clearAll}>
                {t("clearAll")}
              </Button>
            )}
            <Button className="flex-[2]" onClick={() => setFiltersOpen(false)}>
              {t("showResults")}
            </Button>
          </div>
        }
      >
        <FilterPanel {...panelProps} sortLayout="grid" />
      </Dialog>

      <LocationConsentDialog
        open={locationConsentOpen}
        onClose={() => setLocationConsentOpen(false)}
        onAllow={() => requestNearest()}
      />

      {profile && requestFor && (
        <RequestWorkDialog
          key={requestFor.id}
          open
          onClose={() => setRequestFor(null)}
          worker={{ id: requestFor.id, full_name: requestFor.full_name }}
          employerProfileId={profile.id}
          defaultLocation={locationLine(profile, lang)}
        />
      )}
    </>
  );
}

/** Every skill as a one-tap chip on one row that scrolls sideways - the
 * next chip peeking in says there is more. */
function SkillChips({
  skills,
  active,
  onPick,
}: {
  skills: Skill[];
  active?: string;
  onPick: (id: string | undefined) => void;
}) {
  const { t, lang } = useI18n();
  if (skills.length === 0) return null;

  const chip = (selected: boolean) =>
    cn(
      "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors",
      selected
        ? "border-brand-700 bg-brand-700 font-semibold text-white"
        : "border-slate-200 bg-surface text-slate-700 hover:border-slate-300",
    );

  return (
    <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <button type="button" onClick={() => onPick(undefined)} className={chip(!active)} aria-pressed={!active}>
        {t("allSkills")}
      </button>
      {skills.map((skill) => {
        const selected = skill.id === active;
        return (
          <button
            key={skill.id}
            type="button"
            onClick={() => onPick(selected ? undefined : skill.id)}
            className={chip(selected)}
            aria-pressed={selected}
          >
            <SkillIcon skillId={skill.id} category={skill.category} className="h-3.5 w-3.5" inherit={selected} />
            {skillName(skill, lang)}
          </button>
        );
      })}
    </div>
  );
}

/** Sort, skill, district, date and availability - shared by the desktop
 * sidebar and the phone bottom sheet. */
/** The next two months of days, for picking one by its Nepali date. */
const PICKABLE_DAYS = 60;

function FilterPanel({
  filters,
  skills,
  locating,
  onUpdate,
  onSort,
  sortLayout,
}: {
  filters: SearchFilters;
  skills: Skill[];
  locating: boolean;
  onUpdate: (patch: Partial<SearchFilters>) => void;
  onSort: (sort: Sort) => void;
  /** One per row in the narrow desktop sidebar, two across in the sheet. */
  sortLayout: "stack" | "grid";
}) {
  const { t, lang, calendar } = useI18n();
  const current = filters.sort ?? "relevance";
  // The desktop sidebar matches the app's other compact panels (13px, short
  // rows). The phone sheet keeps 16px fields, or iOS zooms on focus.
  const dense = sortLayout === "stack";
  const control = dense ? "h-8 rounded-lg px-2.5 text-[13px]!" : undefined;
  const field = dense ? "mb-2.5" : undefined;

  return (
    <div>
      <p className={cn("text-[13px] font-medium text-slate-700", dense ? "mb-1" : "mb-1.5")}>{t("sortBy")}</p>
      <div className={cn("grid", dense ? "mb-3 grid-cols-1 gap-1" : "mb-4 grid-cols-2 gap-1.5")}>
        {SORTS.map(({ value, labelKey, icon: Icon }) => {
          const selected = value === current;
          return (
            <button
              key={value}
              type="button"
              onClick={() => onSort(value)}
              disabled={locating}
              aria-pressed={selected}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-2.5 text-left text-[13px] font-medium transition-colors disabled:opacity-60",
                dense ? "py-1.5" : "py-2",
                selected
                  ? "border-brand-600 bg-brand-50 text-brand-800 ring-1 ring-brand-600"
                  : "border-slate-200 bg-surface text-slate-600 hover:border-brand-300",
              )}
            >
              <Icon className={cn("h-3.5 w-3.5 shrink-0", selected ? "text-brand-700" : "text-slate-400")} aria-hidden />
              <span className="truncate">{t(labelKey)}</span>
            </button>
          );
        })}
      </div>

      <Field label={t("skills")} className={field}>
        <Select className={control} value={filters.skill ?? ""} onChange={(e) => onUpdate({ skill: e.target.value || undefined })}>
          <option value="">{t("allSkills")}</option>
          {skills.map((s) => (
            <option key={s.id} value={s.id}>
              {skillName(s, lang)}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={t("district")} className={field}>
        <Select className={control} value={filters.district ?? ""} onChange={(e) => onUpdate({ district: e.target.value || undefined })}>
          <option value="">{t("anywhere")}</option>
          {ALL_DISTRICTS.map((d) => (
            <option key={d.en} value={d.en}>
              {lang === "ne" ? d.ne : d.en}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={t("onDate")} className={field}>
        {calendar === "bs" ? (
          // The phone's own date picker only knows AD, so in Nepali dates
          // the coming days are listed instead.
          <Select className={control} value={filters.day ?? ""} onChange={(e) => onUpdate({ day: e.target.value || undefined })}>
            <option value="">{t("anyDay")}</option>
            {Array.from({ length: PICKABLE_DAYS }, (_, i) => toDateKey(addDays(new Date(), i)))
              .concat(filters.day && filters.day < todayKey() ? [filters.day] : [])
              .map((day) => (
                <option key={day} value={day}>
                  {formatDate(day, lang)}
                </option>
              ))}
          </Select>
        ) : (
          <Input
            className={control}
            type="date"
            value={filters.day ?? ""}
            onChange={(e) => onUpdate({ day: e.target.value || undefined })}
          />
        )}
      </Field>

      <div
        className={cn(
          "flex items-center justify-between gap-3 border border-slate-200 bg-slate-50/70",
          dense ? "mb-2.5 rounded-lg px-2.5 py-1.5" : "mb-3.5 rounded-xl px-3 py-2",
        )}
      >
        <span className="inline-flex items-center gap-2 text-[13px] font-medium text-slate-700">
          <span className="h-2 w-2 rounded-full bg-brand-500" aria-hidden />
          {t("availableOnly")}
        </span>
        <Switch
          size="sm"
          checked={filters.available ?? false}
          onChange={(next) => onUpdate({ available: next || undefined })}
          aria-label={t("availableOnly")}
        />
      </div>
    </div>
  );
}
