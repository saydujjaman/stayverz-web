import "server-only";

import { cache } from "react";
import { hostServices } from "@/services";
import type { TodayView } from "@/types/dashboard";

/** GET /host/dashboard */
export const getDashboard = cache((): Promise<TodayView> => hostServices().dashboard.getToday());
