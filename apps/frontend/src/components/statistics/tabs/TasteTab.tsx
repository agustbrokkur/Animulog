// components/statistics/tabs/TasteTab.tsx
import { useMemo } from "react";
import styled from "styled-components";
import { useSearchParams } from "react-router";
import type { Animu } from "@animulog/shared";
import { STATUS_COLORS } from "../../../types/status";
import { airedYearsRange, libraryLink, numberRange } from "../../../utils/libraryLinks";
import { computeTasteStatistics, rankBy, type RankingMetric, type RankingRow } from "../../../utils/statistics/tasteStatistics";
import { formatHours, formatPercent, formatScore, share } from "../../../utils/statistics/common";
import { StatisticsCard } from "../StatisticsCard";
import { CardRow, Legend, LegendItem, MediumNumber, MiniStat, MiniStatGrid, Note, SpreadRows, SubHeading, Swatch, TabStack } from "../StatisticsCard.styles";
import { BarList } from "../BarList";
import { ColumnChart } from "../ColumnChart";
import { ExampleList } from "../ExampleList";

const WATCHED_COLOR = STATUS_COLORS.watched;
const NOT_YET_COLOR = "var(--border-bright)";
const BACKLOG_COLOR = STATUS_COLORS.backlog;
const METRIC_PARAM = "metric";

const METRIC_OPTIONS: { metric: RankingMetric; label: string }[] = [
	{ metric: "share", label: "% watched" },
	{ metric: "count", label: "Entries" },
	{ metric: "hours", label: "Hours" },
];

const SegmentedControl = styled.div`
	display: inline-flex;
	gap: 2px;
	padding: 3px;
	background: var(--bg-2);
	border: 1px solid var(--border);
	border-radius: var(--radius);
`;

const SegmentButton = styled.button<{ $selected: boolean }>`
	padding: 5px 12px;
	border: none;
	border-radius: var(--radius-sm);
	background: ${({ $selected }) => ($selected ? "var(--bg-4)" : "none")};
	color: ${({ $selected }) => ($selected ? "var(--text)" : "var(--text-dim)")};
	font: inherit;
	font-size: var(--font-size-sm);
	font-weight: 600;
	cursor: pointer;

	&:hover {
		color: var(--text);
	}
`;

const RankingBar = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 12px;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const RankedEntries = styled.div`
	display: flex;
	flex-direction: column;
`;

const DecadeBlock = styled.div`
	display: flex;
	flex-direction: column;
	gap: 6px;
`;

const RANKING_CAPTIONS: Record<RankingMetric, (kind: string) => string> = {
	share: (kind) => `Your 10 most common ${kind}, by how much of each you've watched`,
	count: (kind) => `Your 10 most common ${kind}; the green part is what you've watched`,
	hours: (kind) => `The 10 ${kind} you've spent the most hours on`,
};

const rankingRows = (rows: RankingRow[], metric: RankingMetric, linkFor: (label: string) => string) => {
	const rankedRows = rankBy(rows, metric);
	const largestTotal = Math.max(1, ...rankedRows.map((row) => row.total));
	const largestHours = Math.max(1, ...rankedRows.map((row) => row.hours));
	return rankedRows.map((row) => {
		const watchedShare = share(row.watched, row.total);
		const description = `${row.label}: ${row.watched} of ${row.total} watched (${formatPercent(watchedShare)}), ${formatHours(row.hours)} watched`;
		if (metric === "hours") {
			return {
				key: row.label,
				label: row.label,
				to: linkFor(row.label),
				description,
				tracks: [{ parts: [{ fraction: row.hours / largestHours, color: WATCHED_COLOR }] }],
				value: <strong>{formatHours(row.hours)}</strong>,
			};
		}
		if (metric === "count") {
			return {
				key: row.label,
				label: row.label,
				to: linkFor(row.label),
				description,
				tracks: [{ width: row.total / largestTotal, parts: [{ fraction: watchedShare, color: WATCHED_COLOR }] }],
				value: (
					<>
						<strong>{row.total}</strong> · {formatPercent(watchedShare)}
					</>
				),
			};
		}
		return {
			key: row.label,
			label: row.label,
			to: linkFor(row.label),
			description,
			tracks: [{ parts: [{ fraction: watchedShare, color: WATCHED_COLOR }] }],
			value: (
				<>
					<strong>{formatPercent(watchedShare)}</strong> {row.watched}/{row.total}
				</>
			),
		};
	});
};

interface TasteTabProps {
	library: Animu;
}

export const TasteTab = ({ library }: TasteTabProps) => {
	const taste = useMemo(() => computeTasteStatistics(library), [library]);
	const [searchParams, setSearchParams] = useSearchParams();
	const metric = (METRIC_OPTIONS.find((option) => option.metric === searchParams.get(METRIC_PARAM))?.metric ?? "share") satisfies RankingMetric;
	const setMetric = (chosenMetric: RankingMetric) =>
		setSearchParams(
			(currentParams) => {
				const nextParams = new URLSearchParams(currentParams);
				nextParams.set(METRIC_PARAM, chosenMetric);
				return nextParams;
			},
			{ replace: true },
		);

	const firstYear = taste.years[0]?.year;
	const lastYear = taste.years.at(-1)?.year;
	const yearColumns =
		firstYear === undefined || lastYear === undefined
			? []
			: Array.from({ length: lastYear - firstYear + 1 }, (_, yearOffset) => {
					const year = firstYear + yearOffset;
					return taste.years.find((coverage) => coverage.year === year) ?? { year, total: 0, watched: 0 };
				});
	const largestYear = Math.max(1, ...yearColumns.map((coverage) => coverage.total));
	const largestDecade = Math.max(1, ...taste.decades.map((decade) => decade.total));
	const largestSpreadShare = Math.max(0.0001, ...taste.scoreSpread.flatMap((bucket) => [bucket.watchedShare, bucket.backlogShare]));
	const statusScoreFloor = Math.floor((Math.min(...taste.statusScores.map((statusScore) => statusScore.averageScore), 7) - 0.3) * 2) / 2;
	const statusScoreCeiling = Math.ceil((Math.max(...taste.statusScores.map((statusScore) => statusScore.averageScore), 7) + 0.1) * 2) / 2;
	const personal = taste.personalScores;
	const largestPersonalCount = Math.max(1, ...(personal?.distribution.map((bucket) => bucket.count) ?? []));

	const franchiseRows = Object.values(library.franchises)
		.map((franchise) => {
			const memberEntries = franchise.entryIds.map((entryId) => library.entries[entryId]).filter((entry) => entry !== undefined);
			return { franchise, total: memberEntries.length, watched: memberEntries.filter((entry) => entry.status === "watched").length };
		})
		.filter((row) => row.total > 0)
		.sort((larger, smaller) => smaller.total - larger.total || larger.franchise.title.localeCompare(smaller.franchise.title))
		.slice(0, 10);
	const largestFranchise = Math.max(1, ...franchiseRows.map((row) => row.total));

	return (
		<TabStack>
			<StatisticsCard
				title="By year aired"
				caption={
					taste.bestCoveredYear && taste.biggestGapYear ? (
						<>
							{taste.bestCoveredYear.year} is your best-covered year ({taste.bestCoveredYear.watched} of {taste.bestCoveredYear.total} watched).{" "}
							<strong>
								{taste.biggestGapYear.year} has the most still to watch: {taste.biggestGapYear.total} entries, {taste.biggestGapYear.watched} watched.
							</strong>
						</>
					) : (
						"No entries have an air date yet. Air dates come with AniList data."
					)
				}
				action={
					<Legend>
						<LegendItem>
							<Swatch $color={WATCHED_COLOR} /> Watched
						</LegendItem>
						<LegendItem>
							<Swatch $color={NOT_YET_COLOR} /> Not yet
						</LegendItem>
					</Legend>
				}
			>
				{yearColumns.length > 0 && (
					<>
						<ColumnChart
							label="Entries by year aired"
							height={170}
							columns={yearColumns.map((coverage) => ({
								key: String(coverage.year),
								axisLabel: coverage.year % 10 === 0 || yearColumns.length <= 12 ? String(coverage.year) : "",
								stacks: [
									[
										{ fraction: coverage.watched / largestYear, color: WATCHED_COLOR },
										{ fraction: (coverage.total - coverage.watched) / largestYear, color: NOT_YET_COLOR },
									],
								],
								description: `${coverage.year}: ${coverage.watched} of ${coverage.total} watched`,
								to: coverage.total > 0 ? libraryLink({ airedRange: airedYearsRange(coverage.year) }) : undefined,
							}))}
						/>
						<DecadeBlock>
							<SubHeading>By decade</SubHeading>
							<div>
								<BarList
									labelWidth={80}
									valueWidth={130}
									rows={taste.decades.map((decade) => ({
										key: String(decade.decade),
										label: `${decade.decade}s`,
										to: libraryLink({ airedRange: airedYearsRange(decade.decade, decade.decade + 9) }),
										tracks: [{ width: decade.total / largestDecade, parts: [{ fraction: share(decade.watched, decade.total), color: WATCHED_COLOR }] }],
										value: (
											<>
												<strong>{formatPercent(share(decade.watched, decade.total))}</strong> {decade.watched} / {decade.total}
											</>
										),
										description: `${decade.decade}s: ${decade.watched} of ${decade.total} watched`,
									}))}
								/>
							</div>
						</DecadeBlock>
						<Note>Counts the {taste.entriesWithAirDate.toLocaleString()} entries with an air date from AniList. Click a year or decade to open its entries.</Note>
					</>
				)}
			</StatisticsCard>

			<RankingBar>
				<span>
					Bars show how much of each you've <strong style={{ color: WATCHED_COLOR }}>watched</strong>. Click one to open those entries.
				</span>
				<SegmentedControl role="group" aria-label="Rank by">
					{METRIC_OPTIONS.map((option) => (
						<SegmentButton
							key={option.metric}
							type="button"
							$selected={option.metric === metric}
							aria-pressed={option.metric === metric}
							onClick={() => setMetric(option.metric)}
						>
							{option.label}
						</SegmentButton>
					))}
				</SegmentedControl>
			</RankingBar>

			<CardRow>
				<StatisticsCard title="Genres" caption={RANKING_CAPTIONS[metric]("genres")}>
					<RankedEntries>
						<BarList labelWidth={130} valueWidth={110} rows={rankingRows(taste.genres, metric, (genre) => libraryLink({ genres: [genre] }))} />
					</RankedEntries>
				</StatisticsCard>
				<StatisticsCard title="Studios" caption={RANKING_CAPTIONS[metric]("studios")}>
					<RankedEntries>
						<BarList labelWidth={150} valueWidth={110} rows={rankingRows(taste.studios, metric, (studio) => libraryLink({ studios: [studio] }))} />
					</RankedEntries>
				</StatisticsCard>
			</CardRow>

			<CardRow>
				<StatisticsCard
					title="AniList scores: watched and backlog"
					caption={
						<>
							<strong>{formatPercent(taste.backlogHighShare)}</strong> of your backlog scores 8 or higher, against{" "}
							<strong>{formatPercent(taste.watchedHighShare)}</strong> of what you've watched
						</>
					}
				>
					<ColumnChart
						label="AniList score spread of watched and backlog entries"
						height={170}
						columns={taste.scoreSpread.map((bucket) => ({
							key: bucket.label,
							axisLabel: bucket.label,
							stacks: [
								[{ fraction: bucket.watchedShare / largestSpreadShare, color: WATCHED_COLOR }],
								[{ fraction: bucket.backlogShare / largestSpreadShare, color: BACKLOG_COLOR }],
							],
							description: `AniList ${bucket.label}: ${formatPercent(bucket.watchedShare)} of watched (${bucket.watchedCount}), ${formatPercent(bucket.backlogShare)} of backlog (${bucket.backlogCount})`,
							to: libraryLink({
								statuses: ["watched", "backlog"],
								communityScoreRange: numberRange(bucket.min === 0 ? null : bucket.min, bucket.max === null ? null : bucket.max - 0.01),
							}),
						}))}
					/>
					<Legend>
						<LegendItem>
							<Swatch $color={WATCHED_COLOR} /> Watched ({taste.watchedScored})
						</LegendItem>
						<LegendItem>
							<Swatch $color={BACKLOG_COLOR} /> Backlog ({taste.backlogScored})
						</LegendItem>
						<LegendItem>Each as a share of its own group</LegendItem>
					</Legend>
				</StatisticsCard>

				<StatisticsCard
					title="AniList score by status"
					caption={(() => {
						const backlogScore = taste.statusScores.find((statusScore) => statusScore.status === "backlog");
						const watchedScore = taste.statusScores.find((statusScore) => statusScore.status === "watched");
						if (!backlogScore || !watchedScore) return "The average AniList score of each status";
						return `Your backlog averages ${formatScore(backlogScore.averageScore, 2)} on AniList, ${backlogScore.averageScore >= watchedScore.averageScore ? "higher than" : "lower than"} what you've watched (${formatScore(watchedScore.averageScore, 2)})`;
					})()}
				>
					<SpreadRows>
						<BarList
							labelWidth={90}
							valueWidth={50}
							rows={taste.statusScores.map((statusScore) => ({
								key: statusScore.status,
								label: statusScore.label,
								to: libraryLink({ statuses: [statusScore.status] }, { key: "communityRating", direction: "desc" }),
								tracks: [
									{
										parts: [
											{
												fraction: (statusScore.averageScore - statusScoreFloor) / (statusScoreCeiling - statusScoreFloor),
												color: STATUS_COLORS[statusScore.status],
											},
										],
									},
								],
								value: <strong>{formatScore(statusScore.averageScore, 2)}</strong>,
								description: `${statusScore.label}: ${formatScore(statusScore.averageScore, 2)} average over ${statusScore.count} entries`,
							}))}
						/>
					</SpreadRows>
					<Note>Bars start at {statusScoreFloor}, so the differences show. Counts entries with an AniList score.</Note>
				</StatisticsCard>
			</CardRow>

			{(taste.highestRatedWatched.length > 0 || taste.lowestRatedWatched.length > 0) && (
				<CardRow>
					<StatisticsCard title="Highest rated you've watched" caption={personal ? "By AniList score" : "By AniList score, until you score entries yourself"}>
						<ExampleList
							numbered
							examples={taste.highestRatedWatched.map((example) => ({ ...example, detail: `${example.detail} · ${formatScore(example.score)}` }))}
						/>
					</StatisticsCard>
					<StatisticsCard title="Lowest rated you've watched" caption={personal ? "By AniList score" : "By AniList score, until you score entries yourself"}>
						<ExampleList numbered examples={taste.lowestRatedWatched.map((example) => ({ ...example, detail: `${example.detail} · ${formatScore(example.score)}` }))} />
					</StatisticsCard>
				</CardRow>
			)}

			{personal && (
				<CardRow>
					<StatisticsCard
						title="Your scores"
						caption={`${personal.scoredCount} scored, averaging ${formatScore(personal.mean, 2)}. You give ${formatScore(personal.mostUsed.score)} most often: ${formatPercent(personal.mostUsed.share)} of your scores.`}
					>
						<MiniStatGrid>
							<MiniStat>
								<MediumNumber>{formatScore(personal.mean, 2)}</MediumNumber>
								mean score
							</MiniStat>
							<MiniStat>
								<MediumNumber>{formatScore(personal.standardDeviation, 2)}</MediumNumber>
								standard deviation: how spread out your scores are
							</MiniStat>
						</MiniStatGrid>
						<ColumnChart
							label="Your score distribution"
							height={140}
							columns={personal.distribution.map((bucket) => ({
								key: String(bucket.score),
								axisLabel: String(bucket.score),
								valueLabel: bucket.count > 0 ? String(bucket.count) : undefined,
								stacks: [[{ fraction: bucket.count / largestPersonalCount, color: "var(--color-accent)" }]],
								description: `Scored ${bucket.score}: ${bucket.count}`,
								to: libraryLink({ scoreRange: numberRange(bucket.score, bucket.score + 0.99) }),
							}))}
						/>
					</StatisticsCard>
					<StatisticsCard title="Where you disagree with AniList" caption="Your score against AniList's, biggest difference first">
						{personal.disagreements.length === 0 ? (
							<Note>None of your scored entries has an AniList score to compare with.</Note>
						) : (
							<ExampleList
								examples={personal.disagreements.map((disagreement) => ({
									...disagreement,
									detail: `${disagreement.detail} (${disagreement.difference > 0 ? "+" : ""}${formatScore(disagreement.difference)})`,
								}))}
							/>
						)}
					</StatisticsCard>
				</CardRow>
			)}

			{franchiseRows.length > 0 && (
				<StatisticsCard title="Largest franchises" caption="By entries in your library; the green part is what you've watched">
					<div>
						<BarList
							labelWidth={200}
							valueWidth={90}
							rows={franchiseRows.map((row) => ({
								key: row.franchise.id,
								label: row.franchise.title,
								to: `/franchises/${row.franchise.id}`,
								tracks: [{ width: row.total / largestFranchise, parts: [{ fraction: share(row.watched, row.total), color: WATCHED_COLOR }] }],
								value: (
									<>
										<strong>{row.watched}</strong> / {row.total}
									</>
								),
								description: `${row.franchise.title}: ${row.watched} of ${row.total} watched`,
							}))}
						/>
					</div>
				</StatisticsCard>
			)}
		</TabStack>
	);
};
