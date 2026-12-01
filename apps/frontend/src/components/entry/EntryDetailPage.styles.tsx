import styled from "styled-components";
import { Link } from "react-router";
import { PHONE_LAYOUT } from "../../styles/breakpoints";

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
	max-width: 1400px;
	padding: 32px 40px 56px;

	@media ${PHONE_LAYOUT} {
		padding: 20px 16px 40px;
	}

	display: flex;
	flex-direction: column;
	gap: 28px;
	text-align: left;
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
