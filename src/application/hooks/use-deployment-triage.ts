import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deploymentTriageApi } from "@/data/api/deployment-triage";

const POLL_INTERVAL_MS = 3_000;
const POLL_TIMEOUT_MS = 3 * 60 * 1_000;

const triageKeys = {
  byDeployment: (deploymentId: string) => ["deployment-triage", deploymentId] as const,
};

export function useDeploymentTriage(deploymentId: string, enabled: boolean) {
  return useQuery({
    queryKey: triageKeys.byDeployment(deploymentId),
    queryFn: () => deploymentTriageApi.get(deploymentId),
    enabled,
    refetchInterval: (query) => {
      const triage = query.state.data;

      if (!triage) return POLL_INTERVAL_MS;
      if (triage.status !== "Pending") return false;

      const ageMs = Date.now() - new Date(triage.createdAt).getTime();
      return ageMs > POLL_TIMEOUT_MS ? false : POLL_INTERVAL_MS;
    },
  });
}

export function useStartDeploymentTriage(deploymentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => deploymentTriageApi.start(deploymentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: triageKeys.byDeployment(deploymentId) });
    },
  });
}
