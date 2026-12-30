#!/usr/bin/env python3
"""Records the Android app's memory on a connected phone, to find what causes its peak (issue #49).

  scripts/android-memory.py record NAME [--seconds 60]   record; each line typed on stdin is a marker
  scripts/android-memory.py mark "photo taken"           add a marker from another terminal
  scripts/android-memory.py report NAME                  peak and last memory between markers

Never installs, clears or stops the app. Recordings go to screenshots/memory/NAME/ (git-ignored).
Touches and steps in the app's log become markers too. The log only shows its steps in a debug build.

Memory is counted as resident (in RAM) plus swapped, for the app and its web view process. Memory the two share
is counted twice. On the Nokia C300 Android's quick counters show far too little resident memory once pages have
been swapped, so each typed marker, and the start and end, also count the app process page by page (debug builds
only) as a check. Perfetto can't read the phone's log on a release Android, so logcat is recorded next to it.
A web view process that starts and ends between two typed markers is not counted.
Add --package ID to `record` for another build of the app, and --device SERIAL when several phones are connected.
Set TRACE_PROCESSOR to Perfetto's trace_processor (https://get.perfetto.dev/trace_processor).
"""
import argparse, csv, io, json, os, pathlib, re, select, signal, subprocess, sys, threading, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "screenshots" / "memory"
ADB = os.environ.get("ADB", os.path.join(
    os.environ.get("ANDROID_HOME", os.path.expanduser("~/Library/Android/sdk")), "platform-tools", "adb"))
RENDERER = "com.google.android.webview:sandboxed_process"
TAG = "ECMEM"
GONE = 0.25  # seconds without a sample after which a process has ended; they are sampled every 0.1
device = ""  # set by main

# Steps the app's log shows without a marker (a debug build logs its plugin calls).
STEPS = [
    (r"Capacitor: callback: .*methodName: takePhoto", "camera asked for"),
    (r"wm_on_create_called: .*camera", "camera open"),
    (r"wm_on_activity_result_called: .*MainActivity|wm_on_restart_called: .*MainActivity", "back in the app"),
    (r"Capacitor: callback: .*methodName: cropCard", "crop asked for"),
    (r"wm_on_create_called: .*TableBoxActivity", "crop screen"),
    (r"wm_on_paused_called: .*TableBoxActivity", "crop closed"),
    (r"Handling local request: .*/scans/", "photo loaded in web view"),
]

CONFIG = """
buffers {{ size_kb: 16384 fill_policy: DISCARD }}
buffers {{ size_kb: 49152 fill_policy: DISCARD }}
data_sources {{ config {{ name: "linux.process_stats" target_buffer: 0
  process_stats_config {{ scan_all_processes_on_start: true proc_stats_poll_ms: 100 }} }} }}
data_sources {{ config {{ name: "linux.ftrace" target_buffer: 1
  ftrace_config {{ ftrace_events: "kmem/rss_stat" ftrace_events: "task/task_newtask" ftrace_events: "task/task_rename"
    ftrace_events: "sched/sched_process_exit" atrace_categories: "am" atrace_categories: "wm"
    atrace_apps: "{package}" buffer_size_kb: 8192 drain_period_ms: 250 }} }} }}
duration_ms: {ms}
"""


def adb(*words):
    return [ADB, "-s", device, *words]


def shell(command, may_fail=False):
    """Runs a command on the phone. Stops the script if it fails, unless `may_fail`."""
    done = subprocess.run(adb("shell", command), stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=15)
    if done.returncode and not may_fail:
        raise RuntimeError(f"`{command}` failed on the phone: {(done.stderr or done.stdout).strip()}")
    return done.stdout


def pick_device(wanted):
    """The phone every command goes to: the one asked for, or the only one connected."""
    listed = subprocess.run([ADB, "devices"], capture_output=True, text=True, timeout=15).stdout
    found = re.findall(r"^(\S+)\tdevice$", listed, re.M)
    if wanted in found:
        return wanted
    if wanted or len(found) != 1:
        sys.exit(f"Connected: {', '.join(found) or 'nothing'}. Choose one with --device.")
    return found[0]


def mark(text):
    shell(f"log -t {TAG} ' {text.replace(chr(39), ' ')}'")


def owned_uids(package):
    """The app's own uid and those of its web view processes, which Android runs isolated (u0a210i200 is uid 99200).
    Only for the phone's main user."""
    found = re.search(r"\b(?:userId|appId)=(\d+)", shell(f"dumpsys package {package}"))
    if not found:
        raise RuntimeError(f"Can't find the uid of {package}")
    app = int(found[1])
    isolated = re.findall(rf"sandboxed_process\S*/u0a{app - 10000}i(\d+)", shell("dumpsys activity processes"))
    return {app, *(99000 + int(i) for i in isolated)}


def snapshot(package):
    """The app process (not its web view) counted page by page, in MB. None if it isn't running or isn't debuggable."""
    pid = shell(f"pidof -s {package}", may_fail=True).strip()
    text = pid and shell(f"date +%s.%N; run-as {package} cat /proc/{pid}/smaps_rollup", may_fail=True)
    kb = {k: int(v) for k, v in re.findall(r"^(Rss|Pss|Swap|SwapPss):\s+(\d+) kB", text, re.M)}
    if not kb:
        return None
    status = re.findall(r"^(VmRSS|VmSwap):\s+(\d+) kB", shell(f"cat /proc/{pid}/status", may_fail=True), re.M)
    kb.update({k: int(v) for k, v in status})
    return {"time": float(text.split()[0]), "pid": int(pid), **{k: round(v / 1024, 1) for k, v in kb.items()}}


def touches(folder):
    """When fingers went down, as (time, label), from the touch screen's own events."""
    file = folder / "touch.txt"
    if not file.exists():
        return []
    found, down, slot, last = [], set(), 0, 0.0
    for line in file.read_text(errors="replace").splitlines():
        event = re.search(r"^(\d+\.\d+) .*(ABS_MT_SLOT|ABS_MT_TRACKING_ID)\s+([0-9a-f]+)$", line)
        if not event:
            continue
        at, kind, value = float(event[1]), event[2], int(event[3], 16)
        if kind == "ABS_MT_SLOT":
            slot = value
        elif value == 0xFFFFFFFF:
            down.discard(slot)
        else:
            down.add(slot)
            if at - last > 0.7 or len(down) == 2:
                found.append((at, "two fingers" if len(down) == 2 else "touch"))
            last = at
    return found


def record(args):
    installed = shell(f"pm path {args.package}", may_fail=True)
    if not installed:
        sys.exit(f"{args.package} is not installed")
    folder = OUT / args.name
    if folder.exists():
        sys.exit(f"{folder} exists: choose another name")
    folder.mkdir(parents=True)
    remote = f"/data/misc/perfetto-traces/ec-{os.getpid()}.pftrace"
    snapshots, uids = [], set()

    def snap(label):
        # A web view process can end during the recording, so its uid is noted each time.
        uids.update(owned_uids(args.package))
        found = snapshot(args.package)
        if found:
            snapshots.append({"label": label, **found})
        print(f"  {label}: {found or 'no page-by-page count (app not running, or not a debug build)'}")

    def stamp():
        with open(folder / "touch.txt", "w") as out:
            for line in fingers.stdout:
                out.write(f"{time.time() + phone_ahead:.3f} {line.strip()}\n")

    def clean(command):
        try:
            shell(command, may_fail=True)
        except subprocess.TimeoutExpired:
            pass

    # Being stopped or losing the terminal then cleans up the phone too, as Ctrl-C does.
    for stop in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(stop, lambda number, _: sys.exit(128 + number))
    before = time.time()
    phone_ahead = float(shell("date +%s.%N")) - (before + time.time()) / 2
    log = open(folder / "logcat.txt", "w")
    helpers = []
    try:
        helpers.append(subprocess.Popen(adb("logcat", "-v", "epoch", "-b", "main,system,events", "-T", "1"),
                                        stdin=subprocess.DEVNULL, stdout=log))
        # A terminal (-tt) makes getevent send each event at once, so its arrival time is good to about 50 ms.
        fingers = subprocess.Popen(adb("shell", "-tt", "getevent -l"), stdin=subprocess.DEVNULL,
                                   stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, errors="replace")
        helpers.append(fingers)
        threading.Thread(target=stamp, daemon=True).start()
        tracer = subprocess.Popen(adb("shell", f"timeout {args.seconds + 20} perfetto --txt -c - -o {remote}"),
                                  stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
        helpers.append(tracer)
        tracer.stdin.write(CONFIG.format(package=args.package, ms=args.seconds * 1000))
        tracer.stdin.close()
        time.sleep(1)
        mark("start")
        snap("start")
        print(f"recording {args.seconds} s; type a marker and press Enter")
        listening = True
        end = time.time() + args.seconds - 4
        while time.time() < end and tracer.poll() is None:
            if not listening:
                time.sleep(0.2)
            elif select.select([sys.stdin], [], [], 0.2)[0]:
                line = sys.stdin.readline()
                listening = bool(line)
                if line.strip():
                    mark(line.strip())
                    snap(line.strip())
        mark("end")
        snap("end")
        if tracer.wait(timeout=30):
            raise RuntimeError(f"Perfetto failed: {tracer.stderr.read().strip()}")
        with open(folder / "trace.pftrace", "wb") as out:
            subprocess.run(adb("exec-out", f"cat {remote}"), stdin=subprocess.DEVNULL, stdout=out, check=True, timeout=60)
    finally:
        for helper in helpers:
            helper.terminate()
        # Stops a recording that is still running on the phone. The brackets keep pkill from matching itself.
        clean(f"pkill -f 'perfetto-traces/[e]c-{os.getpid()}[.]pftrace'")
        clean(f"rm -f {remote}")
        left = subprocess.run(adb("shell", f"ls {remote}"), stdin=subprocess.DEVNULL, capture_output=True, text=True)
        if "No such file" not in left.stdout + left.stderr:
            print(f"WARNING: could not check that the recording is gone from the phone. Remove {remote}", file=sys.stderr)
        log.close()
    (folder / "snapshots.json").write_text(json.dumps({"package": args.package, "uids": sorted(uids), "snapshots": snapshots}, indent=1))
    report(args)


def query(trace, sql):
    tool = os.environ.get("TRACE_PROCESSOR")
    if not tool:
        sys.exit("Set TRACE_PROCESSOR to Perfetto's trace_processor")
    file = trace.parent / "query.sql"
    file.write_text(sql)
    done = subprocess.run([tool, "-q", str(file), str(trace)], capture_output=True, text=True, timeout=120)
    if done.returncode:
        sys.exit(done.stderr)
    return list(csv.DictReader(io.StringIO(done.stdout)))


def markers(folder):
    """Every marker as (time, label): typed ones, the steps the app's log shows, and touches."""
    found = touches(folder)
    for line in (folder / "logcat.txt").read_text(errors="replace").splitlines():
        at = re.match(r"\s*(\d+\.\d+)", line)
        typed = re.search(rf"\b{TAG}\s*: (.*)$", line)
        label = typed[1].strip() if typed else next((label for pattern, label in STEPS if re.search(pattern, line)), None)
        if at and label:
            found.append((float(at[1]), label))
    return sorted(found)


def totals(rows, pids):
    """Resident plus swapped MB of each process at every sample, as (time, {pid: MB})."""
    latest, seen, points = {}, {}, []
    for row in rows:
        now, pid = float(row["time"]), row["pid"]
        seen[pid] = now
        if row["track"] != "mem.rss.watermark":
            latest.setdefault(pid, {})[row["track"]] = float(row["mb"])
            points.append((now, {p: sum(latest.get(p, {}).values()) if now - seen.get(p, 0) < GONE else 0 for p in pids}))
    return points


def report(args):
    folder = OUT / args.name
    trace = folder / "trace.pftrace"
    if not (folder / "snapshots.json").exists():
        sys.exit(f"{folder} has no finished recording")
    saved = json.loads((folder / "snapshots.json").read_text())
    package = saved["package"]
    rows = query(trace, f"""
select to_realtime(c.ts) / 1e9 as time, p.pid, p.name, t.name as track, c.value / 1048576.0 as mb
from counter c join process_counter_track t on c.track_id = t.id join process p using (upid)
where p.uid in ({', '.join(map(str, saved["uids"]))}) and (p.name = '{package}' or p.name glob '{RENDERER}*')
  and t.name in ('mem.rss.anon', 'mem.rss.file', 'mem.rss.shmem', 'mem.swap', 'mem.rss.watermark')
order by c.ts;""")
    lost = query(trace, "select sum(value) as n from stats where name = 'traced_buf_chunks_discarded';")
    if lost and lost[0]["n"] not in ("0", "[NULL]"):
        print("WARNING: the recording filled its buffer, so its last part is missing. Record for a shorter time.")
    names = {r["pid"]: "app" if r["name"] == package else "web view" for r in rows}
    if not names:
        sys.exit("No memory samples: the app was not running.")
    points, marks = totals(rows, names), markers(folder)
    high = {p: max((float(r["mb"]) for r in rows if r["pid"] == p and r["track"] == "mem.rss.watermark"), default=0) for p in names}
    print(f"samples: {len(points)}; most resident memory since each process started (MB):",
          {f"{names[p]} {p}": round(mb) for p, mb in high.items()})
    print("MB resident + swapped: the peak until the next marker, then the last value before it")
    print(f"\n{'from marker':28}{'secs':>6}" + "".join(f"{names[p] + ' ' + p:>22}" for p in names) + f"{'together':>18}")
    marks.insert(0, (points[0][0], "recording begins"))
    for (start, label), (stop, _) in zip(marks, marks[1:] + [(points[-1][0], "")]):
        part = [mb for at, mb in points if start <= at <= stop]
        cells = "".join(f"{max(mb[p] for mb in part):14.0f} / {part[-1][p]:5.0f}" for p in names) if part else "  no samples"
        sums = [sum(mb.values()) for mb in part]
        print(f"{label[:27]:28}{max(stop - start, 0):6.1f}{cells}" + (f"{max(sums):10.0f} / {sums[-1]:5.0f}" if part else ""))
    if saved["snapshots"]:
        print("\nthe app process only, MB:     page by page   quick count")
        for s in saved["snapshots"]:
            print(f"  {s['label'][:27]:28}{s['Rss'] + s['Swap']:11.0f}{s.get('VmRSS', 0) + s.get('VmSwap', 0):14.0f}")


def main():
    global device
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    recorder = commands.add_parser("record")
    recorder.add_argument("name")
    recorder.add_argument("--seconds", type=int, default=60)
    recorder.add_argument("--package", default="com.troysandal.enduroscorecards")
    marker = commands.add_parser("mark")
    marker.add_argument("text")
    for command in (recorder, marker):
        command.add_argument("--device", help="serial from `adb devices`, when several are connected")
    commands.add_parser("report").add_argument("name")
    args = parser.parse_args()
    if args.command == "report":
        return report(args)
    if args.command == "record" and not re.fullmatch(r"[A-Za-z0-9._]+", args.package):
        sys.exit("--package must be an Android application ID")
    device = pick_device(args.device)
    mark(args.text) if args.command == "mark" else record(args)


main()
