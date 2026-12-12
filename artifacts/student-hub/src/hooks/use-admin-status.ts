import { useAuth } from "@workspace/replit-auth-web";
import { useQuery } from "@tanstack/react-query";

export function useAdminStatus() {
  const { isAuthenticated } = useAuth();

  const { data } = useQuery({
    queryKey: ["admin-check"],
    queryFn: async () => {
      const res = await fetch("/api/admin/check");
      if (!res.ok) return { isAdmin: false };
      return res.json() as Promise<{ isAdmin: boolean }>;
    },
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  return data?.isAdmin ?? false;
}
