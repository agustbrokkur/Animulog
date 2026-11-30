// hooks/useTypingDraft.ts
import { useState } from "react";

/**
 * For a text input whose saved value comes back in a transition, such as one stored in the URL
 * (React Router applies URL changes inside `startTransition`).
 *
 * React resets a controlled input to its `value` right after each keystroke. If the new value only
 * arrives later, in the transition, the input briefly shows the old text, and fast typing loses
 * characters. So while the input has focus it shows what was typed, kept here; once it loses focus
 * it shows the saved value again, which by then matches, or reflects a change made elsewhere.
 */
export const useTypingDraft = (savedValue: string) => {
	const [draft, setDraft] = useState<string | null>(null);
	return {
		/** What the input should show. */
		value: draft ?? savedValue,
		/** Call from `onChange` with the input's text, alongside saving it. */
		keepDraft: setDraft,
		/** Call from `onBlur`. */
		dropDraft: () => setDraft(null),
	};
};
