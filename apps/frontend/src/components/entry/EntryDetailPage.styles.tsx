import styled from "styled-components";
import { Link } from "react-router";
import { PHONE_LAYOUT } from "../../styles/breakpoints";
import { MAIN_MAX_WIDTH } from "../layout/page/PageSidebar.styles";

export const Wrap = styled.div`
	position: relative;
	overflow-y: auto;
	overflow-x: hidden;
`;

/** A blurred, darkened copy of the cover behind the top of the page, fading into the background. */
export const Banner = styled.div<{ $src: string }>`
	position: absolute;
	inset: 0 0 auto 0;
	height: 460px;
	overflow: hidden;
	pointer-events: none;

	&::before {
		content: "";
		position: absolute;
		inset: -60px;
		background: url(${({ $src }) => JSON.stringify($src)}) center 30% / cover no-repeat;
		filter: blur(40px) saturate(1.2);
		opacity: 0.45;
	}

	&::after {
		content: "";
		position: absolute;
		inset: 0;
		background: linear-gradient(to bottom, rgb(13 13 15 / 0.35), var(--bg) 95%);
	}
`;

export const Container = styled.div`
	position: relative;
	padding: 32px 40px 56px;
	text-align: left;

	@media ${PHONE_LAYOUT} {
		padding: 20px 16px 40px;
	}
`;

/** Capped at the same width whether the side column is shown or not. */
export const Main = styled.div`
	display: flex;
	flex-direction: column;
	gap: 28px;
	min-width: 0;
	max-width: ${MAIN_MAX_WIDTH}px;
`;

/** "Back to Library" and the side column's toggle. */
export const TopRow = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
`;

/** The side column's cards below the page on windows too narrow for it. */
export const NarrowDetails = styled.section`
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
	gap: 12px;
	align-items: start;
`;

export const BackLink = styled(Link)`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	width: fit-content;
	font-size: var(--font-size-sm);
	font-weight: 600;
	color: var(--text-dim);
	text-decoration: none;
	transition: color 100ms;

	&:hover {
		color: var(--text);
	}
`;

export const NotFound = styled.div`
	display: flex;
	align-items: center;
	justify-content: center;
	height: 100%;
	color: var(--text-dim);
	font-size: var(--font-size-sm);
`;
