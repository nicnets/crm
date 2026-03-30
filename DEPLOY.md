# VPS Deployment Guide

## Prerequisites

- Ubuntu 22.04 VPS (2 vCPU, 4 GB RAM minimum)
- Domain pointed to your VPS IP (`yourcrm.com`)
- SSH access as a non-root sudo user

---

## 1. Install Docker + Docker Compose

```bash
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker

# Verify
docker --version
docker compose version
```

---

## 2. Install Nginx + Certbot

```bash
sudo apt install -y nginx certbot python3-certbot-nginx

# Enable Nginx
sudo systemctl enable --now nginx
```

---

## 3. Clone + Configure the App

```bash
cd /opt
sudo git clone https://github.com/your-org/crm.git
sudo chown -R $USER:$USER /opt/crm
cd /opt/crm

# Create environment file
cp .env.example .env
nano .env
```

Edit `.env` with your values:

```env
DATABASE_URL=postgresql://postgres:STRONG_PASSWORD@postgres:5432/crm?schema=public
NEXTAUTH_URL=https://yourcrm.com
NEXTAUTH_SECRET=                # openssl rand -base64 32
CRON_SECRET=                    # openssl rand -base64 32
NEXT_PUBLIC_SENTRY_DSN=         # optional
```

Also update `docker-compose.yml` to use your strong Postgres password:

```yaml
postgres:
  environment:
    POSTGRES_PASSWORD: STRONG_PASSWORD
```

---

## 4. Build + Start Services

```bash
docker compose up -d --build

# Verify both containers are running
docker compose ps
```

---

## 5. Run Database Migrations + Seed

```bash
# Apply all migrations
docker compose exec app npx prisma migrate deploy

# Seed initial admin user
docker compose exec app node -e "
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('./app/generated/prisma/client');
const bcrypt = require('bcryptjs');
const pg = require('pg');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg({ pool });
const prisma = new PrismaClient({ adapter });
(async () => {
  await prisma.settings.upsert({ where: { id: 'singleton' }, create: { id: 'singleton' }, update: {} });
  const hash = await bcrypt.hash('changeme123!', 12);
  const user = await prisma.user.upsert({
    where: { email: 'admin@yourcrm.com' },
    create: { email: 'admin@yourcrm.com', name: 'Admin', password: hash, role: 'admin', permissions: [] },
    update: {},
  });
  console.log('Admin created:', user.email);
  await prisma.\$disconnect();
})();
"
```

> **Change the admin password immediately** after first login via the Users settings tab.

---

## 6. Configure Nginx Reverse Proxy

```bash
sudo nano /etc/nginx/sites-available/crm
```

Paste:

```nginx
server {
    server_name yourcrm.com;

    location / {
        proxy_pass         http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade $http_upgrade;
        proxy_set_header   Connection 'upgrade';
        proxy_set_header   Host $host;
        proxy_set_header   X-Real-IP $remote_addr;
        proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        client_max_body_size 10m;
    }

    listen 80;
}
```

```bash
sudo ln -s /etc/nginx/sites-available/crm /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

---

## 7. SSL via Let's Encrypt

```bash
sudo certbot --nginx -d yourcrm.com

# Verify auto-renewal
sudo certbot renew --dry-run
```

---

## 8. Configure Instantly.io Webhook

1. Go to Instantly.io → Settings → Webhooks
2. Add URL: `https://yourcrm.com/api/webhooks/instantly`
3. Select all events: `reply_received`, `lead_interested`, `lead_meeting_booked`, `email_sent`, `email_opened`, `email_bounced`, `lead_unsubscribed`, `auto_reply_received`
4. Copy the webhook secret
5. In CRM → Settings → Integration: paste your API key + webhook secret, click Save

---

## 9. Set Up Cron Jobs

```bash
crontab -e
```

Add:

```cron
# Hourly sync (leads + campaigns from Instantly.io)
0 * * * * curl -s -X POST https://yourcrm.com/api/sync \
  -H "Content-Type: application/json" \
  -H "x-cron-secret: YOUR_CRON_SECRET" \
  -d '{}' >> /var/log/crm-sync.log 2>&1

# Every 5 min: retry failed webhooks + overdue task notifications
*/5 * * * * curl -s -X POST https://yourcrm.com/api/cron \
  -H "x-cron-secret: YOUR_CRON_SECRET" >> /var/log/crm-cron.log 2>&1
```

Replace `YOUR_CRON_SECRET` with the value from your `.env`.

---

## 10. Ongoing Maintenance

### Redeploy after code changes

```bash
cd /opt/crm
git pull
docker compose up -d --build
docker compose exec app npx prisma migrate deploy
```

### View logs

```bash
docker compose logs -f app
docker compose logs -f postgres
```

### Database backup

```bash
docker compose exec postgres pg_dump -U postgres crm > backup_$(date +%Y%m%d).sql
```

### Restore from backup

```bash
cat backup_20240101.sql | docker compose exec -T postgres psql -U postgres crm
```

---

## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `NEXTAUTH_URL` | Yes | Full URL of your CRM (e.g. `https://yourcrm.com`) |
| `NEXTAUTH_SECRET` | Yes | Random 32-byte secret for JWT signing |
| `CRON_SECRET` | Yes | Secret to authenticate cron job requests |
| `NEXT_PUBLIC_SENTRY_DSN` | No | Sentry DSN for error tracking |
| `SENTRY_ORG` | No | Sentry org slug (for source maps upload) |
| `SENTRY_PROJECT` | No | Sentry project name |

> Instantly API key and webhook secret are stored in the database (Settings → Integration) — no restart needed when rotating.

---

## Security Checklist

- [ ] Postgres password changed from default `postgres`
- [ ] `NEXTAUTH_SECRET` is a random 32+ char string (`openssl rand -base64 32`)
- [ ] Admin password changed after first login
- [ ] SSL certificate active (HTTPS enforced)
- [ ] Port 5432 not exposed publicly (remove the `ports` mapping from docker-compose.yml in production)
- [ ] Firewall configured: only ports 22, 80, 443 open (`ufw allow 22,80,443/tcp && ufw enable`)
