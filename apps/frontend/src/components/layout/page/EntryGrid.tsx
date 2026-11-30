// components/layout/page/EntryGrid.tsx
import styled from "styled-components";
import { EntryRenderer } from "../../entry/EntryRenderer";
import type { Entry } from "../../../types/entry";
import type { Section } from "../../../types/section";
import type { ViewMode } from "../../../types/viewMode";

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
	onReorder?: (entryId: string, newIndex: number) => void;
}

/** Entries laid out as a grid, list or detail rows. */
export const EntryGrid = ({ entries, viewMode, sections, isStale = false, entryOrder, onReorder }: EntryGridProps) => (
	<Container $viewMode={viewMode} $isStale={isStale}>
		{entries.map((entry) => (
			<EntryRenderer key={entry.id} entry={entry} viewMode={viewMode} order={entryOrder?.get(entry.id)} sections={sections} onReorder={onReorder} />
		))}
	</Container>
);
