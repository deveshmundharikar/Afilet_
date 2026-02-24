#!/bin/bash

# Simple Deployment Update Script
# Run this on your VPS after fixing authentication

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Bulk Email Sender - Quick Update${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Navigate to app directory
cd /opt/Email-Sending-Demo || {
    echo -e "${RED}Error: Directory /opt/Email-Sending-Demo not found${NC}"
    exit 1
}

# Pull latest changes
echo -e "${BLUE}📥 Pulling latest changes...${NC}"
git pull origin main || {
    echo -e "${RED}Error: Git pull failed${NC}"
    echo -e "${YELLOW}Fix authentication first - see FIX_AUTHENTICATION.md${NC}"
    exit 1
}

# Install dependencies
echo -e "${BLUE}📦 Installing dependencies...${NC}"
npm ci --production

# Restart application
echo -e "${BLUE}🔄 Restarting application...${NC}"
pm2 restart all

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  ✅ Deployment Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Show status
pm2 status

echo ""
echo -e "${BLUE}📝 View logs: pm2 logs${NC}"
echo -e "${BLUE}📊 Monitor: pm2 monit${NC}"
echo ""
