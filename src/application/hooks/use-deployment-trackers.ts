import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deploymentTrackerApi,
  type CreateTrackerBody,
  type EditTrackerUpdateBody,
} from "@/data/api/deployment-tracker";
import { isApiError } from "@/data/api/client";
import type {
  TrackerRecipientType,
  TrackerStatus,
} from "@/domain/types";

const trackerKeys = {
  all: ["deployment-trackers"] as const,
  list: (status?: TrackerStatus) => ["deployment-trackers", status ?? "all"] as const,
  detail: (id: string) => ["deployment-tracker", id] as const,
  preview: (id: string, seq?: number) =>
    ["deployment-tracker", id, "preview", seq ?? "next"] as const,
};

function invalidateTrackerQueries(queryClient: ReturnType<typeof useQueryClient>): void {
  queryClient.invalidateQueries({ queryKey: trackerKeys.all });
  queryClient.invalidateQueries({ queryKey: ["deployment-tracker"] });
}

export function useDeploymentRecipientDefaults(enabled: boolean) {
  return useQuery({
    // Deliberately outside the ["deployment-tracker", ...] namespace so tracker
    // mutations don't invalidate configuration that rarely changes.
    queryKey: ["deployment-recipient-defaults"] as const,
    queryFn: () => deploymentTrackerApi.recipientDefaults(),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useDeploymentTrackers(status?: TrackerStatus) {
  return useQuery({
    queryKey: trackerKeys.list(status),
    queryFn: () => deploymentTrackerApi.list(status),
    refetchInterval: 15_000,
  });
}

export function useDeploymentTracker(id: string) {
  return useQuery({
    queryKey: trackerKeys.detail(id),
    queryFn: () => deploymentTrackerApi.get(id),
    enabled: !!id,
    refetchInterval: 5_000,
  });
}

export function useTrackerEmailPreview(
  id: string,
  seq: number | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: trackerKeys.preview(id, seq),
    queryFn: () => deploymentTrackerApi.emailPreview(id, seq),
    enabled: enabled && !!id,
    staleTime: 0,
  });
}

export function useCreateDeploymentTracker() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateTrackerBody) => deploymentTrackerApi.create(body),
    onSuccess: () => invalidateTrackerQueries(queryClient),
  });
}

export function useStartDeploymentTracker() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deploymentTrackerApi.start(id),
    onSuccess: () => invalidateTrackerQueries(queryClient),
  });
}

export function useCloseDeploymentTracker() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: TrackerStatus }) =>
      deploymentTrackerApi.close(id, status),
    onSuccess: () => invalidateTrackerQueries(queryClient),
  });
}

export function useRescheduleDeploymentTracker() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      scheduledAtUtc,
      rowVersion,
    }: {
      id: string;
      scheduledAtUtc: string;
      rowVersion: number;
    }) => deploymentTrackerApi.reschedule(id, scheduledAtUtc, rowVersion),
    onSuccess: () => invalidateTrackerQueries(queryClient),
    onError: (error) => {
      // The row moved on: pull the fresh row so the next edit carries the new version.
      if (isApiError(error, 409)) invalidateTrackerQueries(queryClient);
    },
  });
}

export function useAddTrackerUpdate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, form }: { id: string; form: FormData }) =>
      deploymentTrackerApi.addUpdate(id, form),
    onSuccess: () => invalidateTrackerQueries(queryClient),
  });
}

export function useEditTrackerUpdate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      updateId,
      body,
    }: {
      updateId: string;
      body: EditTrackerUpdateBody;
    }) => deploymentTrackerApi.editUpdate(updateId, body),
    onSuccess: () => invalidateTrackerQueries(queryClient),
    onError: (error) => {
      // The update moved on: refetch so the sheet can show the fresh row version.
      if (isApiError(error, 409)) invalidateTrackerQueries(queryClient);
    },
  });
}

export function useAddTrackerRecipient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      email,
      type,
    }: {
      id: string;
      email: string;
      type: TrackerRecipientType;
    }) => deploymentTrackerApi.addRecipient(id, email, type),
    onSuccess: () => invalidateTrackerQueries(queryClient),
  });
}

export function useRemoveTrackerRecipient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, recipientId }: { id: string; recipientId: string }) =>
      deploymentTrackerApi.removeRecipient(id, recipientId),
    onSuccess: () => invalidateTrackerQueries(queryClient),
  });
}
