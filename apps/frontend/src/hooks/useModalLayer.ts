import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from "react";

/**
 * What a layer is, so keyboard shortcuts (`useShortcut`) can tell what's in front.
 * - `dialog`, `entryPanel`, `palette`: modal layers that cover the page.
 * - `dropdown`: an open menu; Escape closes it, nothing else reaches past it.
 * - `pageMode`: a mode of the page itself (Select mode). It takes Escape, but the page stays in front, so shortcuts look past it.
 */
export type LayerKind = "dialog" | "entryPanel" | "palette" | "dropdown" | "pageMode";

interface OpenLayer {
	kind: LayerKind;
	/** The dialog box focus is kept inside. Null for an escape-only layer (a dropdown), which doesn't trap focus. */
	containerRef: RefObject<HTMLDivElement | null> | null;
	closeRef: RefObject<() => void>;
}

// Layers that are open right now, bottom first.
// Only the last one reacts to Escape; Tab is kept inside the last one that traps focus.
const openLayers: OpenLayer[] = [];

/** The kind of the topmost layer that covers the page, or null when the page itself is in front. `pageMode` layers are looked past. */
export const frontLayerKind = (): LayerKind | null => openLayers.findLast((layer) => layer.kind !== "pageMode")?.kind ?? null;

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
		const container = openLayers.findLast((layer) => layer.containerRef !== null)?.containerRef?.current;
		if (container) keepFocusInside(event, container);
	}
};

// One shared keydown listener exists while any layer is open.
const addLayer = (layer: OpenLayer) => {
	openLayers.push(layer);
	if (openLayers.length === 1) document.addEventListener("keydown", handleDocumentKeyDown);
};

const removeLayer = (layer: OpenLayer) => {
	openLayers.splice(openLayers.indexOf(layer), 1);
	if (openLayers.length === 0) document.removeEventListener("keydown", handleDocumentKeyDown);
};

// Makes the calling component close on Escape while `isOpen`, taking its turn in the same stack as the modal layers,
// so Escape closes it before the dialog or panel it sits in. For dropdowns (and page modes): no focus trap, no backdrop.
export const useEscapeLayer = (isOpen: boolean, onEscape: () => void, kind: "dropdown" | "pageMode" = "dropdown") => {
	const closeRef = useRef(onEscape);

	useLayoutEffect(() => {
		closeRef.current = onEscape;
	});

	useEffect(() => {
		if (!isOpen) return;
		const layer: OpenLayer = { kind, containerRef: null, closeRef };
		addLayer(layer);
		return () => removeLayer(layer);
	}, [isOpen, kind]);
};

// Makes the calling component a modal layer for as long as it's mounted.
// Put `containerRef` on the dialog box and spread `backdropProps` on the Backdrop.
export const useModalLayer = (onClose: () => void, kind: "dialog" | "entryPanel" | "palette" = "dialog") => {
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
		const layer: OpenLayer = { kind, containerRef, closeRef };
		addLayer(layer);

		const container = containerRef.current;
		if (container && !container.contains(document.activeElement)) container.focus({ preventScroll: true });

		return () => {
			removeLayer(layer);
			// Waits a moment, then gives focus back only if it was lost with the layer (it's on the page body).
			// Restoring at once would take focus from a layer that opens as this one closes (the palette opening
			// an entry in the side panel), and in development, from the layer's own autoFocus field: StrictMode
			// runs this cleanup and the effect again right after the layer opens.
			setTimeout(() => {
				const focusWasLost = document.activeElement === null || document.activeElement === document.body;
				if (focusWasLost && elementFocusedBeforeOpen instanceof HTMLElement && elementFocusedBeforeOpen.isConnected) {
					elementFocusedBeforeOpen.focus({ preventScroll: true });
				}
			});
		};
		// Each caller passes a fixed kind, so this never re-registers the layer
	}, [elementFocusedBeforeOpen, kind]);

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
