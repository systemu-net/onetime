// The plan's cap on posts waiting to go out (CREATOR_PAGES.md, posts
// calendar): Free keeps 10 at a time and paid plans have none. Posting now,
// drafts and moving a post that's already waiting never count. The app learns
// the cap with the signed-in user (ProtectedRoute keeps the plan in a cookie);
// the server keeps to it either way. No imports: the unit tests load it as it is.

export type SchedulingCap = {
  /** Posts that may wait at once. */
  limit: number;
  /** Posts waiting now. */
  used: number;
  /** The plan's name, as the account shows it ("Free"). */
  plan: string;
};

type PlanFeature = { name: string; limit: number | null; used: number };
type PlanLike = { name?: string | null; features?: PlanFeature[] | null } | null | undefined;

/** The cap, or null when the plan has none (or the app hasn't heard yet).
 * `used`, when given, is a fresher count than the one the plan came with. */
export function schedulingCap(plan: PlanLike, used?: number | null): SchedulingCap | null {
  const feature = plan?.features?.find((each) => each.name === "scheduled_posts");
  if (!feature || typeof feature.limit !== "number") return null;
  return {
    limit: feature.limit,
    used: typeof used === "number" ? used : feature.used,
    plan: plan?.name?.trim() || "Free",
  };
}

/** Every place is taken: no new post can be scheduled (one already waiting can still move). */
export const capReached = (cap: SchedulingCap | null): boolean => cap !== null && cap.used >= cap.limit;

/** Close enough to the cap to mention it: the last three places. */
export const capNear = (cap: SchedulingCap | null): boolean => cap !== null && cap.used >= Math.max(cap.limit - 3, 1);

/** "Free schedules up to 10 posts at a time, and you have 10 waiting to go out." */
export const capMessage = (cap: SchedulingCap) =>
  `${cap.plan} schedules up to ${cap.limit} posts at a time, and you have ${cap.used} waiting to go out.`;
