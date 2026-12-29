"""Replay Wasm packets through the native controller and supervisor.

Pass the release libfsw_capi shared library as argv[1]. This checks the compiled
implementations on identical estimated inputs, not the physical plant model.
"""
import ctypes as c
import json
import math
from pathlib import Path
import subprocess
import sys


def check(library):
    lib = c.CDLL(str(Path(library).resolve()))
    lib.fsw_buffer.restype = c.POINTER(c.c_double)
    buf = lib.fsw_buffer(0)
    frames = 0
    maximum = 0.0
    modes = set()
    output = subprocess.check_output(["node", Path(__file__).with_name("supervisor-frames.mjs")])
    for line in output.splitlines():
        kind, *values = json.loads(line)
        if kind == "action":
            action, *values = values
        for index, value in enumerate(values[:30]):
            buf[index] = value
        if kind == "configure":
            rc = lib.fsw_ctl_configure(0)
        elif kind == "action":
            rc = lib.fsw_sup_action(0, action)
        elif kind == "step" and len(values) == 56:
            rc = lib.fsw_sup_step(0)
            for index, expected in enumerate(values[30:]):
                error = abs(buf[index] - expected)
                if not math.isfinite(error) or error > (0 if index >= 23 else 1e-10):
                    raise ValueError((frames, index, buf[index], expected))
                maximum = max(maximum, error)
            modes.add(int(buf[24]))
            frames += 1
        else:
            raise ValueError(kind)
        if rc:
            raise ValueError((kind, frames, rc))
    if frames != 16401 or modes != {0, 1, 2, 3}:
        raise ValueError((frames, modes))
    if "--report" in sys.argv[2:]:
        destination = Path(__file__).resolve().parents[1] / "src/gnc/supervisorParity.json"
        report = dict(frames=frames, modes=len(modes), maxError=maximum, limit=1e-10)
        destination.write_text(json.dumps(report, indent=2) + "\n")
    print(f"{frames} frames, four modes, all discrete outputs identical. Maximum absolute difference {maximum:.3g}.")


if __name__ == "__main__":
    check(sys.argv[1])
