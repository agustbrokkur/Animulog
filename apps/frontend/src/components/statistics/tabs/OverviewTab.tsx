// components/statistics/tabs/OverviewTab.tsx
import { useMemo } from "react";
import styled from "styled-components";
import { Link } from "react-router";
import { CalendarCheck, Heart, Layers, Repeat, Star } from "lucide-react";
import type { Animu } from "@animulog/shared";
import { STATUS_COLORS } from "../../../types/status";
import { MEDIA_TYPE_COLORS } from "../../../types/mediaType";
import { libraryLink } from "../../../utils/libraryLinks";
import { computeOverviewStatistics, daysFromHours, NOT_DONE_STATUSES } from "../../../utils/statistics/overviewStatistics";
import { formatEpisodes, formatHours, formatPercent, formatScore, share } from "../../../utils/statistics/common";
import { StatisticsCard } from "../StatisticsCard";
import { BigNumber, CardFooter, CardLink, CardRow, MediumNumber, MiniStat, MiniStatGrid, Note, SpreadRows, TabStack } from "../StatisticsCard.styles";
import { StackedBar } from "../StackedBar";
import { BarList } from "../BarList";
import { ExampleList } from "../ExampleList";

const HeadlineRow = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
	gap: 16px;
`;

const Headline = styled(Link)`
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding: 18px 20px;
	background: var(--bg-2);
	border: 1px solid var(--border);
	border-radius: var(--radius-lg);
	color: var(--text-dim);
	font-size: var(--font-size-sm);
	text-decoration: none;
	transition: border-color 150ms;

	&:hover {
		border-color: var(--border-bright);
	}
`;

const HeadlineLabel = styled.span`
	font-weight: 600;
`;

const SequelFigures = styled.div`
	display: flex;
	align-items: baseline;
	flex-wrap: wrap;
	gap: 8px 16px;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const UnlockGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr));
	gap: 16px 24px;
`;

const Unlock = styled.div`
	display: flex;
	gap: 14px;
	align-items: flex-start;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const UnlockIcon = styled.span<{ $color: string }>`
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
	width: 36px;
	height: 36px;
	border-radius: var(--radius);
	background: color-mix(in srgb, ${({ $color }) => $color} 14%, transparent);
	color: ${({ $color }) => $color};
`;

const UnlockTitle = styled.span`
	display: block;
	color: var(--text);
	font-weight: 600;
`;

const HousekeepingGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(190px, 100%), 1fr));
	gap: 12px;
`;

const HousekeepingTile = styled(Link)`
	display: flex;
	flex-direction: column;
	gap: 4px;
	padding: 14px;
	background: var(--bg-3);
	border: 1px solid var(--border);
	border-radius: var(--radius);
	font-size: var(--font-size-xs);
	color: var(--text-dim);
	text-decoration: none;
	transition: border-color 150ms;

	&:hover {
		border-color: var(--border-bright);
	}
`;

const TileLabel = styled.span`
	font-size: var(--font-size-sm);
	font-weight: 600;
	color: var(--text);
`;

const IN_PROGRESS_COLOR = STATUS_COLORS.on_hold;
const IN_PROGRESS_STATUSES = ["watching", "on_hold"] as const;

interface OverviewTabProps {
	library: Animu;
}

export const OverviewTab = ({ library }: OverviewTabProps) => {
	const overview = useMemo(() => computeOverviewStatistics(library), [library]);
	const { inProgress, sequelsWaiting, unlocks, housekeeping } = overview;
	const largestBucket = Math.max(1, ...inProgress.buckets.map((bucket) => bucket.count));
	const seenButNotMarked = housekeeping.seenButNotMarked;

	const lockedModules = [
		unlocks.scored === 0 && {
			key: "scores",
			icon: Star,
			color: "var(--color-gold)",
			title: "Score your entries",
			status: `0 of ${overview.totalEntries.toLocaleString()} scored`,
			detail: "Shows your score distribution, your mean score and where you disagree most with AniList, on the Taste tab.",
		},
		unlocks.finishDates === 0 && {
			key: "finishes",
			icon: CalendarCheck,
			color: STATUS_COLORS.watched,
			title: "Finish dates",
			status: "none saved yet",
			detail: "Saved from now on whenever you mark something Watched. Shows the Watched in years, a calendar of finishes and the months you finish most in.",
		},
		unlocks.rewatched === 0 && {
			key: "rewatches",
			icon: Repeat,
			color: "var(--color-blue)",
			title: "Rewatches",
			status: "none yet",
			detail: "Counted when you mark something Watched again. Shows what you come back to most, on the Habits tab.",
		},
		unlocks.favorites === 0 && {
			key: "favorites",
			icon: Heart,
			color: "var(--color-purple)",
			title: "Favorites",
			status: "none yet",
			detail: "Star entries to collect them on the Favorites page and filter by them here.",
		},
		unlocks.franchises === 0 && {
			key: "franchises",
			icon: Layers,
			color: "var(--color-accent)",
			title: "Franchises",
			status: "none yet",
			detail: "Group seasons and films into franchises to see your largest ones on the Taste tab.",
		},
	].filter((lockedModule) => lockedModule !== false);

	return (
		<TabStack>
			<HeadlineRow>
				<Headline to={libraryLink({ statuses: ["watched"] })}>
					<HeadlineLabel>Time watched</HeadlineLabel>
					<BigNumber $color={STATUS_COLORS.watched}>{Math.round(daysFromHours(overview.watched.hours)).toLocaleString()} days</BigNumber>
					<span>
						{formatHours(overview.watched.hours)} · {formatEpisodes(overview.watched.episodes)}
					</span>
				</Headline>
				<Headline to={libraryLink({ statuses: ["watched"] })}>
					<HeadlineLabel>Finished</HeadlineLabel>
					<BigNumber>{formatPercent(share(overview.finishedCount, overview.totalEntries))}</BigNumber>
					<span>
						{overview.finishedCount.toLocaleString()} of {overview.totalEntries.toLocaleString()} entries
					</span>
				</Headline>
				<Headline to={libraryLink({ statuses: ["backlog"] })}>
					<HeadlineLabel>In your backlog</HeadlineLabel>
					<BigNumber $color={STATUS_COLORS.backlog}>{Math.round(daysFromHours(overview.backlog.hours)).toLocaleString()} days</BigNumber>
					<span>
						{formatHours(overview.backlog.hours)} across {overview.backlog.entries.toLocaleString()} entries
					</span>
				</Headline>
				<Headline to={libraryLink({ statuses: [...IN_PROGRESS_STATUSES] })}>
					<HeadlineLabel>In progress</HeadlineLabel>
					<BigNumber $color={STATUS_COLORS.watching}>{inProgress.total}</BigNumber>
					<span>
						{inProgress.watching} watching · {inProgress.onHold} on hold
					</span>
				</Headline>
			</HeadlineRow>

			<StatisticsCard
				title="Your library"
				caption={`${overview.totalEntries.toLocaleString()} entries, ${overview.withAniList.toLocaleString()} of them with AniList data. Click a part to open those entries.`}
			>
				<StackedBar
					label="By status"
					segments={overview.statusBreakdown.map((segment) => ({ ...segment, color: STATUS_COLORS[segment.key], to: libraryLink({ statuses: [segment.key] }) }))}
				/>
				<StackedBar
					label="By type"
					segments={overview.typeBreakdown.map((segment) => ({ ...segment, color: MEDIA_TYPE_COLORS[segment.key], to: libraryLink({ mediaTypes: [segment.key] }) }))}
				/>
			</StatisticsCard>

			<CardRow>
				<StatisticsCard title="In progress" caption={`How far along your ${inProgress.total} watching and on-hold entries are`}>
					{inProgress.total === 0 ? (
						<Note>Nothing is being watched or on hold right now.</Note>
					) : (
						<>
							<SpreadRows>
								<BarList
									labelWidth={170}
									valueWidth={190}
									rows={inProgress.buckets.map((bucket) => ({
										key: bucket.key,
										label: bucket.label,
										to:
											bucket.key === "notStarted"
												? libraryLink({ statuses: [...IN_PROGRESS_STATUSES], seenRange: { min: 0, max: 0 } })
												: libraryLink({ statuses: [...IN_PROGRESS_STATUSES] }, { key: "episodesWatched", direction: "desc" }),
										tracks: [{ parts: [{ fraction: bucket.count / largestBucket, color: IN_PROGRESS_COLOR }] }],
										value: (
											<>
												<strong>{bucket.count}</strong>
												{bucket.key === "allSeen"
													? bucket.count > 0
														? " · ready to mark watched"
														: ""
													: ` · ${bucket.episodesLeft.toLocaleString()} eps left`}
											</>
										),
										description: `${bucket.label}: ${bucket.count}`,
									}))}
								/>
							</SpreadRows>
							<Note>
								{formatHours(inProgress.hoursLeft)} left across all {inProgress.total}.
								{inProgress.largestShare && ` ${inProgress.largestShare.title} is ${formatHours(inProgress.largestShare.hours)} of them.`}
							</Note>
							{inProgress.furthestAlong.length > 0 && (
								<CardFooter>
									<ExampleList heading="Furthest along" examples={inProgress.furthestAlong} />
								</CardFooter>
							)}
						</>
					)}
				</StatisticsCard>

				<StatisticsCard
					title="Sequels waiting"
					caption="Entries that continue something you've watched, from the sequel links in your library"
					action={
						sequelsWaiting.count > 0 && (
							<CardLink to={libraryLink({ followsWatchedOnly: true, statuses: [...NOT_DONE_STATUSES] }, { key: "communityRating", direction: "desc" })}>
								Open all {sequelsWaiting.count}
							</CardLink>
						)
					}
				>
					{sequelsWaiting.count === 0 ? (
						<Note>No sequels of anything you've watched are waiting. Sequel links come from AniList when sources are fetched, or can be added on an entry's page.</Note>
					) : (
						<>
							<SequelFigures>
								<BigNumber $color={STATUS_COLORS.backlog}>{sequelsWaiting.count}</BigNumber>
								<span>
									{formatEpisodes(sequelsWaiting.episodes)} · {formatHours(sequelsWaiting.hours)}
								</span>
							</SequelFigures>
							<MiniStatGrid>
								<MiniStat>
									<MediumNumber>
										{sequelsWaiting.shortCount} of {sequelsWaiting.count}
									</MediumNumber>
									are 13 episodes or fewer
								</MiniStat>
								<MiniStat>
									<MediumNumber>{formatScore(sequelsWaiting.averageScore, 2)}</MediumNumber>
									average AniList score, against {formatScore(sequelsWaiting.backlogAverageScore, 2)} for your whole backlog
								</MiniStat>
							</MiniStatGrid>
							<CardFooter>
								<ExampleList heading="Highest rated" examples={sequelsWaiting.highestRated} />
							</CardFooter>
						</>
					)}
				</StatisticsCard>
			</CardRow>

			{lockedModules.length > 0 && (
				<StatisticsCard dashed title="More statistics to unlock" caption="Shown instead of empty charts. Each one moves into its tab once its data exists.">
					<UnlockGrid>
						{lockedModules.map((lockedModule) => {
							const Icon = lockedModule.icon;
							return (
								<Unlock key={lockedModule.key}>
									<UnlockIcon $color={lockedModule.color} aria-hidden="true">
										<Icon size={18} />
									</UnlockIcon>
									<span>
										<UnlockTitle>
											{lockedModule.title} <Note as="span">· {lockedModule.status}</Note>
										</UnlockTitle>
										{lockedModule.detail}
									</span>
								</Unlock>
							);
						})}
					</UnlockGrid>
				</StatisticsCard>
			)}

			<StatisticsCard title="Library housekeeping" caption="Each one opens where it gets sorted out">
				<HousekeepingGrid>
					<HousekeepingTile to={libraryLink({ statuses: ["unsorted"] })}>
						<MediumNumber $color={STATUS_COLORS.unsorted}>{housekeeping.unsorted}</MediumNumber>
						<TileLabel>Unsorted</TileLabel>
						Not given a status yet
					</HousekeepingTile>
					<HousekeepingTile to="/source-manager?filter=needs">
						<MediumNumber $color="var(--color-accent)">{housekeeping.withoutAniList}</MediumNumber>
						<TileLabel>No AniList data</TileLabel>
						No cover, genres or episode length
					</HousekeepingTile>
					<HousekeepingTile to="/source-manager?filter=shared">
						<MediumNumber $color="var(--color-danger)">{housekeeping.sharedMatchGroups.length}</MediumNumber>
						<TileLabel>Shared AniList matches</TileLabel>
						Duplicates, or a later season matched to the first
					</HousekeepingTile>
					<HousekeepingTile
						to={
							seenButNotMarked.length === 1
								? `/anime/${seenButNotMarked[0].id}`
								: libraryLink({ statuses: [...IN_PROGRESS_STATUSES] }, { key: "episodesWatched", direction: "desc" })
						}
					>
						<MediumNumber $color={STATUS_COLORS.on_hold}>{seenButNotMarked.length}</MediumNumber>
						<TileLabel>Seen but not marked</TileLabel>
						{seenButNotMarked.length === 1
							? `${seenButNotMarked[0].title}: every episode seen, still ${seenButNotMarked[0].status === "on_hold" ? "On hold" : "Watching"}`
							: "Every episode seen, still Watching or On hold"}
					</HousekeepingTile>
					<HousekeepingTile to="/anime">
						<MediumNumber>{housekeeping.tagsUsed}</MediumNumber>
						<TileLabel>Tags used</TileLabel>
						{housekeeping.tagsUsed === 0 ? "Add tags from an entry's Edit details to group entries your own way" : "Filter the Library by them"}
					</HousekeepingTile>
				</HousekeepingGrid>
			</StatisticsCard>
		</TabStack>
	);
};
