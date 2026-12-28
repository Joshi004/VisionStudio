import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, fail } from "./client";
import type { components } from "./schema";

export type Price = components["schemas"]["app__api__prices__PriceOut"];
export type PriceIn = components["schemas"]["PriceIn"];
export type PriceChange = components["schemas"]["PriceChange"];

export function usePrices() {
  return useQuery({
    queryKey: ["prices"],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/prices");
      if (!data) fail(error, response.status);
      return data;
    },
  });
}

/** After a price changes, the prices and every estimate made with them are read again. */
function useRefreshPrices() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["estimate"] });
    return queryClient.invalidateQueries({ queryKey: ["prices"] });
  };
}

export function useConfirmPrice() {
  const refresh = useRefreshPrices();
  return useMutation({
    mutationFn: async (priceId: number) => {
      const { data, error, response } = await api.POST("/api/prices/{price_id}/confirm", {
        params: { path: { price_id: priceId } },
      });
      if (!data) fail(error, response.status);
      return data;
    },
    onSuccess: refresh,
  });
}

export function useAddPrice() {
  const refresh = useRefreshPrices();
  return useMutation({
    mutationFn: async (body: PriceIn) => {
      const { data, error, response } = await api.POST("/api/prices", { body });
      if (!data) fail(error, response.status);
      return data;
    },
    onSuccess: refresh,
  });
}

export function useChangePrice() {
  const refresh = useRefreshPrices();
  return useMutation({
    mutationFn: async ({ id, body }: { id: number; body: PriceChange }) => {
      const { data, error, response } = await api.PUT("/api/prices/{price_id}", {
        params: { path: { price_id: id } },
        body,
      });
      if (!data) fail(error, response.status);
      return data;
    },
    onSuccess: refresh,
  });
}
