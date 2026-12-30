import { describe, expect, test } from "bun:test";
import { prepareChartData } from "./compute.js";
import {
	buildSemKey,
	escapeHTML,
	getHonorStatus,
	getTargetStatus,
	honorColor,
	honorFor,
	isNonAcademic,
	normalizeMode,
	parseGrade,
} from "./utils.js";

describe("utils.js", () => {
	describe("escapeHTML", () => {
		test("escapes special HTML characters", () => {
			expect(escapeHTML("<script>alert('xss')</script>")).toBe(
				"&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt;",
			);
			expect(escapeHTML('Arts & Sciences "Dean\'s List"')).toBe(
				"Arts &amp; Sciences &quot;Dean&#39;s List&quot;",
			);
		});

		test("handles null or undefined safely", () => {
			expect(escapeHTML(null)).toBe("");
			expect(escapeHTML(undefined)).toBe("");
		});
	});
	describe("isNonAcademic", () => {
		test("identifies non-academic courses", () => {
			expect(isNonAcademic("PATHFIT 1")).toBe(true);
			expect(isNonAcademic("NSTP 1")).toBe(true);
			expect(isNonAcademic("CWTS 1")).toBe(true);
			expect(isNonAcademic("ROTC 1")).toBe(true);
			expect(isNonAcademic("pathfit 2")).toBe(true);
		});

		test("identifies academic courses", () => {
			expect(isNonAcademic("COMP 20083")).toBe(false);
			expect(isNonAcademic("MATH 20013")).toBe(false);
		});
	});

	describe("parseGrade", () => {
		test("parses valid grades", () => {
			expect(parseGrade("1.0")).toBe(1.0);
			expect(parseGrade("1.25")).toBe(1.25);
			expect(parseGrade("3.0")).toBe(3.0);
		});

		test("handles null, empty, or invalid input", () => {
			expect(parseGrade(null)).toBe(null);
			expect(parseGrade("")).toBe(null);
			expect(parseGrade("  ")).toBe(null);
			expect(parseGrade("INC")).toBe(null);
		});
	});

	describe("normalizeMode", () => {
		test("accepts new modes, maps legacy A/B/C, and defaults others to site", () => {
			expect(normalizeMode("manual")).toBe("manual");
			expect(normalizeMode("site")).toBe("site");
			expect(normalizeMode("planner")).toBe("planner");
			expect(normalizeMode("A")).toBe("manual");
			expect(normalizeMode("B")).toBe("site");
			expect(normalizeMode("C")).toBe("planner");
			expect(normalizeMode(null)).toBe("site");
			expect(normalizeMode(undefined)).toBe("site");
			expect(normalizeMode("X")).toBe("site");
		});
	});

	describe("buildSemKey", () => {
		test("formats schoolYear and semester with fallbacks", () => {
			expect(buildSemKey("First Year", "First Semester")).toBe(
				"First Year - First Semester",
			);
			expect(buildSemKey("", "First Semester")).toBe(
				"Unknown Year - First Semester",
			);
			expect(buildSemKey("Second Year", "")).toBe("Second Year - Unknown Sem");
			expect(buildSemKey(null, undefined)).toBe("Unknown Year - Unknown Sem");
		});
	});

	describe("honorFor", () => {
		test("returns null for null GWA", () => {
			expect(honorFor(null)).toBe(null);
		});

		test("identifies Summa Cum Laude boundaries", () => {
			expect(honorFor(1.0)).toBe("Summa Cum Laude");
			expect(honorFor(1.15)).toBe("Summa Cum Laude");
		});

		test("identifies Magna Cum Laude boundaries without gaps", () => {
			expect(honorFor(1.15005)).toBe("Magna Cum Laude");
			expect(honorFor(1.1501)).toBe("Magna Cum Laude");
			expect(honorFor(1.35)).toBe("Magna Cum Laude");
		});

		test("identifies Cum Laude boundaries without gaps", () => {
			expect(honorFor(1.35005)).toBe("Cum Laude");
			expect(honorFor(1.3501)).toBe("Cum Laude");
			expect(honorFor(1.6)).toBe("Cum Laude");
		});

		test("returns null for GWAs outside honor ranges", () => {
			expect(honorFor(0.99)).toBe(null);
			expect(honorFor(1.6001)).toBe(null);
			expect(honorFor(2.0)).toBe(null);
			expect(honorFor(5.0)).toBe(null);
		});
	});

	describe("getHonorStatus", () => {
		test("returns disqualified when disqualifiers are present", () => {
			expect(getHonorStatus(1.1, ["5.0"], false)).toEqual({
				state: "disqualified",
				honor: null,
			});
		});

		test("returns no_grades when gwa is null", () => {
			expect(getHonorStatus(null, [], false)).toEqual({
				state: "no_grades",
				honor: null,
			});
		});

		test("returns no_honor when gwa is outside Latin honor range", () => {
			expect(getHonorStatus(1.75, [], false)).toEqual({
				state: "no_honor",
				honor: null,
			});
		});

		test("distinguishes honor_projected and honor_final", () => {
			expect(getHonorStatus(1.15, [], true)).toEqual({
				state: "honor_projected",
				honor: "Summa Cum Laude",
			});
			expect(getHonorStatus(1.15, [], false)).toEqual({
				state: "honor_final",
				honor: "Summa Cum Laude",
			});
		});
	});

	describe("getTargetStatus", () => {
		test("returns disqualified state", () => {
			expect(getTargetStatus(1.25, true, 12)).toEqual({
				state: "disqualified",
				msg: "Disqualified",
				cls: "target-impossible",
				hint: "Disqualified from Latin Honors (PUP criteria)",
			});
		});

		test("returns impossible when req < 1.0", () => {
			expect(getTargetStatus(0.95, false, 12)).toEqual({
				state: "impossible",
				msg: "Impossible",
				cls: "target-impossible",
				hint: "Target GWA exceeds 1.0000 limit",
			});
		});

		test("returns guaranteed when req > 3.0", () => {
			expect(getTargetStatus(3.1, false, 12)).toEqual({
				state: "guaranteed",
				msg: "Guaranteed",
				cls: "target-guaranteed",
				hint: "Already secured with passing grades",
			});
		});

		test("returns achievable for req in [1.0, 3.0]", () => {
			expect(getTargetStatus(1.5, false, 18)).toEqual({
				state: "achievable",
				msg: "≤ 1.5000",
				cls: "target-possible",
				hint: "Requires ~1.50 across remaining 18 units",
			});
		});
	});

	describe("honorColor", () => {
		test("returns correct colors for honor labels", () => {
			expect(honorColor("Summa Cum Laude")).toBe("var(--pup-honor-summa)");
			expect(honorColor("Magna Cum Laude")).toBe("var(--pup-honor-magna)");
			expect(honorColor("Cum Laude")).toBe("var(--pup-honor-cumlaude)");
		});

		test("returns default color for unknown labels", () => {
			expect(honorColor("No Honor")).toBe("var(--pup-honor-none)");
			expect(honorColor(null)).toBe("var(--pup-honor-none)");
		});
	});

	describe("prepareChartData", () => {
		const semesters = [
			{
				label: "First Semester 2023-2024",
				siteGpa: 1.25,
				subjects: [
					{ code: "COMP 20083", grade: 1.0, units: 3, isNonAcademic: false },
					{ code: "MATH 20013", grade: 1.5, units: 3, isNonAcademic: false },
					{ code: "PATHFIT 1", grade: 1.0, units: 2, isNonAcademic: true },
				],
			},
			{
				label: "Second Semester 2023-2024",
				siteGpa: 1.5,
				subjects: [
					{ code: "COMP 20093", grade: 1.5, units: 3, isNonAcademic: false },
					{ code: "ENGL 20013", grade: null, units: 3, isNonAcademic: false },
				],
			},
		];

		test("prepares data correctly for site mode (Site GPA)", () => {
			const data = prepareChartData("site", semesters);
			expect(data).toEqual([
				{ semester: "First Semester 2023-2024", gwa: 1.25 },
				{ semester: "Second Semester 2023-2024", gwa: 1.5 },
			]);
		});

		test("prepares data correctly for manual mode (Manual)", () => {
			const data = prepareChartData("manual", semesters);
			expect(data).toEqual([
				{ semester: "First Semester 2023-2024", gwa: 1.25 },
				{ semester: "Second Semester 2023-2024", gwa: 1.5 },
			]);
		});

		test("returns empty array for planner mode and supports legacy A/B/C", () => {
			expect(prepareChartData("planner", semesters)).toEqual([]);
			expect(prepareChartData("C", semesters)).toEqual([]);
			expect(prepareChartData("B", semesters)).toEqual([
				{ semester: "First Semester 2023-2024", gwa: 1.25 },
				{ semester: "Second Semester 2023-2024", gwa: 1.5 },
			]);
			expect(prepareChartData("A", semesters)).toEqual([
				{ semester: "First Semester 2023-2024", gwa: 1.25 },
				{ semester: "Second Semester 2023-2024", gwa: 1.5 },
			]);
		});

		test("handles semesters with no academic units in manual mode", () => {
			const emptySems = [
				{
					label: "Empty",
					subjects: [
						{ code: "PATHFIT 1", grade: 1.0, units: 2, isNonAcademic: true },
					],
				},
			];
			const data = prepareChartData("manual", emptySems);
			expect(data).toEqual([]);
		});

		test("uses isNonAcademic utility if isNonAcademic property is missing", () => {
			const sems = [
				{
					label: "Test",
					subjects: [{ code: "PATHFIT 1", grade: 1.0, units: 2 }],
				},
			];
			const data = prepareChartData("manual", sems);
			expect(data).toEqual([]);
		});
	});
});
