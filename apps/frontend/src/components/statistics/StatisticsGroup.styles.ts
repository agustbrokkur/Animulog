// components/statistics/StatisticsGroup.styles.ts
// A titled group of cards on the Statistics page.
import styled from "styled-components";

export const Group = styled.div`
	display: flex;
	flex-direction: column;
	gap: 14px;
`;

export const GroupHeading = styled.h2`
	font-size: 13px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.06em;
	color: var(--text-dimmer);
`;

export const GroupGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
	gap: 14px;
`;
