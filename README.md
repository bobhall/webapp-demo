# Raspberry Pi dashboard

React displays Linux metrics collected every two seconds by dashboard.py with Python 3 and iproute2. CPU and network rates use differences between samples. Used memory excludes MemAvailable. Storage covers the root filesystem.

## Build and upload from the Mac

Use Node 24 and npm. The trailing slash on the remote destination keeps dist as a subdirectory.

```sh
npm ci
npm run build
rsync -av dashboard.py dist USERNAME@PI_ADDR:~/workspaces/test-proj/
```

## Start on the Pi

```sh
cd ~/workspaces/test-proj
nohup python3 dashboard.py 10.0.0.118 8080 >demo-http.log 2>&1 </dev/null &
echo $! > dashboard.pid
```

Open http://10.0.0.118:8080 on the trusted LAN. Anyone who can reach the port can read the metrics. Keep it off the public internet. The server survives logout but needs starting after reboot. Frontend updates only require refreshing the page. For Python updates, stop the running dashboard with `kill "$(cat dashboard.pid)"` after verifying the PID still belongs to dashboard.py, then start it again.

The static Vite server alone does not supply /api/stats.

The Python monitor keeps up to 450 samples in RAM. Each /api/stats history row contains age in seconds, CPU percentage and memory percentage. Samples expire after 15 minutes. Refreshing the page preserves history, while restarting dashboard.py clears it.
