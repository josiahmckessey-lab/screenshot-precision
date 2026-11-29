// Public server function: works out where one line typed into the follow along box belongs.
// Input is the line (cut to 400 characters), a topic number and the actions the page offers.
// Only a fixed intent, an optional field key and, for relate, one checked card come back. The line is never saved or logged.
import { createServerFn } from "@tanstack/react-start";

import { sanitizeFollowInput, type FollowReply } from "./follow-along";
import { routeFollow } from "./follow-along.server";

export const route_follow = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => sanitizeFollowInput(data))
  .handler(async ({ data }): Promise<FollowReply> => (data ? routeFollow(data) : { intent: "none" }));
