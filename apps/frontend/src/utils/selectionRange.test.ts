import { describe, expect, it } from "vitest";
import { idsBetween } from "./selectionRange";

const LIST = ["a", "b", "c", "d", "e"];

describe("idsBetween", () => {
	it("includes both ends, in list order", () => {
		expect(idsBetween(LIST, "b", "d")).toEqual(["b", "c", "d"]);
	});

	it("works the same when the range is picked backwards", () => {
		expect(idsBetween(LIST, "d", "b")).toEqual(["b", "c", "d"]);
	});

	it("is just the one id when both ends are the same", () => {
		expect(idsBetween(LIST, "c", "c")).toEqual(["c"]);
	});

	it("is just the clicked id when the start isn't in the list any more", () => {
		expect(idsBetween(LIST, "gone", "c")).toEqual(["c"]);
	});

	it("is empty when the clicked id isn't in the list", () => {
		expect(idsBetween(LIST, "a", "gone")).toEqual([]);
	});
});
