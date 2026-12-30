import type { SkyDiveTask } from "../types/skydive";

const DAY = 86_400_000;

export const formatDue = (at: number, repeat?: SkyDiveTask["repeat"]) =>
  new Date(at).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) +
  (repeat && repeat !== "none" ? ` · ${repeat}` : "");

export const isDue = (task: SkyDiveTask, now = Date.now()) =>
  !task.completed && Boolean(task.dueAt) && task.dueAt! <= now && !task.firedAt;

/** After firing, repeating tasks move to their next time; others are marked done firing. */
export function afterFiring(task: SkyDiveTask, now = Date.now()): SkyDiveTask {
  if (!task.repeat || task.repeat === "none") return { ...task, firedAt: now };
  const step = task.repeat === "daily" ? DAY : 7 * DAY;
  let next = task.dueAt!;
  while (next <= now) next += step;
  return { ...task, dueAt: next, dueLabel: formatDue(next, task.repeat) };
}
