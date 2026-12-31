import type { JSX } from "react";

import { P } from "@/components/typography";

import { DIR_LABEL_HEIGHT, type DirTile } from "./treemap-layout";

export function TreemapDirLabel({ dir }: { dir: DirTile }): JSX.Element {
	return (
		<div
			className="pointer-events-none absolute px-1"
			style={{
				left: dir.x0,
				top: dir.y0,
				width: dir.x1 - dir.x0,
				height: dir.y1 - dir.y0,
			}}
		>
			<P
				className="text-muted-foreground flex items-center truncate font-mono text-xs"
				style={{ height: DIR_LABEL_HEIGHT }}
			>
				{dir.name || "./"}
			</P>
		</div>
	);
}
