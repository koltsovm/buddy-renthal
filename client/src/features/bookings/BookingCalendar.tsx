import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useState } from "react";

import {
  type Change,
  day,
  describe,
  localDate,
  overlaps,
  type Slot,
  time,
  tomorrow,
} from "./schedule";

type Props = {
  suspended: boolean;
  name: string;
  equipmentId: string;
  slots: Slot[];
  edit?: Slot;
  admin: boolean;
  busy: boolean;
  blocked: boolean;
  error: string;
  close: () => void;
  save: (change: Change) => void;
  onEdit: (slot: Slot) => void;
};

export function BookingCalendar({
  name,
  suspended,
  equipmentId,
  slots,
  edit,
  admin,
  busy,
  blocked,
  error,
  close,
  save,
  onEdit,
}: Props) {
  const now = new Date();
  const today = day(now);
  const first = edit ? day(new Date(edit.starts_at)) : tomorrow(today);
  const [from, setFrom] = useState(first);
  const [to, setTo] = useState(edit ? day(new Date(edit.ends_at)) : first);
  const [startTime, setStartTime] = useState(
    edit ? time(new Date(edit.starts_at)) : "10:00",
  );
  const [endTime, setEndTime] = useState(
    edit ? time(new Date(edit.ends_at)) : "12:00",
  );
  const [allDay, setAllDay] = useState(false);
  const [choosingEnd, setChoosingEnd] = useState(false);
  const [month, setMonth] = useState(
    () => new Date(first.slice(0, 7) + "-01T12:00"),
  );
  // Keep the draft while the profile hides private data during session revalidation.
  if (suspended) return null;
  const start = localDate(from, allDay ? "00:00" : startTime);
  const end = localDate(allDay ? tomorrow(to) : to, allDay ? "00:00" : endTime);
  const duration = (end - start) / 60000;
  const issue = !Number.isFinite(duration)
    ? "Проверьте время начала и окончания"
    : start <= now.getTime()
      ? "Выберите время в будущем"
      : end <= start
        ? "Окончание должно быть позже начала"
        : slots.some((s) => s.id !== edit?.id && overlaps(s, start, end))
          ? "Этот интервал уже занят"
          : blocked && !edit
            ? "Сначала заполните мото-часы"
            : null;
  const year = month.getFullYear(),
    index = month.getMonth();
  const dates = Array.from(
    { length: new Date(year, index + 1, 0).getDate() },
    (_, i) => day(new Date(year, index, i + 1)),
  );
  function choose(date: string) {
    if (choosingEnd && date >= from) {
      setTo(date);
      setChoosingEnd(false);
    } else {
      setFrom(date);
      setTo(date);
      setChoosingEnd(true);
    }
  }
  return (
    <dialog
      className="profile-dialog booking-dialog"
      aria-label="Календарь бронирования"
      ref={(node) => {
        if (node && !node.open) node.showModal();
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <header className="booking-row">
        <h2>{name}</h2>
        <button aria-label="Закрыть" disabled={busy} onClick={close}>
          <X />
        </button>
      </header>
      <div className="booking-layout">
        <section>
          <div className="booking-row booking-month">
            <button
              aria-label="Предыдущий месяц"
              disabled={day(month).slice(0, 7) <= today.slice(0, 7)}
              onClick={() => setMonth(new Date(year, index - 1, 1))}
            >
              <ChevronLeft />
            </button>
            <strong aria-live="polite">
              {month.toLocaleDateString("ru-RU", {
                month: "long",
                year: "numeric",
              })}
            </strong>
            <button
              aria-label="Следующий месяц"
              onClick={() => setMonth(new Date(year, index + 1, 1))}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="booking-days">
            {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
              <span key={d}>{d}</span>
            ))}
            {dates.map((date, i) => {
              const occupied = slots.some((s) =>
                overlaps(
                  s,
                  localDate(date, "00:00"),
                  localDate(tomorrow(date), "00:00"),
                ),
              );
              return (
                <button
                  key={date}
                  style={
                    i === 0
                      ? { gridColumnStart: ((month.getDay() + 6) % 7) + 1 }
                      : undefined
                  }
                  aria-label={date + (occupied ? ", есть брони" : "")}
                  aria-pressed={from <= date && date <= to}
                  data-edge={date === from || date === to}
                  data-busy={occupied}
                  disabled={date < today}
                  onClick={() => choose(date)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <p className="booking-hint" aria-live="polite">
            {choosingEnd
              ? "Выберите последний день или оставьте один день"
              : "Выберите день начала брони"}
          </p>
          <p className="booking-hint">● Есть занятые часы</p>
        </section>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (issue || busy) return;
            const interval = {
              starts_at: new Date(start).toISOString(),
              ends_at: new Date(end).toISOString(),
            };
            save(
              edit
                ? { action: "edit", id: edit.id, ...interval }
                : { action: "create", equipment_id: equipmentId, ...interval },
            );
          }}
        >
          <strong>{edit ? "Изменение брони" : "Новая бронь"}</strong>
          <label className="booking-check">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(event) => setAllDay(event.target.checked)}
            />
            Полные дни
          </label>
          <div className="booking-times">
            <label>
              Начало · {from.split("-").reverse().join(".")}
              <input
                type="time"
                required
                disabled={allDay}
                value={allDay ? "00:00" : startTime}
                onChange={(event) => setStartTime(event.target.value)}
              />
            </label>
            <label>
              Конец ·{" "}
              {(allDay ? tomorrow(to) : to).split("-").reverse().join(".")}
              <input
                type="time"
                required
                disabled={allDay}
                value={allDay ? "00:00" : endTime}
                onChange={(event) => setEndTime(event.target.value)}
              />
            </label>
          </div>
          <p className="booking-hint">
            {allDay && "Последний день включён целиком. "}Время местное ·{" "}
            {Intl.DateTimeFormat().resolvedOptions().timeZone}
          </p>
          {issue ? (
            <p role="alert">{issue}</p>
          ) : (
            <strong>
              {Math.floor(duration / 60)} ч {duration % 60} мин
            </strong>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="profile-primary" disabled={busy || !!issue}>
            {edit ? "Сохранить изменения" : "Забронировать"}
          </button>
        </form>
      </div>
      {!!slots.length && (
        <section className="booking-list">
          <h3>Занятые интервалы</h3>
          {slots.map((s) => (
            <div key={s.id} className="booking-row">
              <span>
                {s.mine ? "Ваша бронь" : "Занято"} · {describe(s)}
              </span>
              {(admin ||
                (s.mine && Date.parse(s.starts_at) > now.getTime())) && (
                <div className="profile-actions">
                  {s.mine &&
                    Date.parse(s.starts_at) > now.getTime() &&
                    s.id !== edit?.id && (
                      <button disabled={busy} onClick={() => onEdit(s)}>
                        Изменить
                      </button>
                    )}
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Отменить бронь " + describe(s) + "?"))
                        save({ action: "cancel", id: s.id });
                    }}
                  >
                    Отменить бронь
                  </button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}
    </dialog>
  );
}
