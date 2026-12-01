// components/statistics/tabs/YearsTab.tsx
import { useEffect, useMemo, useRef } from "react";
import styled from "styled-components";
import { useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Animu, Entry } from "@animulog/shared";
import { STATUS_COLORS } from "../../../types/status";
import { airedMonthsRange, airedYearsRange, libraryLink } from "../../../utils/libraryLinks";
import { type AiredYearSummary, airedYearSummaries, computeAiredYear, computeWatchedYear, yearsWithFinishes } from "../../../utils/statistics/yearStatistics";
import { formatHours, formatPercent, formatScore, share } from "../../../utils/statistics/common";
import { daysFromHours, NOT_DONE_STATUSES } from "../../../utils/statistics/overviewStatistics";
import { StatisticsCard } from "../StatisticsCard";
import {
	BigNumber,
	Card,
	CardFooter,
	CardLink,
	CardRow,
	Legend,
	LegendItem,
	MediumNumber,
	MiniStat,
	MiniStatGrid,
	Note,
	SpreadRows,
	Swatch,
	TabStack,
} from "../StatisticsCard.styles";
import { BarList } from "../BarList";
import { ColumnChart } from "../ColumnChart";
import { ExampleList } from "../ExampleList";
import { CalendarHeatmap } from "../CalendarHeatmap";

const MODE_PARAM = "mode";
const YEAR_PARAM = "year";
type YearMode = "aired" | "watched";
const WATCHED_COLOR = STATUS_COLORS.watched;
const PREVIOUS_YEAR_COLOR = "color-mix(in srgb, var(--color-status-watched) 30%, var(--bg-4))";

const ModeRow = styled.div`
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 12px 16px;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const SegmentedControl = styled.div`
	display: inline-flex;
	gap: 2px;
	padding: 3px;
	background: var(--bg-2);
	border: 1px solid var(--border);
	border-radius: var(--radius);
`;

const SegmentButton = styled.button<{ $selected: boolean }>`
	padding: 5px 14px;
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

const Strip = styled.div`
	display: flex;
	gap: 4px;
	overflow-x: auto;
	padding: 4px 2px 6px;
	background: var(--bg-2);
	border: 1px solid var(--border);
	border-radius: var(--radius-lg);
`;

const YearChip = styled.button<{ $selected: boolean }>`
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: flex-end;
	gap: 4px;
	flex: none;
	width: 42px;
	height: 76px;
	padding: 6px 0 4px;
	border: none;
	border-radius: var(--radius);
	background: ${({ $selected }) => ($selected ? "var(--bg-4)" : "none")};
	box-shadow: ${({ $selected }) => ($selected ? "inset 0 0 0 1px var(--color-brand)" : "none")};
	color: ${({ $selected }) => ($selected ? "var(--text)" : "var(--text-dim)")};
	font: inherit;
	font-size: var(--font-size-xs);
	font-weight: ${({ $selected }) => ($selected ? 600 : 400)};
	cursor: pointer;

	&:hover {
		background: var(--bg-3);
	}
`;

const ChipBar = styled.span<{ $height: number; $watchedShare: number }>`
	display: flex;
	flex-direction: column-reverse;
	width: 16px;
	height: ${({ $height }) => $height}px;
	border-radius: var(--radius-sm);
	overflow: hidden;
	background: var(--border-bright);

	&::before {
		content: "";
		height: ${({ $watchedShare }) => $watchedShare * 100}%;
		background: var(--color-status-watched);
	}
`;

const YearHeader = styled.div`
	display: flex;
	align-items: flex-end;
	flex-wrap: wrap;
	gap: 12px 28px;
`;

const YearTitle = styled.div`
	display: flex;
	flex-direction: column;
	font-size: var(--font-size-sm);
	font-weight: 600;
	color: var(--text-dim);
`;

const Summary = styled.p`
	flex: 1 1 320px;
	font-size: var(--font-size-md);
	color: var(--text);
	line-height: 1.5;
`;

const StepButtons = styled.div`
	display: flex;
	gap: 6px;
`;

const StepButton = styled.button`
	display: inline-flex;
	align-items: center;
	gap: 2px;
	padding: 5px 10px;
	border: 1px solid var(--border-bright);
	border-radius: var(--radius);
	background: none;
	color: var(--text);
	font: inherit;
	font-size: var(--font-size-sm);
	cursor: pointer;

	&:hover {
		background: var(--bg-4);
	}
`;

const TotalsGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr));
	gap: 16px;
`;

const Total = styled.div`
	display: flex;
	flex-direction: column;
	gap: 4px;
	padding: 16px 18px;
	background: var(--bg-2);
	border: 1px solid var(--border);
	border-radius: var(--radius-lg);
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

const TotalLabel = styled.span`
	font-size: var(--font-size-sm);
	font-weight: 600;
`;

const ModuleGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
	gap: 12px;
`;

const ORDINAL_SUFFIXES = ["th", "st", "nd", "rd"];
const ordinal = (position: number): string => {
	const lastTwoDigits = position % 100;
	return `${position}${lastTwoDigits >= 11 && lastTwoDigits <= 13 ? "th" : (ORDINAL_SUFFIXES[position % 10] ?? "th")}`;
};

/** The years to pick from, newest first, as small bars: height for entries, green for watched. */
const YearStrip = ({ years, selectedYear, onPick }: { years: { year: number; total: number; watched: number }[]; selectedYear: number; onPick: (year: number) => void }) => {
	const largestTotal = Math.max(1, ...years.map((year) => year.total));
	const stripRef = useRef<HTMLDivElement>(null);
	// Keeps the chosen year in view when it's picked with the ‹ › buttons
	useEffect(() => {
		stripRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}, [selectedYear]);
	return (
		<Strip ref={stripRef} role="group" aria-label="Pick a year">
			{years.map((year) => (
				<YearChip
					key={year.year}
					type="button"
					$selected={year.year === selectedYear}
					aria-pressed={year.year === selectedYear}
					title={`${year.year}: ${year.watched} of ${year.total} watched`}
					aria-label={`${year.year}: ${year.watched} of ${year.total} watched`}
					onClick={() => onPick(year.year)}
				>
					<ChipBar $height={Math.max(3, (year.total / largestTotal) * 44)} $watchedShare={share(year.watched, year.total)} />
					{year.year}
				</YearChip>
			))}
		</Strip>
	);
};

const YearSteps = ({ years, selectedYear, onPick }: { years: number[]; selectedYear: number; onPick: (year: number) => void }) => {
	const selectedIndex = years.indexOf(selectedYear);
	const olderYear = years[selectedIndex + 1];
	const newerYear = selectedIndex > 0 ? years[selectedIndex - 1] : undefined;
	return (
		<StepButtons>
			{olderYear !== undefined && (
				<StepButton type="button" onClick={() => onPick(olderYear)} aria-label={`Previous year, ${olderYear}`}>
					<ChevronLeft size={14} /> {olderYear}
				</StepButton>
			)}
			{newerYear !== undefined && (
				<StepButton type="button" onClick={() => onPick(newerYear)} aria-label={`Next year, ${newerYear}`}>
					{newerYear} <ChevronRight size={14} />
				</StepButton>
			)}
		</StepButtons>
	);
};

const AiredYearView = ({ entries, summaries, selectedYear, onPick }: { entries: Entry[]; summaries: AiredYearSummary[]; selectedYear: number; onPick: (year: number) => void }) => {
	const detail = useMemo(() => computeAiredYear(entries, selectedYear), [entries, selectedYear]);
	if (!detail) return null;

	const watchedShare = share(detail.watched, detail.total);
	const comparison =
		Math.round(watchedShare * 100) === Math.round(detail.libraryWatchedShare * 100) ? "the same as" : watchedShare > detail.libraryWatchedShare ? "above" : "below";
	const largestSeason = Math.max(1, ...detail.seasons.map((season) => season.total));
	const busiestSeason = detail.seasons.reduce((busiest, season) => (season.total > busiest.total ? season : busiest), detail.seasons[0]);
	const yearRange = airedYearsRange(detail.year);
	const left = detail.left;
	const rankingRows = (rows: typeof detail.topGenres, linkFor: (label: string) => string) => {
		const largestTotal = Math.max(1, ...rows.map((row) => row.total));
		return rows.map((row) => ({
			key: row.label,
			label: row.label,
			to: linkFor(row.label),
			tracks: [{ width: row.total / largestTotal, parts: [{ fraction: share(row.watched, row.total), color: WATCHED_COLOR }] }],
			value: (
				<>
					<strong>{row.watched}</strong> / {row.total}
				</>
			),
			description: `${row.label}: ${row.watched} of ${row.total} watched`,
		}));
	};

	return (
		<>
			<YearStrip years={summaries} selectedYear={selectedYear} onPick={onPick} />

			<Card aria-label={`Aired in ${detail.year}`}>
				<YearHeader>
					<YearTitle>
						Aired in
						<BigNumber>{detail.year}</BigNumber>
					</YearTitle>
					<Summary>
						{detail.total} {detail.total === 1 ? "entry" : "entries"} in your library first aired in {detail.year}. You've watched {detail.watched} (
						{formatPercent(watchedShare)}), {comparison} your library average of {formatPercent(detail.libraryWatchedShare)}.
						{detail.sizeRank === 1 ? " It's your biggest year." : detail.sizeRank <= 10 ? ` It's your ${ordinal(detail.sizeRank)} biggest year.` : ""}
					</Summary>
					<YearSteps years={summaries.map((summary) => summary.year)} selectedYear={selectedYear} onPick={onPick} />
				</YearHeader>
			</Card>

			<TotalsGrid aria-label="Totals for the year">
				<Total>
					<TotalLabel>Entries</TotalLabel>
					<MediumNumber>{detail.total}</MediumNumber>
					{detail.typeCounts.map((typeCount) => `${typeCount.count} ${typeCount.label}`).join(" · ")}
				</Total>
				<Total>
					<TotalLabel>Watched</TotalLabel>
					<MediumNumber $color={WATCHED_COLOR}>{detail.watched}</MediumNumber>
					{formatPercent(watchedShare)} of the year
				</Total>
				<Total>
					<TotalLabel>In your backlog</TotalLabel>
					<MediumNumber $color={STATUS_COLORS.backlog}>{detail.inBacklog}</MediumNumber>
					with the Backlog status
				</Total>
				<Total>
					<TotalLabel>Hours watched</TotalLabel>
					<MediumNumber>{formatHours(detail.hoursWatched)}</MediumNumber>
					of anime from {detail.year}
				</Total>
			</TotalsGrid>

			<StatisticsCard
				title="By season"
				caption={detail.total < 5 ? "Only a few entries from this year" : `Most of them aired in ${busiestSeason.name} (${busiestSeason.total})`}
			>
				<div>
					<BarList
						labelWidth={150}
						valueWidth={130}
						rows={detail.seasons.map((season) => ({
							key: season.name,
							label: `${season.name} · ${season.months}`,
							to: libraryLink({ airedRange: airedMonthsRange(detail.year, season.firstMonthIndex, season.lastMonthIndex) }),
							tracks: [{ width: season.total / largestSeason, parts: [{ fraction: share(season.watched, season.total), color: WATCHED_COLOR }] }],
							value: (
								<>
									<strong>{season.watched}</strong> of {season.total} watched
								</>
							),
							description: `${season.name} ${detail.year}: ${season.watched} of ${season.total} watched`,
						}))}
					/>
				</div>
			</StatisticsCard>

			{(detail.topGenres.length > 0 || detail.topStudios.length > 0) && (
				<CardRow>
					<StatisticsCard title="Genres that year" caption={`The ${detail.topGenres.length} most common, with how many you've watched`}>
						<SpreadRows>
							<BarList labelWidth={130} valueWidth={60} rows={rankingRows(detail.topGenres, (genre) => libraryLink({ airedRange: yearRange, genres: [genre] }))} />
						</SpreadRows>
					</StatisticsCard>
					<StatisticsCard title="Studios that year" caption={`The ${detail.topStudios.length} most common, with how many you've watched`}>
						<SpreadRows>
							<BarList
								labelWidth={150}
								valueWidth={60}
								rows={rankingRows(detail.topStudios, (studio) => libraryLink({ airedRange: yearRange, studios: [studio] }))}
							/>
						</SpreadRows>
					</StatisticsCard>
				</CardRow>
			)}

			<StatisticsCard
				title={`What's left from ${detail.year}`}
				caption={
					left.count === 0
						? `Nothing left: you've watched or dropped everything from ${detail.year} in your library.`
						: left.watchedAverageScore === null
							? `Nothing from ${detail.year} watched yet.`
							: left.averageScore === null
								? "None of what's left has an AniList score."
								: `What's left averages ${formatScore(left.averageScore, 2)} on AniList, against ${formatScore(left.watchedAverageScore, 2)} for what you've watched from this year.`
				}
				action={
					left.count > 0 && (
						<CardLink to={libraryLink({ airedRange: yearRange, statuses: [...NOT_DONE_STATUSES] }, { key: "communityRating", direction: "desc" })}>
							Open them in the Library
						</CardLink>
					)
				}
			>
				{left.count > 0 && (
					<>
						<MiniStatGrid>
							<MiniStat>
								<MediumNumber>{left.count}</MediumNumber>
								not watched yet
							</MiniStat>
							<MiniStat>
								<MediumNumber>{left.episodes.toLocaleString()}</MediumNumber>
								episodes not seen yet
							</MiniStat>
							<MiniStat>
								<MediumNumber>{formatHours(left.hours)}</MediumNumber>
								about {Math.max(1, Math.round(daysFromHours(left.hours)))} {Math.round(daysFromHours(left.hours)) <= 1 ? "day" : "days"} of viewing
							</MiniStat>
							<MiniStat>
								<MediumNumber>{left.shortCount}</MediumNumber>
								are 13 episodes or fewer
							</MiniStat>
						</MiniStatGrid>
						<CardFooter>
							<ExampleList
								heading={left.bestRated.length < left.count ? `The ${left.bestRated.length} best rated still to watch` : "Still to watch, best rated first"}
								examples={left.bestRated}
								numbered
							/>
						</CardFooter>
					</>
				)}
			</StatisticsCard>
		</>
	);
};

const WATCHED_YEAR_MODULES = [
	{ title: "Totals", detail: "Finished, started, dropped and rewatched, with episodes and hours" },
	{ title: "Finished per month", detail: "Side by side with the year before" },
	{ title: "From start to finish", detail: "How many days things took, from the start and finish dates" },
	{ title: "Every day of the year", detail: "A calendar of the days you finished something" },
	{ title: "Day of the week", detail: "Which days you finish things on" },
	{ title: "New that year, or from earlier", detail: "How much first aired that year and how much came from earlier" },
	{ title: "Genres you finished", detail: "And how they differ from your all-time mix" },
	{ title: "Your scores that year", detail: "Once you score entries" },
];

const WatchedYearView = ({ entries, years, selectedYear, onPick }: { entries: Entry[]; years: number[]; selectedYear: number; onPick: (year: number) => void }) => {
	const detail = useMemo(() => computeWatchedYear(entries, selectedYear), [entries, selectedYear]);
	// For the strip: every bar is all green, since everything in it was finished that year
	const yearSummaries = useMemo(
		() =>
			years.map((year) => {
				const finished = computeWatchedYear(entries, year).finished;
				return { year, total: finished, watched: finished };
			}),
		[entries, years],
	);
	const busiestMonth = detail.months.reduce((busiest, month) => (month.count > busiest.count ? month : busiest), detail.months[0]);
	const largestMonth = Math.max(1, ...detail.months.flatMap((month) => [month.count, month.countYearBefore]));
	const largestBucket = Math.max(1, ...detail.startToFinish.map((bucket) => bucket.count));
	const largestWeekday = Math.max(1, ...detail.weekdays.map((weekday) => weekday.count));
	const largestGenre = Math.max(0.0001, ...detail.genres.flatMap((genre) => [genre.yearShare, genre.allTimeShare]));
	const difference = detail.finished - detail.finishedYearBefore;
	const finishedRange = { from: Date.UTC(selectedYear, 0, 1), to: Date.UTC(selectedYear, 11, 31) };

	return (
		<>
			<YearStrip years={yearSummaries} selectedYear={selectedYear} onPick={onPick} />

			<Card aria-label={`Watched in ${detail.year}`}>
				<YearHeader>
					<YearTitle>
						Watched in
						<BigNumber>{detail.year}</BigNumber>
					</YearTitle>
					<Summary>
						You finished {detail.finished} {detail.finished === 1 ? "entry" : "entries"} in {detail.year}
						{detail.finishedYearBefore > 0 &&
							(difference === 0 ? ", the same as the year before" : `, ${Math.abs(difference)} ${difference > 0 ? "more" : "fewer"} than in ${detail.year - 1}`)}
						.{detail.newThatYear > 0 && ` ${detail.newThatYear} of them first aired that year; ${detail.fromEarlier} were from earlier.`}
						{busiestMonth.count > 0 &&
							` ${new Date(detail.year, detail.months.indexOf(busiestMonth), 1).toLocaleDateString(undefined, { month: "long" })} was your busiest month.`}
					</Summary>
					<YearSteps years={years} selectedYear={selectedYear} onPick={onPick} />
				</YearHeader>
			</Card>

			<TotalsGrid aria-label="Totals for the year">
				<Total>
					<TotalLabel>Finished</TotalLabel>
					<MediumNumber $color={WATCHED_COLOR}>{detail.finished}</MediumNumber>
					{detail.finishedYearBefore > 0 ? `${detail.finishedYearBefore} the year before` : "entries"}
				</Total>
				<Total>
					<TotalLabel>Started</TotalLabel>
					<MediumNumber $color={STATUS_COLORS.watching}>{detail.started}</MediumNumber>
					entries
				</Total>
				<Total>
					<TotalLabel>Episodes</TotalLabel>
					<MediumNumber>{detail.episodes.toLocaleString()}</MediumNumber>
					of what you finished
				</Total>
				<Total>
					<TotalLabel>Hours</TotalLabel>
					<MediumNumber>{formatHours(detail.hours)}</MediumNumber>
					about {Math.round(daysFromHours(detail.hours))} days
				</Total>
				<Total>
					<TotalLabel>Rewatched</TotalLabel>
					<MediumNumber $color={STATUS_COLORS.on_hold}>{detail.rewatched}</MediumNumber>
					finished again
				</Total>
				<Total>
					<TotalLabel>Dropped</TotalLabel>
					<MediumNumber $color={STATUS_COLORS.dropped}>{detail.dropped}</MediumNumber>
					entries
				</Total>
				{detail.averageScore !== null && (
					<Total>
						<TotalLabel>Your average score</TotalLabel>
						<MediumNumber $color="var(--color-accent)">{formatScore(detail.averageScore, 2)}</MediumNumber>
						for what you finished
					</Total>
				)}
			</TotalsGrid>

			<CardRow>
				<StatisticsCard title="Finished per month" caption={`Faint bars are ${detail.year - 1}, for comparison`}>
					<ColumnChart
						label={`Finishes per month in ${detail.year} and ${detail.year - 1}`}
						height={150}
						columns={detail.months.map((month, monthIndex) => ({
							key: month.label,
							axisLabel: month.label,
							stacks: [
								[{ fraction: month.countYearBefore / largestMonth, color: PREVIOUS_YEAR_COLOR }],
								[{ fraction: month.count / largestMonth, color: WATCHED_COLOR }],
							],
							description: `${month.label} ${detail.year}: ${month.count} finished (${month.countYearBefore} the year before)`,
							to: libraryLink({ finishedRange: { from: Date.UTC(detail.year, monthIndex, 1), to: Date.UTC(detail.year, monthIndex + 1, 0) } }),
						}))}
					/>
				</StatisticsCard>
				<StatisticsCard title="From start to finish" caption="Days between starting and finishing">
					<SpreadRows>
						<BarList
							labelWidth={110}
							valueWidth={40}
							rows={detail.startToFinish.map((bucket) => ({
								key: bucket.label,
								label: bucket.label,
								tracks: [{ parts: [{ fraction: bucket.count / largestBucket, color: STATUS_COLORS.watching }] }],
								value: <strong>{bucket.count}</strong>,
								description: `${bucket.label}: ${bucket.count}`,
							}))}
						/>
					</SpreadRows>
					<Note>Counts entries with a start date before their finish.</Note>
				</StatisticsCard>
			</CardRow>

			<StatisticsCard title={`Every day of ${detail.year}`} caption="Each square is a day. Brighter means more finished that day.">
				<CalendarHeatmap days={detail.days} firstDay={new Date(detail.year, 0, 1)} lastDay={new Date(detail.year, 11, 31)} label={`Finishes per day in ${detail.year}`} />
			</StatisticsCard>

			<CardRow>
				<StatisticsCard title="Day of the week" caption="Which days you finish things on">
					<ColumnChart
						label="Finishes by day of the week"
						height={140}
						columns={detail.weekdays.map((weekday) => ({
							key: weekday.label,
							axisLabel: weekday.label,
							valueLabel: weekday.count > 0 ? String(weekday.count) : undefined,
							stacks: [[{ fraction: weekday.count / largestWeekday, color: WATCHED_COLOR }]],
							description: `${weekday.label}: ${weekday.count} finished`,
						}))}
					/>
				</StatisticsCard>
				<StatisticsCard title="New that year, or from earlier" caption="By the year each finished entry first aired">
					<MiniStatGrid>
						<MiniStat>
							<MediumNumber $color={WATCHED_COLOR}>{detail.newThatYear}</MediumNumber>
							first aired in {detail.year}
						</MiniStat>
						<MiniStat>
							<MediumNumber>{detail.fromEarlier}</MediumNumber>
							first aired earlier
						</MiniStat>
					</MiniStatGrid>
					{(detail.firstFinished || detail.lastFinished) && (
						<CardFooter>
							<ExampleList
								heading="First and last of the year"
								examples={[detail.firstFinished, detail.lastFinished].filter(
									(example, exampleIndex, examples): example is NonNullable<typeof example> =>
										example !== null && examples.findIndex((other) => other?.entryId === example.entryId) === exampleIndex,
								)}
							/>
						</CardFooter>
					)}
				</StatisticsCard>
			</CardRow>

			{detail.genres.length > 0 && (
				<StatisticsCard
					title="Genres you finished"
					caption="Share of the year's finishes, next to the genre's share of everything you've watched"
					action={
						<Legend>
							<LegendItem>
								<Swatch $color={WATCHED_COLOR} /> {detail.year}
							</LegendItem>
							<LegendItem>
								<Swatch $color={PREVIOUS_YEAR_COLOR} /> All time
							</LegendItem>
						</Legend>
					}
				>
					<div>
						<BarList
							labelWidth={130}
							valueWidth={150}
							rows={detail.genres.map((genre) => {
								const change = Math.round((genre.yearShare - genre.allTimeShare) * 100);
								return {
									key: genre.label,
									label: genre.label,
									to: libraryLink({ finishedRange, genres: [genre.label] }),
									tracks: [
										{ parts: [{ fraction: genre.yearShare / largestGenre, color: WATCHED_COLOR }] },
										{ parts: [{ fraction: genre.allTimeShare / largestGenre, color: PREVIOUS_YEAR_COLOR }] },
									],
									value: (
										<>
											<strong>{genre.count}</strong> · {change === 0 ? "as usual" : `${change > 0 ? "+" : "−"}${Math.abs(change)}% vs. usual`}
										</>
									),
									description: `${genre.label}: ${formatPercent(genre.yearShare)} of ${detail.year}, ${formatPercent(genre.allTimeShare)} of all time`,
								};
							})}
						/>
					</div>
				</StatisticsCard>
			)}
		</>
	);
};

interface YearsTabProps {
	library: Animu;
}

export const YearsTab = ({ library }: YearsTabProps) => {
	const entries = useMemo(() => Object.values(library.entries), [library]);
	const airedSummaries = useMemo(() => airedYearSummaries(entries), [entries]);
	const finishYears = useMemo(() => yearsWithFinishes(entries), [entries]);
	const watchedCount = useMemo(() => entries.filter((entry) => entry.status === "watched").length, [entries]);
	const [searchParams, setSearchParams] = useSearchParams();

	const mode: YearMode = searchParams.get(MODE_PARAM) === "watched" ? "watched" : "aired";
	const requestedYear = Number(searchParams.get(YEAR_PARAM));
	const availableYears = mode === "aired" ? airedSummaries.map((summary) => summary.year) : finishYears;
	// The biggest year by default for Aired in, the latest for Watched in
	const defaultYear = mode === "aired" ? [...airedSummaries].sort((larger, smaller) => smaller.total - larger.total || smaller.year - larger.year)[0]?.year : finishYears[0];
	const selectedYear = availableYears.includes(requestedYear) ? requestedYear : defaultYear;

	const updateParams = (changes: Record<string, string | null>) =>
		setSearchParams(
			(currentParams) => {
				const nextParams = new URLSearchParams(currentParams);
				for (const [paramName, value] of Object.entries(changes)) {
					if (value === null) nextParams.delete(paramName);
					else nextParams.set(paramName, value);
				}
				return nextParams;
			},
			{ replace: true },
		);
	const pickYear = (year: number) => updateParams({ [YEAR_PARAM]: String(year) });

	return (
		<TabStack>
			<ModeRow>
				<SegmentedControl role="group" aria-label="Group years by">
					{(["aired", "watched"] as const).map((optionMode) => (
						<SegmentButton
							key={optionMode}
							type="button"
							$selected={mode === optionMode}
							aria-pressed={mode === optionMode}
							onClick={() => updateParams({ [MODE_PARAM]: optionMode, [YEAR_PARAM]: null })}
						>
							{optionMode === "aired" ? "Aired in" : "Watched in"}
						</SegmentButton>
					))}
				</SegmentedControl>
				<span>
					{mode === "aired"
						? "Your library by the year each anime first aired, from the AniList data saved on each entry."
						: "What you finished each year, from the date saved when you mark something Watched."}
				</span>
			</ModeRow>

			{mode === "aired" &&
				(selectedYear === undefined ? (
					<StatisticsCard title="No air dates yet" caption="Air dates come with AniList data. Fetch sources from the Source Manager to fill them in." />
				) : (
					<AiredYearView entries={entries} summaries={airedSummaries} selectedYear={selectedYear} onPick={pickYear} />
				))}

			{mode === "watched" &&
				(selectedYear === undefined ? (
					<StatisticsCard
						dashed
						title="No finish dates yet"
						caption={
							watchedCount > 0
								? `None of your ${watchedCount.toLocaleString()} watched entries has a finish date, because they were added already watched. From now on, every time you mark something Watched its date is saved, and each year you watch in gets a page here.`
								: "Every time you mark something Watched its date is saved, and each year you watch in gets a page here."
						}
					>
						<ModuleGrid>
							{WATCHED_YEAR_MODULES.map((yearModule) => (
								<MiniStat key={yearModule.title}>
									<strong style={{ color: "var(--text)" }}>{yearModule.title}</strong>
									{yearModule.detail}
								</MiniStat>
							))}
						</ModuleGrid>
						<Note>Per-episode watch dates aren't stored, so the year is counted in finished entries, not episodes per day.</Note>
					</StatisticsCard>
				) : (
					<WatchedYearView entries={entries} years={finishYears} selectedYear={selectedYear} onPick={pickYear} />
				))}
		</TabStack>
	);
};
