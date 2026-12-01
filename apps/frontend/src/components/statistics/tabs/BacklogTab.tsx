// components/statistics/tabs/BacklogTab.tsx
import { useMemo } from "react";
import styled from "styled-components";
import { Link } from "react-router";
import type { Animu } from "@animulog/shared";
import { STATUS_COLORS } from "../../../types/status";
import { libraryLink, numberRange } from "../../../utils/libraryLinks";
import { computeBacklogStatistics, SCORE_COLUMNS } from "../../../utils/statistics/backlogStatistics";
import { daysFromHours } from "../../../utils/statistics/overviewStatistics";
import { formatHours, formatPercent, LENGTH_BANDS, LONG_BAND_INDEX } from "../../../utils/statistics/common";
import { StatisticsCard } from "../StatisticsCard";
import { BigNumber, CardFooter, CardLink, CardRow, Legend, LegendItem, MediumNumber, Note, SpreadRows, Swatch, TabStack } from "../StatisticsCard.styles";
import { BarList } from "../BarList";
import { ExampleList } from "../ExampleList";

const BACKLOG_COLOR = STATUS_COLORS.backlog;
const HOURS_COLOR = "color-mix(in srgb, var(--color-status-backlog) 55%, var(--bg-4))";

const TotalsRow = styled.div`
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 24px 48px;
`;

const TotalsLabel = styled.span`
	display: block;
	margin-bottom: 4px;
	font-size: var(--font-size-sm);
	font-weight: 600;
	color: var(--text-dim);
`;

const SmallTotals = styled.div`
	display: grid;
	grid-template-columns: repeat(3, auto);
	gap: 2px 36px;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const Grid = styled.div`
	display: grid;
	grid-template-columns: 120px repeat(${SCORE_COLUMNS.length}, minmax(0, 1fr));
	gap: 4px;
	align-content: center;
	flex: 1;
	font-size: var(--font-size-sm);
`;

const ColumnHeader = styled.span`
	font-size: var(--font-size-xs);
	color: var(--text-dim);
	text-align: center;
`;

const RowHeader = styled.span`
	align-self: center;
	white-space: nowrap;
`;

const Cell = styled(Link)<{ $intensity: number }>`
	display: flex;
	align-items: center;
	justify-content: center;
	height: 34px;
	border-radius: var(--radius-sm);
	font-weight: 600;
	text-decoration: none;
	color: ${({ $intensity }) => ($intensity > 0.45 ? "var(--bg)" : "var(--text)")};
	background: ${({ $intensity }) => ($intensity === 0 ? "var(--bg-3)" : `color-mix(in srgb, var(--color-status-backlog) ${Math.round(12 + $intensity * 78)}%, var(--bg-3))`)};

	&:hover {
		filter: brightness(1.3);
	}
`;

interface BacklogTabProps {
	library: Animu;
}

export const BacklogTab = ({ library }: BacklogTabProps) => {
	const backlog = useMemo(() => computeBacklogStatistics(library), [library]);
	const { totals } = backlog;
	const largestShare = Math.max(0.0001, ...backlog.byLength.flatMap((row) => [row.entryShare, row.hourShare]));
	const largestCell = Math.max(1, ...backlog.lengthScoreGrid.flat());
	const largestSection = Math.max(1, ...backlog.sections.map((sectionCount) => sectionCount.count));
	const longRow = backlog.byLength[LONG_BAND_INDEX];
	const bandRange = (bandIndex: number) => numberRange(LENGTH_BANDS[bandIndex].minEpisodes, LENGTH_BANDS[bandIndex].maxEpisodes);

	if (totals.entries === 0) {
		return (
			<TabStack>
				<StatisticsCard title="Your backlog" caption="Nothing has the Backlog status yet." />
			</TabStack>
		);
	}

	return (
		<TabStack>
			<StatisticsCard title="Your backlog" caption="Every entry with the Backlog status, measured in time">
				<TotalsRow>
					<div>
						<TotalsLabel>Hours of viewing</TotalsLabel>
						<BigNumber $color={BACKLOG_COLOR}>{formatHours(totals.hours)}</BigNumber>
					</div>
					<SmallTotals>
						<MediumNumber>{totals.entries.toLocaleString()}</MediumNumber>
						<MediumNumber>{totals.episodes.toLocaleString()}</MediumNumber>
						<MediumNumber>{Math.round(daysFromHours(totals.hours)).toLocaleString()} days</MediumNumber>
						<span>entries</span>
						<span>episodes</span>
						<span>of viewing</span>
					</SmallTotals>
				</TotalsRow>
				{totals.entriesWithoutLength > 0 && <Note>{totals.entriesWithoutLength} backlog entries have no episode count yet, so the time leaves them out.</Note>}
			</StatisticsCard>

			<StatisticsCard
				title="Entries and hours, by length"
				caption={
					longRow.entries > 0 ? (
						<>
							The {longRow.entries} {longRow.entries === 1 ? "show" : "shows"} over 100 episodes {longRow.entries === 1 ? "is" : "are"}{" "}
							<strong>
								{formatPercent(longRow.entryShare)} of your backlog entries but {formatPercent(longRow.hourShare)} of its hours
							</strong>
						</>
					) : (
						"Share of your backlog's entries and of its hours, by number of episodes"
					)
				}
				action={
					<Legend>
						<LegendItem>
							<Swatch $color={BACKLOG_COLOR} /> Share of entries
						</LegendItem>
						<LegendItem>
							<Swatch $color={HOURS_COLOR} /> Share of hours
						</LegendItem>
					</Legend>
				}
			>
				<div>
					<BarList
						labelWidth={140}
						valueWidth={170}
						rows={backlog.byLength.map((row) => ({
							key: row.label,
							label: row.label,
							to: libraryLink({ statuses: ["backlog"], episodeRange: bandRange(row.bandIndex) }),
							tracks: [
								{ parts: [{ fraction: row.entryShare / largestShare, color: BACKLOG_COLOR }] },
								{ parts: [{ fraction: row.hourShare / largestShare, color: HOURS_COLOR }] },
							],
							value: (
								<>
									<strong>{row.entries}</strong> entries · <strong>{formatHours(row.hours)}</strong>
								</>
							),
							description: `${row.label}: ${row.entries} entries (${formatPercent(row.entryShare)}), ${formatHours(row.hours)} (${formatPercent(row.hourShare)} of the hours)`,
						}))}
					/>
				</div>
				{backlog.longest.length > 0 && (
					<CardFooter>
						<ExampleList
							heading={backlog.longestCount <= backlog.longest.length ? `The ${backlog.longestCount} over 100 episodes` : "Longest over 100 episodes"}
							examples={backlog.longest}
						/>
					</CardFooter>
				)}
			</StatisticsCard>

			<CardRow>
				<StatisticsCard
					title="Length and AniList score"
					caption={
						<>
							<strong>{backlog.shortAndHighlyRated.count} entries</strong> are 13 episodes or fewer and score 8 or higher. Click a square to open those entries.
						</>
					}
					action={
						backlog.shortAndHighlyRated.count > 0 && (
							<CardLink
								to={libraryLink(
									{ statuses: ["backlog"], episodeRange: numberRange(1, 13), communityScoreRange: numberRange(8, null) },
									{ key: "communityRating", direction: "desc" },
								)}
							>
								Open all {backlog.shortAndHighlyRated.count}
							</CardLink>
						)
					}
				>
					<Grid role="table" aria-label="Backlog entries by length and AniList score">
						<span role="columnheader" />
						{SCORE_COLUMNS.map((column) => (
							<ColumnHeader key={column.label} role="columnheader">
								{column.label}
							</ColumnHeader>
						))}
						{backlog.lengthScoreGrid.map((rowCounts, bandIndex) => (
							<div key={LENGTH_BANDS[bandIndex].label} role="row" style={{ display: "contents" }}>
								<RowHeader role="rowheader">{LENGTH_BANDS[bandIndex].label}</RowHeader>
								{rowCounts.map((count, columnIndex) => {
									const column = SCORE_COLUMNS[columnIndex];
									const description = `${count} backlog ${count === 1 ? "entry" : "entries"} of ${LENGTH_BANDS[bandIndex].label.toLowerCase()} scoring ${column.label.toLowerCase()} on AniList`;
									return (
										<Cell
											key={column.label}
											role="cell"
											$intensity={count / largestCell}
											to={libraryLink(
												{ statuses: ["backlog"], episodeRange: bandRange(bandIndex), communityScoreRange: column.range },
												{ key: "communityRating", direction: "desc" },
											)}
											title={description}
											aria-label={description}
										>
											{count}
										</Cell>
									);
								})}
							</div>
						))}
					</Grid>
					<Note>Counts the {backlog.gridEntries} backlog entries with both an episode count and an AniList score.</Note>
					{backlog.shortAndHighlyRated.examples.length > 0 && (
						<CardFooter>
							<ExampleList heading="13 episodes or fewer and 8 or higher, best first" examples={backlog.shortAndHighlyRated.examples} />
						</CardFooter>
					)}
				</StatisticsCard>

				<StatisticsCard title="Backlog sections" caption={`How your ${totals.entries} backlog entries are filed, in the Backlog group's sections`}>
					<SpreadRows>
						{backlog.sections.length === 0 ? (
							<Note>No sections in the Backlog group.</Note>
						) : (
							<BarList
								labelWidth={180}
								valueWidth={40}
								rows={backlog.sections.map(({ section, count }) => ({
									key: section.id,
									label: section.label,
									to: `/sections/${section.id}`,
									tracks: [{ parts: [{ fraction: count / largestSection, color: BACKLOG_COLOR }] }],
									value: <strong>{count}</strong>,
									description: `${section.label}: ${count}`,
								}))}
							/>
						)}
					</SpreadRows>
				</StatisticsCard>
			</CardRow>
		</TabStack>
	);
};
