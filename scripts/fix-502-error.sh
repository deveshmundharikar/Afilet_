#!/bin/bash

# Fix 502 Bad Gateway Error Script
# This script fixes the 502 error by ensuring the Node.js app is running

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🔧 Fixing 502 Bad Gateway Error${NC}"
echo "=================================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}🔍 Step 1: Checking current status...${NC}"

# Check if PM2 is installed
if ! command -v pm2 &> /dev/null; then
    echo -e "${RED}❌ PM2 is not installed. Installing...${NC}"
    sudo npm install -g pm2
fi

# Check PM2 status
echo -e "${BLUE}📊 Current PM2 Status:${NC}"
pm2 status

# Check if port 3000 is in use
echo -e "${BLUE}🔌 Checking port 3000...${NC}"
if netstat -tlnp 2>/dev/null | grep -q ":3000"; then
    echo -e "${GREEN}✅ Port 3000 is in use${NC}"
    netstat -tlnp | grep ":3000"
else
    echo -e "${RED}❌ Port 3000 is not in use${NC}"
fi

# Test localhost:3000
echo -e "${BLUE}🌐 Testing localhost:3000...${NC}"
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Application responds on localhost:3000${NC}"
else
    echo -e "${RED}❌ Application does not respond on localhost:3000${NC}"
fi

echo -e "${GREEN}🔧 Step 2: Ensuring .env exists...${NC}"
if [ ! -f ".env" ]; then
    echo "Creating .env file..."
    cp .env.example .env
    echo "⚠️ Please configure SMTP settings in .env file manually"
fi

echo -e "${GREEN}🔧 Step 3: Creating necessary directories...${NC}"
mkdir -p uploads logs
chmod 755 uploads

echo -e "${GREEN}🔧 Step 4: Installing dependencies...${NC}"
npm ci --production

echo -e "${GREEN}🔧 Step 5: Starting Redis and MongoDB...${NC}"
sudo systemctl start redis-server
sudo systemctl start mongod

echo -e "${GREEN}🔧 Step 6: Stopping any existing PM2 processes...${NC}"
pm2 delete all 2>/dev/null || true

echo -e "${GREEN}🔧 Step 7: Starting fresh PM2 processes...${NC}"
pm2 start ecosystem.config.js

echo -e "${GREEN}🔧 Step 8: Saving PM2 configuration...${NC}"
pm2 save

echo -e "${GREEN}🔧 Step 9: Waiting for app to start...${NC}"
sleep 10

echo -e "${GREEN}🔧 Step 10: Testing application...${NC}"

# Test if app is now responding
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Application is now responding on localhost:3000${NC}"
else
    echo -e "${RED}❌ Application still not responding${NC}"
    echo -e "${YELLOW}📋 Checking PM2 logs...${NC}"
    pm2 logs --lines 10
fi

echo -e "${GREEN}🔧 Step 11: Reloading Nginx...${NC}"
sudo systemctl reload nginx

echo ""
echo -e "${GREEN}✅ 502 Error Fix Completed!${NC}"
echo ""
echo -e "${BLUE}📊 Final PM2 Status:${NC}"
pm2 status
echo ""
echo -e "${BLUE}🌐 Test the application at: http://31.97.235.218${NC}"
echo ""
echo -e "${BLUE}🔍 If still getting 502 error:${NC}"
echo "- Check PM2 logs: pm2 logs"
echo "- Check if app is running: curl http://localhost:3000"
echo "- Check Nginx logs: sudo tail -f /var/log/nginx/error.log"
