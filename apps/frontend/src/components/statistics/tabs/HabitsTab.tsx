// components/statistics/tabs/HabitsTab.tsx
import { useMemo } from "react";
import type { Animu } from "@animulog/shared";
import { STATUS_COLORS } from "../../../types/status";
import { libraryLink, numberRange } from "../../../utils/libraryLinks";
import { computeHabitsStatistics } from "../../../utils/statistics/habitsStatistics";
import { formatHours, formatPercent, formatScore, LENGTH_BANDS, LONG_BAND_INDEX, share } from "../../../utils/statistics/common";
import { StatisticsCard } from "../StatisticsCard";
import { CardFooter, CardRow, Legend, LegendItem, Note, SpreadRows, Swatch, TabStack } from "../StatisticsCard.styles";
import { BarList } from "../BarList";
import { ColumnChart } from "../ColumnChart";
import { ExampleList } from "../ExampleList";
import { CalendarHeatmap } from "../CalendarHeatmap";

const DROPPED_COLOR = STATUS_COLORS.dropped;
const DROPPED_DIM_COLOR = "color-mix(in srgb, var(--color-status-dropped) 50%, var(--bg-4))";
const WATCHED_COLOR = STATUS_COLORS.watched;
const PAUSED_COLOR = STATUS_COLORS.on_hold;
const BY_EPISODES_SEEN = { key: "episodesWatched", direction: "desc" } as const;

interface HabitsTabProps {
	library: Animu;
}

export const HabitsTab = ({ library }: HabitsTabProps) => {
	const habits = useMemo(() => computeHabitsStatistics(library), [library]);
	const largestDropColumn = Math.max(1, ...habits.dropEpisodes.map((column) => column.count));
	const largestDropShare = Math.max(0.0001, ...habits.dropScores.flatMap((bucket) => [bucket.droppedShare, bucket.watchedShare]));
	const largestDropRate = Math.max(0.0001, ...habits.dropRates.map((row) => row.rate));
	const largestWatchTime = Math.max(1, ...habits.watchTime.map((row) => row.hours));
	const shortWatchShare = habits.watchTime.filter((row) => (LENGTH_BANDS[row.bandIndex].maxEpisodes ?? Infinity) <= 13).reduce((sum, row) => sum + row.share, 0);
	const longWatchRow = habits.watchTime[LONG_BAND_INDEX];
	const activity = habits.activity;
	const largestMonth = Math.max(1, ...(activity?.months.map((month) => month.count) ?? []));
	const largestActivityYear = Math.max(1, ...(activity?.years.map((year) => year.count) ?? []));
	const today = new Date();
	// Genres that share a drop rate (as shown, in whole percent), named together: "Horror and Thriller"
	const genresWithRate = (rate: number) => habits.dropRates.filter((row) => Math.round(row.rate * 100) === Math.round(rate * 100)).map((row) => row.label);
	const genresAtRate = (rate: number) => new Intl.ListFormat("en", { type: "conjunction" }).format(genresWithRate(rate));
	const isOrAre = (rate: number) => (genresWithRate(rate).length === 1 ? "is" : "are");

	return (
		<TabStack>
			{habits.dropped === 0 ? (
				<StatisticsCard title="When shows get dropped" caption="Nothing has been dropped yet." />
			) : (
				<CardRow>
					<StatisticsCard
						title="When shows get dropped"
						caption={
							habits.commonDropEpisode ? (
								<>
									<strong>
										{habits.commonDropEpisode.count} of your {habits.droppedWithProgress} drops with an episode recorded stopped at episode{" "}
										{habits.commonDropEpisode.episode}.
									</strong>{" "}
									{habits.droppedByThirdEpisode} stopped by episode 3.
								</>
							) : (
								"No dropped entry has its episode progress recorded."
							)
						}
					>
						<ColumnChart
							label="Dropped entries by the episode they stopped at"
							height={150}
							columns={habits.dropEpisodes.map((column) => ({
								key: String(column.episode),
								axisLabel: column.orLater ? `ep ${column.episode}+` : `ep ${column.episode}`,
								valueLabel: column.count > 0 ? String(column.count) : undefined,
								stacks: [
									[
										{
											fraction: column.count / largestDropColumn,
											color: column.episode === habits.commonDropEpisode?.episode ? DROPPED_COLOR : DROPPED_DIM_COLOR,
										},
									],
								],
								description: `Stopped at episode ${column.episode}${column.orLater ? " or later" : ""}: ${column.count}`,
								to: libraryLink({ statuses: ["dropped"], seenRange: numberRange(column.episode, column.orLater ? null : column.episode) }, BY_EPISODES_SEEN),
							}))}
						/>
						{habits.dropped > habits.droppedWithProgress && (
							<Note>
								{habits.dropped - habits.droppedWithProgress} dropped {habits.dropped - habits.droppedWithProgress === 1 ? "entry has" : "entries have"} no episode
								recorded.
							</Note>
						)}
						<CardFooter>
							<ExampleList heading="Furthest before dropping" examples={habits.furthestBeforeDropping} />
						</CardFooter>
					</StatisticsCard>

					<StatisticsCard
						title="AniList scores of what gets dropped"
						caption={
							<>
								<strong>
									{formatPercent(habits.dropScores[0].droppedShare)} of your drops score under 6.5, against {formatPercent(habits.dropScores[0].watchedShare)} of
									what you've watched.
								</strong>{" "}
								{habits.dropsAboveWatchedAverage} of the {habits.droppedScored} score above your watched average ({formatScore(habits.watchedAverageScore, 2)}).
							</>
						}
					>
						<ColumnChart
							label="AniList score spread of dropped and watched entries"
							height={150}
							columns={habits.dropScores.map((bucket) => ({
								key: bucket.label,
								axisLabel: bucket.label,
								stacks: [
									[{ fraction: bucket.droppedShare / largestDropShare, color: DROPPED_COLOR }],
									[{ fraction: bucket.watchedShare / largestDropShare, color: WATCHED_COLOR }],
								],
								description: `AniList ${bucket.label}: ${formatPercent(bucket.droppedShare)} of drops, ${formatPercent(bucket.watchedShare)} of watched`,
								to: libraryLink({ statuses: ["dropped"], communityScoreRange: numberRange(bucket.min, bucket.max === null ? null : bucket.max - 0.01) }),
							}))}
						/>
						<Legend>
							<LegendItem>
								<Swatch $color={DROPPED_COLOR} /> Dropped ({habits.droppedScored})
							</LegendItem>
							<LegendItem>
								<Swatch $color={WATCHED_COLOR} /> Watched ({habits.watchedScored})
							</LegendItem>
							<LegendItem>Each as a share of its own group</LegendItem>
						</Legend>
						<CardFooter>
							<ExampleList heading="Highest rated drops" examples={habits.highestRatedDrops} />
						</CardFooter>
					</StatisticsCard>
				</CardRow>
			)}

			<CardRow>
				<StatisticsCard
					title="Drop rate by genre"
					caption={
						habits.dropRates.length > 1
							? `Of everything you've watched or dropped. ${genresAtRate(habits.dropRates[0].rate)} ${isOrAre(habits.dropRates[0].rate)} dropped most (${formatPercent(habits.dropRates[0].rate)}), ${genresAtRate(habits.dropRates.at(-1)?.rate ?? 0)} least (${formatPercent(habits.dropRates.at(-1)?.rate ?? 0)}).`
							: "Of everything you've watched or dropped, for genres with at least 20 of those."
					}
				>
					<SpreadRows>
						<BarList
							labelWidth={120}
							valueWidth={90}
							rows={habits.dropRates.map((row) => ({
								key: row.label,
								label: row.label,
								to: libraryLink({ statuses: ["dropped"], genres: [row.label] }),
								tracks: [{ parts: [{ fraction: row.rate / largestDropRate, color: DROPPED_COLOR }] }],
								value: (
									<>
										<strong>{formatPercent(row.rate)}</strong> {row.dropped}/{row.decided}
									</>
								),
								description: `${row.label}: ${row.dropped} dropped of ${row.decided} watched or dropped`,
							}))}
						/>
					</SpreadRows>
					<Note>Genres with at least 20 watched or dropped entries.</Note>
				</StatisticsCard>

				<StatisticsCard
					title="How shows end, by length"
					caption={
						<>
							Everything you've started.{" "}
							<strong>
								{habits.shortDrops} of your {habits.dropped} drops are 13 episodes or fewer.
							</strong>
							{habits.longStarted > 0 && ` ${habits.longPausedOrGoing} of the ${habits.longStarted} over 100 episodes are on hold or still going.`}
						</>
					}
				>
					<SpreadRows>
						<BarList
							labelWidth={140}
							valueWidth={110}
							rows={habits.endings.map((row) => ({
								key: row.label,
								label: row.label,
								to: libraryLink({
									statuses: ["watched", "watching", "on_hold", "dropped"],
									episodeRange: numberRange(LENGTH_BANDS[row.bandIndex].minEpisodes, LENGTH_BANDS[row.bandIndex].maxEpisodes),
								}),
								tracks: [
									{
										parts: [
											{ fraction: share(row.watched, row.total), color: WATCHED_COLOR },
											{ fraction: share(row.paused, row.total), color: PAUSED_COLOR },
											{ fraction: share(row.dropped, row.total), color: DROPPED_COLOR },
										],
									},
								],
								value: (
									<>
										<strong>{formatPercent(share(row.watched, row.total))}</strong> of {row.total}
									</>
								),
								description: `${row.label}: ${row.watched} watched, ${row.paused} on hold or watching, ${row.dropped} dropped`,
							}))}
						/>
					</SpreadRows>
					<Legend>
						<LegendItem>
							<Swatch $color={WATCHED_COLOR} /> Watched
						</LegendItem>
						<LegendItem>
							<Swatch $color={PAUSED_COLOR} /> On hold or watching
						</LegendItem>
						<LegendItem>
							<Swatch $color={DROPPED_COLOR} /> Dropped
						</LegendItem>
					</Legend>
				</StatisticsCard>
			</CardRow>

			<StatisticsCard
				title="Where your watch time went"
				caption={
					<>
						Watched entries by length.{" "}
						<strong>
							Shows of 13 episodes or fewer are {formatPercent(shortWatchShare)} of your watched hours
							{longWatchRow.entries > 0 && `; the ${longWatchRow.entries} over 100 episodes are ${formatPercent(longWatchRow.share)}`}.
						</strong>
					</>
				}
			>
				<div>
					<BarList
						labelWidth={140}
						valueWidth={200}
						rows={habits.watchTime.map((row) => ({
							key: row.label,
							label: row.label,
							to: libraryLink({ statuses: ["watched"], episodeRange: numberRange(LENGTH_BANDS[row.bandIndex].minEpisodes, LENGTH_BANDS[row.bandIndex].maxEpisodes) }),
							tracks: [{ parts: [{ fraction: row.hours / largestWatchTime, color: WATCHED_COLOR }] }],
							value: (
								<>
									<strong>{formatHours(row.hours)}</strong> · {formatPercent(row.share)} · {row.entries} entries
								</>
							),
							description: `${row.label}: ${row.entries} entries, ${formatHours(row.hours)}, ${formatPercent(row.share)} of watched hours`,
						}))}
					/>
				</div>
				{habits.longestWatched.length > 0 && (
					<CardFooter>
						<ExampleList
							heading={`The ${longWatchRow.entries > habits.longestWatched.length ? "longest" : longWatchRow.entries} over 100 episodes`}
							examples={habits.longestWatched}
						/>
					</CardFooter>
				)}
			</StatisticsCard>

			{habits.mostRewatched.length > 0 && (
				<StatisticsCard title="Most rewatched" caption="Entries you've finished more than once">
					<ExampleList numbered examples={habits.mostRewatched} />
				</StatisticsCard>
			)}

			{activity && (
				<>
					<CardRow>
						<StatisticsCard title="Finished per month" caption={`The last 12 months. ${activity.finishedCount} finishes recorded in all.`}>
							<ColumnChart
								label="Finishes per month"
								height={150}
								columns={activity.months.map((month) => ({
									key: String(month.monthStart),
									axisLabel: month.label,
									valueLabel: month.count > 0 ? String(month.count) : undefined,
									stacks: [[{ fraction: month.count / largestMonth, color: WATCHED_COLOR }]],
									description: `${month.label}: ${month.count} finished`,
								}))}
							/>
						</StatisticsCard>
						<StatisticsCard
							title="By the year you watched it"
							caption={`Longest run of days in a row with something finished: ${activity.longestStreakDays} ${activity.longestStreakDays === 1 ? "day" : "days"}.`}
						>
							<SpreadRows>
								<BarList
									labelWidth={60}
									valueWidth={40}
									rows={activity.years.map((activityYear) => ({
										key: String(activityYear.year),
										label: String(activityYear.year),
										to: `/statistics?tab=years&mode=watched&year=${activityYear.year}`,
										tracks: [{ parts: [{ fraction: activityYear.count / largestActivityYear, color: WATCHED_COLOR }] }],
										value: <strong>{activityYear.count}</strong>,
										description: `${activityYear.year}: ${activityYear.count} finished`,
									}))}
								/>
							</SpreadRows>
						</StatisticsCard>
					</CardRow>
					<StatisticsCard title="The last year, day by day" caption="Each square is a day. Brighter means more finished that day.">
						<CalendarHeatmap
							days={activity.days}
							firstDay={new Date(today.getFullYear() - 1, today.getMonth(), today.getDate() + 1)}
							lastDay={today}
							label="Finishes per day over the last year"
						/>
					</StatisticsCard>
				</>
			)}
		</TabStack>
	);
};
