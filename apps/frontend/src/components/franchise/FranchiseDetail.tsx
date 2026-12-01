// components/franchise/FranchiseDetail.tsx
// A franchise's page, saved or suggested: how far along it is, what to watch next, and its watch order.
import { type ReactNode, useMemo, useState } from "react";
import styled from "styled-components";
import { Link } from "react-router";
import { CalendarDays, Check, ExternalLink, GripVertical, LayoutGrid, ListOrdered, Play, Plus, Search, Star } from "lucide-react";
import { type Animu, type Entry, type EntryId, MEDIA_TYPE_LABELS, resolveEntry, sortedSections, STATUS_LABELS } from "@animulog/shared";
import { useAdjustEntryProgress, useUpdateEntryStatus } from "../../hooks/useAnime";
import { useEntryPanel } from "../../hooks/useEntryPanel";
import type { EntrySelection } from "../../hooks/useEntrySelection";
import { STATUS_COLORS } from "../../types/status";
import { MEDIA_ICONS } from "../../types/mediaType";
import { episodesSeen } from "../../utils/episodes";
import { franchiseProgress, UP_NEXT_LABELS } from "../../utils/franchiseProgress";
import { airedYearOf, communityScoreOf, formatHours, formatScore, totalEpisodesOf } from "../../utils/statistics/common";
import { PHONE_LAYOUT } from "../../styles/breakpoints";
import { CoverArt } from "../ui/CoverArt";
import { SortableItem, SortableList } from "../ui/Sortable";
import { EntryGrid } from "../layout/page/EntryGrid";
import { franchiseCandidates } from "../../utils/franchiseCandidates";
import { FormDialog } from "../ui/FormDialog";
import { EntryPickList } from "../ui/EntryPickList";
import { CreateEntryDialog } from "../entry/CreateEntryDialog";
import { FranchiseAnilistFinds } from "./FranchiseAnilistFinds";
import { ExpandableSynopsis } from "./ExpandableSynopsis";
import { FranchiseStats } from "./FranchiseStats";
import { usePageSidebar } from "../../hooks/usePageSidebar";
import { PageSidebar, SidebarToggle } from "../layout/page/PageSidebar";
import { MAIN_MAX_WIDTH, SIDEBAR_WIDTH, SidebarLayout } from "../layout/page/PageSidebar.styles";

const SIDEBAR_LABEL = "Franchise details";

// ---- Header ----

const Page = styled.div`
	position: relative;
`;

/** The column's cards line up with the header's padding, so it's that much wider. */
const Columns = styled(SidebarLayout)`
	position: relative;
	gap: 8px;
	${({ $withSidebar }) => ($withSidebar ? `grid-template-columns: minmax(0, ${MAIN_MAX_WIDTH}px) ${SIDEBAR_WIDTH + 24}px;` : "")}
`;

/** The side column, lined up with the header's padding. */
const SideColumn = styled.div`
	display: flex;
	flex-direction: column;
	padding: 32px 24px 24px 0;
	min-width: 0;
`;

const Hero = styled.header`
	position: relative;
	border-bottom: 1px solid var(--border);
`;

/** A blurred copy of the cover behind the top of the page, under the header and the side column, fading into the background. */
const HeroBanner = styled.div<{ $src: string }>`
	position: absolute;
	inset: 0 0 auto 0;
	height: 460px;
	overflow: hidden;
	pointer-events: none;

	&::before {
		content: "";
		position: absolute;
		inset: -60px;
		background: url(${({ $src }) => JSON.stringify($src)}) center 25% / cover no-repeat;
		filter: blur(40px) saturate(1.2);
		opacity: 0.4;
	}

	&::after {
		content: "";
		position: absolute;
		inset: 0;
		background: linear-gradient(to bottom, rgb(13 13 15 / 0.3), var(--bg));
	}
`;

const HeroContent = styled.div`
	position: relative;
	display: flex;
	flex-direction: column;
	gap: 14px;
	max-width: 1320px;
	padding: 32px 24px 24px;

	@media ${PHONE_LAYOUT} {
		padding: 20px 16px 16px;
	}
`;

const HeroTop = styled.div`
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 12px 24px;
`;

const Kind = styled.span`
	font-size: var(--font-size-xs);
	font-weight: 700;
	letter-spacing: 0.08em;
	text-transform: uppercase;
	color: var(--color-accent);
`;

const Title = styled.h1`
	font-family: var(--font-display);
	font-size: var(--font-size-display-large);
	font-weight: 400;
	letter-spacing: 0.02em;
	line-height: 1;
	overflow-wrap: anywhere;

	@media ${PHONE_LAYOUT} {
		font-size: var(--font-size-display);
	}
`;

const Actions = styled.div`
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
`;

const Facts = styled.p`
	font-size: var(--font-size-md);
	color: var(--text-dim);
`;

const Description = styled.p`
	max-width: 760px;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const ProgressRow = styled.div`
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px 16px;
	font-size: var(--font-size-sm);
	color: var(--text-dim);

	strong {
		color: var(--text);
		font-weight: 600;
	}
`;

const ProgressTrack = styled.div`
	display: flex;
	flex: 1 1 260px;
	max-width: 720px;
	height: 10px;
	border-radius: var(--radius-pill);
	background: var(--bg-4);
	overflow: hidden;
`;

const ProgressPart = styled.div<{ $fraction: number; $color: string }>`
	width: ${({ $fraction }) => $fraction * 100}%;
	background: ${({ $color }) => $color};
`;

// ---- Body ----

const Body = styled.div`
	display: flex;
	flex-direction: column;
	gap: 28px;
	max-width: 1320px;
	padding: 24px;

	@media ${PHONE_LAYOUT} {
		padding: 16px;
	}
`;

const SectionHeader = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 8px 16px;
`;

const SectionTitle = styled.h2`
	font-family: var(--font-display);
	font-size: var(--font-size-xl);
	font-weight: 400;
	letter-spacing: 0.03em;
	line-height: 1;
`;

const SectionNote = styled.p`
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

/** `$compact` stacks it for the side column. */
const UpNextCard = styled.section<{ $compact?: boolean }>`
	display: flex;
	flex-direction: ${({ $compact }) => ($compact ? "column" : "row")};
	gap: ${({ $compact }) => ($compact ? "14px" : "20px")};
	padding: ${({ $compact }) => ($compact ? "16px" : "18px")};
	background: var(--bg-2);
	border: 1px solid var(--border);
	border-left: 4px solid var(--color-brand);
	border-radius: var(--radius-lg);

	@media ${PHONE_LAYOUT} {
		flex-direction: column;
	}
`;

const UpNextCover = styled.button<{ $compact?: boolean }>`
	flex-shrink: 0;
	width: ${({ $compact }) => ($compact ? "96px" : "120px")};
	aspect-ratio: 2 / 3;
	padding: 0;
	border: none;
	border-radius: var(--radius);
	overflow: hidden;
	background: var(--bg-3);
	cursor: pointer;
`;

const UpNextBody = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
	min-width: 0;
	flex: 1;
`;

const UpNextLabel = styled.span`
	font-size: var(--font-size-xs);
	font-weight: 700;
	letter-spacing: 0.08em;
	text-transform: uppercase;
	color: var(--color-brand);
`;

const UpNextTitle = styled.button<{ $compact?: boolean }>`
	padding: 0;
	border: none;
	background: none;
	font-family: var(--font-display);
	font-size: ${({ $compact }) => ($compact ? "var(--font-size-lg)" : "var(--font-size-xl)")};
	font-weight: 400;
	letter-spacing: 0.02em;
	line-height: 1.05;
	color: var(--text);
	text-align: left;
	cursor: pointer;

	&:hover {
		color: var(--color-accent);
	}
`;

const Meta = styled.span`
	display: inline-flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 4px 10px;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const ButtonRow = styled.div`
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin-top: auto;
`;

const SmallButton = styled.button`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 7px 12px;
	border: 1px solid var(--border);
	border-radius: var(--radius);
	background: var(--bg-3);
	color: var(--text);
	font: inherit;
	font-size: var(--font-size-sm);
	font-weight: 600;
	cursor: pointer;

	&:hover:enabled {
		border-color: var(--border-bright);
		background: var(--bg-4);
	}

	&:disabled {
		color: var(--text-dim);
		cursor: default;
	}
`;

const SmallLink = styled(Link)`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 7px 12px;
	border: 1px solid var(--border);
	border-radius: var(--radius);
	color: var(--text-dim);
	font-size: var(--font-size-sm);
	font-weight: 600;
	text-decoration: none;

	&:hover {
		border-color: var(--border-bright);
		color: var(--text);
	}
`;

const AlsoReady = styled.div`
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 6px;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const Chip = styled.button`
	max-width: 100%;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	padding: 3px 10px;
	border: 1px solid var(--border);
	border-radius: var(--radius-pill);
	background: var(--bg-3);
	color: var(--text);
	font: inherit;
	font-size: var(--font-size-xs);
	cursor: pointer;

	&:hover {
		border-color: var(--border-bright);
	}
`;

/** The side column's cards at the end of the page on windows too narrow for it. */
const NarrowStats = styled.section`
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
	gap: 12px;
	align-items: start;
`;

const AllDone = styled.p`
	padding: 16px 18px;
	background: var(--bg-2);
	border: 1px solid var(--border);
	border-radius: var(--radius-lg);
	font-size: var(--font-size-md);
	color: var(--text-dim);
`;

const CandidateList = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(380px, 100%), 1fr));
	gap: 8px;
	margin-top: 14px;
`;

const CandidateRow = styled.div`
	display: grid;
	grid-template-columns: 44px minmax(0, 1fr) auto;
	align-items: center;
	gap: 12px;
	padding: 8px 10px 8px 8px;
	background: var(--bg-2);
	border: 1px dashed var(--border-bright);
	border-radius: var(--radius-lg);

	> button:first-child {
		width: 44px;
	}
`;

const ViewToggle = styled.div`
	display: inline-flex;
	gap: 2px;
	padding: 3px;
	background: var(--bg-2);
	border: 1px solid var(--border);
	border-radius: var(--radius);
`;

const ViewButton = styled.button<{ $selected: boolean }>`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 5px 12px;
	border: none;
	border-radius: var(--radius-sm);
	background: ${({ $selected }) => ($selected ? "var(--bg-4)" : "none")};
	color: ${({ $selected }) => ($selected ? "var(--text)" : "var(--text-dim)")};
	font: inherit;
	font-size: var(--font-size-sm);
	font-weight: 600;
	cursor: pointer;
`;

// ---- Timeline ----

const Timeline = styled.div`
	display: flex;
	flex-direction: column;
	gap: 10px;
`;

const Row = styled.div<{ $current: boolean }>`
	display: grid;
	grid-template-columns: 18px 36px 88px minmax(0, 1fr) auto;
	align-items: center;
	gap: 16px;
	padding: 12px 16px 12px 10px;
	background: ${({ $current }) => ($current ? "color-mix(in srgb, var(--color-brand) 8%, var(--bg-2))" : "var(--bg-2)")};
	border: 1px solid ${({ $current }) => ($current ? "color-mix(in srgb, var(--color-brand) 45%, var(--border))" : "var(--border)")};
	border-radius: var(--radius-lg);

	@media ${PHONE_LAYOUT} {
		grid-template-columns: 0 30px 64px minmax(0, 1fr);
		gap: 10px;

		> :last-child {
			grid-column: 3 / -1;
		}
	}
`;

const Handle = styled.span<{ $visible: boolean }>`
	display: flex;
	color: var(--text-dimmer);
	visibility: ${({ $visible }) => ($visible ? "visible" : "hidden")};
`;

const Position = styled.span<{ $done: boolean; $color: string }>`
	display: flex;
	align-items: center;
	justify-content: center;
	width: 32px;
	height: 32px;
	border-radius: 50%;
	border: 2px solid ${({ $done, $color }) => ($done ? $color : "var(--border-bright)")};
	background: ${({ $done, $color }) => ($done ? `color-mix(in srgb, ${$color} 20%, transparent)` : "none")};
	color: ${({ $done, $color }) => ($done ? $color : "var(--text-dim)")};
	font-size: var(--font-size-sm);
	font-weight: 700;
	font-variant-numeric: tabular-nums;
`;

const Thumb = styled.button`
	width: 52px;
	aspect-ratio: 2 / 3;
	padding: 0;
	border: none;
	border-radius: var(--radius-sm);
	overflow: hidden;
	background: var(--bg-3);
	cursor: pointer;

	@media ${PHONE_LAYOUT} {
		width: 44px;
	}
`;

const RowText = styled.div`
	display: flex;
	flex-direction: column;
	gap: 4px;
	min-width: 0;
`;

const RowTitle = styled.button`
	padding: 0;
	border: none;
	background: none;
	font: inherit;
	font-size: var(--font-size-md);
	font-weight: 600;
	color: var(--text);
	text-align: left;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	cursor: pointer;

	&:hover {
		text-decoration: underline;
	}
`;

/** The timeline's bigger cover; the candidate rows keep the small `Thumb`. */
const TimelineThumb = styled(Thumb)`
	align-self: start;
	width: 88px;

	@media ${PHONE_LAYOUT} {
		width: 64px;
	}
`;

const TimelineText = styled(RowText)`
	gap: 6px;
`;

const TimelineTitle = styled(RowTitle)`
	font-size: var(--font-size-lg);
	line-height: 1.2;
`;

const RowNote = styled.p`
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
	font-size: var(--font-size-sm);
	font-style: italic;
	line-height: 1.5;
	color: var(--text);

	span {
		font-style: normal;
		font-size: var(--font-size-xs);
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--text-dim);
	}
`;

const RowEnd = styled.div`
	display: flex;
	align-items: center;
	gap: 12px;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
	white-space: nowrap;
`;

const StatusText = styled.span<{ $color: string }>`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	font-weight: 600;
	color: ${({ $color }) => $color};

	&::before {
		content: "";
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: currentColor;
	}
`;

const IconLink = styled(Link)`
	display: flex;
	padding: 6px;
	border-radius: var(--radius);
	color: var(--text-dim);

	&:hover {
		background: var(--bg-4);
		color: var(--text);
	}
`;

/** "TV · 2015 · 25 episodes · ★ 8.6", leaving out what isn't known. */
const entryFacts = (entry: Entry, showAirDate = false) => {
	const MediaIcon = MEDIA_ICONS[entry.mediaType];
	const airedYear = airedYearOf(entry);
	const totalEpisodes = totalEpisodesOf(entry);
	const communityScore = communityScoreOf(entry);
	return (
		<Meta>
			<span>
				<MediaIcon size={13} style={{ verticalAlign: "-2px" }} /> {MEDIA_TYPE_LABELS[entry.mediaType]}
			</span>
			{airedYear !== null && <span>{showAirDate && entry.source?.airedFrom != null ? formatAirDate(entry.source.airedFrom) : airedYear}</span>}
			{totalEpisodes !== null && <span>{totalEpisodes === 1 ? "1 episode" : `${totalEpisodes} episodes`}</span>}
			{communityScore !== null && (
				<span>
					<Star size={12} fill="var(--color-gold)" color="var(--color-gold)" style={{ verticalAlign: "-1px" }} /> {formatScore(communityScore)}
				</span>
			)}
		</Meta>
	);
};

/** Air dates are calendar days stored as midnight UTC. */
const formatAirDate = (airedFrom: number) =>
	new Date(airedFrom).toLocaleDateString(undefined, {
		year: "numeric",
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});

type OrderView = "timeline" | "release" | "cards";

const ORDER_VIEW_TITLES: Record<OrderView, string> = {
	timeline: "Watch order",
	release: "Release order",
	cards: "Watch order",
};
const ORDER_VIEW_NOTES: Record<OrderView, string> = {
	timeline: "Every sequel after what it follows, otherwise by air date.",
	release: "By the date each first aired.",
	cards: "Every sequel after what it follows, otherwise by air date.",
};

interface FranchiseDetailProps {
	library: Animu;
	title: string;
	/** "Franchise" or "Suggested franchise", shown above the title. */
	kindLabel: string;
	/** The franchise's entries in the order to show them. */
	orderedIds: EntryId[];
	/** Under the progress, e.g. how the order was worked out. */
	description: ReactNode;
	/** Buttons at the top right, e.g. Save, Dismiss, Add. */
	actions?: ReactNode;
	/** Lets the order be changed by dragging, for a saved franchise. */
	onReorder?: (entryId: EntryId, newIndex: number) => void;
	/** Select mode for a saved franchise; while selecting, the entries show as cards. */
	selection?: EntrySelection;
	coverUrl?: string | null;
	/** Adds entries to the franchise. For a suggestion, this saves it with them. */
	onAddEntries: (entryIds: EntryId[]) => void;
	/** Under "Add to this franchise", e.g. that adding saves a suggestion. */
	addNote?: string;
}

export const FranchiseDetail = ({ library, title, kindLabel, orderedIds, description, actions, onReorder, selection, coverUrl, onAddEntries, addNote }: FranchiseDetailProps) => {
	const { openPanel } = useEntryPanel();
	const { mutate: updateStatus } = useUpdateEntryStatus();
	const { mutate: adjustProgress } = useAdjustEntryProgress();
	const [orderView, setOrderView] = useState<OrderView>("timeline");
	const progress = useMemo(() => franchiseProgress(orderedIds, library), [orderedIds, library]);
	const sections = useMemo(() => sortedSections(library.sections), [library.sections]);
	const entryOrder = useMemo(() => new Map(progress.entries.map((entry, index) => [entry.id, index])), [progress.entries]);
	const bannerCover = coverUrl ?? (progress.entries.map((entry) => resolveEntry(entry).displayCover).find((cover) => cover !== null) || null);
	const total = progress.entries.length;
	const upNext = progress.upNext;
	const showCards = orderView === "cards" || selection?.isSelecting === true;
	// By first air date; ones without a date go last, in watch order
	const releaseOrder = useMemo(
		() => [...progress.entries].sort((earlier, later) => (earlier.source?.airedFrom ?? Infinity) - (later.source?.airedFrom ?? Infinity)),
		[progress.entries],
	);
	const timelineEntries = orderView === "release" ? releaseOrder : progress.entries;
	// Dragging changes the watch order, so it's only offered there
	const canReorder = onReorder !== undefined && orderView === "timeline";
	const candidates = useMemo(() => franchiseCandidates(orderedIds, title, library), [orderedIds, title, library]);
	const outsideEntries = useMemo(() => Object.values(library.entries).filter((entry) => !orderedIds.includes(entry.id)), [library.entries, orderedIds]);
	const [addDialog, setAddDialog] = useState<"search" | "create" | null>(null);
	const sidebar = usePageSidebar("animulog.franchisePage.sidebar");

	const yearSpan =
		progress.firstAiredYear === null
			? null
			: progress.firstAiredYear === progress.lastAiredYear
				? String(progress.firstAiredYear)
				: `${progress.firstAiredYear}–${progress.lastAiredYear}`;
	const facts = [
		`${total} ${total === 1 ? "entry" : "entries"}`,
		progress.typeCounts.map((typeCount) => `${typeCount.count} ${typeCount.label}`).join(", "),
		yearSpan,
		progress.totalEpisodes > 0 ? `${progress.totalEpisodes.toLocaleString()} episodes` : null,
		progress.totalHours > 0 ? formatHours(progress.totalHours) : null,
	].filter(Boolean);

	/** What to watch now in the franchise; `compact` for the side column. */
	const renderUpNext = (compact: boolean) =>
		upNext ? (
			<UpNextCard $compact={compact} aria-label={UP_NEXT_LABELS[upNext.reason]}>
				<UpNextCover $compact={compact} type="button" aria-label={`Open ${resolveEntry(upNext.entry).displayTitle}`} onClick={() => openPanel(upNext.entry.id)}>
					<CoverArt src={resolveEntry(upNext.entry).displayCover} title={resolveEntry(upNext.entry).displayTitle} />
				</UpNextCover>
				<UpNextBody>
					<UpNextLabel>
						{UP_NEXT_LABELS[upNext.reason]} · {progress.positionOf.get(upNext.entry.id)} of {total} in order
					</UpNextLabel>
					<UpNextTitle $compact={compact} type="button" onClick={() => openPanel(upNext.entry.id)}>
						{resolveEntry(upNext.entry).displayTitle}
					</UpNextTitle>
					{entryFacts(upNext.entry)}
					<Meta>
						<StatusText $color={STATUS_COLORS[upNext.entry.status]}>{STATUS_LABELS[upNext.entry.status]}</StatusText>
						{totalEpisodesOf(upNext.entry) !== null && (
							<span>
								{episodesSeen(upNext.entry)} of {totalEpisodesOf(upNext.entry)} episodes seen
							</span>
						)}
					</Meta>
					<ButtonRow>
						{upNext.reason === "continue" ? (
							<SmallButton
								type="button"
								disabled={totalEpisodesOf(upNext.entry) !== null && episodesSeen(upNext.entry) >= (totalEpisodesOf(upNext.entry) ?? 0)}
								onClick={() => adjustProgress({ entry: upNext.entry, delta: 1 })}
							>
								<Plus size={14} /> 1 episode
							</SmallButton>
						) : (
							<SmallButton type="button" onClick={() => updateStatus({ entry: upNext.entry, status: "watching" })}>
								<Play size={14} /> Start watching
							</SmallButton>
						)}
						<SmallLink to={`/anime/${upNext.entry.id}`}>Open its page</SmallLink>
					</ButtonRow>
					{progress.alsoReady.length > 0 && (
						<AlsoReady>
							Also ready:
							{progress.alsoReady.map((entry) => (
								<Chip key={entry.id} type="button" title={resolveEntry(entry).displayTitle} onClick={() => openPanel(entry.id)}>
									{resolveEntry(entry).displayTitle}
								</Chip>
							))}
						</AlsoReady>
					)}
				</UpNextBody>
			</UpNextCard>
		) : total > 0 ? (
			<AllDone>
				Everything here is watched
				{progress.droppedCount > 0 ? " or dropped" : ""}.
			</AllDone>
		) : null;

	const renderRow = (entry: Entry, index: number) => {
		const { displayTitle, displayCover } = resolveEntry(entry);
		const statusColor = STATUS_COLORS[entry.status];
		const totalEpisodes = totalEpisodesOf(entry);
		const isWatched = entry.status === "watched";
		return (
			<Row $current={entry.id === upNext?.entry.id} role="listitem">
				<Handle $visible={canReorder} aria-hidden="true">
					<GripVertical size={14} />
				</Handle>
				<Position $done={isWatched || entry.status === "dropped"} $color={statusColor} title={STATUS_LABELS[entry.status]}>
					{isWatched ? <Check size={16} /> : index + 1}
				</Position>
				<TimelineThumb type="button" aria-label={`Open ${displayTitle}`} onClick={() => openPanel(entry.id)}>
					<CoverArt src={displayCover} title={displayTitle} compact />
				</TimelineThumb>
				<TimelineText>
					<TimelineTitle type="button" onClick={() => openPanel(entry.id)} title={displayTitle}>
						{displayTitle}
					</TimelineTitle>
					{entryFacts(entry, orderView === "release")}
					{entry.source?.synopsis && <ExpandableSynopsis synopsis={entry.source.synopsis} lines={3} />}
					{entry.note && (
						<RowNote>
							<span>Your note</span> {entry.note}
						</RowNote>
					)}
				</TimelineText>
				<RowEnd>
					<StatusText $color={statusColor}>{STATUS_LABELS[entry.status]}</StatusText>
					{!isWatched && totalEpisodes !== null && totalEpisodes > 1 && (
						<span>
							{episodesSeen(entry)} / {totalEpisodes}
						</span>
					)}
					<IconLink to={`/anime/${entry.id}`} aria-label={`Open ${displayTitle}'s page`} title="Open its page" draggable={false}>
						<ExternalLink size={15} />
					</IconLink>
				</RowEnd>
			</Row>
		);
	};

	return (
		<Page>
			{bannerCover && <HeroBanner $src={bannerCover} aria-hidden="true" />}
			<Columns $withSidebar={sidebar.isWideLayout}>
				<div>
					<Hero>
						<HeroContent>
							<HeroTop>
								<div>
									<Kind>{kindLabel}</Kind>
									<Title>{title}</Title>
								</div>
								{(actions || sidebar.isWideLayout) && (
									<Actions>
										{actions}
										{sidebar.isWideLayout && <SidebarToggle isShown={sidebar.isShown} onToggle={sidebar.toggle} />}
									</Actions>
								)}
							</HeroTop>
							<Facts>{facts.join(" · ")}</Facts>
							<ProgressRow>
								<ProgressTrack
									role="progressbar"
									aria-label="Watched"
									aria-valuemin={0}
									aria-valuemax={total}
									aria-valuenow={progress.watchedCount}
									aria-valuetext={`${progress.watchedCount} of ${total} watched`}
								>
									<ProgressPart $fraction={total === 0 ? 0 : progress.watchedCount / total} $color={STATUS_COLORS.watched} />
									<ProgressPart $fraction={total === 0 ? 0 : progress.droppedCount / total} $color={STATUS_COLORS.dropped} />
								</ProgressTrack>
								<span>
									<strong>
										{progress.watchedCount} of {total}
									</strong>{" "}
									watched
									{progress.droppedCount > 0 && ` · ${progress.droppedCount} dropped`}
									{progress.totalHours > 0 && ` · ${formatHours(progress.hoursSeen)} of ${formatHours(progress.totalHours)} seen`}
								</span>
							</ProgressRow>
							<Description>{description}</Description>
						</HeroContent>
					</Hero>

					<Body>
						{!sidebar.isShown && renderUpNext(false)}

						<section aria-labelledby="watch-order-heading">
							<SectionHeader>
								<div>
									<SectionTitle id="watch-order-heading">{ORDER_VIEW_TITLES[orderView]}</SectionTitle>
									<SectionNote>{canReorder ? "Drag an entry to move it." : ORDER_VIEW_NOTES[orderView]}</SectionNote>
								</div>
								<ViewToggle role="group" aria-label="Show the order as">
									<ViewButton
										type="button"
										$selected={!showCards && orderView === "timeline"}
										aria-pressed={!showCards && orderView === "timeline"}
										onClick={() => setOrderView("timeline")}
									>
										<ListOrdered size={14} /> Timeline
									</ViewButton>
									<ViewButton
										type="button"
										$selected={!showCards && orderView === "release"}
										aria-pressed={!showCards && orderView === "release"}
										onClick={() => setOrderView("release")}
									>
										<CalendarDays size={14} /> Release date
									</ViewButton>
									<ViewButton type="button" $selected={showCards} aria-pressed={showCards} onClick={() => setOrderView("cards")}>
										<LayoutGrid size={14} /> Covers
									</ViewButton>
								</ViewToggle>
							</SectionHeader>
						</section>
					</Body>

					{showCards ? (
						<EntryGrid
							entries={progress.entries}
							viewMode="grid"
							sections={sections}
							entryOrder={onReorder ? entryOrder : undefined}
							onReorder={onReorder}
							sortable={onReorder !== undefined}
							selection={selection}
						/>
					) : (
						<Body style={{ paddingTop: 0 }}>
							{canReorder && onReorder ? (
								<SortableList itemIds={progress.entries.map((entry) => entry.id)} layout="vertical" onMove={onReorder}>
									<Timeline role="list" aria-label="Watch order">
										{progress.entries.map((entry, index) => (
											<SortableItem key={entry.id} itemId={entry.id}>
												{renderRow(entry, index)}
											</SortableItem>
										))}
									</Timeline>
								</SortableList>
							) : (
								<Timeline role="list" aria-label={ORDER_VIEW_TITLES[orderView]}>
									{timelineEntries.map((entry, index) => (
										<div key={entry.id}>{renderRow(entry, index)}</div>
									))}
								</Timeline>
							)}
						</Body>
					)}

					<Body>
						<section aria-labelledby="add-to-franchise-heading">
							<SectionHeader>
								<div>
									<SectionTitle id="add-to-franchise-heading">Add to this franchise</SectionTitle>
									<SectionNote>{addNote ?? "Entries from your library that look related, or anything you search for."}</SectionNote>
								</div>
								<ButtonRow>
									<SmallButton type="button" onClick={() => setAddDialog("search")}>
										<Search size={14} /> Search your library
									</SmallButton>
									<SmallButton type="button" onClick={() => setAddDialog("create")}>
										<Plus size={14} /> New entry
									</SmallButton>
								</ButtonRow>
							</SectionHeader>
							{candidates.length === 0 ? (
								<SectionNote>Nothing else in your library looks related to this franchise.</SectionNote>
							) : (
								<CandidateList role="list" aria-label="Might belong here">
									{candidates.map(({ entry, reason }) => {
										const { displayTitle, displayCover } = resolveEntry(entry);
										return (
											<CandidateRow key={entry.id} role="listitem">
												<Thumb type="button" aria-label={`Open ${displayTitle}`} onClick={() => openPanel(entry.id)}>
													<CoverArt src={displayCover} title={displayTitle} compact />
												</Thumb>
												<RowText>
													<RowTitle type="button" onClick={() => openPanel(entry.id)} title={displayTitle}>
														{displayTitle}
													</RowTitle>
													<Meta>
														<span>{reason}</span>
														<span>{STATUS_LABELS[entry.status]}</span>
													</Meta>
												</RowText>
												<SmallButton type="button" onClick={() => onAddEntries([entry.id])} aria-label={`Add ${displayTitle} to ${title}`}>
													<Plus size={14} /> Add
												</SmallButton>
											</CandidateRow>
										);
									})}
								</CandidateList>
							)}
							<FranchiseAnilistFinds library={library} memberIds={orderedIds} title={title} onAddEntries={onAddEntries} />
						</section>
					</Body>

					{!sidebar.isWideLayout && (
						<Body>
							<NarrowStats aria-label={SIDEBAR_LABEL}>
								<FranchiseStats progress={progress} />
							</NarrowStats>
						</Body>
					)}
				</div>

				{sidebar.isShown && (
					<SideColumn>
						<PageSidebar label={SIDEBAR_LABEL}>
							{renderUpNext(true)}
							<FranchiseStats progress={progress} />
						</PageSidebar>
					</SideColumn>
				)}
			</Columns>

			{addDialog === "search" && (
				<FormDialog title={`Add to ${title}`} confirmLabel="Done" cancelLabel="Close" wide onSubmit={() => setAddDialog(null)} onCancel={() => setAddDialog(null)}>
					<EntryPickList
						entries={outsideEntries}
						onPick={(entry) => {
							onAddEntries([entry.id]);
							setAddDialog(null);
						}}
						placeholder="Search your library..."
					/>
				</FormDialog>
			)}
			{addDialog === "create" && (
				<CreateEntryDialog
					initialTitle={title}
					onCancel={() => setAddDialog(null)}
					onCreated={(entryId) => {
						onAddEntries([entryId]);
						setAddDialog(null);
					}}
				/>
			)}
		</Page>
	);
};
