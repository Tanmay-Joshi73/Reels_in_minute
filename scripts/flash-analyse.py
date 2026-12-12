"""Count general flashes in frames recorded by scripts/flash-check.mjs.

Approximation of WCAG 2.3.1 / the Harding test: per frame, the mean relative luminance over the
whole frame (a full-screen flash covers far more than the 25% area threshold). A flash is a pair
of opposing changes of >= 0.1 relative luminance where the darker state is below 0.8. Reports the
worst count of flashes in any 1 s window, and the same for saturated red (R / (R+G+B) >= 0.8).
Usage: python3 -I scripts/flash-analyse.py qa/audit/<tag>/flash
"""
import glob
import os
import sys

from PIL import Image


def lin(c):
    c /= 255.0
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4


LUT = [lin(i) for i in range(256)]


def frame_stats(path):
    im = Image.open(path).convert("RGB").resize((80, 45))
    px = list(im.getdata())
    lum = sum(0.2126 * LUT[r] + 0.7152 * LUT[g] + 0.0722 * LUT[b] for r, g, b in px) / len(px)
    red = sum(1 for r, g, b in px if r > 120 and r / (r + g + b + 1) >= 0.8) / len(px)
    return lum, red


def count_flashes(series, threshold=0.1):
    """Times (ms) of each completed flash: two opposing luminance changes of >= threshold
    (the darker state below 0.8). Tracks the running extreme since the last transition."""
    events = []
    lo = hi = series[0][1]
    state = 0  # +1 after a rise, -1 after a fall
    for t, v in series[1:]:
        if state >= 0:
            # looking for a fall from the running high (or a further rise)
            if v > hi:
                hi = v
            if hi - v >= threshold and v < 0.8:
                events.append((t, -1))
                state, lo = -1, v
                continue
        if state <= 0:
            if v < lo:
                lo = v
            if v - lo >= threshold and lo < 0.8:
                events.append((t, +1))
                state, hi = +1, v
    return [events[i][0] for i in range(1, len(events)) if events[i][1] != events[i - 1][1]]


def worst_window(times, window=1000):
    best = 0
    for i, t in enumerate(times):
        n = sum(1 for u in times[i:] if u - t < window)
        best = max(best, n)
    return best


def main(root):
    for scenario in sorted(os.listdir(root)):
        files = sorted(glob.glob(os.path.join(root, scenario, "*.jpg")))
        if not files:
            continue
        series, reds = [], []
        for f in files:
            t = int(os.path.basename(f).split("_")[1].split(".")[0])
            lum, red = frame_stats(f)
            series.append((t, lum))
            reds.append((t, red))
        flashes = count_flashes(series)
        red_flashes = count_flashes(reds, 0.2)
        peak = max(v for _, v in series)
        span = series[-1][0] - series[0][0]
        print(
            f"{scenario:18} frames={len(files):4} span={span}ms peakLum={peak:.2f} "
            f"flashes={len(flashes)} worst/1s={worst_window(flashes)} "
            f"redFlashes={len(red_flashes)} worstRed/1s={worst_window(red_flashes)}"
        )


main(sys.argv[1] if len(sys.argv) > 1 else "qa/audit/before/flash")
