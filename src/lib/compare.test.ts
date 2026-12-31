import { describe, expect, it } from "vitest";

import {
	compareAnalyses,
	factorChanges,
	groupByFolder,
	isNewlyHigh,
	isNoLongerHigh,
	mainReason,
} from "./compare";
import type { AnalysisResult, AnalysisRun, FileRiskResult, ShapBreakdown } from "./github/model";
import { comparisonWarnings, defaultPastDate, fmtRunDate, pickRuns, runLabel } from "./runs";

const shap: ShapBreakdown = {
	baseRate: 0,
	sentimentContrib: 0,
	complexityContrib: 0,
	lowInfoContrib: 0,
	entropyContrib: 0,
	ndevContrib: 0,
	ageContrib: 0,
	commitsContrib: 0,
};

function analysis(scores: Record<string, number | null>): AnalysisResult {
	return {
		runId: "r",
		repoUrl: "https://github.com/a/b.git",
		headSha: "sha",
		defaultBranch: "main",
		windowEnd: 0,
		modelVersion: "m",
		threshold: 0.6,
		fileResults: Object.entries(scores).map(
			([filename, riskScore]): FileRiskResult => ({
				filename,
				riskScore,
				sentimentScore: 0,
				complexityScore: 0,
				changeEntropy: 0,
				ndevScore: 0,
				ageScore: 0,
				lowInfoRatio: 0,
				commitCount: 1,
				avgCcn: 1,
				avgNloc: 1,
				lowConfidence: riskScore == null,
				shapBreakdown: null,
				commitSentiments: [],
			}),
		),
	};
}

const DAY = 86400;
const run = (id: string, day: number, modelVersion: string | null = "m1"): AnalysisRun => ({
	id,
	branch: "main",
	headSha: "abcdef123456",
	windowEnd: day * DAY,
	createdAt: day * DAY,
	threshold: 0.6,
	modelVersion,
});

describe("compareAnalyses", () => {
	const changes = compareAnalyses(
		analysis({
			"src/worse.ts": 0.4,
			"better.ts": 0.8,
			"gone.ts": 0.5,
			"gone-high.ts": 0.8,
			"src/edge.ts": 0.599,
			"up.ts": 0.2,
			"down.ts": 0.5,
			"flat.ts": 0.3,
			"quiet.ts": 0.9,
			"woke.ts": null,
		}),
		analysis({
			"src/worse.ts": 0.7,
			"better.ts": 0.5,
			"added.ts": 0.9,
			"added-low.ts": 0.1,
			"src/edge.ts": 0.601,
			"up.ts": 0.3,
			"down.ts": 0.4,
			"flat.ts": 0.301,
			"quiet.ts": null,
			"woke.ts": 0.65,
		}),
	);
	const byPath = Object.fromEntries(changes.map((c) => [c.path, c]));

	it("classifies every file from either analysis", () => {
		expect(Object.fromEntries(changes.map((c) => [c.path, c.kind]))).toEqual({
			"src/worse.ts": "riskier",
			"src/edge.ts": "riskier",
			"woke.ts": "riskier",
			"added.ts": "riskier",
			"up.ts": "riskier",
			"better.ts": "safer",
			"gone-high.ts": "safer",
			"down.ts": "safer",
			"added-low.ts": "new",
			"gone.ts": "removed",
			"flat.ts": "same",
			"quiet.ts": "unscored",
		});
	});

	it("only reports a score change when both sides have a score", () => {
		expect(byPath["src/worse.ts"].delta).toBeCloseTo(0.3);
		expect(byPath["woke.ts"].delta).toBeNull();
		expect(byPath["added.ts"].delta).toBeNull();
	});

	it("finds files that crossed into or out of high risk, including new and removed ones", () => {
		const paths = (test: typeof isNewlyHigh) =>
			changes
				.filter(test)
				.map((c) => c.path)
				.sort();
		expect(paths(isNewlyHigh)).toEqual(["added.ts", "src/edge.ts", "src/worse.ts", "woke.ts"]);
		expect(paths(isNoLongerHigh)).toEqual(["better.ts", "gone-high.ts"]);
	});

	it("puts riskier files first and groups them by folder", () => {
		expect(changes.filter((c) => c.kind === "riskier").map((c) => c.path)).toEqual([
			"woke.ts",
			"src/worse.ts",
			"up.ts",
			"src/edge.ts",
			"added.ts",
		]);
		expect(changes.at(-1)?.kind).toBe("same");
		const groups = groupByFolder(changes);
		expect(groups.map((g) => g.dir)).toEqual(["", "src/"]);
		expect(groups[1].files.map((c) => c.name)).toEqual(["worse.ts", "edge.ts"]);
	});
});

describe("mainReason", () => {
	const withShap = (score: number, breakdown: Partial<ShapBreakdown>) => {
		const result = analysis({ "a.ts": score });
		result.fileResults[0].shapBreakdown = { ...shap, ...breakdown };
		return result;
	};
	const before = withShap(0.4, { complexityContrib: 0.9, commitsContrib: 0.1 });
	const after = withShap(0.5, { complexityContrib: 0.2, commitsContrib: 0.6 });

	it("names the factor that pushed the way the score went", () => {
		expect(mainReason(compareAnalyses(before, after)[0])).toBe("how often it changed");
		expect(mainReason(compareAnalyses(after, before)[0])).toBe("how often it changed");
	});

	it("uses the file's own factors when it is new", () => {
		const added = withShap(0.9, { complexityContrib: 0.7, commitsContrib: 0.2 });
		expect(mainReason(compareAnalyses(analysis({}), added)[0])).toBe("its code complexity");
	});
});

describe("factorChanges", () => {
	it("orders factors by how much their push moved", () => {
		const [first, second] = factorChanges(
			{ ...shap, complexityContrib: 0.5, ageContrib: 0.1 },
			{ ...shap, complexityContrib: -0.5, ageContrib: 0.3 },
		);
		expect(first).toMatchObject({ key: "complexityContrib", change: -1 });
		expect(second.key).toBe("ageContrib");
	});
});

describe("runs", () => {
	const runs = [run("now", 1000), run("recent", 950), run("half-year", 819), run("old", 500)];

	it("defaults to the latest run and the closest one without overlap", () => {
		expect(pickRuns(runs)).toMatchObject({ head: { id: "now" }, base: { id: "half-year" } });
		expect(pickRuns(runs.slice(0, 2))).toMatchObject({ base: { id: "recent" } });
		expect(pickRuns(runs.slice(0, 1))).toBeNull();
	});

	it("honours a valid choice and never compares backwards", () => {
		expect(pickRuns(runs, "old", "recent")).toMatchObject({
			head: { id: "recent" },
			base: { id: "old" },
		});
		expect(pickRuns(runs, "now", "recent")?.base.id).not.toBe("now");
		expect(pickRuns(runs, undefined, "old")?.head.id).toBe("now");
	});

	it("warns about older analyses, model changes and overlapping windows", () => {
		expect(comparisonWarnings(run("a", 0), run("b", 180))).toEqual([]);
		expect(comparisonWarnings(run("a", 0), run("b", 180, "m2"))[0]).toMatch(/different/);
		expect(comparisonWarnings(run("a", 0, null), run("b", 180))[0]).toMatch(/older analysis/);
		expect(comparisonWarnings(run("a", 0), run("b", 7))[0]).toMatch(/only 7 days apart/);
	});

	it("proposes a past date whose window does not overlap today's", () => {
		const now = Date.UTC(2026, 11, 31, 1);
		const picked = defaultPastDate(now);
		expect(picked).toBe("2026-07-03");
		const end = Date.parse(`${picked}T23:59:59Z`);
		expect(now - end).toBeGreaterThanOrEqual(180 * DAY * 1000);
	});

	it("shows the chosen day regardless of the viewer's time zone", () => {
		const end = Date.parse("2026-07-03T23:59:59Z") / 1000;
		expect(fmtRunDate(end)).toContain("3");
		expect(runLabel(run("a", 1, null))).toMatch(/abcdef1 · older analysis$/);
	});
});
