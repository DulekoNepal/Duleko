import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Briefcase, Check, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { CallPermissionChoice } from "@/components/duleko/ContactPrivacyRows";
import { useSession } from "@/hooks/use-session";
import { useToast } from "@/hooks/use-toast";
import { useI18n, type StringKey } from "@/lib/i18n";
import { getUserSkills, saveSetupChoices } from "@/lib/queries";
import { errorMessage } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import type { CallPermission } from "@/lib/types";

const ROLES: { worker: boolean; label: StringKey; hint: StringKey; icon: typeof Briefcase }[] = [
  { worker: true, label: "setupRoleWorker", hint: "setupRoleWorkerHint", icon: Briefcase },
  { worker: false, label: "setupRoleHiring", hint: "setupRoleHiringHint", icon: Search },
];

/** Whether the one-time questions are still to be answered (8900). */
export function needsSetupChoices(profile: { setup_choices_at: string | null } | null | undefined): boolean {
  return Boolean(profile) && profile!.setup_choices_at == null;
}

/**
 * The welcome questions, asked once of every member, new and existing
 * (December 2026 list, pop-ups 1 and 2 on one screen): do you offer work
 * or only hire, and who can call you. Nothing is picked for them - they
 * have to answer both - and both can be changed later in Settings.
 * Mounted near the root; the location question and the walkthrough wait
 * until this is answered.
 */
export function SetupChoicesDialog() {
  const { t } = useI18n();
  const { profile, refreshProfile } = useSession();
  const { toast } = useToast();
  const [worker, setWorker] = useState<boolean | null>(null);
  const [callPermission, setCallPermission] = useState<CallPermission | null>(null);
  const [tried, setTried] = useState(false);

  const open = needsSetupChoices(profile);

  // Only to say "add your skills" to someone who says they work but has none.
  const skills = useQuery({
    queryKey: ["user-skills", profile?.id],
    queryFn: () => getUserSkills(profile!.id),
    enabled: open && Boolean(profile?.id),
  });
  const noSkills = worker === true && skills.data != null && skills.data.length === 0;

  const save = useMutation({
    mutationFn: () => saveSetupChoices(profile!.id, { offersWork: worker!, callPermission: callPermission! }),
    onSuccess: async () => {
      await refreshProfile();
      toast(t("setupSaved"));
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  if (!profile) return null;
  const ready = worker != null && callPermission != null;

  return (
    <Dialog open={open} onClose={() => {}} dismissible={false} title={t("setupTitle")}>
      <p className="-mt-1 mb-4 text-sm text-slate-500">{t("setupBlurb")}</p>

      <p className="mb-1.5 text-[13px] font-medium text-slate-700">{t("setupRoleQuestion")}</p>
      <div role="radiogroup" aria-label={t("setupRoleQuestion")} className="mb-2 grid grid-cols-2 gap-2">
        {ROLES.map(({ worker: value, label, hint, icon: Icon }) => {
          const selected = worker === value;
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setWorker(value)}
              className={cn(
                "flex flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition-colors",
                selected ? "border-brand-600 bg-brand-50" : "border-slate-200 bg-surface hover:border-slate-300",
              )}
            >
              <span className="flex w-full items-center gap-2">
                <Icon className={cn("h-4 w-4 shrink-0", selected ? "text-brand-700" : "text-slate-400")} aria-hidden />
                <span className={cn("min-w-0 flex-1 text-sm", selected ? "font-semibold text-brand-800" : "font-medium text-slate-800")}>
                  {t(label)}
                </span>
                {selected && <Check className="h-4 w-4 shrink-0 text-brand-700" aria-hidden />}
              </span>
              <span className="text-xs leading-snug text-slate-500">{t(hint)}</span>
            </button>
          );
        })}
      </div>
      {noSkills ? (
        <p className="mb-3 text-xs text-amber-700">{t("setupNoSkills")}</p>
      ) : (
        <div className="mb-3" />
      )}

      <CallPermissionChoice value={callPermission} onChange={setCallPermission} title={t("setupCallQuestion")} />

      {tried && !ready && <p className="mb-2 text-xs font-medium text-red-600">{t("setupPickBoth")}</p>}

      <Button
        size="lg"
        className="mt-1 w-full"
        loading={save.isPending}
        disabled={save.isPending}
        onClick={() => {
          setTried(true);
          if (ready) save.mutate();
        }}
      >
        {t("continueAction")}
      </Button>
    </Dialog>
  );
}
