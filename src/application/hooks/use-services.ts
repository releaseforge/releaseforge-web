import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  serviceRepository,
  type ServiceInput,
} from "@/data/repositories/service-repository";

const serviceKeys = {
  all: ["services"] as const,
  withData: (id: string) => ["services", id, "with-data"] as const,
};

export function useServiceWithData(
  id: string,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: serviceKeys.withData(id),
    queryFn: () => serviceRepository.getWithData(id),
    enabled: !!id && (options?.enabled ?? true),
  });
}

export function useCreateService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ServiceInput) => serviceRepository.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.all });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useUpdateService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ServiceInput }) =>
      serviceRepository.update(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.all });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["emails"] });
    },
  });
}

export function useDeleteService() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => serviceRepository.remove(id),
    onSuccess: (_result, id) => {
      // Drop the deleted service's detail query before invalidating so the still-mounted
      // detail page doesn't refetch it and log a 404 before navigating away.
      queryClient.removeQueries({ queryKey: serviceKeys.withData(id), exact: true });
      queryClient.invalidateQueries({ queryKey: serviceKeys.all });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      queryClient.invalidateQueries({ queryKey: ["deployment-requests"] });
      queryClient.invalidateQueries({ queryKey: ["emails"] });
    },
  });
}
