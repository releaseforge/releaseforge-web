import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  releaseRepository,
  type CreateReleaseInput,
} from "@/data/repositories/release-repository";

const releaseKeys = {
  byId: (productId: string, id: string) => ["releases", productId, id] as const,
};

export function useRelease(productId: string, id: string) {
  return useQuery({
    queryKey: releaseKeys.byId(productId, id),
    queryFn: () => releaseRepository.getById(productId, id),
    enabled: !!id && !!productId,
  });
}

export function useCreateRelease() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateReleaseInput) => releaseRepository.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });
}
