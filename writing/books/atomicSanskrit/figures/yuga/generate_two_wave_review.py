#!/usr/bin/env python3
"""Plot the two-wave chronology proposal separately from the older diagram."""

import argparse
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.ticker import FuncFormatter


LONG_PERIOD = 25_600
SHORT_PERIOD = 2_556
SHORT_AMPLITUDE = 0.2
LONG_TROUGH = 0
SHORT_TROUGH = 0
OUTPUT = Path(__file__).resolve().parent / "yuga_two_wave_review"


def components(t):
    long = -np.cos(2 * np.pi * (t - LONG_TROUGH) / LONG_PERIOD)
    short = -SHORT_AMPLITUDE * np.cos(
        2 * np.pi * (t - SHORT_TROUGH) / SHORT_PERIOD
    )
    return long, short


def derivative(t):
    return (
        2 * np.pi / LONG_PERIOD
        * np.sin(2 * np.pi * (t - LONG_TROUGH) / LONG_PERIOD)
        + SHORT_AMPLITUDE * 2 * np.pi / SHORT_PERIOD
        * np.sin(2 * np.pi * (t - SHORT_TROUGH) / SHORT_PERIOD)
    )


def minima(start, end):
    # Bracket negative-to-positive derivative crossings, then refine each root.
    grid = np.linspace(start, end, 30_001)
    slope = derivative(grid)
    roots = []
    for i in np.flatnonzero((slope[:-1] < 0) & (slope[1:] >= 0)):
        left, right = grid[i], grid[i + 1]
        for _ in range(45):
            midpoint = (left + right) / 2
            if derivative(midpoint) < 0:
                left = midpoint
            else:
                right = midpoint
        roots.append((left + right) / 2)
    return np.array(roots)


def main():
    global SHORT_AMPLITUDE, LONG_TROUGH, SHORT_TROUGH, OUTPUT
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--equal-depth", action="store_true",
                        help="Fit equal minima at t=-2500 and t=0 with fixed periods.")
    args = parser.parse_args()
    if args.equal_depth:
        half_gap = 1250
        LONG_TROUGH = -half_gap
        SHORT_TROUGH = -half_gap + SHORT_PERIOD / 2
        wl, ws = 2 * np.pi / LONG_PERIOD, 2 * np.pi / SHORT_PERIOD
        # Symmetry guarantees equal heights; this amplitude makes the slopes zero.
        SHORT_AMPLITUDE = wl * np.sin(wl * half_gap) / (ws * np.sin(ws * half_gap))
        OUTPUT = OUTPUT.with_name("yuga_two_wave_equal_depth")
        targets = np.array([-2500.0, 0.0])
        heights = sum(components(targets))
        curvature = (wl**2 * np.cos(wl * half_gap)
                     - SHORT_AMPLITUDE * ws**2 * np.cos(ws * half_gap))
        assert np.allclose(derivative(targets), 0, atol=1e-12)
        assert abs(heights[0] - heights[1]) < 1e-12 and curvature > 0
        print(f"Short amplitude: {SHORT_AMPLITUDE:.12f}; equal depth: {heights[0]:.12f}")
    plt.rcParams.update({
        "font.family": "DejaVu Sans",
        "font.size": 11,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.labelcolor": "#30363b",
        "text.color": "#20272b",
        "axes.edgecolor": "#a6adb1",
        "svg.fonttype": "none",
    })
    fig, axes = plt.subplots(2, 1, figsize=(14, 9.5))
    fig.subplots_adjust(left=0.085, right=0.97, top=0.80, bottom=0.18, hspace=0.60)
    fig.suptitle("Yuga cycles: two overlapping waves", x=0.085, y=0.97,
                 ha="left", fontsize=23, fontweight="bold")
    fig.text(0.085, 0.925,
             ("Equal-depth model | combined minima at 2,500 years ago and the present"
              if args.equal_depth else
              "First review model | both component troughs aligned at the present (t = 0)"),
             fontsize=12)

    for ax, limits, title in zip(
        axes,
        [(-22_000, 6_000), (-6_000, 1_000)],
        ["A  |  The longer cycle and its shorter oscillations",
         "B  |  Close-up: the last 6,000 years and the next 1,000"],
    ):
        t = np.linspace(*limits, 16_001)
        long, short = components(t)
        ax.plot(t, long, color="#17817c", linewidth=1.8,
                label="Long wave: 25,600 years; amplitude 1.0")
        ax.plot(t, short, color="#c87527", linewidth=1.5, linestyle="--",
                label=f"Short wave: 2,556 years; amplitude {SHORT_AMPLITUDE:.3g}")
        ax.plot(t, long + short, color="#252c33", linewidth=2.5,
                label="Combined curve")
        ax.axhline(0, color="#b9bfc3", linewidth=0.7)
        ax.axvline(0, color="#858e94", linewidth=0.9)
        ax.set(xlim=limits, ylim=(-1.7, 1.65) if args.equal_depth else (-1.4, 1.4),
               ylabel="Relative level")
        ax.set_title(title, loc="left", fontsize=13, pad=15)
        ax.grid(axis="y", color="#e8ecee", linewidth=0.8)
        ax.xaxis.set_major_formatter(FuncFormatter(lambda x, _: f"{x:,.0f}"))
        ax.set_xlabel("Years relative to the present (negative = past)", labelpad=8)

    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="upper left", bbox_to_anchor=(0.078, 0.90),
               ncol=3, frameon=False, fontsize=10, handlelength=2.8)
    close = axes[1]
    markers = ([(-2500, "Earlier minimum\n2,500 years ago"), (0, "Present\n0")]
               if args.equal_depth else
               [(-5112, "Krishna association\n5,112 years ago"),
                (-2556, "Buddha association\n2,556 years ago"), (0, "Present\n0")])
    for t, label in markers:
        close.axvline(t, color="#c87527", linestyle=":", linewidth=1.1)
        close.text(t, 1.19, label, ha="center", va="top", fontsize=10,
                   color="#98551b", bbox={"facecolor": "white", "edgecolor": "none", "pad": 2})

    roots = minima(-6000, 1000)
    values = sum(components(roots))
    if args.equal_depth:
        assert all(np.min(np.abs(roots - target)) < 1e-6 for target in [-2500, 0])
        depth = sum(components(0))
        close.hlines(depth, -2500, 0, color="#98551b", linestyle="--", linewidth=1)
        close.text(-1250, depth - 0.14, f"Equal depth: {depth:.4f}",
                   ha="center", fontsize=10, color="#98551b")
    close.scatter(roots, values, s=35, color="#252c33", zorder=5)
    for t, value in zip(roots, values):
        if abs(t) < 0.5:
            continue
        close.annotate(f"{abs(t):,.0f} years ago",
                       (t, value), xytext=(0, -18), textcoords="offset points",
                       ha="center", fontsize=9, fontweight="bold")

    fig.text(0.085, 0.102,
             (f"Y(t) = -cos(2π(t + 1,250) / 25,600) + {SHORT_AMPLITUDE:.6f} cos(2π(t + 1,250) / 2,556)"
              if args.equal_depth else
              "Y(t) = -cos(2πt / 25,600) - 0.2 cos(2πt / 2,556)"), fontsize=12)
    fig.text(0.085, 0.067,
             ("Periods unchanged. Long-wave trough: 1,250 years ago. "
              "Short-wave troughs: 2,528 years ago and 28 years from now."
              if args.equal_depth else
              "Orange markers: short-wave troughs and your proposed historical associations. "
              "Black dots: actual combined minima."), fontsize=10)
    fig.text(0.085, 0.039,
             "Illustrative phases and amplitudes, not an independently dated chronology. "
             "The 4:3:2:1 yuga divisions are not yet assigned.", fontsize=10, color="#555e64")

    for extension in ("png", "pdf", "svg"):
        path = OUTPUT.with_suffix(f".{extension}")
        fig.savefig(path, dpi=180, facecolor="white")
        print(path)
    print("Combined minima (years relative to present):", ", ".join(f"{x:.2f}" for x in roots))
    plt.close(fig)


if __name__ == "__main__":
    main()
