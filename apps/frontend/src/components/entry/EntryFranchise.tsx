// components/entry/EntryFranchise.tsx — the franchise an entry belongs to, in its panel and on its page.
import { useMemo } from "react";
import styled from "styled-components";
import { Link } from "react-router";
import { Check, ChevronRight } from "lucide-react";
import { type Animu, type Entry, type EntryId, resolveEntry } from "@animulog/shared";
import { franchiseLinkForEntry } from "../../utils/franchiseLinks";
import { franchiseProgress, UP_NEXT_LABELS } from "../../utils/franchiseProgress";
import { CoverArt } from "../ui/CoverArt";
import { FieldLabel } from "./EntryDetailBody.styles";

const Block = styled.section`
	display: flex;
	flex-direction: column;
	gap: 10px;
`;

const Header = styled.div`
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 6px 12px;
`;

const FranchiseLink = styled(Link)<{ $large?: boolean }>`
	display: inline-flex;
	align-items: center;
	gap: 4px;
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	font-weight: 600;
	color: var(--color-accent);
	text-decoration: none;

	&:hover {
		text-decoration: underline;
	}
`;

const Summary = styled.p`
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

/** The franchise's covers in watch order; scrolls sideways when there are many. */
const Strip = styled.ol`
	display: flex;
	gap: 8px;
	overflow-x: auto;
	padding-bottom: 6px;
	list-style: none;
`;

const StripItem = styled.li`
	position: relative;
	flex-shrink: 0;
`;

const StripCover = styled.button<{ $current: boolean; $large?: boolean }>`
	display: block;
	width: ${({ $large }) => ($large ? "72px" : "56px")};
	aspect-ratio: 2 / 3;
	padding: 0;
	border: 2px solid ${({ $current }) => ($current ? "var(--color-brand)" : "transparent")};
	border-radius: var(--radius);
	overflow: hidden;
	background: var(--bg-3);
	cursor: pointer;

	&:hover {
		border-color: ${({ $current }) => ($current ? "var(--color-brand)" : "var(--border-bright)")};
	}
`;

const WatchedMark = styled.span`
	position: absolute;
	top: 4px;
	right: 4px;
	display: flex;
	padding: 2px;
	border-radius: 50%;
	background: var(--color-status-watched);
	color: var(--bg);
	pointer-events: none;
`;

const PositionMark = styled.span`
	position: absolute;
	bottom: 4px;
	left: 4px;
	padding: 0 5px;
	border-radius: var(--radius-pill);
	background: var(--scrim-strong);
	font-size: var(--font-size-xs);
	font-weight: 600;
	color: var(--text);
	pointer-events: none;
`;

const UpNextLine = styled.p`
	font-size: var(--font-size-sm);
	color: var(--text-dim);

	button {
		padding: 0;
		border: none;
		background: none;
		font: inherit;
		font-weight: 600;
		color: var(--text);
		cursor: pointer;
	}

	button:hover {
		text-decoration: underline;
	}
`;

interface EntryFranchiseProps {
	entry: Entry;
	library: Animu;
	large?: boolean;
	onOpenEntry: (entryId: EntryId) => void;
	/** Called when the franchise's page is opened, e.g. to close the side panel. */
	onOpenFranchise?: () => void;
}

/** The franchise (saved or suggested) the entry is part of: its place in the watch order, progress and what's up next. */
export const EntryFranchise = ({ entry, library, large, onOpenEntry, onOpenFranchise }: EntryFranchiseProps) => {
	const franchiseLink = useMemo(() => franchiseLinkForEntry(library, entry.id), [library, entry.id]);
	// The whole franchise in order, this entry included. A suggestion to join a saved franchise puts this entry at its end.
	const orderedIds = useMemo(() => {
		if (!franchiseLink) return [];
		const otherIds = franchiseLink.otherEntryIds;
		const position = otherIds.findIndex((otherId) => (library.entries[otherId]?.source?.airedFrom ?? Infinity) > (entry.source?.airedFrom ?? Infinity));
		return position === -1 ? [...otherIds, entry.id] : [...otherIds.slice(0, position), entry.id, ...otherIds.slice(position)];
	}, [franchiseLink, library.entries, entry.id, entry.source?.airedFrom]);
	const progress = useMemo(() => franchiseProgress(orderedIds, library), [orderedIds, library]);

	if (!franchiseLink || orderedIds.length < 2) return null;

	const position = progress.positionOf.get(entry.id);
	const upNext = progress.upNext;

	return (
		<Block aria-label="Franchise">
			<Header>
				<FieldLabel $large={large}>Franchise</FieldLabel>
				<FranchiseLink to={franchiseLink.path} $large={large} onClick={onOpenFranchise}>
					{franchiseLink.title}
					{franchiseLink.suggested && " (suggested)"}
					<ChevronRight size={14} />
				</FranchiseLink>
			</Header>
			<Summary>
				{position !== undefined && `${position} of ${orderedIds.length} in watch order · `}
				{progress.watchedCount} of {orderedIds.length} watched
			</Summary>
			<Strip aria-label="Watch order">
				{progress.entries.map((member, index) => {
					const { displayTitle, displayCover } = resolveEntry(member);
					const isCurrent = member.id === entry.id;
					return (
						<StripItem key={member.id}>
							<StripCover
								type="button"
								$current={isCurrent}
								$large={large}
								aria-current={isCurrent ? "true" : undefined}
								aria-label={`${index + 1}. ${displayTitle}${member.status === "watched" ? ", watched" : ""}`}
								title={`${index + 1}. ${displayTitle}`}
								onClick={() => onOpenEntry(member.id)}
							>
								<CoverArt src={displayCover} title={displayTitle} compact />
							</StripCover>
							{member.status === "watched" && (
								<WatchedMark aria-hidden="true">
									<Check size={10} strokeWidth={3} />
								</WatchedMark>
							)}
							<PositionMark aria-hidden="true">{index + 1}</PositionMark>
						</StripItem>
					);
				})}
			</Strip>
			{upNext && upNext.entry.id !== entry.id && (
				<UpNextLine>
					{UP_NEXT_LABELS[upNext.reason]} in the franchise:{" "}
					<button type="button" onClick={() => onOpenEntry(upNext.entry.id)}>
						{resolveEntry(upNext.entry).displayTitle}
					</button>
				</UpNextLine>
			)}
		</Block>
	);
};
