export const IDLE_TIMEOUT_SECONDS = 5 * 60;
export const ABSOLUTE_TIMEOUT_SECONDS = 8 * 60 * 60;

export type SessionActivity = {
  readonly startedAt: Date;
  readonly lastActivityAt: Date;
};

export type ActivityStatus = "active" | "idle-expired" | "absolute-expired";

export function startActivity(now: Date): SessionActivity {
  return {
    startedAt: now,
    lastActivityAt: now,
  };
}

export function touchActivity(
  activity: SessionActivity,
  now: Date,
): SessionActivity {
  return {
    startedAt: activity.startedAt,
    lastActivityAt: now,
  };
}

export function checkActivity(
  activity: SessionActivity,
  now: Date,
): ActivityStatus {
  const sinceStart = (now.getTime() - activity.startedAt.getTime()) / 1000;
  if (sinceStart >= ABSOLUTE_TIMEOUT_SECONDS) return "absolute-expired";

  const sinceActivity =
    (now.getTime() - activity.lastActivityAt.getTime()) / 1000;

  if (sinceActivity >= IDLE_TIMEOUT_SECONDS) return "idle-expired";

  return "active";
}
