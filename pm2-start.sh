#!/bin/bash

# PM2 Start/Restart Script
# Run this when PM2 shows "No process found"

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  PM2 Application Startup${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Check if we're in the right directory
if [ ! -f "ecosystem.config.js" ]; then
    echo -e "${RED}Error: ecosystem.config.js not found${NC}"
    echo -e "${YELLOW}Looking for the file...${NC}"
    
    # Try to find it
    if [ -f "/opt/Email-Sending-Demo/ecosystem.config.js" ]; then
        cd /opt/Email-Sending-Demo
        echo -e "${GREEN}Found in /opt/Email-Sending-Demo${NC}"
    elif [ -f "/opt/bulk-email-sender/ecosystem.config.js" ]; then
        cd /opt/bulk-email-sender
        echo -e "${GREEN}Found in /opt/bulk-email-sender${NC}"
    else
        echo -e "${RED}Cannot find ecosystem.config.js${NC}"
        exit 1
    fi
fi

echo -e "${BLUE}📍 Working directory: $(pwd)${NC}"
echo ""

# Check if .env exists
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}⚠️  Warning: .env file not found${NC}"
    if [ -f "env.example" ]; then
        echo -e "${BLUE}Creating .env from env.example...${NC}"
        cp env.example .env
        echo -e "${YELLOW}⚠️  Please edit .env with your SMTP credentials:${NC}"
        echo "   nano .env"
    fi
fi

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}⚠️  node_modules not found, installing dependencies...${NC}"
    npm ci --production
fi

# Check MongoDB
echo -e "${BLUE}🔍 Checking MongoDB...${NC}"
if ! systemctl is-active --quiet mongod; then
    echo -e "${YELLOW}Starting MongoDB...${NC}"
    systemctl start mongod
    systemctl enable mongod
fi
echo -e "${GREEN}✓ MongoDB is running${NC}"

# Check Redis
echo -e "${BLUE}🔍 Checking Redis...${NC}"
if ! systemctl is-active --quiet redis-server; then
    echo -e "${YELLOW}Starting Redis...${NC}"
    systemctl start redis-server
    systemctl enable redis-server
fi
echo -e "${GREEN}✓ Redis is running${NC}"

echo ""
echo -e "${BLUE}🔄 Starting PM2 processes...${NC}"

# Delete old processes (if any)
pm2 delete all 2>/dev/null || true

# Start application
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  ✅ Application Started!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Show status
pm2 status

echo ""
echo -e "${BLUE}📝 Useful Commands:${NC}"
echo "  pm2 logs              - View logs"
echo "  pm2 monit             - Monitor resources"
echo "  pm2 restart all       - Restart application"
echo "  pm2 stop all          - Stop application"
echo ""

# Check if PM2 startup is configured
echo -e "${YELLOW}💡 To auto-start PM2 on server reboot, run:${NC}"
echo "  pm2 startup systemd"
echo "  Then run the command it outputs"
echo ""
