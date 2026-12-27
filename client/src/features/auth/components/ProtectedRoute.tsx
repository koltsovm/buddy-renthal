import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { useInviteHash } from "@/features/groups/invite";
import type { useAuthSession } from "@/hooks/useAuth";

type Session = ReturnType<typeof useAuthSession>;

interface ProtectedRouteProps {
  children: (sessionNotice: ReactNode) => ReactNode;
  session: Session;
}

function SessionNotice({ session }: { session: Session }) {
  if (session.fetchStatus === "paused") {
    return (
      <p role="status">Проверка сессии продолжится при подключении к сети</p>
    );
  }
  if (session.isFetching || !session.isError) {
    return <p role="status">Проверяем сессию…</p>;
  }
  return (
    <div className="space-y-4">
      <p role="alert">Не удалось проверить сессию</p>
      <Button onClick={() => void session.refetch()}>Повторить попытку</Button>
    </div>
  );
}

export function ProtectedRoute({ children, session }: ProtectedRouteProps) {
  const invite = useInviteHash();
  if (session.data === null) return <Navigate to={"/login" + invite} replace />;

  const confirmed =
    session.data && session.fetchStatus === "idle" && !session.isError;
  const notice = confirmed ? null : <SessionNotice session={session} />;

  if (session.data) return <>{children(notice)}</>;
  return <main className="p-8 text-center">{notice}</main>;
}

export function GuestRoute({
  children,
  session,
}: {
  children: ReactNode;
  session: Session;
}) {
  const invite = useInviteHash();
  if (session.data) return <Navigate to={"/profile" + invite} replace />;
  if (session.isLoading) return <p role="status">Проверяем сессию…</p>;
  return <>{children}</>;
}
