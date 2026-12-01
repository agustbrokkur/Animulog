// components/ui/CoverArt.tsx
import { useState } from "react";
import styled from "styled-components";

const Img = styled.img`
	display: block;
	width: 100%;
	height: 100%;
	object-fit: cover;
	transition: transform 200ms;
`;

const Placeholder = styled.div<{ $hue: number; $compact: boolean }>`
	display: flex;
	align-items: ${({ $compact }) => ($compact ? "center" : "flex-end")};
	justify-content: ${({ $compact }) => ($compact ? "center" : "flex-start")};
	width: 100%;
	height: 100%;
	padding: ${({ $compact }) => ($compact ? "0" : "12px")};
	overflow: hidden;
	background: linear-gradient(160deg, hsl(${({ $hue }) => $hue} 45% 30%), hsl(${({ $hue }) => ($hue + 40) % 360} 40% 14%));
	color: var(--text);
	text-align: start;
`;

const PlaceholderTitle = styled.span`
	display: -webkit-box;
	-webkit-line-clamp: 4;
	-webkit-box-orient: vertical;
	overflow: hidden;
	font-family: var(--font-display);
	font-size: var(--font-size-lg);
	letter-spacing: 0.02em;
	line-height: 1.1;
	overflow-wrap: anywhere;
`;

const PlaceholderInitial = styled.span`
	font-family: var(--font-display);
	font-size: var(--font-size-lg);
	line-height: 1;
`;

/** A hue from the title, so each entry's placeholder keeps its own colour. */
const hueForTitle = (title: string): number => {
	let hash = 0;
	for (const character of title) hash = (hash * 31 + character.charCodeAt(0)) % 360;
	return hash;
};

interface CoverArtProps {
	src: string | null | undefined;
	title: string;
	/** Small thumbnails show just the first letter instead of the title. */
	compact?: boolean;
}

/**
 * An entry's cover, filling its box. With no cover, or one that fails to load, it shows the title on a
 * gradient instead of an empty box. Decorative: the box around it is what names the entry for screen readers.
 */
export const CoverArt = ({ src, title, compact = false }: CoverArtProps) => {
	// The address that failed, so a new cover is tried again
	const [failedSrc, setFailedSrc] = useState<string | null>(null);

	if (src && src !== failedSrc) return <Img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailedSrc(src)} />;

	return (
		<Placeholder $hue={hueForTitle(title)} $compact={compact} aria-hidden="true">
			{compact ? <PlaceholderInitial>{title.trim().charAt(0).toUpperCase()}</PlaceholderInitial> : <PlaceholderTitle>{title}</PlaceholderTitle>}
		</Placeholder>
	);
};
