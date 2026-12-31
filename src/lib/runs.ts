import type { AnalysisRun } from "./github/model";

const DAY = 24 * 60 * 60;
/** Length of the analysis window; matches DEFAULT_WINDOW_DAYS in the microservice. */
export const WINDOW_DAYS = 180;

/** UTC, because past analyses end at midnight UTC of the chosen day. */
export function fmtRunDate(unixSeconds: number): string {
	return new Date(unixSeconds * 1000).toLocaleDateString(undefined, {
		month: "short",
		day: "numeric",
		year: "numeric",
		timeZone: "UTC",
	});
}

/** Runs saved before model versions were recorded also have inflated change counts. */
export const isOlderRun = (run: Pick<AnalysisRun, "modelVersion">): boolean => !run.modelVersion;

export function runLabel(run: AnalysisRun): string {
	const label = `${fmtRunDate(run.windowEnd)} · ${run.headSha.slice(0, 7)}`;
	return isOlderRun(run) ? `${label} · older analysis` : label;
}

/** The latest date whose window doesn't overlap the one ending today, as YYYY-MM-DD. */
export function defaultPastDate(now = Date.now()): string {
	return new Date(now - (WINDOW_DAYS + 1) * DAY * 1000).toISOString().slice(0, 10);
}

/**
 * The two runs to compare. `runs` is latest window first. Without a valid choice, head is
 * the latest run and base is the closest earlier one whose window doesn't overlap it.
 */
export function pickRuns(
	runs: AnalysisRun[],
	baseId?: string,
	headId?: string,
): { base: AnalysisRun; head: AnalysisRun } | null {
	if (runs.length < 2) return null;
	const chosen = runs.findIndex((r) => r.id === headId);
	const headIndex = chosen >= 0 && chosen < runs.length - 1 ? chosen : 0;
	const head = runs[headIndex];
	const earlier = runs.slice(headIndex + 1);
	const base =
		earlier.find((r) => r.id === baseId) ??
		earlier.find((r) => head.windowEnd - r.windowEnd >= WINDOW_DAYS * DAY) ??
		earlier[earlier.length - 1];
	return { base, head };
}

export function comparisonWarnings(base: AnalysisRun, head: AnalysisRun): string[] {
	const warnings: string[] = [];
	if (isOlderRun(base) || isOlderRun(head)) {
		warnings.push(
			"One of these is an older analysis that can overcount changes to files. Reanalyze that date for a fair comparison.",
		);
	} else if (base.modelVersion !== head.modelVersion) {
		warnings.push(
			"These analyses used different versions of the model, so some differences come from the model and not the code.",
		);
	}
	const gapDays = Math.round((head.windowEnd - base.windowEnd) / DAY);
	if (head.windowEnd - base.windowEnd < WINDOW_DAYS * DAY) {
		warnings.push(
			`These analyses are only ${gapDays} ${gapDays === 1 ? "day" : "days"} apart, so their 6-month windows share many of the same changes and differences will look small.`,
		);
	}
	return warnings;
}
