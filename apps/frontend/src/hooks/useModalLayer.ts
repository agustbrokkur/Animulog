import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from "react";

interface ModalLayer {
	containerRef: RefObject<HTMLDivElement | null>;
	closeRef: RefObject<() => void>;
}

// Layers that are open right now, bottom first.
// Only the last one reacts to Escape and Tab.
const openLayers: ModalLayer[] = [];

const FOCUSABLE_SELECTOR = [
	"a[href]",
	"button:not([disabled])",
	"input:not([disabled])",
	"select:not([disabled])",
	"textarea:not([disabled])",
	'[tabindex]:not([tabindex="-1"])',
].join(", ");

// Wraps Tab / Shift+Tab around inside the container instead of letting focus leave it.
const keepFocusInside = (event: KeyboardEvent, container: HTMLElement) => {
	const focusableElements = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
	if (focusableElements.length === 0) {
		event.preventDefault();
		container.focus();
		return;
	}

	const firstFocusable = focusableElements[0];
	const lastFocusable = focusableElements[focusableElements.length - 1];
	const focusedElement = document.activeElement;
	const focusIsInside = container.contains(focusedElement);

	if (event.shiftKey && (!focusIsInside || focusedElement === firstFocusable || focusedElement === container)) {
		event.preventDefault();
		lastFocusable.focus();
	} else if (!event.shiftKey && (!focusIsInside || focusedElement === lastFocusable)) {
		event.preventDefault();
		firstFocusable.focus();
	}
};

const handleDocumentKeyDown = (event: KeyboardEvent) => {
	const topLayer = openLayers.at(-1);
	// A component inside the layer can call event.preventDefault() to keep escape for itself.
	if (!topLayer || event.defaultPrevented) return;

	if (event.key === "Escape") {
		event.preventDefault();
		topLayer.closeRef.current();
	} else if (event.key === "Tab") {
		const container = topLayer.containerRef.current;
		if (container) keepFocusInside(event, container);
	}
};

// Makes the calling component a modal layer for as long as it's mounted.
// Put `containerRef` on the dialog box and spread `backdropProps` on the Backdrop.
export const useModalLayer = (onClose: () => void) => {
	const containerRef = useRef<HTMLDivElement>(null);
	const closeRef = useRef(onClose);
	const pressStartOnBackdropRef = useRef(false);

	// Read on the first render, because `autoFocus` inside the dialog has already moved focus by the time effects run.
	const [elementFocusedBeforeOpen] = useState(() => document.activeElement);

	// Callers pass inline arrows. Keeping the latest one in a ref means the layer never re-registers,
	// which would move it to the top of the stack.
	useLayoutEffect(() => {
		closeRef.current = onClose;
	});

	useEffect(() => {
		const layer: ModalLayer = { containerRef, closeRef };
		openLayers.push(layer);
		if (openLayers.length === 1) document.addEventListener("keydown", handleDocumentKeyDown);

		const container = containerRef.current;
		if (container && !container.contains(document.activeElement)) container.focus({ preventScroll: true });

		return () => {
			openLayers.splice(openLayers.indexOf(layer), 1);
			if (openLayers.length === 0) document.removeEventListener("keydown", handleDocumentKeyDown);
			if (elementFocusedBeforeOpen instanceof HTMLElement && elementFocusedBeforeOpen.isConnected) {
				elementFocusedBeforeOpen.focus({ preventScroll: true });
			}
		};
	}, [elementFocusedBeforeOpen]);

	const backdropProps = {
		// Capture phase, so it still runs when a child (e.g. the lightbox's resize handle) stops propagation.
		onMouseDownCapture: (event: MouseEvent<HTMLElement>) => {
			pressStartOnBackdropRef.current = event.target === event.currentTarget;
		},
		onClick: (event: MouseEvent<HTMLElement>) => {
			if (pressStartOnBackdropRef.current && event.target === event.currentTarget) closeRef.current();
			pressStartOnBackdropRef.current = false;
		},
	};

	return { containerRef, backdropProps };
};
