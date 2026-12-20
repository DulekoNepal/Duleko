import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/hooks/use-session";
import { getPlanAccount } from "@/lib/queries";

/** The react-query key for a member's plan. */
export function planAccountKey(profileId: string | null | undefined) {
  return ["plan-account", profileId] as const;
}

/**
 * The signed-in member's plan and this plan year's calls (9000) - shared
 * by the Plans page, the calls-left reminder on Home and Work, and the
 * plan row in Profile > Payments. A failure (say, before migration 9000
 * is applied) just means no reminder, never a broken screen.
 */
export function usePlanAccount(enabled = true) {
  const { profile } = useSession();
  return useQuery({
    queryKey: planAccountKey(profile?.id),
    queryFn: () => getPlanAccount(),
    enabled: enabled && Boolean(profile?.id),
    staleTime: 5 * 60_000,
    retry: false,
  });
}
