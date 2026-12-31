import { useState, type JSX } from "react";

import { P } from "@/components/typography";
import { Button } from "@/components/ui/button";
import type { FileChange } from "@/lib/compare";

import { CHANGE_INFO, fmtDelta, sideText } from "./change-kinds";

const PAGE_SIZE = 100;

export function ChangeList(props: {
	changes: FileChange[];
	onSelect: (path: string) => void;
}): JSX.Element {
	const [limit, setLimit] = useState(PAGE_SIZE);
	const remaining = props.changes.length - limit;

	return (
		<div className="w-full overflow-x-auto">
			<table className="w-full min-w-[640px] text-sm">
				<thead>
					<tr className="border-border text-muted-foreground border-b text-left">
						<th className="px-4 py-2.5 font-medium">File</th>
						<th className="px-4 py-2.5 font-medium">What changed</th>
						<th className="px-4 py-2.5 font-medium">Before</th>
						<th className="px-4 py-2.5 font-medium">After</th>
						<th className="px-4 py-2.5 text-right font-medium">Score change</th>
					</tr>
				</thead>
				<tbody>
					{props.changes.slice(0, limit).map((c) => {
						const info = CHANGE_INFO[c.kind];
						return (
							<tr
								key={c.path}
								className="border-border/40 hover:bg-muted/30 border-b last:border-0"
							>
								<td className="px-4 py-3">
									<button
										type="button"
										onClick={() => props.onSelect(c.path)}
										className="cursor-pointer text-left hover:underline"
									>
										<span className="text-foreground block leading-tight font-medium">
											{c.name}
										</span>
										{c.dir && (
											<span className="text-muted-foreground mt-0.5 block font-mono text-xs">
												{c.dir}
											</span>
										)}
									</button>
								</td>
								<td className="px-4 py-3 font-medium" style={{ color: info.ink }}>
									{info.label}
								</td>
								<td className="text-muted-foreground px-4 py-3">
									{sideText(c.base)}
								</td>
								<td className="px-4 py-3">{sideText(c.head)}</td>
								<td className="px-4 py-3 text-right font-mono tabular-nums">
									{c.delta != null ? fmtDelta(c.delta) : "n/a"}
								</td>
							</tr>
						);
					})}
				</tbody>
			</table>
			{remaining > 0 && (
				<div className="flex items-center justify-center gap-3 p-4">
					<P className="text-muted-foreground text-sm">{remaining} more files</P>
					<Button variant="outline" size="sm" onClick={() => setLimit(limit + PAGE_SIZE)}>
						Show more
					</Button>
				</div>
			)}
		</div>
	);
}
