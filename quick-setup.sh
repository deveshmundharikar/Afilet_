#!/bin/bash

# Quick VPS Setup Script for Bulk Email Sender
# Run this on your VPS: curl -fsSL https://raw.githubusercontent.com/Tejas-Bansod/Email-Sending-Demo/main/quick-setup.sh | sudo bash

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🚀 Quick Setup for Bulk Email Sender${NC}"
echo ""

# Update system
echo -e "${GREEN}📦 Updating system...${NC}"
apt update && apt upgrade -y

# Install Node.js 18
echo -e "${GREEN}📦 Installing Node.js 18...${NC}"
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt install -y nodejs

# Install PM2
echo -e "${GREEN}📦 Installing PM2...${NC}"
npm install -g pm2

# Install MongoDB
echo -e "${GREEN}📦 Installing MongoDB...${NC}"
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu $(lsb_release -cs)/mongodb-org/6.0 multiverse" | tee /etc/apt/sources.list.d/mongodb-org-6.0.list
apt update
apt install -y mongodb-org

# Install Redis
echo -e "${GREEN}📦 Installing Redis...${NC}"
apt install -y redis-server

# Install Nginx
echo -e "${GREEN}📦 Installing Nginx...${NC}"
apt install -y nginx

# Start services
echo -e "${GREEN}🔧 Starting services...${NC}"
systemctl start mongod
systemctl enable mongod
systemctl start redis-server
systemctl enable redis-server
systemctl start nginx
systemctl enable nginx

# Configure firewall
echo -e "${GREEN}🔒 Configuring firewall...${NC}"
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Create project directory
echo -e "${GREEN}📁 Creating project directory...${NC}"
mkdir -p /opt/bulk-email-sender
cd /opt/bulk-email-sender

# Clone repository
echo -e "${GREEN}📥 Cloning repository...${NC}"
git clone https://github.com/Tejas-Bansod/Email-Sending-Demo.git .

# Create .env file
echo -e "${GREEN}⚙️  Creating environment file...${NC}"
cat > .env << 'EOF'
# Redis Configuration
REDIS_URL=redis://localhost:6379

# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/bulk-email-sender

# Application Configuration
PORT=3000
NODE_ENV=production

# SMTP Configuration (UPDATE THESE!)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Email Configuration (UPDATE THESE!)
FROM_EMAIL=your-email@gmail.com
FROM_NAME=Your Name

# File Upload Configuration
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads
EOF

# Create directories
echo -e "${GREEN}📁 Creating necessary directories...${NC}"
mkdir -p uploads logs
chmod 755 uploads

# Install dependencies
echo -e "${GREEN}📦 Installing dependencies...${NC}"
npm ci --production

# Configure Nginx
echo -e "${GREEN}🌐 Configuring Nginx...${NC}"
cat > /etc/nginx/sites-available/bulk-email-sender << 'EOF'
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

ln -sf /etc/nginx/sites-available/bulk-email-sender /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# Start application
echo -e "${GREEN}🚀 Starting application...${NC}"
pm2 start ecosystem.config.js
pm2 save
pm2 startup systemd -u root --hp /root

echo ""
echo -e "${BLUE}✅ Setup completed successfully!${NC}"
echo ""
echo -e "${YELLOW}⚠️  IMPORTANT: Edit the .env file with your SMTP credentials:${NC}"
echo "   nano /opt/bulk-email-sender/.env"
echo ""
echo -e "${BLUE}📊 Useful commands:${NC}"
echo "   pm2 status          - Check application status"
echo "   pm2 logs            - View logs"
echo "   pm2 restart all     - Restart application"
echo "   nano .env           - Edit configuration"
echo ""
echo -e "${BLUE}🌐 Access your application at:${NC}"
echo "   http://$(curl -s ifconfig.me)"
echo ""
echo -e "${GREEN}🎉 Happy emailing!${NC}"
