#!/bin/bash

# Initial VPS Setup Script
# Run this ONCE to set up your VPS with all required components

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}🚀 Initial VPS Setup${NC}"
echo "====================="

echo -e "${GREEN}✅ Step 1: Installing Node.js...${NC}"
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    sudo apt-get install -y nodejs
else
    echo "Node.js already installed"
fi

echo -e "${GREEN}✅ Step 2: Installing PM2...${NC}"
if ! command -v pm2 &> /dev/null; then
    sudo npm install -g pm2
else
    echo "PM2 already installed"
fi

echo -e "${GREEN}✅ Step 3: Installing Redis...${NC}"
if ! systemctl is-active --quiet redis-server; then
    sudo apt update
    sudo apt install -y redis-server
    sudo systemctl start redis-server
    sudo systemctl enable redis-server
else
    echo "Redis already installed and running"
fi

echo -e "${GREEN}✅ Step 4: Installing MongoDB...${NC}"
if ! systemctl is-active --quiet mongod; then
    wget -qO - https://www.mongodb.org/static/pgp/server-7.0.asc | sudo apt-key add -
    echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu $(lsb_release -cs)/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
    sudo apt update
    sudo apt install -y mongodb-org
    sudo systemctl start mongod
    sudo systemctl enable mongod
else
    echo "MongoDB already installed and running"
fi

echo -e "${GREEN}✅ Step 5: Installing Nginx...${NC}"
if ! systemctl is-active --quiet nginx; then
    sudo apt install -y nginx
    sudo systemctl start nginx
    sudo systemctl enable nginx
else
    echo "Nginx already installed and running"
fi

echo -e "${GREEN}✅ Step 6: Creating project directory...${NC}"
sudo mkdir -p /opt/bulk-email-sender
sudo chown $USER:$USER /opt/bulk-email-sender

echo -e "${GREEN}✅ Step 7: Cloning repository...${NC}"
cd /opt/bulk-email-sender
if [ ! -d ".git" ]; then
    git clone https://github.com/nihalbalki001/email-app.git .
else
    echo "Repository already exists"
fi

echo -e "${GREEN}✅ Step 8: Configuring Nginx...${NC}"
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

sudo ln -sf /etc/nginx/sites-available/bulk-email-sender /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

echo -e "${GREEN}✅ Step 9: Setting up firewall...${NC}"
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
sudo ufw --force enable

echo -e "${GREEN}✅ Step 10: Creating .env file...${NC}"
if [ ! -f ".env" ]; then
    if [ -f "env.example" ]; then
        cp env.example .env
        echo "Created .env from env.example"
    else
        cat > .env << 'EOF'
# Redis Configuration (Local)
REDIS_URL=redis://localhost:6379

# SMTP Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Application Configuration
PORT=3000
NODE_ENV=production

# File Upload Configuration
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads

# Email Configuration
FROM_EMAIL=your-email@gmail.com
FROM_NAME=Your Name
EOF
        echo "Created basic .env file"
    fi
    echo "⚠️ Please configure SMTP settings in .env file manually"
fi

echo -e "${GREEN}✅ Step 11: Installing dependencies...${NC}"
mkdir -p uploads logs
chmod 755 uploads
npm ci --production

echo -e "${GREEN}✅ Step 12: Starting application...${NC}"
pm2 start ecosystem.config.js
pm2 save
pm2 startup

echo ""
echo -e "${GREEN}✅ Initial VPS setup completed!${NC}"
echo ""
echo -e "${BLUE}📊 PM2 Status:${NC}"
pm2 status
echo ""
echo -e "${BLUE}🌐 Application URL: http://$(curl -s ifconfig.me)${NC}"
echo ""
echo -e "${BLUE}💡 Next Steps:${NC}"
echo "1. Configure SMTP settings in .env file"
echo "2. Restart the application: pm2 restart all"
echo "3. Check the application at the URL above"
