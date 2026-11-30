// ImageLightbox.tsx
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Backdrop, CloseButton, ImageBox, Img, ResizeHandle } from "./ImageLightbox.styles";
import { useModalLayer } from "../../hooks/useModalLayer";

const MIN_WIDTH = 240;
const MAX_WIDTH = 900;
const DEFAULT_WIDTH = 480;

interface ImageLightboxProps {
	src: string;
	alt: string;
	onClose: () => void;
}

/** Click-to-enlarge cover viewer — drag the bottom-right handle to resize, matching the entry panel's own resize interaction. */
export const ImageLightbox = ({ src, alt, onClose }: ImageLightboxProps) => {
	const [width, setWidth] = useState(DEFAULT_WIDTH);
	const { containerRef, backdropProps } = useModalLayer(onClose);
	const draggingRef = useRef(false);
	const startXRef = useRef(0);
	const startWidthRef = useRef(width);
	const widthRef = useRef(width);
	widthRef.current = width;

	const startDragging = (e: React.MouseEvent) => {
		e.preventDefault();
		e.stopPropagation();
		draggingRef.current = true;
		startXRef.current = e.clientX;
		startWidthRef.current = widthRef.current;
		document.body.style.cursor = "nwse-resize";
		document.body.style.userSelect = "none";
	};

	useEffect(() => {
		const handleMouseMove = (e: MouseEvent) => {
			if (!draggingRef.current) return;
			const delta = e.clientX - startXRef.current;
			setWidth(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidthRef.current + delta)));
		};
		const handleMouseUp = () => {
			if (!draggingRef.current) return;
			draggingRef.current = false;
			document.body.style.cursor = "";
			document.body.style.userSelect = "";
		};
		window.addEventListener("mousemove", handleMouseMove);
		window.addEventListener("mouseup", handleMouseUp);
		return () => {
			window.removeEventListener("mousemove", handleMouseMove);
			window.removeEventListener("mouseup", handleMouseUp);
		};
	}, []);

	return createPortal(
		<Backdrop {...backdropProps}>
			<ImageBox ref={containerRef} role="dialog" aria-modal="true" aria-label={alt} tabIndex={-1} $width={width} onClick={(event) => event.stopPropagation()}>
				<CloseButton type="button" aria-label="Close" onClick={onClose}>
					<X size={16} />
				</CloseButton>
				<Img src={src} alt={alt} />
				<ResizeHandle onMouseDown={startDragging} title="Drag to resize" />
			</ImageBox>
		</Backdrop>,
		document.body,
	);
};
