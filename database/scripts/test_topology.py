"""Tests for path network noding (stdlib unittest).

Run: python3 -m unittest discover -s database/scripts -p "test_*.py"
"""

from __future__ import annotations

import unittest

from topology import node_lines, node_network, split_at_shared_vertices

# ~1 m in degrees of longitude/latitude near the UAGRM campus.
DEG_PER_M = 1 / 111_320


def lon(m: float) -> float:
    return round(-63.19 + m * DEG_PER_M, 7)


def lat(m: float) -> float:
    return round(-17.77 + m * DEG_PER_M, 7)


def pt(x_m: float, y_m: float) -> list[float]:
    return [lon(x_m), lat(y_m)]


def endpoints(lines: list[list[list[float]]]) -> list[tuple[float, float]]:
    return [tuple(p) for line in lines for p in (line[0], line[-1])]


class NodeLinesTest(unittest.TestCase):
    def test_crossing_lines_share_the_intersection_vertex(self) -> None:
        horizontal = [pt(0, 0), pt(100, 0)]
        vertical = [pt(50, -50), pt(50, 50)]

        noded = node_lines([horizontal, vertical])

        shared = set(map(tuple, noded[0])) & set(map(tuple, noded[1]))
        self.assertEqual(len(shared), 1)
        self.assertEqual(len(noded[0]), 3)
        self.assertEqual(len(noded[1]), 3)

    def test_t_junction_endpoint_is_snapped_onto_the_other_line(self) -> None:
        main = [pt(0, 0), pt(100, 0)]
        branch = [pt(40, 50), pt(40, 0.6)]  # stops 0.6 m short of main

        noded = node_lines([main, branch], tol_m=1.0)

        self.assertEqual(len(noded[0]), 3)
        self.assertEqual(noded[1][-1], noded[0][1])
        self.assertEqual(noded[1][0], branch[0])

    def test_endpoint_close_to_a_vertex_snaps_to_that_vertex(self) -> None:
        main = [pt(0, 0), pt(40, 0), pt(100, 0)]
        branch = [pt(40.5, 50), pt(40.5, 0.5)]

        noded = node_lines([main, branch], tol_m=1.0)

        self.assertEqual(noded[0], main)
        self.assertEqual(noded[1][-1], main[1])

    def test_gaps_beyond_tolerance_are_not_bridged(self) -> None:
        main = [pt(0, 0), pt(100, 0)]
        branch = [pt(40, 50), pt(40, 5)]  # 5 m gap: needs human review

        noded = node_lines([main, branch], tol_m=1.0)

        self.assertEqual(noded, [main, branch])

    def test_connected_endpoint_near_another_line_is_not_moved(self) -> None:
        main = [pt(0, 0), pt(100, 0)]
        stub_a = [pt(40, 50), pt(40, 0.6)]  # connected to stub_b, not dangling
        stub_b = [pt(40.5, 1.2), pt(40, 0.6)]  # short piece ending at the shared node

        noded = node_lines([main, stub_a, stub_b], tol_m=1.0)

        self.assertEqual(noded, [main, stub_a, stub_b])

    def test_noding_is_idempotent(self) -> None:
        lines = [
            [pt(0, 0), pt(100, 0)],
            [pt(50, -50), pt(50, 50)],
            [pt(20, 40), pt(20, 0.5)],
            [pt(80, 30), pt(80.4, 0.4)],
        ]

        once = [segment for _, segment in node_network(lines)]
        twice = [segment for _, segment in node_network(once)]

        self.assertEqual(once, twice)

    def test_already_connected_network_is_unchanged(self) -> None:
        a = [pt(0, 0), pt(50, 0)]
        b = [pt(50, 0), pt(100, 0)]
        c = [pt(50, 0), pt(50, 50)]

        self.assertEqual(node_lines([a, b, c]), [a, b, c])

    def test_split_after_noding_connects_both_lines(self) -> None:
        horizontal = [pt(0, 0), pt(100, 0)]
        vertical = [pt(50, -50), pt(50, 50)]

        segments = split_at_shared_vertices(node_lines([horizontal, vertical]))

        self.assertEqual(len(segments), 4)
        ends = endpoints(segments)
        crossing = (lon(50), lat(0))
        self.assertEqual(ends.count(crossing), 4)


if __name__ == "__main__":
    unittest.main()
