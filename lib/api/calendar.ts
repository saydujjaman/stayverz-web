import "server-only";

import { cache } from "react";
import type { IsoMonth } from "@/lib/dates/iso-date";
import { hostServices } from "@/services";
import type { CalendarMonthView } from "@/types/calendar";

/** GET /host/calendar?listing&month */
export const getCalendarMonth = cache(
  (listingId: string | null, month: IsoMonth | null): Promise<CalendarMonthView | null> => hostServices().calendar.getMonth(listingId, month),
);
