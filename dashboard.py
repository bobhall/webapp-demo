"""Read-only Raspberry Pi monitor for a trusted LAN."""
import json
import os
import platform
import shutil
import subprocess
import sys
import threading
import time
from collections import deque
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "dist"
snapshot = None


def counters():
    ticks = list(map(int, Path('/proc/stat').read_text().splitlines()[0].split()[1:9]))
    network = {}
    for line in Path('/proc/net/dev').read_text().splitlines()[2:]:
        name, data = line.split(':')
        fields = data.split()
        network[name.strip()] = (int(fields[0]), int(fields[8]))
    return time.monotonic(), sum(ticks), sum(ticks[3:5]), network


def wireless_signals():
    try:
        rows = Path('/proc/net/wireless').read_text().splitlines()[2:]
    except OSError:
        return {}
    signals = {}
    for row in rows:
        name, _, data = row.partition(':')
        try:
            level = int(data.split()[2].rstrip('.'))
        except (IndexError, ValueError):
            continue
        if -127 < level < 0:
            signals[name.strip()] = level
    return signals


def sample(previous, current):
    start, total, idle, old = previous
    now, ticks, waiting, network = current
    mem = {row.split(':')[0]: int(row.split()[1]) * 1024
           for row in Path('/proc/meminfo').read_text().splitlines()}
    disk = shutil.disk_usage('/')
    sensor = Path('/sys/class/thermal/thermal_zone0/temp')
    links = []
    signals = wireless_signals()
    for link in json.loads(subprocess.check_output(['ip', '-j', '-4', 'addr'])):
        name = link['ifname']
        if name == 'lo' or name not in network:
            continue
        rates = [max(0, a-b)/(now-start) for a, b in
                 zip(network[name], old.get(name, network[name]))]
        links.append(dict(name=name, addresses=[a['local'] for a in link['addr_info']],
                          rx=rates[0], tx=rates[1], signalDbm=signals.get(name)))
    return dict(host=platform.node(), model=Path('/proc/device-tree/model').read_text().strip('\0'),
                uptime=int(float(Path('/proc/uptime').read_text().split()[0])),
                processes=sum(name.isdigit() for name in os.listdir("/proc")),
                cores=os.cpu_count(), cpu=100*(1-(waiting-idle)/max(1, ticks-total)),
                temp=int(sensor.read_text())/1000 if sensor.exists() else None,
                ram=mem['MemTotal'], used=mem['MemTotal']-mem['MemAvailable'],
                disk=disk.total, occupied=disk.used, links=links)


def update_history(history, now, stats):
    while history and now - history[0][0] >= 900:
        history.popleft()
    history.append((now, round(stats['cpu'], 1),
                    round(100 * stats['used'] / stats['ram'], 1)))
    # Ages avoid clock skew between the browser and the Pi.
    return [(round(now - timestamp, 2), cpu, memory)
            for timestamp, cpu, memory in history]


def monitor():
    global snapshot
    history = deque(maxlen=450)
    previous = counters()
    while True:
        time.sleep(2)
        try:
            current = counters()
            stats = sample(previous, current)
            stats['history'] = update_history(history, current[0], stats)
            snapshot = json.dumps(stats, separators=(',', ':')).encode()
            previous = current
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            snapshot = None
            print(error, file=sys.stderr)


class Handler(SimpleHTTPRequestHandler):
    def log_request(self, code="-", size="-"):
        if str(code) != "200":
            super().log_request(code, size)

    def do_GET(self):
        if self.path != '/api/stats':
            return super().do_GET()
        body = snapshot
        if body is None:
            return self.send_error(503)
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    os.chdir(ROOT)
    server = ThreadingHTTPServer((sys.argv[1], int(sys.argv[2])), Handler)
    threading.Thread(target=monitor, daemon=True).start()
    server.serve_forever()
