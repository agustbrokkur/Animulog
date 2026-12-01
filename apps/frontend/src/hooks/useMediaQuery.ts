// hooks/useMediaQuery.ts
import { useCallback, useSyncExternalStore } from "react";

/** Whether `query` (e.g. "(min-width: 1280px)") matches right now, updating as the window changes. */
export const useMediaQuery = (query: string): boolean => {
	const subscribe = useCallback(
		(onChange: () => void) => {
			const mediaQueryList = window.matchMedia(query);
			mediaQueryList.addEventListener("change", onChange);
			return () => mediaQueryList.removeEventListener("change", onChange);
		},
		[query],
	);
	return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
};
