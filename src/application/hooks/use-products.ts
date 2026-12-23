import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  productRepository,
  type ProductInput,
} from "@/data/repositories/product-repository";

const productKeys = {
  all: ["products"] as const,
  withData: (id: string) => ["products", id, "with-data"] as const,
};

function invalidateProductQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: productKeys.all });
  queryClient.invalidateQueries({ queryKey: ["services"] });
  queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  queryClient.invalidateQueries({ queryKey: ["releases"] });
  queryClient.invalidateQueries({ queryKey: ["deployment-requests"] });
  queryClient.invalidateQueries({ queryKey: ["emails"] });
}

export function useProducts() {
  return useQuery({
    queryKey: productKeys.all,
    queryFn: () => productRepository.getAll(),
  });
}

export function useProductWithData(id: string) {
  return useQuery({
    queryKey: productKeys.withData(id),
    queryFn: () => productRepository.getWithData(id),
    enabled: !!id,
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ProductInput) => productRepository.create(input),
    onSuccess: () => invalidateProductQueries(queryClient),
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ProductInput }) =>
      productRepository.update(id, input),
    onSuccess: () => invalidateProductQueries(queryClient),
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => productRepository.remove(id),
    onSuccess: () => invalidateProductQueries(queryClient),
  });
}
