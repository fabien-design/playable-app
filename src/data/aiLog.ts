// Live view of the AI log for the dev screen.
import { useSyncExternalStore } from "react";

import { clearAiLog, getAiLog, subscribeAiLog, type LogEntry } from "@/ai/log";

export type { LogEntry };
export { clearAiLog };

export function useAiLog(): readonly LogEntry[] {
  return useSyncExternalStore(subscribeAiLog, getAiLog, getAiLog);
}
