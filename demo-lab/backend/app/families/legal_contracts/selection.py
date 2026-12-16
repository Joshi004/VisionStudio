"""Choosing the suite's contracts and its quick tier (Demo_lab_mvp_implementation_phases.md
CL-002), with a recorded seed so the same data always gives the same choice.

Every list is sorted by name before it is shuffled, so the result depends only on the candidates
and the seed, never on the order files were read in.

- **The suite:** half that renew (every contract with a derived deadline first, then contracts
  with a stated renewal term and notice period, filling the length buckets the first group leaves
  thin), and half with no renewal, spread across the buckets. A shortfall in one group or bucket
  is filled from what is left.
- **The quick tier:** a few with a derived deadline, a few with no renewal, and an even spread
  across the buckets.
"""

from __future__ import annotations

import math
import random
from collections import Counter
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass


@dataclass(frozen=True)
class Candidate:
    name: str  # unique; also the sort key
    bucket: str
    group: str  # derived / renews / no_renewal / other


Pools = dict[str, list[Candidate]]  # by bucket, each in draw order


def _pools(candidates: Iterable[Candidate], buckets: Sequence[str], rng: random.Random) -> Pools:
    pools: Pools = {bucket: [] for bucket in buckets}
    for candidate in sorted(candidates, key=lambda c: c.name):
        pools[candidate.bucket].append(candidate)
    for bucket in buckets:
        rng.shuffle(pools[bucket])
    return pools


def _take(
    pools: Pools,
    buckets: Sequence[str],
    count: int,
    counts: Counter[str],
    accept: Callable[[Candidate], bool],
    per_bucket_max: int | None = None,
) -> list[Candidate]:
    """Takes up to `count` accepted candidates, each time from the bucket that has the fewest so
    far (`counts`, updated in place); ties go to the earlier bucket.
    """
    taken: list[Candidate] = []
    while len(taken) < count:
        open_buckets = [
            bucket
            for bucket in buckets
            if (per_bucket_max is None or counts[bucket] < per_bucket_max)
            and any(accept(c) for c in pools[bucket])
        ]
        if not open_buckets:
            break
        bucket = min(open_buckets, key=lambda b: (counts[b], buckets.index(b)))
        candidate = next(c for c in pools[bucket] if accept(c))
        pools[bucket].remove(candidate)
        counts[bucket] += 1
        taken.append(candidate)
    return taken


def _in_group(group: str) -> Callable[[Candidate], bool]:
    return lambda candidate: candidate.group == group


def choose_suite(
    candidates: Iterable[Candidate], *, size: int, seed: int, buckets: Sequence[str]
) -> list[Candidate]:
    rng = random.Random(seed)
    pools = _pools(candidates, buckets, rng)
    renew_target = size // 2

    renew_counts: Counter[str] = Counter()
    chosen = _take(pools, buckets, renew_target, renew_counts, _in_group("derived"))
    chosen += _take(pools, buckets, renew_target - len(chosen), renew_counts, _in_group("renews"))
    chosen += _take(pools, buckets, size - len(chosen), Counter(), _in_group("no_renewal"))
    # Not enough in the groups above: fill with whatever is left, still spread.
    chosen += _take(pools, buckets, size - len(chosen), Counter(), lambda _: True)
    return sorted(chosen, key=lambda c: c.name)


def quick_limits(size: int, bucket_count: int) -> tuple[int, int]:
    """The fewest and most cases per bucket in a quick tier of `size`."""
    return size // bucket_count, math.ceil(size / bucket_count)


def choose_quick(
    chosen: Iterable[Candidate],
    *,
    size: int,
    seed: int,
    buckets: Sequence[str],
    min_derived: int,
    min_no_renewal: int,
) -> list[Candidate]:
    rng = random.Random(seed + 1)  # a stream of its own, not the suite's
    pools = _pools(chosen, buckets, rng)
    _, most = quick_limits(size, len(buckets))
    counts: Counter[str] = Counter()
    quick = _take(pools, buckets, min_derived, counts, _in_group("derived"), most)
    quick += _take(pools, buckets, min_no_renewal, counts, _in_group("no_renewal"), most)
    quick += _take(pools, buckets, size - len(quick), counts, lambda _: True, most)
    return sorted(quick, key=lambda c: c.name)


def quick_problems(
    quick: Sequence[Candidate],
    *,
    size: int,
    buckets: Sequence[str],
    min_derived: int,
    min_no_renewal: int,
) -> list[str]:
    """The quick tier's rules it breaks, in plain words. Empty when it keeps them all."""
    problems: list[str] = []
    if len(quick) != size:
        problems.append(f"It has {len(quick)} cases, not {size}.")
    fewest, most = quick_limits(size, len(buckets))
    counts = Counter(c.bucket for c in quick)
    for bucket in buckets:
        if not fewest <= counts[bucket] <= most:
            problems.append(f"Bucket {bucket} has {counts[bucket]} cases, not {fewest} to {most}.")
    groups = Counter(c.group for c in quick)
    if groups["derived"] < min_derived:
        problems.append(
            f"Only {groups['derived']} have a derived deadline (at least {min_derived})."
        )
    if groups["no_renewal"] < min_no_renewal:
        problems.append(
            f"Only {groups['no_renewal']} have no renewal term (at least {min_no_renewal})."
        )
    return problems
