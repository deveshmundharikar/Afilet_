#!/bin/bash

# Stop Application Script for Bulk Email Sender

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🛑 Stopping Bulk Email Sender Application${NC}"

# Stop PM2 processes
echo -e "${BLUE}🔄 Stopping PM2 processes...${NC}"
if pm2 list | grep -q "bulk-email"; then
    pm2 stop all
    echo -e "${GREEN}✅ PM2 processes stopped${NC}"
else
    echo -e "${YELLOW}⚠️  No PM2 processes found${NC}"
fi

# Stop Redis and MongoDB services
echo -e "${BLUE}📦 Stopping Redis and MongoDB services...${NC}"
sudo systemctl stop redis-server
sudo systemctl stop mongod
echo -e "${GREEN}✅ Redis and MongoDB services stopped${NC}"

echo -e "${GREEN}✅ Application stopped successfully!${NC}"
echo ""
echo -e "${BLUE}🔧 To start again:${NC}"
echo "- Start app: ./scripts/start-app.sh"
echo "- Or manually: pm2 start ecosystem.config.js"
