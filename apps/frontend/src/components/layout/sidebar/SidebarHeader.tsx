import { useMemo } from "react";
import styled from "styled-components";
import { useAnimu } from "../../../hooks/useAnime";
import { GROUP_TYPE_LABELS, GROUP_TYPES, type GroupType, isManualSection } from "@animulog/shared";
import { GROUP_COLOR_VARS } from "../../../types/groupType";
import { Link } from "react-router";

interface GroupCount {
	name: GroupType;
	count: number;
}

const Wrap = styled.div`
	display: flex;
	flex-direction: column;
	gap: 0px;
	padding: 20px 16px 16px;
	border-bottom: 1px solid var(--border);
	flex-shrink: 0;
`;

const Logo = styled(Link)`
	display: block
	cursor: pointer;
	color: var(--color-brand);
	font-size: 36px;
	font-weight: 700;
	letter-spacing: 3px;
	line-height: normal;
	transition: opacity 150ms;
	margin-bottom: 14px;
	text-decoration: none;

	&:hover {
		opacity: 0.75;
	}
`;

const CountColumn = styled.div`
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 6px;
`;

const CountPill = styled.div<{ $color: string }>`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	min-width: 60px;
	max-width: 180px;
	width: 100%;
	padding: 4px 10px;
	border-radius: 999px;
	font-size: 16px;
	color: ${({ $color }) => $color};
	background: color-mix(in srgb, ${({ $color }) => $color} 10%, transparent);
	border: 1px solid color-mix(in srgb, ${({ $color }) => $color} 35%, transparent);
`;

const CountNumber = styled.span`
	font-weight: 600;
`;

export const SidebarHeader = () => {
	const { data: animu } = useAnimu();

	const counts = useMemo<GroupCount[]>(() => {
		if (!animu) return [];

		// Manual sections only: each entry is in at most one, so every entry is counted once. A smart section's
		// entries are counted in the manual sections that hold them, whatever group the smart section is in.
		return GROUP_TYPES.map((group) => ({
			name: group,
			count: Object.values(animu.sections)
				.filter((section) => section.group === group)
				.reduce((total, section) => total + (isManualSection(section) ? section.entryIds.length : 0), 0),
		}));
	}, [animu]);

	return (
		<Wrap>
			<Logo to={"/"}>Animulog</Logo>

			<CountColumn>
				{counts.map((x) => (
					<CountPill key={x.name} $color={GROUP_COLOR_VARS[x.name]}>
						{GROUP_TYPE_LABELS[x.name]}
						<CountNumber>{x.count}</CountNumber>
					</CountPill>
				))}
			</CountColumn>
		</Wrap>
	);
};
