import styled from "styled-components";
import { useRef } from "react";
import { Search } from "lucide-react";
import { useTypingDraft } from "../../../hooks/useTypingDraft";
import { useKeyboardShortcutsEnabled, useShortcut, useShortcutKeys } from "../../../hooks/useShortcut";
import { ariaKeyShortcutsFor, isMacPlatform } from "../../../utils/keyboardShortcuts";

const Wrap = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;
	height: 38px;
	padding: 0 14px;
	border-radius: var(--radius);
	border: 1px solid var(--border);
	background: var(--bg-3);
	width: 480px;

	&:focus-within {
		border-color: var(--border-bright);
	}
`;

const Input = styled.input`
	flex: 1;
	min-width: 0;
	border: none;
	background: none;
	color: var(--text);
	font-size: var(--font-size-sm);
	outline: none;

	&::placeholder {
		color: var(--text-dim);
	}
`;

interface SearchInputProps {
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
}

export const SearchInput = ({ value, onChange, placeholder = "Search..." }: SearchInputProps) => {
	// The search is kept in the URL, which updates in a transition
	const typingDraft = useTypingDraft(value);
	const inputRef = useRef<HTMLInputElement>(null);
	const shortcutsEnabled = useKeyboardShortcutsEnabled();
	const focusSearchKeys = useShortcutKeys().focusSearch;

	// Its shortcut (`/`) jumps here from anywhere on the page, with what's already typed selected so it can be typed over
	useShortcut("focusSearch", () => {
		inputRef.current?.focus();
		inputRef.current?.select();
	});

	return (
		<Wrap>
			<Search size={14} color="var(--text-dimmer)" />
			<Input
				ref={inputRef}
				aria-keyshortcuts={shortcutsEnabled ? ariaKeyShortcutsFor(focusSearchKeys, isMacPlatform()) : undefined}
				value={typingDraft.value}
				onChange={(event) => {
					typingDraft.keepDraft(event.target.value);
					onChange(event.target.value);
				}}
				onBlur={typingDraft.dropDraft}
				placeholder={placeholder}
			/>
		</Wrap>
	);
};
