import {
  type QueryClient,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { useInviteHash } from "@/features/groups/invite";
import { authApi, AuthApiError, type AuthUser } from "@/lib/authApi";
import { useAuthStore } from "@/stores/authStore";

const sessionKey = ["auth", "session"] as const;
const authMutationKey = ["auth", "change-session"] as const;
const refreshInterval = 60 * 1000;

function applyUser(queryClient: QueryClient, user: AuthUser | null) {
  const { user: previousUser, setUser } = useAuthStore.getState();
  if (!user || previousUser?.id !== user.id) {
    queryClient.removeQueries({
      predicate: (query) =>
        query.queryKey[0] !== "auth" || query.queryKey[1] !== "session",
    });
  }
  setUser(user);
}

export function useAuthSession() {
  const queryClient = useQueryClient();
  const changingSession = useIsMutating({ mutationKey: authMutationKey }) > 0;
  return useQuery({
    queryKey: sessionKey,
    queryFn: async ({ signal }) => {
      const user = await authApi.session();
      if (!signal?.aborted) applyUser(queryClient, user);
      return user;
    },
    enabled: !changingSession,
    staleTime: refreshInterval,
    refetchOnWindowFocus: "always",
    refetchInterval: (user) => (user ? refreshInterval : false),
    retry: false,
  });
}

function useSessionMutation<T>(
  mutationFn: (input: T) => Promise<AuthUser | null>,
  destination: string,
  fallbackError: string,
) {
  const navigate = useNavigate();
  const invite = useInviteHash();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: authMutationKey,
    cacheTime: 0,
    onMutate: () => queryClient.cancelQueries({ queryKey: sessionKey }),
    mutationFn,
    onSuccess: (user) => {
      applyUser(queryClient, user);
      queryClient.setQueryData(sessionKey, user);
      navigate(user ? destination + invite : destination, { replace: true });
    },
    onError: (error) => {
      void queryClient.invalidateQueries({ queryKey: sessionKey });
      toast.error(
        error instanceof AuthApiError ? error.message : fallbackError,
      );
    },
  });
}

export function useLogin() {
  return useSessionMutation(
    async (credentials: Parameters<typeof authApi.login>[0]) =>
      (await authApi.login(credentials)).user,
    "/profile",
    "Ошибка входа",
  );
}

export function useRegister() {
  return useSessionMutation(
    async (data: Parameters<typeof authApi.register>[0]) =>
      (await authApi.register(data)).user,
    "/profile",
    "Ошибка регистрации",
  );
}

export function useLogout() {
  return useSessionMutation(
    async (_: void) => {
      await authApi.logout();
      return null;
    },
    "/login",
    "Не удалось выйти из аккаунта. Повторите попытку",
  );
}
