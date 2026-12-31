import type { AnalysisResult, FileRiskResult, ShapBreakdown } from "./github/model";
import {
	FACTOR_NAME,
	isAtRisk,
	riskBand,
	riskScale,
	type FactorKey,
	type RiskBand,
} from "./interpret";

export type ChangeKind =
	| "newly-risky"
	| "no-longer-risky"
	| "new"
	| "removed"
	| "up"
	| "down"
	| "same"
	| "unscored";

export type FileSide = { file: FileRiskResult; band: RiskBand };

export type FileChange = {
	path: string;
	dir: string;
	name: string;
	kind: ChangeKind;
	/** Score change, null unless both analyses scored the file. */
	delta: number | null;
	base: FileSide | null;
	head: FileSide | null;
};

const KIND_ORDER: ChangeKind[] = [
	"newly-risky",
	"no-longer-risky",
	"new",
	"removed",
	"up",
	"down",
	"unscored",
	"same",
];

const scoreOf = (side: FileSide | null): number | null =>
	side && side.band !== "insufficient" ? side.file.riskScore : null;

function kindOf(base: FileSide | null, head: FileSide | null, delta: number | null): ChangeKind {
	if (!base) return "new";
	if (!head) return "removed";
	const wasRisky = isAtRisk(base.band);
	const isRisky = isAtRisk(head.band);
	if (isRisky && !wasRisky) return "newly-risky";
	// A file that lost its score had no recent changes; that doesn't mean it got safer.
	if (delta == null) return "unscored";
	if (wasRisky && !isRisky) return "no-longer-risky";
	// Scores are shown with two decimals, so a smaller change would read as "+0.00".
	if (Math.abs(delta) < 0.005) return "same";
	return delta > 0 ? "up" : "down";
}

function sidesByPath(analysis: AnalysisResult): Map<string, FileSide> {
	const scale = riskScale(analysis.fileResults, analysis.threshold);
	return new Map(
		analysis.fileResults.map((file) => [
			file.filename,
			{ file, band: riskBand(file.riskScore, file.lowConfidence, scale) },
		]),
	);
}

/** Every file in either analysis, most important change first. */
export function compareAnalyses(base: AnalysisResult, head: AnalysisResult): FileChange[] {
	const before = sidesByPath(base);
	const after = sidesByPath(head);

	const changes = [...new Set([...after.keys(), ...before.keys()])].map((path): FileChange => {
		const b = before.get(path) ?? null;
		const h = after.get(path) ?? null;
		const from = scoreOf(b);
		const to = scoreOf(h);
		const delta = from != null && to != null ? to - from : null;
		const cut = path.lastIndexOf("/") + 1;
		return {
			path,
			dir: path.slice(0, cut),
			name: path.slice(cut),
			kind: kindOf(b, h, delta),
			delta,
			base: b,
			head: h,
		};
	});

	const size = (c: FileChange) => Math.abs(c.delta ?? scoreOf(c.head) ?? scoreOf(c.base) ?? 0);
	return changes.sort(
		(a, b) =>
			KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
			size(b) - size(a) ||
			a.path.localeCompare(b.path),
	);
}

export type FactorChange = {
	key: FactorKey;
	name: string;
	before: number;
	after: number;
	change: number;
};

/** How each factor's push on the score moved (log-odds), largest move first. */
export function factorChanges(base: ShapBreakdown, head: ShapBreakdown): FactorChange[] {
	return (Object.keys(FACTOR_NAME) as FactorKey[])
		.map((key) => ({
			key,
			name: FACTOR_NAME[key],
			before: base[key],
			after: head[key],
			change: head[key] - base[key],
		}))
		.sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
}
