// components/overview/EntryShelf.tsx
import type { ReactNode } from "react";
import styled from "styled-components";
import { Link } from "react-router";
import { ChevronRight, ListOrdered, Shuffle, StepForward } from "lucide-react";
import type { Entry, EntryId } from "@animulog/shared";
import { useShelf } from "../../hooks/useShelf";
import type { ShelfMode } from "../../utils/shelfPaging";

const Wrap = styled.section`
	display: flex;
	flex-direction: column;
	gap: 12px;
`;

const Header = styled.div`
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 6px 12px;
`;

const Heading = styled.div`
	display: flex;
	align-items: baseline;
	flex-wrap: wrap;
	gap: 4px 12px;
	min-width: 0;
	margin-right: auto;
`;

const Caption = styled.span`
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const Controls = styled.div`
	display: flex;
	align-items: center;
	gap: 4px;
`;

const Position = styled.span`
	margin-right: 6px;
	font-size: var(--font-size-xs);
	font-variant-numeric: tabular-nums;
	color: var(--text-dim);
	white-space: nowrap;
`;

const ControlButton = styled.button`
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 4px 8px;
	border: 1px solid var(--border);
	border-radius: var(--radius);
	background: none;
	color: var(--text-dim);
	font: inherit;
	font-size: var(--font-size-xs);
	font-weight: 600;
	cursor: pointer;

	&:hover:enabled {
		border-color: var(--border-bright);
		color: var(--text);
	}

	&[aria-pressed="true"] {
		border-color: var(--border-bright);
		background: var(--bg-4);
		color: var(--text);
	}

	&:disabled {
		opacity: 0.45;
		cursor: default;
	}
`;

const SeeAll = styled(Link)`
	display: inline-flex;
	align-items: center;
	gap: 2px;
	margin-left: 6px;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
	text-decoration: none;
	white-space: nowrap;

	&:hover {
		color: var(--text);
	}
`;

/** One row only: as many covers as fit, the rest reached with Next. */
const Row = styled.ol<{ $columns: number; $gap: number }>`
	display: grid;
	grid-template-columns: repeat(${({ $columns }) => $columns}, minmax(0, 1fr));
	gap: ${({ $gap }) => $gap}px;
	list-style: none;
`;

const Empty = styled.p`
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const COVER_GAP = 16;

interface EntryShelfProps {
	heading: ReactNode;
	caption?: ReactNode;
	/** The shelf's entries in its own order: best first, a section's order, or most recent first. */
	entries: Entry[];
	renderEntry: (entry: Entry) => ReactNode;
	/** Where "See all" leads. */
	seeAllPath?: string;
	/** How the shelf starts: its own order, or a new shuffle each time the Overview is opened. */
	initialMode?: ShelfMode;
	/** Leave out Random where a random pick means little, e.g. the most recently added. */
	allowRandom?: boolean;
	coverWidth?: number;
	emptyText?: string;
}

/** A titled row of covers with Top, Next and Random controls. Shows as many as fit in one row. */
export const EntryShelf = ({ heading, caption, entries, renderEntry, seeAllPath, initialMode = "top", allowRandom = true, coverWidth = 160, emptyText }: EntryShelfProps) => {
	const entryIds = entries.map((entry) => entry.id);
	const { rowRef, rowIds, rowLength, mode, canPage, firstShown, total, showTop, showNext, showRandom } = useShelf(entryIds, initialMode, coverWidth, COVER_GAP);
	const entriesById = new Map<EntryId, Entry>(entries.map((entry) => [entry.id, entry]));
	const lastShown = Math.min(total, firstShown + rowLength - 1);

	return (
		<Wrap>
			<Header>
				<Heading>
					{heading}
					{caption && <Caption>{caption}</Caption>}
				</Heading>
				{canPage && (
					<Controls>
						<Position aria-live="polite">
							{mode === "random" ? "Random picks · " : ""}
							{firstShown}–{lastShown < firstShown ? total : lastShown} of {total}
						</Position>
						<ControlButton type="button" aria-pressed={mode === "top" && firstShown === 1} onClick={showTop} title="Back to the start of the shelf's own order">
							<ListOrdered size={13} /> Top
						</ControlButton>
						<ControlButton type="button" onClick={showNext} title="The next row, in the order showing now">
							<StepForward size={13} /> Next
						</ControlButton>
						{allowRandom && (
							<ControlButton type="button" aria-pressed={mode === "random"} onClick={showRandom} title="A new random selection">
								<Shuffle size={13} /> Random
							</ControlButton>
						)}
					</Controls>
				)}
				{seeAllPath && (
					<SeeAll to={seeAllPath}>
						See all <ChevronRight size={14} />
					</SeeAll>
				)}
			</Header>
			{entries.length === 0 && emptyText && <Empty>{emptyText}</Empty>}
			{/* Always there, even empty, so its width is measured from the start */}
			<Row ref={rowRef} $columns={rowLength} $gap={COVER_GAP}>
				{rowIds.map((entryId) => {
					const entry = entriesById.get(entryId);
					return entry ? renderEntry(entry) : null;
				})}
			</Row>
		</Wrap>
	);
};
