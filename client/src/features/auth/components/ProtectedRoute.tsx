import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import type { useAuthSession } from "@/hooks/useAuth";

type RouteProps = {
  children: ReactNode;
  session: ReturnType<typeof useAuthSession>;
};

export function ProtectedRoute({ children, session }: RouteProps) {
  if (session.data) return <>{children}</>;
  if (session.data === null) return <Navigate to="/login" replace />;
  if (session.isError) {
    return (
      <main className="space-y-4 p-8 text-center">
        <p role="alert">Не удалось проверить сессию</p>
        <Button
          onClick={() => void session.refetch()}
          disabled={session.isFetching}
        >
          Повторить попытку
        </Button>
      </main>
    );
  }
  return <p role="status">Проверяем сессию…</p>;
}

export function GuestRoute({ children, session }: RouteProps) {
  if (session.data) return <Navigate to="/profile" replace />;
  if (session.isLoading) return <p role="status">Проверяем сессию…</p>;
  return <>{children}</>;
}
