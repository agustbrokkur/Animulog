// components/layout/page/EntryGrid.tsx
import styled from "styled-components";
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { EntryRenderer } from "../../entry/EntryRenderer";
import { SortableItem, SortableList } from "../../ui/Sortable";
import type { EntrySelection } from "../../../hooks/useEntrySelection";
import { type Entry, type EntryId, resolveEntry, type Section, type ViewMode } from "@animulog/shared";

/**
 * `content-visibility: auto` lets the browser skip layout/paint for offscreen
 * children. `contain-intrinsic-size` gives it a placeholder height so the
 * scrollbar stays stable. This is cheap virtualization without a dependency.
 */
const Container = styled.div<{ $viewMode: ViewMode; $isStale: boolean }>`
	display: ${({ $viewMode }) => ($viewMode === "grid" ? "grid" : "flex")};
	${({ $viewMode }) =>
		$viewMode === "grid"
			? `
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 14px;
      `
			: `
        flex-direction: column;
        gap: 12px;
      `}
	padding: 16px 24px 24px;
	opacity: ${({ $isStale }) => ($isStale ? 0.6 : 1)};

	> * {
		content-visibility: auto;
		contain-intrinsic-size: auto ${({ $viewMode }) => ($viewMode === "grid" ? "320px" : "150px")};
	}
`;

interface EntryGridProps {
	entries: Entry[];
	viewMode: ViewMode;
	sections: Section[];
	/** Dims the list while a new search, filter, sort or view is still being worked out. */
	isStale?: boolean;
	/** Each entry's position in a custom order (a section or franchise), shown in its order box. */
	entryOrder?: Map<string, number>;
	onReorder?: (entryId: EntryId, newIndex: number) => void;
	/** Lets entries be dragged into a new order, which goes to `onReorder`. Only for a list shown in its custom order, unfiltered. */
	sortable?: boolean;
	/** While it's selecting, a click on a card selects it instead, and dragging is off. */
	selection?: EntrySelection;
}

/** Entries laid out as a grid, list or detail rows. */
export const EntryGrid = ({ entries, viewMode, sections, isStale = false, entryOrder, onReorder, sortable = false, selection }: EntryGridProps) => {
	const renderEntry = (entry: Entry) => (
		<EntryRenderer key={entry.id} entry={entry} viewMode={viewMode} order={entryOrder?.get(entry.id)} sections={sections} onReorder={onReorder} />
	);

	if (selection?.isSelecting) {
		return (
			<Container $viewMode={viewMode} $isStale={isStale}>
				{entries.map((entry) => (
					<SelectableItem key={entry.id} entry={entry} viewMode={viewMode} isSelected={selection.selectedIds.has(entry.id)} onToggle={selection.toggle}>
						{renderEntry(entry)}
					</SelectableItem>
				))}
			</Container>
		);
	}

	if (!sortable || !onReorder) {
		return (
			<Container $viewMode={viewMode} $isStale={isStale}>
				{entries.map(renderEntry)}
			</Container>
		);
	}

	return (
		<SortableList itemIds={entries.map((entry) => entry.id)} layout={viewMode === "grid" ? "grid" : "vertical"} onMove={onReorder}>
			<Container $viewMode={viewMode} $isStale={isStale}>
				{entries.map((entry) => (
					<SortableItem key={entry.id} itemId={entry.id}>
						{renderEntry(entry)}
					</SortableItem>
				))}
			</Container>
		</SortableList>
	);
};

const SelectableWrap = styled.div`
	position: relative;
`;

const SelectToggle = styled.button<{ $isSelected: boolean }>`
	position: absolute;
	/* Not past the edges: the grid's content-visibility clips anything outside the item */
	inset: 0;
	z-index: 3;
	padding: 0;
	border: none;
	border-radius: var(--radius-lg);
	background: ${({ $isSelected }) => ($isSelected ? "color-mix(in srgb, var(--color-brand) 14%, transparent)" : "transparent")};
	box-shadow: ${({ $isSelected }) => ($isSelected ? "inset 0 0 0 2px var(--color-brand)" : "none")};
	cursor: pointer;
	user-select: none;

	&:hover {
		box-shadow: inset 0 0 0 2px ${({ $isSelected }) => ($isSelected ? "var(--color-brand)" : "var(--border-bright)")};
	}

	&:focus-visible {
		outline: 2px solid var(--color-brand);
		outline-offset: 2px;
	}
`;

// On a grid card it sits at the top centre, between the progress and score badges; on a row, top left
const CheckBox = styled.span<{ $isSelected: boolean; $viewMode: ViewMode }>`
	position: absolute;
	top: 10px;
	${({ $viewMode }) => ($viewMode === "grid" ? "left: 50%; transform: translateX(-50%);" : "left: 10px;")}
	display: flex;
	align-items: center;
	justify-content: center;
	width: 22px;
	height: 22px;
	border-radius: var(--radius);
	border: 2px solid ${({ $isSelected }) => ($isSelected ? "var(--color-brand)" : "rgb(255 255 255 / 0.85)")};
	background: ${({ $isSelected }) => ($isSelected ? "var(--color-brand)" : "rgb(0 0 0 / 0.55)")};
	color: var(--text-on-color);
	box-shadow: 0 1px 4px rgb(0 0 0 / 0.5);
`;

interface SelectableItemProps {
	entry: Entry;
	viewMode: ViewMode;
	isSelected: boolean;
	onToggle: (entryId: EntryId, extendRange: boolean) => void;
	children: ReactNode;
}

/**
 * A card in Select mode. A checkbox covers the whole card, so a click anywhere selects it, and the card
 * underneath is `inert`: its own buttons can't be clicked or tabbed to, which leaves one Tab stop per card.
 */
const SelectableItem = ({ entry, viewMode, isSelected, onToggle, children }: SelectableItemProps) => (
	<SelectableWrap>
		<div inert>{children}</div>
		<SelectToggle
			type="button"
			role="checkbox"
			aria-checked={isSelected}
			aria-label={`Select ${resolveEntry(entry).displayTitle}`}
			$isSelected={isSelected}
			// Shift-click would otherwise also select the page's text between the two cards
			onMouseDown={(event) => {
				if (event.shiftKey) event.preventDefault();
			}}
			onClick={(event) => onToggle(entry.id, event.shiftKey)}
		>
			<CheckBox $isSelected={isSelected} $viewMode={viewMode}>{isSelected && <Check size={14} strokeWidth={3} />}</CheckBox>
		</SelectToggle>
	</SelectableWrap>
);
