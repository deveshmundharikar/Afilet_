#!/bin/bash

# Start Application Script for Bulk Email Sender

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🚀 Starting Bulk Email Sender Application${NC}"

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found. Please run this script from the project root."
    exit 1
fi

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "⚠️  Warning: .env file not found. Please create one from .env.example"
    exit 1
fi

# Start Redis and MongoDB services
echo -e "${BLUE}📦 Starting Redis and MongoDB services...${NC}"
sudo systemctl start redis-server
sudo systemctl start mongod

# Start PM2 processes
echo -e "${BLUE}🔄 Starting PM2 processes...${NC}"
if pm2 list | grep -q "bulk-email"; then
    pm2 restart all
else
    pm2 start ecosystem.config.js
fi

# Save PM2 configuration
pm2 save

echo -e "${GREEN}✅ Application started successfully!${NC}"
echo ""
echo -e "${BLUE}🔧 Useful commands:${NC}"
echo "- Check status: pm2 status"
echo "- View logs: pm2 logs"
echo "- Monitor: pm2 monit"
echo "- Stop app: pm2 stop all"
