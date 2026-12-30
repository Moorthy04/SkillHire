import { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ApiError } from "./api";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: true,
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
    },
    mutations: {
      onError: (error) => {
        // Pages that handle their own errors pass onError and this still runs; keep it to the unhandled kind.
        if (error instanceof ApiError && error.status === 0) toast.error(error.message);
      },
    },
  },
});
