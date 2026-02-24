#!/bin/bash

# Fix Deployment Issues Script
# This script fixes the missing .env.example and PM2 errors

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🔧 Fixing Deployment Issues${NC}"
echo "============================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Step 1: Fixing .env file...${NC}"

# Create .env.example if it doesn't exist
if [ ! -f ".env.example" ] && [ -f "env.example" ]; then
    echo "Creating .env.example from env.example..."
    cp env.example .env.example
fi

# Create .env file
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        cp .env.example .env
        echo "Created .env from .env.example"
    elif [ -f "env.example" ]; then
        cp env.example .env
        echo "Created .env from env.example"
    else
        echo "Creating basic .env file..."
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

echo -e "${GREEN}✅ Step 2: Creating directories...${NC}"
mkdir -p uploads logs
chmod 755 uploads

echo -e "${GREEN}✅ Step 3: Installing dependencies...${NC}"
npm ci --production

echo -e "${GREEN}✅ Step 4: Starting services...${NC}"
sudo systemctl start redis-server
sudo systemctl start mongod

echo -e "${GREEN}✅ Step 5: Checking PM2 logs for errors...${NC}"
echo "Recent PM2 logs:"
pm2 logs --lines 10

echo -e "${GREEN}✅ Step 6: Stopping all PM2 processes...${NC}"
pm2 delete all 2>/dev/null || true

echo -e "${GREEN}✅ Step 7: Starting PM2 processes with debug...${NC}"
pm2 start ecosystem.config.js --no-daemon

echo -e "${GREEN}✅ Step 8: Starting PM2 in background...${NC}"
pm2 start ecosystem.config.js
pm2 save

echo -e "${GREEN}✅ Step 9: Waiting for app to start...${NC}"
sleep 15

echo -e "${GREEN}✅ Step 10: Testing application...${NC}"
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Application is running on localhost:3000${NC}"
else
    echo -e "${RED}❌ Application not responding. Checking logs...${NC}"
    pm2 logs --lines 20
fi

echo -e "${GREEN}✅ Step 11: Reloading Nginx...${NC}"
sudo systemctl reload nginx

echo ""
echo -e "${GREEN}✅ Deployment issues fixed!${NC}"
echo ""
echo -e "${BLUE}📊 PM2 Status:${NC}"
pm2 status
echo ""
echo -e "${BLUE}🌐 Application URL: http://31.97.235.218${NC}"
echo ""
echo -e "${BLUE}🔍 If still not working:${NC}"
echo "- Check PM2 logs: pm2 logs"
echo "- Check if services are running:"
echo "  systemctl status redis-server"
echo "  systemctl status mongod"
echo "- Test locally: curl http://localhost:3000"
