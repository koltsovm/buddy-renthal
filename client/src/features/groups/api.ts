export type GroupData = {
  groups: {
    id: string;
    name: string;
    admin: boolean;
    members: { name: string; admin: boolean }[];
    invites: { id: string; expires_at: string }[];
    requests: {
      id: string;
      profiles: { display_name: string; email: string };
    }[];
  }[];
  applications: { id: string; name: string; status: "pending" | "rejected" }[];
};

export type Change =
  | { action: "create"; name: string }
  | { action: "invite"; groupId: string }
  | { action: "join"; token: string }
  | { action: "revoke"; id: string }
  | { action: "decide"; id: string; approve: boolean };

type Action =
  Change | { action: "list" } | { action: "preview"; token: string };
type Result<A> = A extends { action: "list" }
  ? GroupData
  : A extends { action: "invite" }
    ? { token: string; expires_at: string; id: string }
    : A extends { action: "preview" | "join" }
      ? { name: string }
      : A extends { action: "decide" }
        ? { saved: true }
        : { id: string };

export async function groupRequest<A extends Action>(
  body: A,
): Promise<Result<A>> {
  const response = await fetch("/api/groups", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok || !result.data)
    throw new Error(
      response.status === 401
        ? "Войдите в аккаунт повторно"
        : result.error || "Сервис групп недоступен",
    );
  return result.data;
}
