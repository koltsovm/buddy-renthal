import "./bookings.css";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { useState } from "react";

import { BookingCalendar } from "./BookingCalendar";
import {
  type Change,
  describe,
  type Report,
  request,
  type Schedule,
} from "./schedule";

const images: Record<string, string> = {
  Мотоцикл: "enduro",
  Квадроцикл: "quad",
  Снегоход: "snowmobile",
  Лодка: "boat",
};
const success = {
  create: "Техника забронирована",
  edit: "Бронь изменена",
  cancel: "Бронь отменена",
  report: "Показания сохранены",
  add: "Техника добавлена",
};

type Panel =
  | { kind: "add" }
  | { kind: "calendar"; equipmentId: string; editId?: string }
  | { kind: "report"; report: Report };

export function EquipmentBookings({
  userId,
  suspended,
}: {
  userId: string;
  suspended: boolean;
}) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [notice, setNotice] = useState("");
  const client = useQueryClient();
  const queryKey = ["bookings", userId];
  const query = useQuery({
    queryKey,
    queryFn: () => request<Schedule>({ action: "list" }),
    enabled: !suspended,
    retry: false,
    refetchInterval: 60000,
  });
  const mutation = useMutation({
    mutationFn: (change: Change) => request(change),
    onSuccess: (_, change) => {
      setPanel(null);
      setNotice(success[change.action]);
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  const busy = mutation.isLoading;
  const error = mutation.error instanceof Error ? mutation.error.message : "";
  function open(next: Panel | null) {
    if (busy) return;
    mutation.reset();
    setNotice("");
    setPanel(next);
  }
  if (suspended && !query.data) return null;
  if (query.isError && !suspended)
    return (
      <div className="profile-equipment">
        <p role="alert">
          Не удалось загрузить календарь.{" "}
          {query.error instanceof Error && query.error.message}
        </p>
        <button className="profile-link" onClick={() => void query.refetch()}>
          Повторить
        </button>
      </div>
    );
  if (!query.data) return <p>Загружаем технику…</p>;
  const { equipment, slots, groups, reports, history } = query.data;
  const admins = groups.filter((g) => g.role === "admin");
  const selected =
    panel?.kind === "calendar"
      ? equipment.find((item) => item.id === panel.equipmentId)
      : undefined;
  const edit =
    panel?.kind === "calendar"
      ? slots.find((s) => s.id === panel.editId)
      : undefined;
  return (
    <section className="profile-equipment">
      {!suspended && (
        <>
          {notice && (
            <p role="status" className="profile-notice">
              {notice}
            </p>
          )}
          {!!reports.length && (
            <button
              className="profile-link profile-notice"
              onClick={() => open({ kind: "report", report: reports[0] })}
            >
              Заполните мото-часы · {reports.length}
            </button>
          )}
          <div className="profile-section-heading">
            <div>
              <h2>Моя техника</h2>
              {!groups.length ? (
                <p>
                  Создайте группу или вступите в неё по приглашению, чтобы
                  бронировать технику.
                </p>
              ) : (
                !equipment.length && <p>В ваших группах пока нет техники.</p>
              )}
            </div>
            {!!admins.length && (
              <button
                className="profile-primary"
                onClick={() => open({ kind: "add" })}
              >
                + Добавить технику
              </button>
            )}
          </div>
          <div className="profile-grid">
            {equipment.map((item) => {
              const image =
                item.specs &&
                Object.prototype.hasOwnProperty.call(images, item.specs)
                  ? images[item.specs]
                  : null;
              const next = slots.find(
                (s) => s.mine && s.equipment_id === item.id,
              );
              return (
                <article className="profile-card" key={item.id}>
                  {image && <img src={"/images/" + image + ".webp"} alt="" />}
                  <div>
                    <p>
                      {
                        groups.find((g) => g.group_id === item.group_id)?.groups
                          .name
                      }
                      {image && " · " + item.specs}
                    </p>
                    <h3>{item.name}</h3>
                    <p>
                      {item.brand} {item.model}
                    </p>
                    <p>
                      Начальные показания · {item.initial_meter_reading}{" "}
                      {item.usage_unit === "km" ? "км" : "моточ."}
                    </p>
                    {next && <p>Ваша бронь · {describe(next)}</p>}
                    <button
                      className="profile-primary booking-open"
                      disabled={busy}
                      onClick={() =>
                        open({ kind: "calendar", equipmentId: item.id })
                      }
                    >
                      <CalendarDays size={18} />
                      Календарь бронирования
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {!!history.length && (
            <details className="booking-list">
              <summary>История моих броней ({history.length})</summary>
              {history.map((entry) => (
                <p className="booking-row" key={entry.id}>
                  <span>
                    {entry.equipment.name} · {describe(entry)}
                  </span>
                  <span>
                    {entry.status === "cancelled" ? "Отменена" : "Завершена"}
                  </span>
                </p>
              ))}
            </details>
          )}
        </>
      )}
      {selected && (
        <BookingCalendar
          key={edit?.id ?? selected.id}
          suspended={suspended}
          name={selected.name}
          equipmentId={selected.id}
          slots={slots.filter((s) => s.equipment_id === selected.id)}
          edit={edit}
          admin={admins.some((g) => g.group_id === selected.group_id)}
          busy={busy}
          blocked={!!reports.length}
          error={error}
          close={() => open(null)}
          save={mutation.mutate}
          onEdit={(s) =>
            open({ kind: "calendar", equipmentId: selected.id, editId: s.id })
          }
        />
      )}
      {!suspended && panel && panel.kind !== "calendar" && (
        <dialog
          className="profile-dialog"
          aria-labelledby="equipment-title"
          ref={(node) => {
            if (node && !node.open) node.showModal();
          }}
          onCancel={(e) => {
            e.preventDefault();
            open(null);
          }}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (busy) return;
              const form = new FormData(event.currentTarget);
              const value = (key: string) => String(form.get(key)).trim();
              if (panel.kind === "add") {
                mutation.mutate({
                  action: "add",
                  group_id: value("group"),
                  name: value("name"),
                  brand: value("brand"),
                  model: value("model"),
                  specs: value("category"),
                  initial_meter_reading: Number(value("wear")),
                  usage_unit:
                    value("unit") === "Километры" ? "km" : "engine_hours",
                });
              } else {
                mutation.mutate({
                  action: "report",
                  id: panel.report.id,
                  readings:
                    value("used") === "yes"
                      ? {
                          start: Number(value("start")),
                          end: Number(value("end")),
                        }
                      : null,
                });
              }
            }}
          >
            <h2 id="equipment-title">
              {panel.kind === "add"
                ? "Добавить технику"
                : "Вы использовали этот слот?"}
            </h2>
            {panel.kind === "add" ? (
              <>
                <label>
                  Группа
                  <select name="group" required>
                    {admins.map((g) => (
                      <option key={g.group_id} value={g.group_id}>
                        {g.groups.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Название
                  <input name="name" required maxLength={100} />
                </label>
                <label>
                  Марка
                  <input name="brand" required maxLength={100} />
                </label>
                <label>
                  Модель
                  <input name="model" required maxLength={100} />
                </label>
                <label>
                  Категория
                  <select name="category">
                    <option>Мотоцикл</option>
                    <option>Квадроцикл</option>
                    <option>Лодка</option>
                    <option>Снегоход</option>
                    <option>Другое</option>
                  </select>
                </label>
                <label>
                  Износ / наработка
                  <input
                    name="wear"
                    type="number"
                    min="0"
                    step="0.1"
                    max="999999999.9"
                    required
                  />
                </label>
                <label>
                  Единицы измерения
                  <select name="unit">
                    <option>Километры</option>
                    <option>Моточасы</option>
                  </select>
                </label>
              </>
            ) : (
              <UsageFields report={panel.report} />
            )}
            {error && <p role="alert">{error}</p>}
            <div className="profile-actions">
              <button type="button" disabled={busy} onClick={() => open(null)}>
                Отмена
              </button>
              <button className="profile-primary" disabled={busy}>
                Сохранить
              </button>
            </div>
          </form>
        </dialog>
      )}
    </section>
  );
}

function UsageFields({ report }: { report: Report }) {
  const [used, setUsed] = useState(false);
  const unit = report.equipment.usage_unit === "km" ? "км" : "моточ.";
  return (
    <>
      <p>
        {report.equipment.name} · {describe(report)}
      </p>
      <label>
        Использование
        <select
          name="used"
          required
          defaultValue=""
          onChange={(event) => setUsed(event.target.value === "yes")}
        >
          <option disabled value="">
            Выберите ответ
          </option>
          <option value="yes">Да</option>
          <option value="no">Нет</option>
        </select>
      </label>
      {used && (
        <>
          <label>
            Показания в начале, {unit}
            <input
              name="start"
              type="number"
              step="0.1"
              min="0"
              max="999999999.9"
              required
            />
          </label>
          <label>
            Показания в конце, {unit}
            <input
              name="end"
              type="number"
              step="0.1"
              min="0"
              max="999999999.9"
              required
            />
          </label>
        </>
      )}
    </>
  );
}
