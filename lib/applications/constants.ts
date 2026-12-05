import type { ApplicationSource, ApplicationStatus } from "@/generated/prisma/enums";

/**
 * Board order, left to right. Matches the enum declaration order in
 * schema.prisma, so `ORDER BY status` in raw SQL is already funnel order.
 */
export const APPLICATION_STATUSES = [
  "WISHLIST",
  "APPLIED",
  "ONLINE_ASSESSMENT",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
] as const satisfies readonly ApplicationStatus[];

export const APPLICATION_SOURCES = [
  "LINKEDIN",
  "INDEED",
  "REFERRAL",
  "COMPANY_SITE",
  "JOB_BOARD",
  "RECRUITER",
  "CAREER_FAIR",
  "COLD_OUTREACH",
  "OTHER",
] as const satisfies readonly ApplicationSource[];

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  WISHLIST: "Wishlist",
  APPLIED: "Applied",
  ONLINE_ASSESSMENT: "Online assessment",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  REJECTED: "Rejected",
};

export const SOURCE_LABELS: Record<ApplicationSource, string> = {
  LINKEDIN: "LinkedIn",
  INDEED: "Indeed",
  REFERRAL: "Referral",
  COMPANY_SITE: "Company site",
  JOB_BOARD: "Job board",
  RECRUITER: "Recruiter",
  CAREER_FAIR: "Career fair",
  COLD_OUTREACH: "Cold outreach",
  OTHER: "Other",
};

/** Statuses that still count as live applications. */
export const OPEN_STATUSES = [
  "WISHLIST",
  "APPLIED",
  "ONLINE_ASSESSMENT",
  "INTERVIEW",
] as const satisfies readonly ApplicationStatus[];

/**
 * The stage a card must reach before it counts as "applied". Everything at or
 * past this point should carry an `appliedAt`.
 */
export const APPLIED_STATUSES = [
  "APPLIED",
  "ONLINE_ASSESSMENT",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
] as const satisfies readonly ApplicationStatus[];

export function isAppliedStatus(status: ApplicationStatus): boolean {
  return (APPLIED_STATUSES as readonly ApplicationStatus[]).includes(status);
}

/**
 * The stage ramp, as fill classes.
 *
 * One hue rising in chroma and darkness along the funnel, because the stages
 * are a sequence of increasing commitment. Offer breaks into gold — it is the
 * outcome the whole product is pointed at, and the only element allowed to
 * leave the hue. Rejected drops to neutral grey rather than red: it is the
 * ordinary high-volume outcome of a job search, and colouring a third of
 * someone's board as an alarm would be both ugly and unkind.
 *
 * These are marks — dots, bars, fills — never text. The lighter steps cannot
 * carry text contrast on paper, and the stage name is always written out
 * beside the mark, so hue never carries meaning on its own.
 */
export const STAGE_MARK: Record<ApplicationStatus, string> = {
  WISHLIST: "bg-stage-wishlist",
  APPLIED: "bg-stage-applied",
  ONLINE_ASSESSMENT: "bg-stage-assessment",
  INTERVIEW: "bg-stage-interview",
  OFFER: "bg-stage-offer",
  REJECTED: "bg-stage-rejected",
};

/** Gap left between board positions, so a drop can use the midpoint. */
export const POSITION_STEP = 1000;
