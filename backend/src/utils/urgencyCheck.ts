import { Application, UrgencyLevel } from "../entities/Application";
import { CountersignRecord } from "../entities/CountersignRecord";

export const checkUrgency = (
  app: Application,
): { level: UrgencyLevel; hoursRemaining: number } => {
  const now = new Date();
  const deadline = new Date(app.deadline);
  const diffMs = deadline.getTime() - now.getTime();
  const hoursRemaining = diffMs / (1000 * 60 * 60);

  let level: UrgencyLevel = "normal";

  if (hoursRemaining <= 0) {
    level = "red";
  } else if (hoursRemaining <= 24) {
    level = "yellow";
  }

  return { level, hoursRemaining };
};

export const updateApplicationUrgency = (app: Application): Application => {
  const { level, hoursRemaining } = checkUrgency(app);
  app.urgencyLevel = level;

  if (level === "red" && !app.hasTimeout) {
    app.hasTimeout = true;
    app.timeoutCount = (app.timeoutCount || 0) + 1;
    if (app.status !== "completed" && app.status !== "rejected") {
      app.status = "timeout";
    }
  }

  return app;
};

export const checkLackSupplementUrgency = (app: Application): Application => {
  if (!app.isLackAccepted || app.status !== "lack_accepted") return app;
  if (!app.lackSupplementDeadline) return app;

  const now = new Date();
  const deadline = new Date(app.lackSupplementDeadline);

  if (now.getTime() > deadline.getTime() && !app.lackSupplementOverdue) {
    app.lackSupplementOverdue = true;
    app.status = "lack_timeout";
  }

  return app;
};

export const checkCountersignUrgency = (
  record: CountersignRecord,
): CountersignRecord => {
  if (record.status !== "pending" || !record.deadline) return record;

  const now = new Date();
  const deadline = new Date(record.deadline);
  const diffMs = deadline.getTime() - now.getTime();
  const hoursRemaining = diffMs / (1000 * 60 * 60);

  if (hoursRemaining <= 24 && hoursRemaining > 0) {
    record.isUrgent = true;
  } else if (hoursRemaining <= 0) {
    record.isUrgent = true;
    record.hasTimeout = true;
    record.status = "timeout";
  }

  return record;
};

export const generateApplicationNo = (): string => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const random = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0");
  return `LSJKQ-${year}${month}${day}-${random}`;
};
