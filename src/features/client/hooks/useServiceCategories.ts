import { useQuery } from "@tanstack/react-query";
import { fixedServiceCategories } from "@/data/fixtures";

export type ServiceCategory = (typeof fixedServiceCategories)[number];

export function useServiceCategories() {
  return useQuery<ServiceCategory[]>({
    queryKey: ["serviceCategories"],
    queryFn: async () => fixedServiceCategories,
    staleTime: Infinity,
  });
}
