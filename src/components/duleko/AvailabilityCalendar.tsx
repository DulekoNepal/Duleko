import { useMemo, useState } from "react";
import { Briefcase, ChevronLeft, ChevronRight } from "lucide-react";
import { cn, addDays, toDateKey, formatNumber } from "@/lib/utils";
import { addBsMonths, adToBs, bsToAd, daysInBsMonth, BS_MONTH_NAMES, BS_MONTH_SHORT } from "@/lib/bs-calendar";
import { useI18n } from "@/lib/i18n";
import type { AvailabilityDay } from "@/lib/types";

const WEEKDAYS_EN = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const WEEKDAYS_NE = ["आइ", "सो", "मं", "बु", "बि", "शु", "श"];
/** Three-letter weekdays, for a list row like "Wed 8 Poush". */
export const WEEKDAY_SHORT = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  ne: ["आइत", "सोम", "मंगल", "बुध", "बिही", "शुक्र", "शनि"],
} as const;

const MONTH_NAMES_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_NAMES_NE = [
  "जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन",
  "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर",
];
const MONTH_SHORT_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Where a day sits in whichever calendar is showing - BS (Nepal's, the
 * default) or AD. The cells themselves are always AD days underneath.
 */
interface DayParts {
  year: number;
  /** 1-12 */
  month: number;
  day: number;
}

/**
 * The calendar chosen in Settings, and how to name its days and months.
 * BS unless chosen otherwise - or if today is somehow past the BS table.
 */
export function useCalendarNames() {
  const { lang, calendar } = useI18n();
  const bsMode = calendar === "bs" && adToBs(toDateKey(new Date())) != null;
  const partsOf = (date: Date): DayParts => {
    const bs = bsMode ? adToBs(toDateKey(date)) : null;
    return bs ?? { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
  };
  const monthName = (month: number) =>
    (bsMode ? BS_MONTH_NAMES[lang] : lang === "ne" ? MONTH_NAMES_NE : MONTH_NAMES_EN)[month - 1];
  const monthShort = (month: number) =>
    (bsMode ? BS_MONTH_SHORT[lang] : lang === "ne" ? MONTH_NAMES_NE : MONTH_SHORT_EN)[month - 1];
  return { bsMode, partsOf, monthName, monthShort };
}

type CalendarProps = {
  days: AvailabilityDay[];
  onToggle?: (day: string, nextStatus: "available" | "booked") => void;
  editable?: boolean;
  weeks?: number;
  /** Currently picked day, when used as a date picker (see onSelectDay). */
  selectedDay?: string;
  /**
   * Turns the strip into a date picker: tapping a free, non-past day calls
   * this instead of toggling availability. Booked/past days stay disabled
   * either way, so a booked day can never be picked.
   */
  onSelectDay?: (day: string) => void;
  /** Render a flippable month grid (a full year, one month at a time) instead of a rolling strip. */
  monthView?: boolean;
  /** Month grid only: makes a day held by a confirmed job open that job. */
  onOpenJob?: (engagementId: string) => void;
};

/**
 * Two shapes in one component:
 *  - a rolling N-week strip (default) - good for "is he free this/next week"
 *    and for the work-date picker, where a short range is all that matters.
 *  - a flippable month grid (monthView) - lets someone mark a whole year of
 *    busy days, one month at a time, like "I'm busy on 15 Mangsir".
 * Both follow the calendar chosen in Settings: Nepali months and day
 * numbers by default, AD for anyone who picked it.
 */
export function AvailabilityCalendar(props: CalendarProps) {
  return props.monthView ? <MonthGrid {...props} /> : <WeekStrip {...props} />;
}

function useByDay(days: AvailabilityDay[]) {
  return useMemo(() => {
    const map = new Map<string, AvailabilityDay>();
    for (const d of days) map.set(d.day, d);
    return map;
  }, [days]);
}

/**
 * The month grid on Profile: today's month first, eleven more ahead. Busy
 * days that run on from one another join into one bar, so "busy 16-18" reads
 * as one stretch, and job days are told apart from days you marked yourself.
 */
function MonthGrid({ days, onToggle, editable = false, onOpenJob }: CalendarProps) {
  const { t, lang } = useI18n();
  const { bsMode, partsOf, monthName } = useCalendarNames();
  const weekdays = lang === "ne" ? WEEKDAYS_NE : WEEKDAYS_EN;
  const todayStr = toDateKey(new Date());
  const byDay = useByDay(days);

  // Months on from this one: 0 is this month, 11 the last of the year ahead.
  // Counted, not stored as a date, so switching calendars keeps its place.
  const [offset, setOffset] = useState(0);
  const today = partsOf(new Date());
  const view = bsMode
    ? addBsMonths(today.year, today.month, offset)
    : { year: today.year + Math.floor((today.month - 1 + offset) / 12), month: ((today.month - 1 + offset) % 12) + 1 };

  const { first, length } = useMemo(() => {
    const firstKey = bsMode ? bsToAd({ year: view.year, month: view.month, day: 1 }) : null;
    const firstDay = firstKey ? new Date(`${firstKey}T00:00:00`) : new Date(view.year, view.month - 1, 1);
    const monthLength = (bsMode ? daysInBsMonth(view.year, view.month) : null) ?? new Date(view.year, view.month, 0).getDate();
    return { first: firstDay, length: monthLength };
  }, [bsMode, view.year, view.month]);

  // Blank cells before the 1st so it sits under its weekday, and only as
  // many rows as the month needs.
  const lead = first.getDay();
  const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) =>
    i < lead || i >= lead + length ? null : addDays(first, i - lead),
  );

  // The other calendar's months, as a cross-check: "Dec 2026 - Jan 2027"
  // under Poush, or "Mangsir - Poush 2083" under December.
  const otherSpan = useMemo(() => {
    const last = addDays(first, length - 1);
    if (bsMode) {
      const name = (d: Date) => (lang === "ne" ? MONTH_NAMES_NE : MONTH_SHORT_EN)[d.getMonth()];
      const a = `${name(first)}${first.getFullYear() !== last.getFullYear() ? ` ${first.getFullYear()}` : ""}`;
      return formatNumber(`${a} – ${name(last)} ${last.getFullYear()}`, lang);
    }
    const a = adToBs(toDateKey(first));
    const b = adToBs(toDateKey(last));
    if (!a || !b) return null;
    const names = BS_MONTH_NAMES[lang];
    const start = `${names[a.month - 1]}${a.year !== b.year ? ` ${a.year}` : ""}`;
    return formatNumber(`${start} – ${names[b.month - 1]} ${b.year}`, lang);
  }, [bsMode, first, length, lang]);

  // This month at a glance: days still free, marked busy, and held by jobs.
  const counts = useMemo(() => {
    let free = 0;
    let busy = 0;
    let job = 0;
    for (let i = 0; i < length; i++) {
      const key = toDateKey(addDays(first, i));
      if (key < todayStr) continue;
      const record = byDay.get(key);
      if (record?.status !== "booked") free++;
      else if (record.engagement_id) job++;
      else busy++;
    }
    return { free, busy, job };
  }, [first, length, todayStr, byDay]);

  const kindOf = (key: string) => {
    const record = byDay.get(key);
    if (record?.status !== "booked") return null;
    return record.engagement_id ? `job:${record.engagement_id}` : "busy";
  };

  const navButton =
    "inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-30";

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold leading-tight text-slate-900">
            {monthName(view.month)} {formatNumber(view.year, lang)}
          </h3>
          {otherSpan && <p className="mt-0.5 text-xs text-slate-500">{otherSpan}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {offset > 0 && (
            <button
              type="button"
              onClick={() => setOffset(0)}
              className="h-9 rounded-full border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
            >
              {t("dayToday")}
            </button>
          )}
          <button
            type="button"
            onClick={() => setOffset((o) => o - 1)}
            disabled={offset <= 0}
            aria-label={t("previousMonth")}
            className={navButton}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setOffset((o) => o + 1)}
            disabled={offset >= 11}
            aria-label={t("nextMonth")}
            className={navButton}
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {weekdays.map((w, i) => (
          // Saturday is Nepal's day off - tinted the way printed calendars do.
          <span key={w} className={cn("py-1", i === 6 && "text-red-500/80")}>
            {w}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((date, index) => {
          if (!date) return <span key={`blank-${index}`} aria-hidden />;
          const key = toDateKey(date);
          const parts = partsOf(date);
          const record = byDay.get(key);
          const booked = record?.status === "booked";
          const jobId = record?.engagement_id ?? null;
          const past = key < todayStr;
          const isToday = key === todayStr;
          const kind = kindOf(key);
          // Same kind of day either side, in the same row: draw them as one bar.
          const joinLeft = kind != null && index % 7 !== 0 && kindOf(toDateKey(addDays(date, -1))) === kind && cells[index - 1] != null;
          const joinRight = kind != null && index % 7 !== 6 && kindOf(toDateKey(addDays(date, 1))) === kind && cells[index + 1] != null;
          const opensJob = Boolean(jobId && onOpenJob);
          const clickable = !past && (opensJob || (editable && !jobId));

          function handleClick() {
            if (jobId) {
              if (onOpenJob) onOpenJob(jobId);
              return;
            }
            onToggle?.(key, booked ? "available" : "booked");
          }

          const label = jobId ? t("calendarJobConfirmed") : booked ? (editable ? t("busyShort") : t("bookedDay")) : t("freeDay");

          return (
            <button
              key={key}
              type="button"
              disabled={!clickable}
              onClick={handleClick}
              title={label}
              aria-label={`${formatNumber(parts.day, lang)} ${monthName(parts.month)}, ${label}`}
              aria-pressed={editable && !jobId ? booked : undefined}
              className={cn(
                "group relative flex h-11 items-center justify-center text-sm outline-none sm:h-12 @3xl:h-14",
                "focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:rounded-xl",
                past ? "cursor-default" : clickable ? "cursor-pointer" : "cursor-default",
              )}
            >
              {/* The fill sits behind the number and reaches into the gap when it joins a neighbour. */}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-y-0 rounded-xl transition-colors duration-150",
                  joinLeft ? "-left-0.5 rounded-l-none" : "left-0",
                  joinRight ? "-right-0.5 rounded-r-none" : "right-0",
                  !booked && !past && clickable && "group-hover:bg-slate-100",
                  // Dark mode: a soft blue-grey, not the flipped near-white ink.
                  booked && !jobId && "bg-slate-800 dark:bg-slate-300",
                  booked && !jobId && clickable && "group-hover:bg-slate-700 dark:group-hover:bg-slate-400",
                  jobId && "bg-amber-100 dark:bg-amber-200",
                  jobId && opensJob && "group-hover:bg-amber-200 dark:group-hover:bg-amber-300",
                  isToday && "ring-2 ring-inset ring-brand-500",
                )}
              />
              <span
                className={cn(
                  "relative tabular-nums",
                  past && "text-slate-300",
                  !past && !booked && "text-slate-800",
                  booked && !jobId && "font-semibold text-surface dark:text-slate-900",
                  jobId && "font-semibold text-amber-900",
                  isToday && !booked && "font-bold text-brand-700",
                )}
              >
                {formatNumber(parts.day, lang)}
              </span>
              {jobId && (
                <Briefcase
                  aria-hidden
                  className="absolute right-1 top-1 hidden h-3 w-3 text-amber-700 @3xl:block"
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5">
        <LegendChip swatch="ring-1 ring-inset ring-slate-300" label={t("freeDay")} count={counts.free} />
        <LegendChip
          swatch="bg-slate-800 dark:bg-slate-400"
          label={editable ? t("busyShort") : t("bookedDay")}
          count={counts.busy}
        />
        <LegendChip swatch="bg-amber-200 ring-1 ring-inset ring-amber-300" label={t("calendarJob")} count={counts.job} />
      </div>
    </div>
  );
}

/** "● Busy 6" - what a colour means, and how many of this month's days have it. */
function LegendChip({ swatch, label, count }: { swatch: string; label: string; count: number }) {
  const { lang } = useI18n();
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-slate-50 py-1 pl-2 pr-2.5 text-xs text-slate-600">
      <i className={cn("h-3 w-3 rounded-[5px]", swatch)} aria-hidden />
      {label}
      <span className="font-semibold tabular-nums text-slate-900">{formatNumber(count, lang)}</span>
    </span>
  );
}

/** The rolling N-week strip: a quick "free this week?" look, and the work-date picker. */
function WeekStrip({ days, onToggle, editable = false, weeks = 4, selectedDay, onSelectDay }: CalendarProps) {
  const { t, lang } = useI18n();
  const { partsOf, monthShort } = useCalendarNames();
  const weekdays = lang === "ne" ? WEEKDAYS_NE : WEEKDAYS_EN;
  const todayStr = toDateKey(new Date());
  const byDay = useByDay(days);

  const start = useMemo(() => {
    const now = new Date();
    return addDays(now, -now.getDay()); // back to Sunday
  }, []);

  const cells = useMemo(() => Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i)), [start, weeks]);

  return (
    <div>
      <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-400">
        {weekdays.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((date, index) => {
          const key = toDateKey(date);
          const parts = partsOf(date);
          const record = byDay.get(key);
          const booked = record?.status === "booked";
          const lockedByJob = Boolean(record?.engagement_id);
          const past = key < todayStr;
          const isToday = key === todayStr;
          const isSelected = selectedDay === key;
          const clickable = onSelectDay ? !past && !booked : editable && !past && !lockedByJob;
          // The strip has no month heading, so it names the month where one starts.
          const monthTag = index === 0 || parts.day === 1 ? monthShort(parts.month) : null;

          function handleClick() {
            if (onSelectDay) {
              if (!past && !booked) onSelectDay(key);
              return;
            }
            onToggle?.(key, booked ? "available" : "booked");
          }

          return (
            <button
              key={key}
              type="button"
              disabled={!clickable}
              onClick={handleClick}
              title={booked ? t("bookedDay") : t("freeDay")}
              className={cn(
                "flex aspect-square flex-col items-center justify-center rounded-lg text-sm transition-colors duration-200",
                past && "cursor-default text-slate-300",
                !past && !booked && "bg-brand-50 text-brand-800",
                !past && booked && "bg-slate-200 text-slate-500 line-through",
                lockedByJob && "bg-amber-100 text-amber-800 no-underline",
                isToday && !isSelected && "ring-2 ring-brand-600 ring-offset-1",
                isSelected && "ring-2 ring-brand-700 ring-offset-1 bg-brand-600 text-white",
                clickable && "hover:brightness-95",
              )}
            >
              {formatNumber(parts.day, lang)}
              {monthTag && <span className="-mt-0.5 text-[9px] font-medium leading-none opacity-75">{monthTag}</span>}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-sm bg-brand-100" /> {t("freeDay")}
        </span>
        <span className="inline-flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> {t("bookedDay")}
        </span>
        <span className="inline-flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-sm bg-amber-200" /> {t("statusConfirmed")}
        </span>
      </div>
    </div>
  );
}
