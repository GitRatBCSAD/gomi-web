import type { AnalysisResult, FileRiskResult, ShapBreakdown } from "./github/model";
import {
	FACTOR_NAME,
	FACTOR_PHRASE,
	isAtRisk,
	riskBand,
	riskScale,
	shapFactors,
	type FactorKey,
	type RiskBand,
} from "./interpret";

/** "new" and "removed" are files without high risk; high-risk ones count as riskier or safer. */
export type ChangeKind = "riskier" | "safer" | "new" | "removed" | "unscored" | "same";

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

const KIND_ORDER: ChangeKind[] = ["riskier", "safer", "new", "removed", "unscored", "same"];

const scoreOf = (side: FileSide | null): number | null =>
	side && side.band !== "insufficient" ? side.file.riskScore : null;

const isHigh = (side: FileSide | null): boolean => side != null && isAtRisk(side.band);

function kindOf(base: FileSide | null, head: FileSide | null, delta: number | null): ChangeKind {
	if (!base) return isHigh(head) ? "riskier" : "new";
	if (!head) return isHigh(base) ? "safer" : "removed";
	// A file that lost its score had no recent changes; that doesn't mean it got safer.
	if (delta == null) return isHigh(head) ? "riskier" : "unscored";
	// Scores are shown with two decimals, so a smaller change would read as "+0.00".
	if (Math.abs(delta) >= 0.005) return delta > 0 ? "riskier" : "safer";
	if (isHigh(base) !== isHigh(head)) return isHigh(head) ? "riskier" : "safer";
	return "same";
}

export const isNewlyHigh = (c: FileChange): boolean => isHigh(c.head) && !isHigh(c.base);

export const isNoLongerHigh = (c: FileChange): boolean =>
	c.kind === "safer" && isHigh(c.base) && !isHigh(c.head);

function sidesByPath(analysis: AnalysisResult): Map<string, FileSide> {
	const scale = riskScale(analysis.fileResults, analysis.threshold);
	return new Map(
		analysis.fileResults.map((file) => [
			file.filename,
			{ file, band: riskBand(file.riskScore, file.lowConfidence, scale) },
		]),
	);
}

/** Every file in either analysis: riskier first, and files in both before new or removed ones. */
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

	const oneSided = (c: FileChange) => Number(!c.base || !c.head);
	const size = (c: FileChange) => Math.abs(c.delta ?? scoreOf(c.head) ?? scoreOf(c.base) ?? 0);
	return changes.sort(
		(a, b) =>
			KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
			oneSided(a) - oneSided(b) ||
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

/** The factor that did most to move the score the way it went, as a phrase. */
export function mainReason({ kind, base, head }: FileChange): string | null {
	if (kind !== "riskier" && kind !== "safer") return null;
	const after = head?.file.shapBreakdown;
	if (!after) return null;
	const before = base?.file.shapBreakdown;
	const factor = before
		? factorChanges(before, after).find((f) =>
				kind === "riskier" ? f.change > 0 : f.change < 0,
			)
		: shapFactors(after).find((f) => f.raises);
	return factor ? FACTOR_PHRASE[factor.key] : null;
}

/** Groups changes by folder, keeping their order, so the most important folder comes first. */
export function groupByFolder(changes: FileChange[]): { dir: string; files: FileChange[] }[] {
	const folders = new Map<string, FileChange[]>();
	for (const change of changes) {
		const files = folders.get(change.dir);
		if (files) files.push(change);
		else folders.set(change.dir, [change]);
	}
	return [...folders].map(([dir, files]) => ({ dir, files }));
}
