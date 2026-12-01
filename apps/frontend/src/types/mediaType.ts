// types/mediaType.ts
// MediaType, the list of media types and their labels are in @animulog/shared; these are the frontend's icons and colours.
import { Disc, Film, Shapes, Star, Tv, type LucideIcon } from "lucide-react";
import type { MediaType } from "@animulog/shared";

export const MEDIA_ICONS: Record<MediaType, LucideIcon> = {
	film: Film,
	tv: Tv,
	ova: Disc,
	special: Star,
	other: Shapes,
};

export const MEDIA_TYPE_COLORS: Record<MediaType, string> = {
	film: "var(--color-media-film)",
	tv: "var(--color-media-tv)",
	ova: "var(--color-media-ova)",
	special: "var(--color-media-special)",
	other: "var(--color-media-other)",
};
