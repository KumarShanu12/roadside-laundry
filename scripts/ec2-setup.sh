#!/usr/bin/env bash
set -euo pipefail

# One-command Ubuntu EC2 bootstrap for Roadside Laundry (MERN)
echo "🚀 Setting up Roadside Laundry on Ubuntu EC2..."

# 1. Install Node.js 20, Nginx, Git, PM2
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs nginx git
else
  sudo apt-get install -y nginx git
fi
sudo npm install -g pm2

# 2. Install server (prod only, skip embedded mongod download) + build React frontend
export MONGOMS_DISABLE_POSTINSTALL=1
npm --prefix server ci --omit=dev
npm --prefix client ci --include=dev --legacy-peer-deps
npm --prefix client run build

# 3. Ensure server/.env exists before starting
if [ ! -f server/.env ]; then
  cp server/.env.example server/.env
  echo ""
  echo "⚠️  Created server/.env from server/.env.example."
  echo "   Please edit server/.env with your MONGO_URI, JWT_SECRET, CLIENT_URL, SERVER_URL, GOOGLE_CLIENT_ID/SECRET, etc."
  echo "   Then run: pm2 start server/src/server.js --name roadside-laundry && pm2 save"
  exit 0
fi

# 4. Start (or reload) app with PM2
if pm2 describe roadside-laundry >/dev/null 2>&1; then
  pm2 restart roadside-laundry --update-env
else
  pm2 start server/src/server.js --name roadside-laundry
fi
pm2 save

# 5. Configure Nginx reverse proxy (port 80 -> localhost:5001)
sudo tee /etc/nginx/sites-available/roadside-laundry >/dev/null <<'EOF'
server {
    listen 80;
    server_name _;

    location / {
        proxy_pass http://127.0.0.1:5001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

sudo ln -sf /etc/nginx/sites-available/roadside-laundry /etc/nginx/sites-enabled/roadside-laundry
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

echo ""
echo "✅ Roadside Laundry is LIVE on http://$(curl -s ifconfig.me || echo '<YOUR-EC2-PUBLIC-IP>')"
echo "   Health check: curl http://127.0.0.1:5001/api/health"
echo "   Auto-start on reboot: run 'pm2 startup' and execute the command it prints."
