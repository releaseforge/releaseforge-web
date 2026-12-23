import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  deploymentRequestRepository,
  type CreateDeploymentRequestInput,
} from "@/data/repositories/deployment-request-repository";
import type { DeploymentRequestStatus } from "@/domain/types";

const deploymentRequestKeys = {
  all: ["deployment-requests"] as const,
  byRelease: (productId: string, releaseId: string) =>
    ["deployment-requests", productId, releaseId] as const,
  emails: ["emails"] as const,
};

export function useDeploymentRequests(productId: string, releaseId: string) {
  return useQuery({
    queryKey: deploymentRequestKeys.byRelease(productId, releaseId),
    queryFn: () =>
      deploymentRequestRepository.getByRelease(productId, releaseId),
    enabled: !!productId && !!releaseId,
  });
}

export function useCreateDeploymentRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateDeploymentRequestInput) =>
      deploymentRequestRepository.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: deploymentRequestKeys.all });
      queryClient.invalidateQueries({ queryKey: deploymentRequestKeys.emails });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDecideDeploymentRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      requestId,
      status,
      decidedById,
      note,
    }: {
      requestId: string;
      status: Extract<DeploymentRequestStatus, "Approved" | "Rejected">;
      decidedById: string;
      note: string;
    }) =>
      deploymentRequestRepository.decide(
        requestId,
        status,
        decidedById,
        note,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: deploymentRequestKeys.all });
      queryClient.invalidateQueries({ queryKey: deploymentRequestKeys.emails });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["services"] });
    },
  });
}

export function useEmails() {
  return useQuery({
    queryKey: deploymentRequestKeys.emails,
    queryFn: () => deploymentRequestRepository.getEmails(),
  });
}

export function usePendingApprovalCount() {
  return useQuery({
    queryKey: [...deploymentRequestKeys.all, "pending-count"] as const,
    queryFn: () => deploymentRequestRepository.getPendingCount(),
  });
}
