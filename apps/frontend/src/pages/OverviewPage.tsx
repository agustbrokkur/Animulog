import { useMemo } from "react";
import styled from "styled-components";
import { Link } from "react-router";
import { LayoutDashboard, SlidersHorizontal } from "lucide-react";
import {
	BUILT_IN_SHELVES,
	type Entry,
	GROUP_TYPE_LABELS,
	type OverviewShelf,
	withOverviewShelfDefaults,
	GROUP_TYPES,
	isSmartSection,
	sortedSections,
	STATUS_LABELS,
	type Status,
} from "@animulog/shared";
import { useAnimu } from "../hooks/useAnime";
import { STATUS_COLORS } from "../types/status";
import { GROUP_COLOR_VARS, GROUP_ICONS } from "../types/groupType";
import { libraryLink } from "../utils/libraryLinks";
import { sectionEntryIds } from "../utils/sectionMembership";
import { byCommunityScoreDescending, communityScoreOf, formatScore, totalEpisodesOf } from "../utils/statistics/common";
import { EmptyState } from "../components/layout/page/EmptyState";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { PageHeader, PageScroll } from "../components/layout/page/PageHeader";
import { StackedBar } from "../components/statistics/StackedBar";
import { SmartBadge } from "../components/section/SmartBadge";
import { EntryShelf } from "../components/overview/EntryShelf";
import { ShelfTitle } from "../components/overview/EntryShelf.styles";
import { ShelfEntry } from "../components/overview/ShelfEntry";
import { PHONE_LAYOUT } from "../styles/breakpoints";
import { franchiseUpNextEntries } from "../utils/franchiseProgress";
import { cachedFranchiseSuggestions } from "../utils/franchiseLinks";
import { useSettings } from "../hooks/useSettings";
import { applyEntryFilters } from "../utils/applyEntryFilters";
import { sortEntries } from "../utils/sortEntries";

const STATUS_BAR_ORDER: Status[] = ["watched", "backlog", "unsorted", "dropped", "on_hold", "watching"];
/** Section shelves use smaller covers, since there's one for every section. */
const SECTION_COVER_WIDTH = 130;

const Container = styled.div`
	display: flex;
	flex-direction: column;
	gap: 36px;
	padding: 24px;

	@media ${PHONE_LAYOUT} {
		padding: 16px;
	}
`;

const GroupBlock = styled.section`
	display: flex;
	flex-direction: column;
	gap: 28px;
	padding-top: 20px;
	border-top: 1px solid var(--border);
`;

const GroupHeading = styled.h2<{ $color: string }>`
	display: flex;
	align-items: center;
	gap: 8px;
	font-size: var(--font-size-sm);
	font-weight: 700;
	letter-spacing: 0.06em;
	text-transform: uppercase;
	color: var(--text-dim);

	svg {
		color: ${({ $color }) => $color};
	}
`;

const SectionTitle = styled.h3`
	display: flex;
	align-items: center;
	gap: 8px;
	font-size: var(--font-size-md);
	font-weight: 600;
`;

const SectionCount = styled.span`
	font-size: var(--font-size-sm);
	font-weight: 400;
	color: var(--text-dim);
`;

const CustomizeLink = styled(Link)`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	align-self: flex-start;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
	text-decoration: none;

	&:hover {
		color: var(--text);
	}
`;

const StatusBarWrap = styled.div`
	flex: 1;
`;

/** "★ 8.7 · 12 episodes", leaving out what isn't known. */
const scoreAndLength = (entry: Entry): string => {
	const totalEpisodes = totalEpisodesOf(entry);
	const communityScore = communityScoreOf(entry);
	return [communityScore !== null ? `★ ${formatScore(communityScore)}` : null, totalEpisodes !== null ? `${totalEpisodes} ${totalEpisodes === 1 ? "episode" : "episodes"}` : null]
		.filter(Boolean)
		.join(" · ");
};

const renderWithProgress = (entry: Entry) => <ShelfEntry key={entry.id} entry={entry} withProgress />;
const renderWithScore = (entry: Entry) => <ShelfEntry key={entry.id} entry={entry} detail={scoreAndLength(entry)} />;
const renderWithAddedDate = (entry: Entry) => (
	<ShelfEntry
		key={entry.id}
		entry={entry}
		detail={`Added ${new Date(entry.timestamps.added).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} · ${STATUS_LABELS[entry.status]}`}
	/>
);

/** The home page: the library at a glance, what you're watching, what's highly rated, and every section. */
export const Overview = () => {
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;
	const entries = useMemo(() => (animu ? Object.values(animu.entries) : []), [animu]);
	const { data: settings } = useSettings();
	const shelves = useMemo(() => withOverviewShelfDefaults(settings?.overviewShelves), [settings?.overviewShelves]);

	const statusSegments = useMemo(
		() =>
			STATUS_BAR_ORDER.map((status) => ({
				key: status,
				label: STATUS_LABELS[status],
				count: entries.filter((entry) => entry.status === status).length,
				color: STATUS_COLORS[status],
				to: libraryLink({ statuses: [status] }),
			})).filter((segment) => segment.count > 0),
		[entries],
	);

	// Watching first, then on hold; most recently started first within each
	const continueWatching = useMemo(
		() =>
			entries
				.filter((entry) => entry.status === "watching" || entry.status === "on_hold")
				.sort(
					(earlier, later) =>
						(earlier.status === "watching" ? 0 : 1) - (later.status === "watching" ? 0 : 1) ||
						(later.timestamps.lastStarted ?? later.timestamps.updated) - (earlier.timestamps.lastStarted ?? earlier.timestamps.updated),
				),
		[entries],
	);
	const highlyRated = useMemo(() => entries.filter((entry) => entry.status === "backlog" && communityScoreOf(entry) !== null).sort(byCommunityScoreDescending), [entries]);
	const backlogFilms = useMemo(() => highlyRated.filter((entry) => entry.mediaType === "film"), [highlyRated]);
	const upNextInFranchises = useMemo(
		() => (animu ? franchiseUpNextEntries(animu, cachedFranchiseSuggestions(animu)).sort((first, second) => byCommunityScoreDescending(first.entry, second.entry)) : []),
		[animu],
	);
	const franchiseTitleOf = useMemo(() => new Map(upNextInFranchises.map((upNext) => [upNext.entry.id, `Next in ${upNext.franchiseTitle}`])), [upNextInFranchises]);
	const recentlyAdded = useMemo(() => [...entries].sort((newer, older) => older.timestamps.added - newer.timestamps.added), [entries]);

	// Every section with something in it, in the sidebar's groups and order
	const sectionShelves = useMemo(() => {
		if (!animu) return [];
		const sections = sortedSections(animu.sections);
		return GROUP_TYPES.map((groupType) => ({
			groupType,
			shelves: sections
				.filter((section) => section.group === groupType)
				.map((section) => ({
					section,
					sectionEntries: sectionEntryIds(section, animu)
						.map((entryId) => animu.entries[entryId])
						.filter((entry): entry is Entry => entry != null),
				}))
				.filter((shelf) => shelf.sectionEntries.length > 0),
		})).filter((group) => group.shelves.length > 0);
	}, [animu]);

	/** Each custom shelf's entries: its filters, in its sort order, worked out like the Library's. */
	const customShelfEntries = useMemo(() => {
		const entriesByShelf = new Map<string, Entry[]>();
		if (!animu) return entriesByShelf;
		for (const shelf of shelves) {
			if (shelf.kind === "custom" && shelf.visible) entriesByShelf.set(shelf.id, sortEntries(applyEntryFilters(entries, shelf.filter, animu), shelf.sort));
		}
		return entriesByShelf;
	}, [shelves, entries, animu]);

	// Keyed on the start mode too, so changing it in Settings starts the shelf over
	const shelfKey = (shelf: OverviewShelf) => `${shelf.id}-${shelf.startRandom}`;
	const startMode = (shelf: OverviewShelf) => (shelf.startRandom ? "random" : "top");

	const renderShelf = (shelf: OverviewShelf) => {
		if (shelf.kind === "custom") {
			return (
				<EntryShelf
					key={shelfKey(shelf)}
					heading={<ShelfTitle>{shelf.title}</ShelfTitle>}
					entries={customShelfEntries.get(shelf.id) ?? []}
					renderEntry={renderWithScore}
					seeAllPath={libraryLink(shelf.filter, shelf.sort)}
					initialMode={startMode(shelf)}
					emptyText="Nothing matches this shelf's filters right now."
				/>
			);
		}
		const title = <ShelfTitle>{BUILT_IN_SHELVES[shelf.id].title}</ShelfTitle>;
		switch (shelf.id) {
			case "continueWatching":
				return (
					<EntryShelf
						key={shelfKey(shelf)}
						heading={title}
						caption={`${continueWatching.length} watching or on hold`}
						entries={continueWatching}
						renderEntry={renderWithProgress}
						seeAllPath={libraryLink({ statuses: ["watching", "on_hold"] })}
						initialMode={startMode(shelf)}
						emptyText="Nothing is being watched or on hold."
					/>
				);
			case "upNextInFranchises":
				return (
					upNextInFranchises.length > 0 && (
						<EntryShelf
							key={shelfKey(shelf)}
							heading={title}
							caption="What comes next where you've watched the entry before"
							entries={upNextInFranchises.map((upNext) => upNext.entry)}
							renderEntry={(entry) => <ShelfEntry key={entry.id} entry={entry} detail={franchiseTitleOf.get(entry.id)} />}
							seeAllPath={libraryLink({ followsWatchedOnly: true, statuses: ["unsorted", "backlog"] }, { key: "communityRating", direction: "desc" })}
							initialMode={startMode(shelf)}
						/>
					)
				);
			case "highlyRated":
				return (
					highlyRated.length > 0 && (
						<EntryShelf
							key={shelfKey(shelf)}
							heading={title}
							caption="Every backlog entry with an AniList score, highest first"
							entries={highlyRated}
							renderEntry={renderWithScore}
							seeAllPath={libraryLink({ statuses: ["backlog"] }, { key: "communityRating", direction: "desc" })}
							initialMode={startMode(shelf)}
						/>
					)
				);
			case "backlogFilms":
				return (
					backlogFilms.length > 0 && (
						<EntryShelf
							key={shelfKey(shelf)}
							heading={title}
							caption="By AniList score"
							entries={backlogFilms}
							renderEntry={renderWithScore}
							seeAllPath={libraryLink({ statuses: ["backlog"], mediaTypes: ["film"] }, { key: "communityRating", direction: "desc" })}
							initialMode={startMode(shelf)}
						/>
					)
				);
			case "recentlyAdded":
				return (
					<EntryShelf
						key={shelfKey(shelf)}
						heading={title}
						entries={recentlyAdded}
						renderEntry={renderWithAddedDate}
						seeAllPath={libraryLink({}, { key: "addedAt", direction: "desc" })}
						initialMode={startMode(shelf)}
					/>
				);
			case "sections":
				return sectionShelves.map(({ groupType, shelves: groupShelves }) => {
					const GroupIcon = GROUP_ICONS[groupType];
					return (
						<GroupBlock key={`${shelf.id}-${groupType}`} aria-label={GROUP_TYPE_LABELS[groupType]}>
							<GroupHeading $color={GROUP_COLOR_VARS[groupType]}>
								<GroupIcon size={16} />
								{GROUP_TYPE_LABELS[groupType]}
							</GroupHeading>
							{groupShelves.map(({ section, sectionEntries }) => (
								<EntryShelf
									key={`${section.id}-${shelf.startRandom}`}
									heading={
										<SectionTitle>
											{section.label}
											{isSmartSection(section) && <SmartBadge iconOnly />}
											<SectionCount>{sectionEntries.length}</SectionCount>
										</SectionTitle>
									}
									caption={section.description ?? undefined}
									entries={sectionEntries}
									renderEntry={renderWithScore}
									seeAllPath={`/sections/${section.id}`}
									coverWidth={SECTION_COVER_WIDTH}
									initialMode={startMode(shelf)}
								/>
							))}
						</GroupBlock>
					);
				});
		}
	};

	if (!animu) {
		return (
			<PageScroll>
				<LibraryLoadState libraryQuery={libraryQuery} />
			</PageScroll>
		);
	}

	return (
		<PageScroll>
			<PageHeader icon={LayoutDashboard} title="Overview" count={entries.length}>
				{entries.length > 0 && (
					<StatusBarWrap>
						<StackedBar label="Your library by status" segments={statusSegments} />
					</StatusBarWrap>
				)}
			</PageHeader>

			{entries.length === 0 ? (
				<EmptyState title="No entries yet" hint="Add some entries to your library to see them here." />
			) : (
				<Container>
					{shelves.filter((shelf) => shelf.visible).map(renderShelf)}
					<CustomizeLink to="/settings#overview-shelves">
						<SlidersHorizontal size={14} /> Choose and order these shelves in Settings
					</CustomizeLink>
				</Container>
			)}
		</PageScroll>
	);
};
