#!/bin/bash

# Fix Deployment Script for Bulk Email Sender
# This script fixes common deployment issues

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🔧 Fixing Deployment Issues${NC}"
echo "================================"

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Starting deployment fix...${NC}"

# Step 1: Create .env file if it doesn't exist
if [ ! -f ".env" ]; then
    echo -e "${BLUE}📝 Creating .env file...${NC}"
    cp .env.example .env
    echo -e "${YELLOW}⚠️  Please edit .env file with your SMTP settings${NC}"
    echo -e "${YELLOW}   Required: SMTP_USER, SMTP_PASS, FROM_EMAIL, FROM_NAME${NC}"
else
    echo -e "${GREEN}✅ .env file already exists${NC}"
fi

# Step 2: Create necessary directories
echo -e "${BLUE}📁 Creating necessary directories...${NC}"
mkdir -p uploads
mkdir -p logs
chmod 755 uploads

# Step 3: Start services
echo -e "${BLUE}📦 Starting services...${NC}"
sudo systemctl start redis-server
sudo systemctl start mongod

# Step 4: Install dependencies
echo -e "${BLUE}📦 Installing dependencies...${NC}"
npm ci --production

# Step 5: Start PM2 processes
echo -e "${BLUE}🔄 Starting PM2 processes...${NC}"
if pm2 list | grep -q "bulk-email"; then
    pm2 restart all
else
    pm2 start ecosystem.config.js
fi

# Step 6: Save PM2 configuration
pm2 save

# Step 7: Check application health
echo -e "${BLUE}🔍 Checking application health...${NC}"
sleep 5

if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Application is responding correctly${NC}"
else
    echo -e "${YELLOW}⚠️  Application may not be responding yet. Check logs with: pm2 logs${NC}"
fi

echo -e "${GREEN}✅ Deployment fix completed!${NC}"
echo ""
echo -e "${BLUE}📊 Current Status:${NC}"
pm2 status
echo ""
echo -e "${BLUE}🔧 Next Steps:${NC}"
echo "1. Edit .env file with your SMTP settings"
echo "2. Restart application: pm2 restart all"
echo "3. Check logs: pm2 logs"
echo "4. Access app at: http://31.97.235.218"
