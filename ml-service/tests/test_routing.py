import itertools
import random
import unittest

from api.routing import haversine_km, nearest_neighbor, optimize_order, path_length_km


class HaversineTest(unittest.TestCase):
    def test_zero_and_symmetry(self):
        a, b = (12.9716, 77.5946), (13.0358, 77.5970)
        self.assertEqual(haversine_km(a, a), 0)
        self.assertAlmostEqual(haversine_km(a, b), haversine_km(b, a))

    def test_one_degree_latitude_is_about_111_km(self):
        self.assertAlmostEqual(haversine_km((0, 0), (1, 0)), 111.19, places=1)


class OrderTest(unittest.TestCase):
    def test_small_inputs_unchanged(self):
        self.assertEqual(optimize_order([]), [])
        self.assertEqual(optimize_order([(0, 0)]), [0])
        self.assertEqual(optimize_order([(0, 0), (1, 1)]), [0, 1])

    def test_points_on_a_line_are_visited_in_order(self):
        pts = [(0, 0), (0, 0.3), (0, 0.1), (0, 0.4), (0, 0.2)]
        self.assertEqual(optimize_order(pts), [0, 2, 4, 1, 3])

    def test_start_is_fixed_and_every_point_visited_once(self):
        rng = random.Random(1)
        pts = [(12.9 + rng.random() * 0.2, 77.5 + rng.random() * 0.2) for _ in range(30)]
        for closed in (False, True):
            order = optimize_order(pts, closed)
            self.assertEqual(order[0], 0)
            self.assertEqual(sorted(order), list(range(30)))

    def test_never_worse_than_nearest_neighbor(self):
        rng = random.Random(7)
        for _ in range(20):
            pts = [(rng.random(), rng.random()) for _ in range(12)]
            for closed in (False, True):
                nn = path_length_km(pts, nearest_neighbor(pts), closed)
                opt = path_length_km(pts, optimize_order(pts, closed), closed)
                self.assertLessEqual(opt, nn + 1e-9)

    def test_matches_brute_force_on_small_instances(self):
        rng = random.Random(3)
        for _ in range(10):
            pts = [(rng.random(), rng.random()) for _ in range(6)]
            best = min(
                path_length_km(pts, [0, *perm], False) for perm in itertools.permutations(range(1, 6))
            )
            got = path_length_km(pts, optimize_order(pts), False)
            # 2-opt is a heuristic; on 6 points it should land within 10% of optimal.
            self.assertLessEqual(got, best * 1.10)

    def test_deterministic(self):
        pts = [(0, 0), (1, 1), (1, 0), (0, 1), (0.5, 0.5)]
        self.assertEqual(optimize_order(pts), optimize_order(list(pts)))


if __name__ == "__main__":
    unittest.main()
