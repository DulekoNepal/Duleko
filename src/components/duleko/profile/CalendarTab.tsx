import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { CalendarDays, Pointer } from "lucide-react";
import { AvailabilityCalendar } from "@/components/duleko/AvailabilityCalendar";
import { SectionCard } from "@/components/duleko/ProfileParts";
import { useSession } from "@/hooks/use-session";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n";
import { setDayStatus } from "@/lib/queries";
import { errorMessage } from "@/lib/supabase";
import type { AvailabilityDay } from "@/lib/types";
import { BusyDaysSummary } from "./ProfileUI";
import { useMyProfileData } from "./use-my-profile-data";

/**
 * Busy days: the month calendar you tap to mark them, and beside it (below
 * on a phone) what's coming up - each run of busy days as one row you can
 * clear, and the days your confirmed jobs hold.
 */
export function CalendarTab() {
  const { t } = useI18n();
  const { profile } = useSession();
  const { availability } = useMyProfileData();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const queryKey = ["availability", profile?.id];

  // Shown the moment you tap, then saved; put back if the save fails.
  const changeDays = useMutation({
    mutationFn: ({ days, status }: { days: string[]; status: "available" | "booked" }) =>
      Promise.all(days.map((day) => setDayStatus(profile!.id, day, status))),
    onMutate: async ({ days, status }) => {
      await queryClient.cancelQueries({ queryKey });
      const before = queryClient.getQueryData<AvailabilityDay[]>(queryKey);
      queryClient.setQueryData<AvailabilityDay[]>(queryKey, (rows = []) => {
        if (status === "available") return rows.filter((r) => !days.includes(r.day) || r.engagement_id);
        const added = days
          .filter((day) => !rows.some((r) => r.day === day))
          .map((day) => ({ id: `pending-${day}`, profile_id: profile!.id, day, status: "booked" as const, engagement_id: null }));
        return [...rows, ...added].sort((a, b) => a.day.localeCompare(b.day));
      });
      return { before };
    },
    onError: (error, _vars, context) => {
      if (context?.before) queryClient.setQueryData(queryKey, context.before);
      toast(errorMessage(error), "error");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const days = availability.data ?? [];

  return (
    <div className="grid grid-cols-1 gap-3 md:gap-4 @3xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @3xl:items-start">
      <section className="rounded-2xl border border-slate-200 bg-surface p-3.5 shadow-sm sm:p-5">
        {availability.isPending ? (
          <div className="skeleton h-96 rounded-xl" />
        ) : (
          <>
            <AvailabilityCalendar
              days={days}
              editable
              monthView
              onToggle={(day, status) => changeDays.mutate({ days: [day], status })}
              onOpenJob={(job) => void navigate({ to: "/work", search: { role: "worker", job } })}
            />
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
              <Pointer className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
              {t("calendarHint")}
            </p>
          </>
        )}
      </section>

      <SectionCard compact icon={CalendarDays} title={t("busyDaysLabel")}>
        {availability.isPending ? (
          <div className="space-y-2">
            <div className="skeleton h-4 w-40 rounded" />
            <div className="skeleton h-12 rounded-xl" />
            <div className="skeleton h-12 rounded-xl" />
          </div>
        ) : (
          <BusyDaysSummary
            days={days}
            emptyText={t("noBusyDays")}
            onClear={(stretch) => changeDays.mutate({ days: stretch, status: "available" })}
            linkJobs
          />
        )}
      </SectionCard>
    </div>
  );
}
