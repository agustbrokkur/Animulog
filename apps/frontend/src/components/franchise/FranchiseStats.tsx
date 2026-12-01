// components/franchise/FranchiseStats.tsx
// A franchise page's numbers, for its side column: where you are in it by status and episodes, and its scores.
import { Fragment } from "react";
import styled from "styled-components";
import { type Entry, resolveEntry, STATUS_LABELS, STATUSES } from "@animulog/shared";
import { useEntryPanel } from "../../hooks/useEntryPanel";
import { STATUS_COLORS } from "../../types/status";
import type { FranchiseProgress } from "../../utils/franchiseProgress";
import { average, averageCommunityScore, communityScoreOf, episodesLeftOf, formatHours, formatScore, hoursFor, sumOf } from "../../utils/statistics/common";
import { DetailList, DetailWideLabel, DetailWideValue, SidebarCard, SidebarCardTitle, SidebarLead } from "../layout/page/PageSidebar.styles";

const StatusName = styled.span<{ $color: string }>`
	display: inline-flex;
	align-items: center;
	gap: 8px;

	&::before {
		content: "";
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: ${({ $color }) => $color};
	}
`;

const EntryButton = styled.button`
	padding: 0;
	border: none;
	background: none;
	color: var(--text);
	font: inherit;
	text-align: left;
	cursor: pointer;

	&:hover {
		color: var(--color-accent);
	}
`;

/** The entry with the highest score by `scoreOf`, ignoring unscored ones. */
const highestBy = (entries: Entry[], scoreOf: (entry: Entry) => number | null): { entry: Entry; score: number } | null =>
	entries.reduce<{ entry: Entry; score: number } | null>((best, entry) => {
		const score = scoreOf(entry);
		return score !== null && (best === null || score > best.score) ? { entry, score } : best;
	}, null);

const ProgressCard = ({ progress }: { progress: FranchiseProgress }) => {
	const statusCounts = STATUSES.map((status) => ({
		status,
		count: progress.entries.filter((entry) => entry.status === status).length,
	})).filter((statusCount) => statusCount.count > 0);
	// Only what's still open: a dropped entry's unseen episodes aren't left to watch
	const openEntries = progress.entries.filter((entry) => entry.status !== "watched" && entry.status !== "dropped");
	const hoursLeft = sumOf(openEntries, (entry) => {
		const episodesLeft = episodesLeftOf(entry);
		return episodesLeft === null ? null : hoursFor(entry, episodesLeft);
	});

	return (
		<SidebarCard aria-labelledby="franchise-progress-heading">
			<SidebarCardTitle id="franchise-progress-heading">Where you are</SidebarCardTitle>
			{progress.totalEpisodes > 0 && (
				<SidebarLead>
					{progress.episodesSeen.toLocaleString()} of {progress.totalEpisodes.toLocaleString()}
					<small>episodes seen</small>
				</SidebarLead>
			)}
			<DetailList>
				{statusCounts.map(({ status, count }) => (
					<Fragment key={status}>
						<dt>
							<StatusName $color={STATUS_COLORS[status]}>{STATUS_LABELS[status]}</StatusName>
						</dt>
						<dd>{count}</dd>
					</Fragment>
				))}
				{hoursLeft >= 1 && (
					<>
						<dt>Time left</dt>
						<dd>{formatHours(hoursLeft)}</dd>
					</>
				)}
			</DetailList>
		</SidebarCard>
	);
};

const ScoresCard = ({ progress }: { progress: FranchiseProgress }) => {
	const { openPanel } = useEntryPanel();
	const ratedEntries = progress.entries.filter((entry) => entry.score !== null);
	const yourAverage = average(ratedEntries.map((entry) => entry.score ?? 0));
	const communityAverage = averageCommunityScore(progress.entries);
	const yourHighest = highestBy(progress.entries, (entry) => entry.score);
	const communityHighest = highestBy(progress.entries, communityScoreOf);
	if (yourAverage === null && communityAverage === null) return null;

	return (
		<SidebarCard aria-labelledby="franchise-scores-heading">
			<SidebarCardTitle id="franchise-scores-heading">Scores</SidebarCardTitle>
			<DetailList>
				{yourAverage !== null && (
					<>
						<dt>Your average</dt>
						<dd>
							{formatScore(yourAverage)} · {ratedEntries.length} rated
						</dd>
					</>
				)}
				{communityAverage !== null && (
					<>
						<dt>AniList average</dt>
						<dd>{formatScore(communityAverage)}</dd>
					</>
				)}
				{yourHighest && ratedEntries.length > 1 && (
					<>
						<DetailWideLabel>Your highest</DetailWideLabel>
						<DetailWideValue>
							<EntryButton type="button" title={resolveEntry(yourHighest.entry).displayTitle} onClick={() => openPanel(yourHighest.entry.id)}>
								{resolveEntry(yourHighest.entry).displayTitle}
							</EntryButton>
							<span>{formatScore(yourHighest.score)}</span>
						</DetailWideValue>
					</>
				)}
				{communityHighest && progress.entries.length > 1 && (
					<>
						<DetailWideLabel>Highest on AniList</DetailWideLabel>
						<DetailWideValue>
							<EntryButton type="button" title={resolveEntry(communityHighest.entry).displayTitle} onClick={() => openPanel(communityHighest.entry.id)}>
								{resolveEntry(communityHighest.entry).displayTitle}
							</EntryButton>
							<span>{formatScore(communityHighest.score)}</span>
						</DetailWideValue>
					</>
				)}
			</DetailList>
		</SidebarCard>
	);
};

export const FranchiseStats = ({ progress }: { progress: FranchiseProgress }) => (
	<>
		<ProgressCard progress={progress} />
		<ScoresCard progress={progress} />
	</>
);
