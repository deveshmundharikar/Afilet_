#!/bin/bash

# Restart Application Script for Bulk Email Sender

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🔄 Restarting Bulk Email Sender Application${NC}"

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found. Please run this script from the project root."
    exit 1
fi

# Restart PM2 processes
echo -e "${BLUE}🔄 Restarting PM2 processes...${NC}"
if pm2 list | grep -q "bulk-email"; then
    pm2 restart all
    echo -e "${GREEN}✅ PM2 processes restarted${NC}"
else
    echo -e "${BLUE}🚀 Starting PM2 processes for the first time...${NC}"
    pm2 start ecosystem.config.js
    echo -e "${GREEN}✅ PM2 processes started${NC}"
fi

# Save PM2 configuration
pm2 save

echo -e "${GREEN}✅ Application restarted successfully!${NC}"
echo ""
echo -e "${BLUE}🔧 Useful commands:${NC}"
echo "- Check status: pm2 status"
echo "- View logs: pm2 logs"
echo "- Monitor: pm2 monit"
