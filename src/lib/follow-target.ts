// Browser memory only, for the follow along box: which page actions exist right now,
// plus the banner and the small label carried across one move to another page.
// Nothing here touches device storage or the network, and a reload clears it.
import { useEffect, useRef } from "react";

import type { LensKey } from "@/lib/acknowledge";
import type { FollowAction } from "@/lib/follow-along";
import type { IdeasResult } from "@/lib/ideas-session";
import type { RelateNote } from "@/lib/relate";

export type FollowTarget = { topicNumber: number; slug: string; intents: FollowAction[]; act: (intent: FollowAction, lens?: LensKey) => void; relate?: (note: RelateNote) => void };
export type FollowBannerData = { slug: string; title: string; text: string; ideas?: IdeasResult };

let target: FollowTarget | null = null;
let banner: FollowBannerData | null = null;
let chip: { label: string; until: number } | null = null;

export const getFollowTarget = () => target;
export const setFollowBanner = (next: FollowBannerData | null) => { banner = next; };
export function takeFollowBanner(slug: string): FollowBannerData | null {
  if (banner?.slug !== slug) return null;
  const found = banner;
  banner = null;
  return found;
}
/** The label stays readable for a set time, on whichever page is showing by then. */
export const setFollowChip = (label: string, ms: number) => { chip = { label, until: Date.now() + ms }; };
export function readFollowChip(): { label: string; left: number } | null {
  const left = chip ? chip.until - Date.now() : 0;
  if (!chip || left <= 0) { chip = null; return null; }
  return { label: chip.label, left };
}
export const clearFollowChip = () => { chip = null; };
export function resetFollowMemory() { target = null; banner = null; chip = null; }

/** A topic screen offers its actions to the box while it is shown. Pass null to offer none. */
export function useFollowTarget(page: { topicNumber: number; slug: string } | null, act: FollowTarget["act"], relate?: (note: RelateNote) => void) {
  const latest = useRef(act);
  latest.current = act;
  const latestRelate = useRef(relate);
  latestRelate.current = relate;
  const topicNumber = page?.topicNumber;
  const slug = page?.slug;
  useEffect(() => {
    if (topicNumber === undefined || slug === undefined || !Number.isInteger(topicNumber)) return;
    const mine: FollowTarget = { topicNumber, slug, intents: ["sources", "deeper", "try"], act: (intent, lens) => latest.current(intent, lens), relate: (note) => latestRelate.current?.(note) };
    target = mine;
    return () => { if (target === mine) target = null; };
  }, [topicNumber, slug]);
}
