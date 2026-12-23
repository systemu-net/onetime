import { startMembership, type JoinRequest } from "@/apis/memberships";
import { readArrival } from "@/utils/attribution";

export async function joinMembership(
  jwt: string,
  handle: string,
  request: JoinRequest,
  source: { post_code?: string; unlock_post?: boolean },
) {
  const arrival = readArrival();
  const { url } = await startMembership(jwt, handle, {
    ...request,
    ...source,
    cid: arrival?.cid ?? null,
    utm: arrival?.utm,
    referrer: arrival?.referrer || undefined,
  });
  window.location.assign(url);
  return true;
}
