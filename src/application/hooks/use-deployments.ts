import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deploymentRepository } from "@/data/repositories/deployment-repository";
import type { DeploymentStatus } from "@/domain/types";

export function useUpdateDeploymentStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: DeploymentStatus }) =>
      deploymentRepository.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["services"] });
    },
  });
}
