// components/layout/actions/FilterMenu/FilterFields.tsx
import { useMemo } from "react";
import { Check } from "lucide-react";
import { type DateRange, type DateRangeKey, EMPTY_FILTERS, type Entry, type EntryFilters, MEDIA_TYPES, type NumberRange, type NumberRangeKey, STATUS_LABELS, STATUSES } from "@animulog/shared";
import { MEDIA_ICONS } from "../../../../types/mediaType";
import { STATUS_COLORS } from "../../../../types/status";
import { FilterChipSection } from "./FilterChipSection";
import { NumberRangeSection, DateRangeSection } from "./FilterRangeSection";
import { TopRow, RangeGrid, Section, SectionLabel, TagWrap, Chip, Footer, ClearButton } from "./FilterMenu.styles";

const NUMBER_RANGES: { key: NumberRangeKey; label: string; max?: number }[] = [
	{ key: "episodeRange", label: "Episodes" },
	{ key: "scoreRange", label: "Your score", max: 10 },
	{ key: "communityScoreRange", label: "AniList score", max: 10 },
	{ key: "seenRange", label: "Episodes seen" },
];

const DATE_RANGES: { key: DateRangeKey; label: string }[] = [
	{ key: "airedRange", label: "Aired" },
	{ key: "startedRange", label: "Started" },
	{ key: "finishedRange", label: "Finished" },
	{ key: "droppedRange", label: "Dropped" },
];

type ValueListKey = "genres" | "studios" | "tags";

/** Every value `valuesOf` finds on the entries, plus any already chosen, so a chosen value that no entry has any more can still be unticked. */
const collectValues = (entries: Entry[], chosenValues: string[], valuesOf: (entry: Entry) => readonly string[] | undefined): string[] => {
	const values = new Set(chosenValues);
	entries.forEach((entry) => valuesOf(entry)?.forEach((value) => values.add(value)));
	return Array.from(values).sort();
};

interface FilterFieldsProps {
	/** The entries the genre, studio and tag choices are built from. */
	entries: Entry[];
	filters: EntryFilters;
	onChange: (filters: EntryFilters) => void;
}

/** Every filter control, with a Clear all button. Shown in the filter menu, and in the section dialog as a smart section's rule. */
export const FilterFields = ({ entries, filters, onChange }: FilterFieldsProps) => {
	const availableGenres = useMemo(() => collectValues(entries, filters.genres, (entry) => entry.source?.genres), [entries, filters.genres]);
	const availableStudios = useMemo(() => collectValues(entries, filters.studios, (entry) => entry.source?.studios), [entries, filters.studios]);
	const availableTags = useMemo(() => collectValues(entries, filters.tags, (entry) => entry.tags), [entries, filters.tags]);

	const toggleListValue = <Value,>(values: Value[], value: Value): Value[] => (values.includes(value) ? values.filter((existing) => existing !== value) : [...values, value]);

	const toggleValue = (key: ValueListKey, value: string) => onChange({ ...filters, [key]: toggleListValue(filters[key], value) });

	const setNumberRange = (key: NumberRangeKey, patch: Partial<NumberRange>) => {
		onChange({ ...filters, [key]: { ...filters[key], ...patch } });
	};

	const setDateRange = (key: DateRangeKey, patch: Partial<DateRange>) => {
		onChange({ ...filters, [key]: { ...filters[key], ...patch } });
	};

	return (
		<>
			<TopRow>
				<FilterChipSection
					label="Media Type"
					items={MEDIA_TYPES}
					isChecked={(mediaType) => filters.mediaTypes.includes(mediaType)}
					onToggle={(mediaType) => onChange({ ...filters, mediaTypes: toggleListValue(filters.mediaTypes, mediaType) })}
					renderLabel={(mediaType) => {
						const Icon = MEDIA_ICONS[mediaType];
						return (
							<>
								<Icon size={13} />
								{mediaType.toUpperCase()}
							</>
						);
					}}
				/>

				<FilterChipSection
					label="Status"
					items={STATUSES}
					isChecked={(status) => filters.statuses.includes(status)}
					onToggle={(status) => onChange({ ...filters, statuses: toggleListValue(filters.statuses, status) })}
					renderLabel={(status) => STATUS_LABELS[status]}
					colorFor={(status) => STATUS_COLORS[status]}
				/>

				<Section>
					<SectionLabel>Only</SectionLabel>
					<TagWrap>
						<Chip type="button" $checked={filters.favoriteOnly} aria-pressed={filters.favoriteOnly} onClick={() => onChange({ ...filters, favoriteOnly: !filters.favoriteOnly })}>
							{filters.favoriteOnly && <Check size={11} />}
							Favorites
						</Chip>
						<Chip
							type="button"
							$checked={filters.unsectionedOnly}
							aria-pressed={filters.unsectionedOnly}
							title="Entries in no section, which show up in Unsorted"
							onClick={() => onChange({ ...filters, unsectionedOnly: !filters.unsectionedOnly })}
						>
							{filters.unsectionedOnly && <Check size={11} />}
							Not in a section
						</Chip>
						<Chip
							type="button"
							$checked={filters.followsWatchedOnly}
							aria-pressed={filters.followsWatchedOnly}
							title="Entries that are the sequel of something you've watched, from the relations in your library"
							onClick={() => onChange({ ...filters, followsWatchedOnly: !filters.followsWatchedOnly })}
						>
							{filters.followsWatchedOnly && <Check size={11} />}
							Sequel to something watched
						</Chip>
					</TagWrap>
				</Section>
			</TopRow>

			<RangeGrid>
				{NUMBER_RANGES.map(({ key, label, max }) => (
					<NumberRangeSection key={key} label={label} range={filters[key]} max={max} onChange={(patch) => setNumberRange(key, patch)} />
				))}

				{DATE_RANGES.map(({ key, label }) => (
					<DateRangeSection key={key} label={label} range={filters[key]} onChange={(patch) => setDateRange(key, patch)} />
				))}
			</RangeGrid>

			<FilterChipSection label="Genre" items={availableGenres} isChecked={(genre) => filters.genres.includes(genre)} onToggle={(genre) => toggleValue("genres", genre)} renderLabel={(genre) => genre} />

			<FilterChipSection label="Studio" items={availableStudios} isChecked={(studio) => filters.studios.includes(studio)} onToggle={(studio) => toggleValue("studios", studio)} renderLabel={(studio) => studio} />

			<FilterChipSection label="Tags" items={availableTags} isChecked={(tag) => filters.tags.includes(tag)} onToggle={(tag) => toggleValue("tags", tag)} renderLabel={(tag) => tag} />

			<Footer>
				<ClearButton type="button" onClick={() => onChange(EMPTY_FILTERS)}>
					Clear all
				</ClearButton>
			</Footer>
		</>
	);
};
