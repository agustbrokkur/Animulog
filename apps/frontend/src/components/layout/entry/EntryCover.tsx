import styled from "styled-components";
import { Star } from "lucide-react";
import { CoverArt } from "../../ui/CoverArt";

const Wrap = styled.button`
	padding: 0;
	border: none;
	font: inherit;
	color: inherit;
	display: block;
	width: 225px;
	min-width: 225px;
	aspect-ratio: 2 / 3;

	border-radius: var(--radius);
	overflow: hidden;
	background: var(--bg-4);
	position: relative;
	flex-shrink: 0;
	cursor: pointer;

	&:focus-visible {
		outline: 2px solid var(--color-group-watching);
		outline-offset: 2px;
	}
`;

const FavoriteStar = styled(Star)`
	position: absolute;
	top: 6px;
	right: 6px;
`;

export const EntryCover = ({ src, title, onClick, favorite }: { src?: string; title: string; onClick: () => void; favorite?: boolean }) => (
	<Wrap type="button" aria-label={`Open ${title}`} onClick={onClick} className="cover">
		<CoverArt src={src} title={title} />
		{favorite && <FavoriteStar size={14} fill="var(--color-gold)" color="var(--color-gold)" />}
	</Wrap>
);
