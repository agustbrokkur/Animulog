// hooks/usePageSidebar.ts
import { useState } from "react";
import { WIDE_LAYOUT } from "../styles/breakpoints";
import { useMediaQuery } from "./useMediaQuery";

const readOpen = (storageKey: string): boolean => localStorage.getItem(storageKey) !== "closed";

/**
 * A page's side column: shown on wide windows unless it was hidden, which is remembered in this browser per kind
 * of page (`storageKey`). On narrower windows there's no side column, and the page shows its contents in the body.
 */
export const usePageSidebar = (storageKey: string) => {
	const isWideLayout = useMediaQuery(WIDE_LAYOUT);
	const [isOpen, setIsOpen] = useState(() => readOpen(storageKey));

	const toggle = () => {
		setIsOpen(!isOpen);
		localStorage.setItem(storageKey, isOpen ? "closed" : "open");
	};

	return {
		isWideLayout,
		/** The side column is on screen. */
		isShown: isWideLayout && isOpen,
		toggle,
	};
};
