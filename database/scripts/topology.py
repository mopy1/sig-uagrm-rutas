"""Path network noding for the walking graph (stdlib only).

OSM ways often cross or meet in a "T" without sharing a vertex. pgRouting's
`armar_red()` only links line endpoints, so those paths end up disconnected.
`node_lines` inserts the missing shared vertices:

- proper crossings between two lines get the intersection vertex on both;
- a line endpoint lying within `tol_m` of another line is snapped onto it
  (onto an existing vertex when one is that close, else onto the segment,
  inserting the projected point there).

Gaps larger than `tol_m` are never bridged: they need human review in QGIS
or field verification, never invented geometry.

`split_indexed` then cuts every line at interior vertices shared with
another line, so each piece runs from node to node.
"""

from __future__ import annotations

import math
from collections import defaultdict

Coord = list[float]
Line = list[Coord]

EARTH_RADIUS_M = 6_371_008.8
COORD_DECIMALS = 7
SNAP_DECIMALS = 5  # same 0.00001 deg grid used by armar_red()
DEFAULT_TOLERANCE_M = 1.0
_GRID_CELL_M = 25.0
# Only degenerate pieces are dropped: removing a real short edge would
# disconnect its two nodes.
MIN_SEGMENT_M = 0.01
_EPS = 1e-9
_VERTEX_REUSE_M = 0.05
_MAX_PASSES = 5


def snap_key(p: Coord) -> tuple[float, float]:
    return (round(float(p[0]), SNAP_DECIMALS), round(float(p[1]), SNAP_DECIMALS))


class _Projector:
    """Local equirectangular projection to metres around the data centroid."""

    def __init__(self, lines: list[Line]) -> None:
        lats = [p[1] for line in lines for p in line] or [0.0]
        self.kx = math.radians(1) * EARTH_RADIUS_M * math.cos(math.radians(sum(lats) / len(lats)))
        self.ky = math.radians(1) * EARTH_RADIUS_M

    def to_m(self, p: Coord) -> tuple[float, float]:
        return (p[0] * self.kx, p[1] * self.ky)

    def to_deg(self, x: float, y: float) -> Coord:
        return [round(x / self.kx, COORD_DECIMALS), round(y / self.ky, COORD_DECIMALS)]


def _cells(ax: float, ay: float, bx: float, by: float, pad: float) -> list[tuple[int, int]]:
    x0 = math.floor((min(ax, bx) - pad) / _GRID_CELL_M)
    x1 = math.floor((max(ax, bx) + pad) / _GRID_CELL_M)
    y0 = math.floor((min(ay, by) - pad) / _GRID_CELL_M)
    y1 = math.floor((max(ay, by) + pad) / _GRID_CELL_M)
    return [(i, j) for i in range(x0, x1 + 1) for j in range(y0, y1 + 1)]


def _project_point(px, py, ax, ay, bx, by) -> tuple[float, float]:
    """Return (t, distance) of point P projected onto segment AB."""
    dx, dy = bx - ax, by - ay
    len2 = dx * dx + dy * dy
    t = 0.0 if len2 == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / len2))
    qx, qy = ax + t * dx, ay + t * dy
    return t, math.hypot(px - qx, py - qy)


def node_lines(lines: list[Line], tol_m: float = DEFAULT_TOLERANCE_M) -> list[Line]:
    proj = _Projector(lines)
    pts_m = [[proj.to_m(p) for p in line] for line in lines]

    # Spatial grid of segments: (line index, segment index)
    grid: dict[tuple[int, int], list[tuple[int, int]]] = defaultdict(list)
    for li, line in enumerate(pts_m):
        for si in range(len(line) - 1):
            (ax, ay), (bx, by) = line[si], line[si + 1]
            for cell in _cells(ax, ay, bx, by, tol_m):
                grid[cell].append((li, si))

    insertions: dict[int, list[tuple[int, float, Coord]]] = defaultdict(list)
    endpoint_moves: dict[tuple[int, int], Coord] = {}

    # Vertices already shared by >= 2 lines are network nodes and never move.
    vertex_lines: dict[tuple[float, ...], set[int]] = defaultdict(set)
    for li, line in enumerate(lines):
        for p in line:
            vertex_lines[tuple(p)].add(li)

    # 1) Dangling endpoints within tolerance of another line (T-junctions).
    for li, line in enumerate(pts_m):
        for end in (0, len(line) - 1):
            if len(vertex_lines[tuple(lines[li][end])]) > 1:
                continue
            px, py = line[end]
            best: tuple[float, int, int, float] | None = None
            seen: set[tuple[int, int]] = set()
            for cell in _cells(px, py, px, py, tol_m):
                for lj, sj in grid.get(cell, ()):
                    if lj == li or (lj, sj) in seen:
                        continue
                    seen.add((lj, sj))
                    (ax, ay), (bx, by) = pts_m[lj][sj], pts_m[lj][sj + 1]
                    t, d = _project_point(px, py, ax, ay, bx, by)
                    if d <= tol_m and (best is None or d < best[0]):
                        best = (d, lj, sj, t)
            if best is None:
                continue
            d, lj, sj, t = best
            # Prefer the nearest existing vertex of the other line within tolerance.
            vi = min((sj, sj + 1), key=lambda k: math.dist((px, py), pts_m[lj][k]))
            if math.dist((px, py), pts_m[lj][vi]) <= tol_m:
                endpoint_moves[(li, end)] = list(lines[lj][vi])
            else:
                (ax, ay), (bx, by) = pts_m[lj][sj], pts_m[lj][sj + 1]
                target = proj.to_deg(ax + t * (bx - ax), ay + t * (by - ay))
                endpoint_moves[(li, end)] = target
                insertions[lj].append((sj, t, target))

    # 2) Proper crossings between segments of different lines.
    checked: set[tuple[int, int, int, int]] = set()
    for bucket in grid.values():
        for a_idx in range(len(bucket)):
            li, si = bucket[a_idx]
            for b_idx in range(a_idx + 1, len(bucket)):
                lj, sj = bucket[b_idx]
                if li == lj:
                    continue
                key = (li, si, lj, sj) if (li, si) < (lj, sj) else (lj, sj, li, si)
                if key in checked:
                    continue
                checked.add(key)
                (ax, ay), (bx, by) = pts_m[li][si], pts_m[li][si + 1]
                (cx, cy), (dx, dy) = pts_m[lj][sj], pts_m[lj][sj + 1]
                rx, ry, sx, sy = bx - ax, by - ay, dx - cx, dy - cy
                denom = rx * sy - ry * sx
                if abs(denom) < _EPS:
                    continue
                t = ((cx - ax) * sy - (cy - ay) * sx) / denom
                u = ((cx - ax) * ry - (cy - ay) * rx) / denom
                if not (_EPS < t < 1 - _EPS and _EPS < u < 1 - _EPS):
                    continue  # touching at a vertex is handled by the split step
                ix, iy = ax + t * rx, ay + t * ry
                # Reuse an existing vertex when the crossing is practically on it,
                # so rounding never creates near-duplicate nodes.
                ends = [(li, si), (li, si + 1), (lj, sj), (lj, sj + 1)]
                near = min(ends, key=lambda e: math.dist((ix, iy), pts_m[e[0]][e[1]]))
                if math.dist((ix, iy), pts_m[near[0]][near[1]]) <= _VERTEX_REUSE_M:
                    target = list(lines[near[0]][near[1]])
                else:
                    target = proj.to_deg(ix, iy)
                if target not in (lines[li][si], lines[li][si + 1]):
                    insertions[li].append((si, t, target))
                if target not in (lines[lj][sj], lines[lj][sj + 1]):
                    insertions[lj].append((sj, u, target))

    # 3) Apply endpoint moves and vertex insertions.
    result: list[Line] = []
    for li, line in enumerate(lines):
        new_line = [list(p) for p in line]
        for (lj, end), target in endpoint_moves.items():
            if lj == li:
                new_line[end] = list(target)
        out: Line = []
        by_segment: dict[int, list[tuple[float, Coord]]] = defaultdict(list)
        for si, t, target in insertions.get(li, ()):
            by_segment[si].append((t, target))
        for si, p in enumerate(new_line):
            if not out or out[-1] != p:
                out.append(p)
            for _, target in sorted(by_segment.get(si, ()), key=lambda it: it[0]):
                if out[-1] != target:
                    out.append(list(target))
        if len(out) >= 2:
            result.append(out)
        else:
            result.append([list(p) for p in line])
    return result


def split_indexed(lines: list[Line]) -> list[tuple[int, Line]]:
    """Split lines at interior vertices shared with other lines.

    Returns (source line index, segment) pairs so callers keep attributes.
    """
    vertex_line_count: dict[tuple[float, float], int] = defaultdict(int)
    for line in lines:
        for key in {snap_key(p) for p in line}:
            vertex_line_count[key] += 1

    segments: list[tuple[int, Line]] = []
    for idx, line in enumerate(lines):
        current: Line = [line[0]]
        for p in line[1:-1]:
            current.append(p)
            if vertex_line_count[snap_key(p)] > 1:
                segments.append((idx, current))
                current = [p]
        current.append(line[-1])
        if len(current) >= 2:
            segments.append((idx, current))
    return segments


def split_at_shared_vertices(lines: list[Line]) -> list[Line]:
    return [segment for _, segment in split_indexed(lines)]


def node_network(
    lines: list[Line], tol_m: float = DEFAULT_TOLERANCE_M
) -> list[tuple[int, Line]]:
    """Node and split until stable, so re-running it changes nothing.

    Returns (source line index, segment) pairs for attribute lookup.
    """
    sources = list(range(len(lines)))
    current = [list(map(list, line)) for line in lines]
    for _ in range(_MAX_PASSES):
        pairs = split_indexed(node_lines(current, tol_m))
        segments = [segment for _, segment in pairs]
        sources = [sources[idx] for idx, _ in pairs]
        if segments == current:
            break
        current = segments
    return list(zip(sources, current))
