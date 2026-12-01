// EntryCoverCompact.tsx
import styled, { css } from "styled-components";
import { Star } from "lucide-react";

const coverStyles = css`
	display: block;
	height: 100%;
	aspect-ratio: 2 / 3;
	border-radius: var(--radius);
	overflow: hidden;
	background: var(--bg-3);
	position: relative;
	flex-shrink: 0;
`;

const CoverBox = styled.div`
	${coverStyles}
`;

const CoverButton = styled.button`
	${coverStyles}
	padding: 0;
	border: none;
	cursor: pointer;

	&:focus-visible {
		outline: 2px solid var(--color-group-watching);
		outline-offset: 2px;
	}
`;

const Img = styled.img`
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
	transition: transform 200ms;
`;

interface EntryCoverCompactProps {
	title: string;
	src?: string;
	onClick?: () => void;
	favorite?: boolean;
}

export const EntryCoverCompact = ({ title, src, onClick, favorite }: EntryCoverCompactProps) => {
	const coverContent = (
		<>
			<Img src={src} alt="" loading="lazy" decoding="async" />
			{favorite && <Star size={11} fill="#fbbf24" color="#fbbf24" style={{ position: "absolute", top: 2, right: 2 }} />}
		</>
	);

	if (!onClick) return <CoverBox className="cover">{coverContent}</CoverBox>;

	return (
		<CoverButton type="button" aria-label={`Open ${title}`} onClick={onClick} className="cover">
			{coverContent}
		</CoverButton>
	);
};
