import type { ChangeKind, FileSide } from "@/lib/compare";
import { RISK_BANDS } from "@/lib/interpret";

export type ChangeInfo = {
	label: string;
	meaning: string;
	/** Undefined: drawn with the "no score" hatch. */
	fill?: string;
	text: string;
	ink: string;
};

const NEUTRAL = {
	fill: "var(--risk-low-fill)",
	text: "var(--risk-low-text)",
	ink: "var(--risk-low-ink)",
};
const HATCHED = { text: "var(--risk-none-text)", ink: "var(--risk-none-text)" };

export const CHANGE_INFO: Record<ChangeKind, ChangeInfo> = {
	"newly-risky": {
		label: "Newly needs attention",
		meaning: "It is now above the model's warning line and wasn't before.",
		fill: "var(--risk-very-high-fill)",
		text: "var(--risk-very-high-text)",
		ink: "var(--risk-very-high-ink)",
	},
	up: {
		label: "Risk went up",
		meaning: "The score rose without crossing the warning line.",
		fill: "var(--risk-very-high-tint)",
		text: "var(--risk-very-high-ink)",
		ink: "var(--risk-very-high-ink)",
	},
	same: { label: "No change", meaning: "The score is the same.", ...NEUTRAL },
	down: {
		label: "Risk went down",
		meaning: "The score fell without crossing the warning line.",
		fill: "var(--change-better-tint)",
		text: "var(--change-better-ink)",
		ink: "var(--change-better-ink)",
	},
	"no-longer-risky": {
		label: "No longer needs attention",
		meaning: "It was above the model's warning line and isn't anymore.",
		fill: "var(--change-better-fill)",
		text: "var(--change-better-text)",
		ink: "var(--change-better-ink)",
	},
	new: {
		label: "New file",
		meaning: "It is only in the later analysis. A renamed file also shows up as new.",
		fill: "var(--risk-moderate-tint)",
		text: "var(--risk-moderate-ink)",
		ink: "var(--risk-moderate-ink)",
	},
	removed: {
		label: "Removed file",
		meaning: "It is only in the earlier analysis. A renamed file also shows up as removed.",
		...HATCHED,
	},
	unscored: {
		label: "Can't compare",
		meaning: "At least one analysis had no recent changes to score this file on.",
		...HATCHED,
	},
};

export type ChangeFilter = "all" | "newly-risky" | "no-longer-risky" | "new" | "removed";

export const CHANGE_FILTERS: { key: ChangeFilter; label: string }[] = [
	{ key: "all", label: "All files" },
	{ key: "newly-risky", label: "Newly needs attention" },
	{ key: "no-longer-risky", label: "No longer needs attention" },
	{ key: "new", label: "New" },
	{ key: "removed", label: "Removed" },
];

export const fmtDelta = (delta: number): string =>
	Math.abs(delta) < 0.005 ? "0.00" : `${delta > 0 ? "+" : "−"}${Math.abs(delta).toFixed(2)}`;

/** A file's level and score in one analysis, e.g. "High risk (0.71)". */
export function sideText(side: FileSide | null): string {
	if (!side) return "Not in this analysis";
	const { label } = RISK_BANDS[side.band];
	if (side.band === "insufficient" || side.file.riskScore == null) return "No score";
	return `${label} risk (${side.file.riskScore.toFixed(2)})`;
}
