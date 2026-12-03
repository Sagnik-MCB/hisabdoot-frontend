import { QueryClient } from '@tanstack/react-query';

/** Shared so the API layer can clear cached data on logout / lock. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, err) => {
        const status = (err as { status?: number })?.status;
        if (status === 401 || status === 403 || status === 404 || status === 422) return false;
        return count < 1;
      },
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      networkMode: 'online',
    },
    mutations: {
      networkMode: 'online',
    },
  },
});
