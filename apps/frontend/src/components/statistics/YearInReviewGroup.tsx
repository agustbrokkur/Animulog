// components/statistics/YearInReviewGroup.tsx
import styled from "styled-components";
import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { CheckCircle2, Clock, ListVideo } from "lucide-react";
import type { Entry } from "@animulog/shared";
import { computeYearInReview, type YearInReviewEntry, yearsWithFinishes } from "../../utils/yearInReview";
import { SelectMenu } from "../layout/entry/SelectMenu";
import { ChartCard } from "./ChartCard";
import { RankedBarList } from "./RankedBarList";
import { StatCard } from "./StatCard";
import { StatEntryList } from "./StatEntryList";
import { Group, GroupHeading } from "./StatisticsGroup.styles";

const HeadingRow = styled.div`
	display: flex;
	align-items: center;
	gap: 12px;
`;

const TotalsGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
	gap: 14px;
`;

// Two columns, or one when that would make them narrower than 320px, so the four cards pair up instead of leaving one alone on a row
const CardGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(max(320px, calc((100% - 14px) / 2)), 1fr));
	gap: 14px;
`;

const NoFinishes = styled.p`
	font-size: 13px;
	color: var(--text-dimmer);
`;

const YEAR_PARAM = "year";

const FINISH_DATE_FORMAT = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

/**
 * The year shown: the `year` URL parameter when something was finished that year, otherwise this year
 * when something was finished in it, otherwise the latest year anything was finished.
 */
const useSelectedYear = (finishYears: number[]) => {
	const [searchParams, setSearchParams] = useSearchParams();
	const thisYear = new Date().getFullYear();
	const defaultYear = finishYears.includes(thisYear) ? thisYear : finishYears[0];
	const requestedYear = Number(searchParams.get(YEAR_PARAM));
	const selectedYear = finishYears.includes(requestedYear) ? requestedYear : defaultYear;

	// Like the list pages (I3): `replace` so Back leaves the page, and the default isn't written to the URL
	const selectYear = (year: number) =>
		setSearchParams(
			(currentParams) => {
				const nextParams = new URLSearchParams(currentParams);
				if (year === defaultYear) nextParams.delete(YEAR_PARAM);
				else nextParams.set(YEAR_PARAM, String(year));
				return nextParams;
			},
			{ replace: true },
		);

	return { selectedYear, selectYear };
};

const finishDateItem = (label: string, listedEntry: YearInReviewEntry) => ({
	entryId: listedEntry.entryId,
	title: listedEntry.title,
	label,
	value: FINISH_DATE_FORMAT.format(listedEntry.finishedAt),
});

interface YearInReviewGroupProps {
	entries: Record<string, Entry>;
}

export const YearInReviewGroup = ({ entries }: YearInReviewGroupProps) => {
	const entryList = useMemo(() => Object.values(entries), [entries]);
	const finishYears = useMemo(() => yearsWithFinishes(entryList), [entryList]);
	const { selectedYear, selectYear } = useSelectedYear(finishYears);
	const review = useMemo(() => (selectedYear === undefined ? null : computeYearInReview(entryList, selectedYear)), [entryList, selectedYear]);

	if (!review) {
		return (
			<Group>
				<GroupHeading>Year in Review</GroupHeading>
				<NoFinishes>Nothing has a finish date yet. An entry's finish date is recorded when its status changes to Watched.</NoFinishes>
			</Group>
		);
	}

	const firstAndLastFinished = [
		review.firstFinished && finishDateItem("First", review.firstFinished),
		// One entry finished in the year is both first and last
		review.lastFinished && review.lastFinished.entryId !== review.firstFinished?.entryId && finishDateItem("Last", review.lastFinished),
	].filter((item) => !!item);

	return (
		<Group>
			<HeadingRow>
				<GroupHeading>Year in Review</GroupHeading>
				<SelectMenu
					options={finishYears.map((year) => ({ id: String(year), label: String(year) }))}
					selectedId={String(review.year)}
					onSelect={(yearId) => selectYear(Number(yearId))}
				/>
			</HeadingRow>

			<TotalsGrid>
				<StatCard icon={CheckCircle2} label="Entries finished" value={review.finishedCount.toLocaleString()} color="var(--color-accent)" />
				<StatCard icon={ListVideo} label="Episodes" value={review.episodesWatched.toLocaleString()} color="var(--color-green)" />
				<StatCard
					icon={Clock}
					label="Hours"
					value={Math.round(review.hoursWatched).toLocaleString()}
					color="var(--color-blue)"
					hint={review.entriesWithoutDuration > 0 ? `${review.entriesWithoutDuration.toLocaleString()} ${review.entriesWithoutDuration === 1 ? "entry has" : "entries have"} no episode length yet` : undefined}
				/>
			</TotalsGrid>

			<CardGrid>
				<ChartCard title="Highest Rated">
					<StatEntryList items={review.highestRated.map((rated) => ({ entryId: rated.entryId, title: rated.title, value: String(rated.score) }))} emptyLabel="Nothing finished this year has a score." />
				</ChartCard>

				<ChartCard title="First and Last Finished">
					<StatEntryList items={firstAndLastFinished} emptyLabel="Nothing finished this year." />
				</ChartCard>

				<ChartCard title="Top Genres">
					<RankedBarList items={review.topGenres} color="var(--color-purple)" emptyLabel="No genre data for this year." />
				</ChartCard>

				<ChartCard title="Top Studios">
					<RankedBarList items={review.topStudios} color="var(--color-blue)" emptyLabel="No studio data for this year." />
				</ChartCard>
			</CardGrid>
		</Group>
	);
};
