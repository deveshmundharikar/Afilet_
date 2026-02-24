#!/bin/bash

# Fix MongoDB URI Script
# This script fixes the missing MONGODB_URI environment variable

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}🔧 Fixing MongoDB URI Issue${NC}"
echo "=============================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Step 1: Checking current .env file...${NC}"
if [ -f ".env" ]; then
    echo "Current .env file exists"
    if grep -q "MONGODB_URI" .env; then
        echo "MONGODB_URI is already set"
    else
        echo "MONGODB_URI is missing"
    fi
else
    echo ".env file does not exist"
fi

echo -e "${GREEN}✅ Step 2: Adding MONGODB_URI to .env...${NC}"
if ! grep -q "MONGODB_URI" .env; then
    echo "MONGODB_URI=mongodb://localhost:27017/bulk-email-sender" >> .env
    echo "Added MONGODB_URI to .env file"
else
    echo "MONGODB_URI already exists in .env"
fi

echo -e "${GREEN}✅ Step 3: Stopping PM2 processes...${NC}"
pm2 delete all 2>/dev/null || true

echo -e "${GREEN}✅ Step 4: Starting PM2 processes...${NC}"
pm2 start ecosystem.config.js
pm2 save

echo -e "${GREEN}✅ Step 5: Waiting for app to start...${NC}"
sleep 10

echo -e "${GREEN}✅ Step 6: Testing application...${NC}"
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Application is now responding on localhost:3000${NC}"
else
    echo -e "${RED}❌ Application still not responding${NC}"
    echo "Checking PM2 logs..."
    pm2 logs --lines 10
fi

echo -e "${GREEN}✅ Step 7: Reloading Nginx...${NC}"
sudo systemctl reload nginx

echo ""
echo -e "${GREEN}✅ MongoDB URI fix completed!${NC}"
echo ""
echo -e "${BLUE}📊 PM2 Status:${NC}"
pm2 status
echo ""
echo -e "${BLUE}🌐 Application URL: http://31.97.235.218${NC}"
echo ""
echo -e "${BLUE}🔍 If still not working:${NC}"
echo "- Check PM2 logs: pm2 logs"
echo "- Test locally: curl http://localhost:3000"
echo "- Check .env file: cat .env"
