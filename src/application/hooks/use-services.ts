import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  serviceRepository,
  type ServiceInput,
} from "@/data/repositories/service-repository";

const serviceKeys = {
  all: ["services"] as const,
  withData: (id: string) => ["services", id, "with-data"] as const,
};

export function useServiceWithData(id: string) {
  return useQuery({
    queryKey: serviceKeys.withData(id),
    queryFn: () => serviceRepository.getWithData(id),
    enabled: !!id,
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: serviceKeys.all });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      queryClient.invalidateQueries({ queryKey: ["deployment-requests"] });
      queryClient.invalidateQueries({ queryKey: ["emails"] });
    },
  });
}
