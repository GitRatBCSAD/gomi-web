import type { JSX } from "react";

import { P } from "@/components/typography";
import { factorChanges, type FileChange } from "@/lib/compare";

import { fmtDelta } from "./change-kinds";

export function FactorChanges({ change }: { change: FileChange }): JSX.Element | null {
	const before = change.base?.file.shapBreakdown;
	const after = change.head?.file.shapBreakdown;
	if (!before || !after) return null;
	const factors = factorChanges(before, after);
	const largest = Math.max(...factors.map((f) => Math.abs(f.change)), 0.01);

	return (
		<details>
			<summary className="text-muted-foreground hover:text-foreground cursor-pointer text-sm">
				Show everything that moved the score
			</summary>
			<P className="text-muted-foreground mt-2 text-sm">
				Bars right of the line push risk up compared with before, bars left push it down.
			</P>
			<ul className="mt-2">
				{factors.map((f) => {
					const raises = f.change > 0;
					const color =
						Math.abs(f.change) < 0.005
							? "var(--muted-foreground)"
							: raises
								? "var(--risk-very-high-ink)"
								: "var(--change-better-ink)";
					return (
						<li
							key={f.key}
							className="grid grid-cols-[1fr_4rem] items-center gap-x-4 gap-y-1 border-b py-2.5 text-sm last:border-0 sm:grid-cols-[13rem_1fr_4rem]"
						>
							<span>{f.name}</span>
							<div
								className="relative col-span-2 row-start-2 h-2 sm:col-span-1 sm:row-start-auto"
								aria-hidden="true"
							>
								<span className="bg-muted-foreground absolute inset-y-[-4px] left-1/2 w-0.5 -translate-x-1/2" />
								<div
									className="absolute h-2 rounded-[2px]"
									style={{
										width: `${(Math.abs(f.change) / largest) * 50}%`,
										left: raises ? "50%" : undefined,
										right: raises ? undefined : "50%",
										backgroundColor: color,
									}}
								/>
							</div>
							<span className="text-right font-mono tabular-nums" style={{ color }}>
								{fmtDelta(f.change)}
							</span>
						</li>
					);
				})}
			</ul>
			<P className="text-muted-foreground mt-2 text-xs">
				Numbers are in the model's internal units (log-odds). Some factors are ranked
				against the rest of the repository, so they can move even if this file didn't.
			</P>
		</details>
	);
}
