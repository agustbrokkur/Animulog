// hooks/useEntrySelection.ts
import { useCallback, useMemo, useState } from "react";
import { useLocation } from "react-router";
import type { Entry, EntryId } from "@animulog/shared";
import { idsBetween } from "../utils/selectionRange";
import { useEscapeLayer } from "./useModalLayer";

interface SelectionState {
	/** The page the selection was made on. A selection from another page counts as none. */
	pathname: string;
	isSelecting: boolean;
	selectedIds: ReadonlySet<EntryId>;
	/** The entry clicked last, where a Shift-click range starts. */
	rangeStartId: EntryId | null;
}

const NO_SELECTED_IDS: ReadonlySet<EntryId> = new Set();
const noSelection = (pathname: string): SelectionState => ({ pathname, isSelecting: false, selectedIds: NO_SELECTED_IDS, rangeStartId: null });

/**
 * Select mode for a list page. While it's on, clicking a card selects it instead of opening it, and
 * Shift-click selects everything between the last clicked card and this one.
 *
 * `selectedEntryIds` holds only selected entries that are still shown, in list order, so actions never
 * reach an entry hidden by a search or filter. Leaving the page, Escape or `stop` ends Select mode.
 */
export const useEntrySelection = (visibleEntries: Entry[]) => {
	const { pathname } = useLocation();
	const [storedState, setStoredState] = useState<SelectionState>(() => noSelection(pathname));
	// Worked out instead of reset by an effect: moving to another page (even another section, which reuses this component) starts clean
	const selection = storedState.pathname === pathname ? storedState : noSelection(pathname);

	const updateSelection = useCallback(
		(update: (current: SelectionState) => SelectionState) => setStoredState((previous) => update(previous.pathname === pathname ? previous : noSelection(pathname))),
		[pathname],
	);

	const visibleIds = useMemo(() => visibleEntries.map((entry) => entry.id), [visibleEntries]);
	const selectedEntryIds = useMemo(() => visibleIds.filter((entryId) => selection.selectedIds.has(entryId)), [visibleIds, selection.selectedIds]);

	const start = useCallback(() => updateSelection((current) => ({ ...current, isSelecting: true })), [updateSelection]);
	const stop = useCallback(() => updateSelection(() => noSelection(pathname)), [updateSelection, pathname]);
	const clear = useCallback(() => updateSelection((current) => ({ ...current, selectedIds: NO_SELECTED_IDS, rangeStartId: null })), [updateSelection]);
	const selectAll = useCallback(() => updateSelection((current) => ({ ...current, selectedIds: new Set(visibleIds) })), [updateSelection, visibleIds]);

	const toggle = useCallback(
		(entryId: EntryId, extendRange: boolean) =>
			updateSelection((current) => {
				const selectedIds = new Set(current.selectedIds);
				if (extendRange && current.rangeStartId) {
					for (const rangeEntryId of idsBetween(visibleIds, current.rangeStartId, entryId)) selectedIds.add(rangeEntryId);
				} else if (selectedIds.has(entryId)) {
					selectedIds.delete(entryId);
				} else {
					selectedIds.add(entryId);
				}
				return { ...current, selectedIds, rangeStartId: entryId };
			}),
		[updateSelection, visibleIds],
	);

	// A page mode, not a dropdown: the page stays in front, so `/` and Ctrl+K still work while selecting
	useEscapeLayer(selection.isSelecting, stop, "pageMode");

	return {
		isSelecting: selection.isSelecting,
		/** Every selected id, shown or not; for drawing the checkboxes. */
		selectedIds: selection.selectedIds,
		/** The selected entries that are shown, in list order: what actions apply to. */
		selectedEntryIds,
		visibleCount: visibleIds.length,
		start,
		stop,
		clear,
		selectAll,
		toggle,
	};
};

export type EntrySelection = ReturnType<typeof useEntrySelection>;
