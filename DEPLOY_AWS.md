# Deploying Roadside Laundry on AWS

Roadside Laundry is now configured for **single-port production deployment**: Express serves both the REST API (`/api/*`) and the built React frontend (`client/dist`) on `process.env.PORT` (`5001` by default), connected directly to your **MongoDB Atlas** cluster.

---

## Pre-Flight Security Checklist
1. **Rotate your MongoDB Atlas password** (Database Access → Edit → Autogenerate password).
2. **Allow AWS connections in Atlas** (Network Access → add `0.0.0.0/0` for App Runner, or your EC2 Elastic IP).
3. **Generate a strong `JWT_SECRET`:**
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
4. **Never commit `server/.env`** — `.gitignore` and `.dockerignore` already exclude it.

### Required Environment Variables
| Variable | Example / Value |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `PORT` | `5001` |
| `MONGO_URI` | `mongodb+srv://<user>:<new_pass>@cluster0.3aw8xsl.mongodb.net/freshfold?retryWrites=true&w=majority` |
| `USE_EMBEDDED_MONGODB` | `false` |
| `JWT_SECRET` | `<64+ char random hex string>` |
| `CLIENT_URL` | `https://your-aws-domain.com` |
| `WHATSAPP_NUMBER` | `917541874701` |
| `SMTP_HOST` *(optional)* | `smtp.gmail.com` |
| `SMTP_PORT` *(optional)* | `587` |
| `SMTP_USER` *(optional)* | `your-email@gmail.com` |
| `SMTP_PASS` *(optional)* | `<16-char Gmail App Password>` |
| `MAIL_FROM` *(optional)* | `Roadside Laundry <your-email@gmail.com>` |
| `GEMINI_API_KEY` *(optional)* | Enables full Gemini AI replies in the chatbot |

---

## Option 1: AWS App Runner (Easiest — Auto HTTPS & Deploys)

1. Push this folder to a **GitHub** repository:
   ```bash
   git init
   git add .
   git commit -m "Roadside Laundry production ready"
   git branch -M main
   git remote add origin https://github.com/<your-username>/roadside-laundry.git
   git push -u origin main
   ```
2. Open **AWS Console → App Runner → Create service**.
3. Source: **Source code repository** → connect GitHub → pick `roadside-laundry` (`main` branch).
4. Build configuration: **Use a configuration file** (it automatically detects `apprunner.yaml`).
5. Service settings:
   - Port: **`5001`**
   - Add the environment variables from the table above (especially `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`).
   - Health check: HTTP, path **`/api/health`**.
6. Click **Create & deploy** — AWS gives you a live HTTPS URL like `https://xxxxxx.awsapprunner.com` in ~3 minutes!

---

## Option 2: AWS EC2 Ubuntu (Free Tier Eligible)

1. Launch an **Ubuntu 24.04 LTS `t2.micro` / `t3.micro`** instance in AWS EC2.
   - Security Group inbound rules: allow **SSH (`22`)**, **HTTP (`80`)**, **HTTPS (`443`)**.
2. SSH into your EC2 server and install Node 20 + PM2 + Nginx:
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt-get install -y nodejs nginx git
   sudo npm install -g pm2
   ```
3. Clone & build:
   ```bash
   git clone https://github.com/<your-username>/roadside-laundry.git
   cd roadside-laundry
   export MONGOMS_DISABLE_POSTINSTALL=1
   npm --prefix server ci --omit=dev
   npm --prefix client ci --legacy-peer-deps
   npm --prefix client run build
   ```
4. Create `server/.env` with your production environment variables (`MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, `USE_EMBEDDED_MONGODB=false`, etc.).
5. Start with **PM2** (auto-restarts on crash or reboot):
   ```bash
   pm2 start server/src/server.js --name roadside-laundry
   pm2 save
   pm2 startup
   ```
6. Configure **Nginx** reverse proxy (`/etc/nginx/sites-available/roadside`):
   ```nginx
   server {
     listen 80;
     server_name your-domain.com;

     location / {
       proxy_pass http://127.0.0.1:5001;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection 'upgrade';
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
     }
   }
   ```
   Enable it & restart Nginx:
   ```bash
   sudo ln -s /etc/nginx/sites-available/roadside /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```
7. Enable free HTTPS with Certbot:
   ```bash
   sudo apt-get install -y certbot python3-certbot-nginx
   sudo certbot --nginx -d your-domain.com
   ```

---

## Option 3: Docker (ECS / Lightsail Containers / EC2 Docker)

```bash
docker build -t roadside-laundry .
docker run -d -p 5001:5001 --env-file server/.env --name roadside roadside-laundry
```
