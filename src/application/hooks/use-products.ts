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

export function useProductWithData(
  id: string,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: productKeys.withData(id),
    queryFn: () => productRepository.getWithData(id),
    enabled: !!id && (options?.enabled ?? true),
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
    onSuccess: (_result, id) => {
      // Drop the deleted product's detail query before invalidating. Otherwise the
      // still-mounted detail page refetches it and logs a 404 before navigating away.
      queryClient.removeQueries({ queryKey: productKeys.withData(id), exact: true });
      invalidateProductQueries(queryClient);
    },
  });
}
