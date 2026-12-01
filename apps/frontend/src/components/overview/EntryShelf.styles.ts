// components/overview/EntryShelf.styles.ts
import styled from "styled-components";
import { PHONE_LAYOUT } from "../../styles/breakpoints";

export const ShelfTitle = styled.h2`
	display: flex;
	align-items: center;
	gap: 8px;
	font-family: var(--font-display);
	font-size: var(--font-size-xl);
	font-weight: 400;
	letter-spacing: 0.03em;
	line-height: 1;

	@media ${PHONE_LAYOUT} {
		font-size: var(--font-size-lg);
	}
`;
