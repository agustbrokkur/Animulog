import { describe, expect, it } from "vitest";
import { type Entry, type Relation } from "@animulog/shared";
import { makeEntry } from "../testUtils/entryFixtures";
import { franchiseCandidates } from "./franchiseCandidates";

const libraryOf = (entries: Entry[], relations: Relation[] = []) => ({ entries: Object.fromEntries(entries.map((entry) => [entry.id, entry])), relations });

describe("franchiseCandidates", () => {
	const firstSeason = makeEntry({ title: "Haikyuu!!", source: { airedFrom: 1 } });
	const secondSeason = makeEntry({ title: "Haikyuu!! Second Season", source: { airedFrom: 2 } });
	const film = makeEntry({ title: "Haikyuu!! The Dumpster Battle", source: { airedFrom: 4 } });
	const loosely = makeEntry({ title: "Volleyball Spin-off Thing", source: { airedFrom: 3 } });
	const unrelated = makeEntry({ title: "Haikyo Explorer" });

	it("offers entries linked by any relation, and ones whose title starts like the franchise's, oldest first", () => {
		const library = libraryOf([firstSeason, secondSeason, film, loosely, unrelated], [{ from: secondSeason.id, to: loosely.id, kind: "related" }]);
		const candidates = franchiseCandidates([firstSeason.id, secondSeason.id], "Haikyuu", library);
		expect(candidates.map((candidate) => candidate.entry.title)).toEqual(["Volleyball Spin-off Thing", "Haikyuu!! The Dumpster Battle"]);
		expect(candidates[0].reason).toBe("Related to Haikyuu!! Second Season");
		expect(candidates[1].reason).toBe("Similar title");
	});

	it("reads a relation from the member's side", () => {
		const library = libraryOf([firstSeason, secondSeason], [{ from: firstSeason.id, to: secondSeason.id, kind: "sequel" }]);
		expect(franchiseCandidates([secondSeason.id], "Unrelated name", library)[0].reason).toBe("Prequel of Haikyuu!! Second Season");
		expect(franchiseCandidates([firstSeason.id], "Unrelated name", library)[0].reason).toBe("Sequel of Haikyuu!!");
	});
});
