// EntryCoverCompact.tsx
import styled, { css } from "styled-components";
import { Star } from "lucide-react";
import { CoverArt } from "../../ui/CoverArt";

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

const FavoriteStar = styled(Star)`
	position: absolute;
	top: 2px;
	right: 2px;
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
			<CoverArt src={src} title={title} compact />
			{favorite && <FavoriteStar size={11} fill="var(--color-gold)" color="var(--color-gold)" />}
		</>
	);

	if (!onClick) return <CoverBox className="cover">{coverContent}</CoverBox>;

	return (
		<CoverButton type="button" aria-label={`Open ${title}`} onClick={onClick} className="cover">
			{coverContent}
		</CoverButton>
	);
};
