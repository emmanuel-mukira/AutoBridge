import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ANALYTICS_QUERY_KEY } from "@/features/analytics/queryKeys";
import { activitiesApi, type ActivityFilters, type FollowUpInput, type InteractionInput } from "../services/activitiesApi";

const activityKey = ["activities"] as const;

export const useInteractions = (filters: ActivityFilters = {}) => useQuery({
  queryKey: [...activityKey, "interactions", filters],
  queryFn: () => activitiesApi.listInteractions(filters),
});

export const useFollowUps = (filters: ActivityFilters = {}) => useQuery({
  queryKey: [...activityKey, "follow-ups", filters],
  queryFn: () => activitiesApi.listFollowUps(filters),
});

export const useFollowUpAvailability = (clientId: number, day: string) => useQuery({
  queryKey: [...activityKey, "availability", clientId, day],
  enabled: clientId > 0 && /^\d{4}-\d{2}-\d{2}$/.test(day),
  queryFn: () => {
    const start = new Date(`${day}T00:00:00`);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return activitiesApi.followUpAvailability(clientId, start.toISOString(), end.toISOString());
  },
});

function useActivityMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<unknown>, success: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => { client.invalidateQueries({ queryKey: activityKey }); client.invalidateQueries({ queryKey: ["weekly-allocation"] }); client.invalidateQueries({ queryKey: [...ANALYTICS_QUERY_KEY, "decision-support"] }); toast.success(success); },
    onError: (error) => toast.error(error.message),
  });
}

export const useSaveInteraction = () => useActivityMutation(
  ({ id, input }: { id?: number; input: InteractionInput }) => id
    ? activitiesApi.updateInteraction(id, input)
    : activitiesApi.createInteraction(input),
  "Interaction saved",
);
export const useDeleteInteraction = () => useActivityMutation((id: number) => activitiesApi.deleteInteraction(id), "Interaction deleted");
export const useSaveFollowUp = () => useActivityMutation(
  ({ id, input }: { id?: number; input: FollowUpInput }) => id
    ? activitiesApi.updateFollowUp(id, input)
    : activitiesApi.createFollowUp(input),
  "Follow-up saved",
);
export const useCompleteFollowUp = () => useActivityMutation((id: number) => activitiesApi.completeFollowUp(id), "Follow-up completed");
