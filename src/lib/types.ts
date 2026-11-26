/** String enumerations used across the schema, with their display labels. */

export const ROLES = ["ADMIN", "EXECUTIVE", "PLANNER", "MANAGER", "LEAD", "EMPLOYEE"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Admin",
  EXECUTIVE: "Leadership",
  PLANNER: "Resource planner",
  MANAGER: "Manager",
  LEAD: "Team lead",
  EMPLOYEE: "Employee",
};

export const UNIT_TYPES = ["ORG", "CENTRE", "DEPARTMENT", "TEAM"] as const;
export const UNIT_LABEL: Record<string, string> = {
  ORG: "Organization",
  CENTRE: "Centre",
  DEPARTMENT: "Department",
  TEAM: "Team",
};

export const STATUSES = ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED", "DONE", "CANCELLED"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<string, string> = {
  BACKLOG: "Backlog",
  TODO: "To do",
  IN_PROGRESS: "In progress",
  IN_REVIEW: "In review",
  BLOCKED: "Blocked",
  DONE: "Done",
  CANCELLED: "Cancelled",
};
export const OPEN_STATUSES = ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED"];
export const ACTIVE_STATUSES = ["IN_PROGRESS", "IN_REVIEW", "BLOCKED"];

export const PRIORITIES = ["URGENT", "HIGH", "MEDIUM", "LOW"] as const;
export const PRIORITY_LABEL: Record<string, string> = { URGENT: "Urgent", HIGH: "High", MEDIUM: "Medium", LOW: "Low" };
export const PRIORITY_RANK: Record<string, number> = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

export const LEAVE_TYPES = ["CASUAL", "SICK", "EARNED", "COMP_OFF"] as const;
export const LEAVE_LABEL: Record<string, string> = {
  CASUAL: "Casual leave",
  SICK: "Sick leave",
  EARNED: "Earned leave",
  COMP_OFF: "Comp off",
};

export const TIME_CATEGORIES = ["MEETING", "ADMIN", "SUPPORT", "TRAINING"] as const;
export const CATEGORY_LABEL: Record<string, string> = {
  MEETING: "Meetings",
  ADMIN: "Admin",
  SUPPORT: "Support and interruptions",
  TRAINING: "Training",
};

export const SHEET_LABEL: Record<string, string> = {
  DRAFT: "Not submitted",
  SUBMITTED: "Waiting for approval",
  APPROVED: "Approved",
  RETURNED: "Returned",
};

export const RISK_LABEL: Record<string, string> = { OVERDUE: "Overdue", AT_RISK: "At risk", WATCH: "Tight fit", OK: "On track" };

/** Alert kinds that report a limit being crossed: the load line or a due date. Only these are marked in red. */
export const LIMIT_KINDS = ["OVERLOAD", "SUSTAINED", "LOAD_FLAG", "OVERDUE", "AT_RISK", "PROJECT"];

/** Alert thresholds. Admins change them under Alert rules; these are the defaults. */
export const DEFAULT_RULES = { overloadPct: 100, underloadPct: 50, sustainedWeeks: 3 };
export type Rules = typeof DEFAULT_RULES;
