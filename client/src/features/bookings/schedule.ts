export type Interval = { starts_at: string; ends_at: string };
export type Slot = Interval & {
  id: string;
  equipment_id: string;
  mine: boolean;
};
type Unit = "engine_hours" | "km";
export type Equipment = {
  id: string;
  group_id: string;
  name: string;
  brand: string;
  model: string | null;
  specs: string | null;
  usage_unit: Unit;
  initial_meter_reading: number;
};
export type Report = Interval & {
  id: string;
  equipment: Pick<Equipment, "name" | "usage_unit">;
};
export type Schedule = {
  groups: {
    group_id: string;
    role: "member" | "admin";
    groups: { name: string };
  }[];
  equipment: Equipment[];
  slots: Slot[];
  reports: Report[];
  history: (Interval & {
    id: string;
    equipment: { name: string };
    status: "active" | "cancelled";
  })[];
};
export type Change =
  | ({ action: "create"; equipment_id: string } & Interval)
  | ({ action: "edit"; id: string } & Interval)
  | { action: "cancel"; id: string }
  | {
      action: "report";
      id: string;
      readings: { start: number; end: number } | null;
    }
  | ({ action: "add" } & Omit<Equipment, "id">);

export async function request<T>(
  body: Change | { action: "list" },
): Promise<T> {
  const response = await fetch("/api/bookings", {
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
        : result.error || "Не удалось загрузить календарь",
    );
  return result.data;
}

const pad = (n: number) => String(n).padStart(2, "0");
export const day = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const time = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export function tomorrow(date: string) {
  const d = new Date(date + "T12:00");
  d.setDate(d.getDate() + 1);
  return day(d);
}
export function localDate(date: string, clock: string) {
  const d = new Date(date + "T" + clock);
  return day(d) === date && time(d) === clock ? d.getTime() : NaN;
}
export function overlaps(slot: Interval, start: number, end: number) {
  return Date.parse(slot.starts_at) < end && Date.parse(slot.ends_at) > start;
}
const format = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
export function describe(slot: Interval) {
  const start = new Date(slot.starts_at),
    end = new Date(slot.ends_at);
  return (
    format.format(start) +
    " — " +
    (day(start) === day(end) ? time(end) : format.format(end))
  );
}
