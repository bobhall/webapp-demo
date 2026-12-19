# webapp-demo

A React greeting with a day/night switch. Edit the greeting in `main.jsx` and the colors in `style.css`.

## Develop on your computer

With Node.js 24 and npm installed, run these commands in the repository.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Press Ctrl+C to stop.

## Try it on a Raspberry Pi

Build on your computer. Replace USER and raspberrypi.local with the Pi's SSH username and hostname. SSH must be enabled.

```sh
npm run build
scp -r dist USER@raspberrypi.local:~/webapp-demo-public
```

For subsequent uploads, copy the contents into the existing directory with `scp -r dist/* USER@raspberrypi.local:~/webapp-demo-public/`.

On the Pi, run

```sh
python3 -m http.server 8000 --directory ~/webapp-demo-public
```

Visit http://raspberrypi.local:8000 from your local network, using the Pi's IP address if needed. Ctrl+C stops the server. Use this temporary server only on a trusted network. For ongoing hosting, serve the contents of dist with a static web server such as nginx. The Pi needs no Node.js installation.
