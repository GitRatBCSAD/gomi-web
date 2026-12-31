import type { ChangeKind } from "@/lib/compare";

export const CHANGE_MARK: Record<ChangeKind, { mark: string; label: string; ink: string }> = {
	riskier: { mark: "▲", label: "Riskier", ink: "var(--risk-very-high-ink)" },
	safer: { mark: "▼", label: "Safer", ink: "var(--change-better-ink)" },
	new: { mark: "•", label: "New file", ink: "var(--muted-foreground)" },
	removed: { mark: "•", label: "Removed file", ink: "var(--muted-foreground)" },
	unscored: { mark: "", label: "Can't compare", ink: "var(--muted-foreground)" },
	same: { mark: "", label: "Unchanged", ink: "var(--muted-foreground)" },
};

/** Kinds left out of the diff until asked for, like unchanged lines in git diff. */
export const isHidden = (kind: ChangeKind): boolean => kind === "same" || kind === "unscored";

export const fmtDelta = (delta: number): string =>
	Math.abs(delta) < 0.005 ? "0.00" : `${delta > 0 ? "+" : "−"}${Math.abs(delta).toFixed(2)}`;
