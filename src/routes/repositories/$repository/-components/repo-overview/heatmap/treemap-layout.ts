import { hierarchy, treemap, treemapBinary, treemapSquarify } from "d3-hierarchy";
import type { HierarchyRectangularNode } from "d3-hierarchy";
import { useCallback, useMemo, useRef, useState } from "react";

export const TREEMAP_CAP = 500;
export const DIR_LABEL_HEIGHT = 26;

type Box = { x0: number; y0: number; x1: number; y1: number };
export type FileTile<T> = Box & { file: T };
export type DirTile = Box & { name: string };
type Node<T> = { name: string; file?: T; children?: Node<T>[] };

function layout<T extends { name: string; dir: string }>(
	files: T[],
	width: number,
	height: number,
	sortDirs: boolean,
): { tiles: FileTile<T>[]; dirs: DirTile[] } {
	const byDir = new Map<string, Node<T>[]>();
	for (const file of files) {
		const nodes = byDir.get(file.dir) ?? [];
		nodes.push({ name: file.name, file });
		byDir.set(file.dir, nodes);
	}
	const children = [...byDir].map(([name, nodes]) => ({ name, children: nodes }));
	if (sortDirs) children.sort((a, b) => a.name.localeCompare(b.name));

	const root = hierarchy<Node<T>>({ name: "root", children })
		// Flat count — size encodes file count, color encodes risk; complexity weighting caused 6:1 area ratios that crushed small dirs
		.sum((d) => (d.children ? 0 : 1));

	treemap<Node<T>>()
		.size([width, height])
		.paddingOuter(6)
		.paddingTop((n) => (n.depth === 0 ? 6 : DIR_LABEL_HEIGHT))
		.paddingInner(3)
		// Binary at depth 0 gives dirs a 2D grid placement; squarify within each dir keeps files squarish
		.tile((node, x0, y0, x1, y1) => {
			if (node.depth === 0) treemapBinary(node, x0, y0, x1, y1);
			else treemapSquarify(node, x0, y0, x1, y1);
		})(root);

	const box = (n: HierarchyRectangularNode<Node<T>>): Box => ({
		x0: n.x0,
		y0: n.y0,
		x1: n.x1,
		y1: n.y1,
	});
	const rootNode = root as HierarchyRectangularNode<Node<T>>;
	return {
		tiles: rootNode.leaves().map((n) => ({ ...box(n), file: n.data.file as T })),
		dirs: (rootNode.children ?? []).map((n) => ({ ...box(n), name: n.data.name })),
	};
}

/** Lays out up to TREEMAP_CAP files, grouped by folder, to fill the measured container. */
export function useTreemap<T extends { name: string; dir: string }>(files: T[], sortDirs = false) {
	const [width, setWidth] = useState(0);
	const observer = useRef<ResizeObserver | null>(null);

	const ref = useCallback((el: HTMLDivElement | null) => {
		observer.current?.disconnect();
		if (!el) return;
		// Measure now instead of waiting for the observer's first callback, so the first
		// render after navigation already has tiles.
		const w = el.getBoundingClientRect().width;
		if (w > 0) setWidth((prev) => (prev === w ? prev : w));
		observer.current = new ResizeObserver(([entry]) => {
			if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
		});
		observer.current.observe(el);
	}, []);

	// Treemap cap — absolute-positioned tiles can't be virtualized; the first N files are what matters
	const shown = useMemo(() => files.slice(0, TREEMAP_CAP), [files]);
	const height =
		width && shown.length ? Math.max(400, Math.ceil((shown.length * 20000) / width)) : 400;
	const { tiles, dirs } = useMemo(
		() =>
			width && shown.length
				? layout(shown, width, height, sortDirs)
				: { tiles: [], dirs: [] },
		[shown, width, height, sortDirs],
	);

	return { ref, height, tiles, dirs, isCapped: files.length > TREEMAP_CAP };
}
