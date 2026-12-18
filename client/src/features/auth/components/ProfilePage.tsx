import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { useLogout } from "@/hooks/useAuth";
import { useAuthStore } from "@/stores/authStore";

export default function ProfilePage({
  sessionNotice,
}: {
  sessionNotice: ReactNode;
}) {
  const user = useAuthStore((state) => state.user);
  const logout = useLogout();
  const navigate = useNavigate();

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-md space-y-6 rounded-lg bg-white p-8 shadow">
        <h1 className="text-center text-2xl font-bold text-gray-900">
          Личный кабинет
        </h1>
        {!logout.isLoading &&
          (sessionNotice ?? (
            <dl className="space-y-4 break-words">
              {user?.name && (
                <div>
                  <dt className="text-sm text-gray-600">Имя</dt>
                  <dd>{user.name}</dd>
                </div>
              )}
              <div>
                <dt className="text-sm text-gray-600">Email</dt>
                <dd>{user?.email}</dd>
              </div>
            </dl>
          ))}
        <div className="flex items-center justify-between gap-4">
          <Button variant="outline" onClick={() => navigate("/")}>
            На главную
          </Button>
          <Button onClick={() => logout.mutate()} disabled={logout.isLoading}>
            {logout.isLoading ? "Выходим…" : "Выйти"}
          </Button>
        </div>
      </div>
    </main>
  );
}
