import "./groups.css";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import type { Schedule } from "@/features/bookings/schedule";

import { type Change, groupRequest } from "./api";
import { useInviteHash } from "./invite";

const dateTime = (date: string) =>
  new Date(date).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

function Invitation({
  token,
  close,
  submit,
  busy,
}: {
  token: string;
  close: () => void;
  submit: () => void;
  busy: boolean;
}) {
  const preview = useQuery({
    queryKey: ["invitation", token],
    queryFn: () => groupRequest({ action: "preview", token }),
    retry: false,
    cacheTime: 0,
    staleTime: 0,
  });
  return (
    <div className="group-entry">
      {preview.isLoading ? (
        <p>Проверяем приглашение…</p>
      ) : preview.data && !preview.isError ? (
        <div>
          <h3>Приглашение в группу «{preview.data.name}»</h3>
          <p>
            Администратор увидит ваше имя и email. Техника станет доступна после
            подтверждения заявки.
          </p>
        </div>
      ) : (
        <p role="alert">
          {preview.error instanceof Error
            ? preview.error.message
            : "Не удалось проверить ссылку"}
        </p>
      )}
      <div className="profile-actions">
        {preview.isSuccess && (
          <button className="profile-primary" disabled={busy} onClick={submit}>
            Отправить заявку
          </button>
        )}
        <button disabled={busy} onClick={close}>
          Закрыть
        </button>
      </div>
    </div>
  );
}

function ShareLink({
  link,
  close,
}: {
  link: { url: string; expires: string; name: string };
  close: () => void;
}) {
  const [hint, setHint] = useState("");
  return (
    <dialog
      className="profile-dialog"
      aria-label="Приглашение в группу"
      ref={(node) => {
        if (node && !node.open) node.showModal();
      }}
      onCancel={close}
    >
      <div className="group-share">
        <h2>{link.name}</h2>
        <p>
          Ссылка для одного участника действует до {dateTime(link.expires)}.
          Скопируйте её перед закрытием окна.
        </p>
        <label>
          Ссылка-приглашение
          <input readOnly value={link.url} onFocus={(e) => e.target.select()} />
        </label>
        {hint && <p role="status">{hint}</p>}
        <div className="profile-actions">
          <button
            className="profile-primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link.url);
                setHint("Ссылка скопирована");
              } catch {
                setHint("Выделите ссылку и скопируйте вручную");
              }
            }}
          >
            Копировать ссылку
          </button>
          <button onClick={close}>Закрыть</button>
        </div>
      </div>
    </dialog>
  );
}

export function GroupPanel({
  userId,
  suspended,
}: {
  userId: string;
  suspended: boolean;
}) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const invite = useInviteHash();
  const token = invite.slice("#invite=".length);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const [link, setLink] = useState<{
    url: string;
    expires: string;
    name: string;
  } | null>(null);
  const queryKey = ["groups", userId];
  const bookingsKey = ["bookings", userId];
  const groups = useQuery({
    queryKey,
    queryFn: () => groupRequest({ action: "list" }),
    enabled: !suspended,
    refetchInterval: 20000,
    staleTime: 0,
    retry: false,
    onSuccess(data) {
      const calendar = client.getQueryData<Schedule>(bookingsKey);
      if (
        calendar &&
        (calendar.groups.length !== data.groups.length ||
          data.groups.some(
            (g) => !calendar.groups.some((row) => row.group_id === g.id),
          ))
      )
        void client.invalidateQueries({ queryKey: bookingsKey });
    },
  });
  const dismiss = () => navigate("/profile", { replace: true });
  const mutation = useMutation({
    mutationFn: (change: Change) => groupRequest(change),
    cacheTime: 0,
    onMutate: () => setNotice(""),
    onSuccess: (result, change) => {
      switch (change.action) {
        case "create":
          setCreating(false);
          setName("");
          setNotice("Группа создана. Теперь можно добавить технику.");
          break;
        case "invite":
          if ("token" in result)
            setLink({
              url: window.location.origin + "/profile#invite=" + result.token,
              expires: result.expires_at,
              name:
                groups.data?.groups.find((g) => g.id === change.groupId)
                  ?.name ?? "Приглашение",
            });
          break;
        case "revoke":
          setNotice("Ссылка отозвана");
          break;
        case "join":
          dismiss();
          setNotice("Заявка отправлена");
          break;
        case "decide":
          setNotice(change.approve ? "Участник принят" : "Заявка отклонена");
          break;
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  if (suspended) return null;
  const busy = mutation.isLoading;
  return (
    <section className="profile-equipment group-panel" aria-label="Мои группы">
      <div className="profile-section-heading">
        <div>
          <h2>Мои группы</h2>
          {groups.data?.groups.length === 0 && !token && (
            <p>
              Создайте закрытую группу для совместного использования техники.
            </p>
          )}
        </div>
        <button
          className="profile-primary"
          disabled={busy || creating}
          onClick={() => {
            mutation.reset();
            setNotice("");
            setCreating(true);
          }}
        >
          + Создать группу
        </button>
      </div>
      {token && (
        <Invitation
          key={token}
          token={token}
          busy={busy}
          close={() => {
            mutation.reset();
            dismiss();
          }}
          submit={() => mutation.mutate({ action: "join", token })}
        />
      )}
      {creating && (
        <form
          className="group-entry"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) mutation.mutate({ action: "create", name: name.trim() });
          }}
        >
          <label>
            Название группы
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={2}
              maxLength={100}
              placeholder="Например, Выходные на воде"
            />
          </label>
          <div className="profile-actions">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setCreating(false);
                setName("");
                mutation.reset();
              }}
            >
              Отмена
            </button>
            <button
              className="profile-primary"
              disabled={busy || name.trim().length < 2}
            >
              Создать
            </button>
          </div>
        </form>
      )}
      {notice && (
        <p role="status" className="profile-notice">
          {notice}
        </p>
      )}
      {mutation.error instanceof Error && (
        <p role="alert">{mutation.error.message}</p>
      )}
      {groups.isError ? (
        <div role="alert">
          Не удалось загрузить группы.{" "}
          <button
            className="profile-link"
            onClick={() => void groups.refetch()}
          >
            Повторить
          </button>
        </div>
      ) : groups.isLoading ? (
        <p>Загружаем группы…</p>
      ) : (
        <>
          {groups.data.applications.map((a) => (
            <p className="group-entry" key={a.id}>
              {a.name} ·{" "}
              {a.status === "pending"
                ? "Ожидает подтверждения"
                : "Заявка отклонена"}
            </p>
          ))}
          {groups.data.groups.map((g) => (
            <article key={g.id} className="group-entry">
              <div className="group-row">
                <div>
                  <h3>{g.name}</h3>
                  <p>
                    {g.admin ? "Администратор" : "Участник"} · Участников{" "}
                    {g.members.length}
                  </p>
                </div>
                {g.admin && (
                  <button
                    className="profile-link"
                    disabled={busy}
                    onClick={() =>
                      mutation.mutate({ action: "invite", groupId: g.id })
                    }
                  >
                    <Link2 size={17} aria-hidden="true" />
                    Пригласить по ссылке
                  </button>
                )}
              </div>
              <details>
                <summary>Состав группы</summary>
                {g.members.map((member, i) => (
                  <p key={i}>
                    {member.name}
                    {member.admin ? " · Администратор" : ""}
                  </p>
                ))}
              </details>
              {g.admin &&
                g.requests.map((r) => (
                  <div key={r.id} className="group-row group-divider">
                    <div>
                      <strong>Заявка · {r.profiles.display_name}</strong>
                      <p>{r.profiles.email}</p>
                    </div>
                    <div className="profile-actions">
                      <button
                        disabled={busy}
                        onClick={() =>
                          mutation.mutate({
                            action: "decide",
                            id: r.id,
                            approve: false,
                          })
                        }
                      >
                        Отклонить
                      </button>
                      <button
                        className="profile-primary"
                        disabled={busy}
                        onClick={() =>
                          mutation.mutate({
                            action: "decide",
                            id: r.id,
                            approve: true,
                          })
                        }
                      >
                        Принять
                      </button>
                    </div>
                  </div>
                ))}
              {!!g.invites.length && (
                <details>
                  <summary>Активные ссылки ({g.invites.length})</summary>
                  {g.invites.map((i) => (
                    <div className="group-row group-divider" key={i.id}>
                      <p>До {dateTime(i.expires_at)}</p>
                      <button
                        className="profile-link"
                        disabled={busy}
                        onClick={() =>
                          mutation.mutate({ action: "revoke", id: i.id })
                        }
                      >
                        Отозвать
                      </button>
                    </div>
                  ))}
                </details>
              )}
            </article>
          ))}
        </>
      )}
      {link && (
        <ShareLink
          link={link}
          close={() => {
            setLink(null);
            mutation.reset();
          }}
        />
      )}
    </section>
  );
}
