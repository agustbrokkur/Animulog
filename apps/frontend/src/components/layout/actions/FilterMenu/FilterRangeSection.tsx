// components/layout/actions/FilterRangeSection.tsx
import type { ComponentProps } from "react";
import type { DateRange, NumberRange } from "@animulog/shared";
import { useTypingDraft } from "../../../../hooks/useTypingDraft";
import { Section, SectionLabel, RangeRow, RangeInput, RangeSeparator } from "./FilterMenu.styles";

interface RangeBoundInputProps extends Omit<ComponentProps<typeof RangeInput>, "value" | "onChange" | "onBlur"> {
	value: string;
	onChange: (text: string) => void;
}

/** One end of a range. The filters are kept in the URL, which updates in a transition, so it shows what was typed while focused. */
const RangeBoundInput = ({ value, onChange, ...inputProps }: RangeBoundInputProps) => {
	const typingDraft = useTypingDraft(value);
	return (
		<RangeInput
			{...inputProps}
			value={typingDraft.value}
			onChange={(event) => {
				typingDraft.keepDraft(event.target.value);
				onChange(event.target.value);
			}}
			onBlur={typingDraft.dropDraft}
		/>
	);
};

const numberToInput = (value: number | null) => (value == null ? "" : String(value));
const inputToNumber = (text: string) => (text === "" ? null : Number(text));

interface NumberRangeSectionProps {
	label: string;
	range: NumberRange;
	onChange: (patch: Partial<NumberRange>) => void;
	max?: number;
}

export const NumberRangeSection = ({ label, range, onChange, max }: NumberRangeSectionProps) => (
	<Section>
		<SectionLabel>{label}</SectionLabel>
		<RangeRow>
			<RangeBoundInput
				type="number"
				min={0}
				max={max}
				step="any"
				placeholder="Min"
				value={numberToInput(range.min)}
				onChange={(text) => onChange({ min: inputToNumber(text) })}
			/>
			<RangeSeparator>–</RangeSeparator>
			<RangeBoundInput
				type="number"
				min={0}
				max={max}
				step="any"
				placeholder="Max"
				value={numberToInput(range.max)}
				onChange={(text) => onChange({ max: inputToNumber(text) })}
			/>
		</RangeRow>
	</Section>
);

const msToDateInput = (milliseconds: number | null) => (milliseconds == null ? "" : new Date(milliseconds).toISOString().slice(0, 10));
const dateInputToMs = (text: string) => (text === "" ? null : new Date(text).getTime());

interface DateRangeSectionProps {
	label: string;
	range: DateRange;
	onChange: (patch: Partial<DateRange>) => void;
}

export const DateRangeSection = ({ label, range, onChange }: DateRangeSectionProps) => (
	<Section>
		<SectionLabel>{label}</SectionLabel>
		<RangeRow>
			<RangeBoundInput type="date" value={msToDateInput(range.from)} onChange={(text) => onChange({ from: dateInputToMs(text) })} />
			<RangeSeparator>–</RangeSeparator>
			<RangeBoundInput type="date" value={msToDateInput(range.to)} onChange={(text) => onChange({ to: dateInputToMs(text) })} />
		</RangeRow>
	</Section>
);
