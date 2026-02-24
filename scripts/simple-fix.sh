#!/bin/bash

# Simple Fix Script - No Docker, Local Services Only
# This script fixes the 502 error using local Redis and MongoDB

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}🔧 Simple Fix - Local Services Only${NC}"
echo "====================================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Step 1: Creating .env file...${NC}"
if [ ! -f ".env" ]; then
    cp .env.example .env
    echo "⚠️ Please configure SMTP settings in .env file manually"
fi

echo -e "${GREEN}✅ Step 2: Creating directories...${NC}"
mkdir -p uploads logs
chmod 755 uploads

echo -e "${GREEN}✅ Step 3: Installing dependencies...${NC}"
npm ci --production

echo -e "${GREEN}✅ Step 4: Starting local Redis...${NC}"
sudo systemctl start redis-server
sudo systemctl enable redis-server

echo -e "${GREEN}✅ Step 5: Starting local MongoDB...${NC}"
sudo systemctl start mongod
sudo systemctl enable mongod

echo -e "${GREEN}✅ Step 6: Stopping any existing PM2 processes...${NC}"
pm2 delete all 2>/dev/null || true

echo -e "${GREEN}✅ Step 7: Starting Node.js application...${NC}"
pm2 start ecosystem.config.js
pm2 save

echo -e "${GREEN}✅ Step 8: Waiting for app to start...${NC}"
sleep 15

echo -e "${GREEN}✅ Step 9: Testing application...${NC}"
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Application is running on localhost:3000${NC}"
else
    echo -e "${RED}❌ Application not responding. Checking logs...${NC}"
    pm2 logs --lines 10
fi

echo -e "${GREEN}✅ Step 10: Reloading Nginx...${NC}"
sudo systemctl reload nginx

echo ""
echo -e "${GREEN}✅ Fix completed!${NC}"
echo ""
echo -e "${BLUE}📊 PM2 Status:${NC}"
pm2 status
echo ""
echo -e "${BLUE}🌐 Application URL: http://31.97.235.218${NC}"
echo ""
echo -e "${BLUE}🔍 Services Status:${NC}"
echo "- Redis: $(systemctl is-active redis-server)"
echo "- MongoDB: $(systemctl is-active mongod)"
echo "- Nginx: $(systemctl is-active nginx)"
echo ""
echo -e "${BLUE}💡 If still not working:${NC}"
echo "- Check logs: pm2 logs"
echo "- Restart app: pm2 restart all"
echo "- Test locally: curl http://localhost:3000"
