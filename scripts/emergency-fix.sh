#!/bin/bash

# Emergency Fix Script
# This script quickly fixes common deployment issues

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}🚨 Emergency Fix Script${NC}"
echo "========================"

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}🔧 Step 1: Ensuring .env exists...${NC}"
if [ ! -f ".env" ]; then
    echo "Creating .env file..."
    cp .env.example .env
    echo "⚠️ Please configure SMTP settings in .env file manually"
fi

echo -e "${GREEN}🔧 Step 2: Creating necessary directories...${NC}"
mkdir -p uploads logs
chmod 755 uploads

echo -e "${GREEN}🔧 Step 3: Installing dependencies...${NC}"
npm ci --production

echo -e "${GREEN}🔧 Step 4: Starting Redis and MongoDB...${NC}"
sudo systemctl start redis-server
sudo systemctl start mongod

echo -e "${GREEN}🔧 Step 5: Starting PM2 processes...${NC}"
if pm2 list | grep -q "bulk-email"; then
    echo "Restarting existing PM2 processes..."
    pm2 restart all
else
    echo "Starting new PM2 processes..."
    pm2 start ecosystem.config.js
fi

echo -e "${GREEN}🔧 Step 6: Saving PM2 configuration...${NC}"
pm2 save

echo -e "${GREEN}🔧 Step 7: Setting up Nginx...${NC}"
sudo tee /etc/nginx/sites-available/bulk-email-sender << 'EOF'
server {
    listen 80;
    server_name _;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    client_max_body_size 10M;
}
EOF

# Enable the site
sudo ln -sf /etc/nginx/sites-available/bulk-email-sender /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

echo -e "${GREEN}🔧 Step 8: Testing and reloading Nginx...${NC}"
sudo nginx -t
sudo systemctl reload nginx

echo -e "${GREEN}🔧 Step 9: Setting up firewall...${NC}"
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
sudo ufw --force enable

echo -e "${GREEN}🔧 Step 10: Final health check...${NC}"
sleep 5

echo ""
echo -e "${GREEN}✅ Emergency fix completed!${NC}"
echo ""
echo -e "${BLUE}📊 Current Status:${NC}"
pm2 status
echo ""
echo -e "${BLUE}🌐 Application should be accessible at: http://31.97.235.218${NC}"
echo ""
echo -e "${BLUE}🔍 If still not working, check:${NC}"
echo "- PM2 logs: pm2 logs"
echo "- Nginx logs: sudo tail -f /var/log/nginx/error.log"
echo "- Application logs: pm2 logs --lines 20"
