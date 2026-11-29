// Public server function: orders up to three stored pages to offer next.
// Input is a topic number, candidate topic numbers and tapped tokens from a fixed set. No typed text is involved.
import { createServerFn } from "@tanstack/react-start";

import { sanitizeDoorsInput, type DoorsResult } from "./next-doors";
import { pickNextDoors } from "./next-doors.server";

export const pick_next_doors = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => sanitizeDoorsInput(data))
  .handler(async ({ data }): Promise<DoorsResult> => (data ? pickNextDoors(data) : { picked: [], ai: false }));
