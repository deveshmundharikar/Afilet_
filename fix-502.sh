#!/bin/bash

# 502 Bad Gateway Quick Fix Script
# Run this to diagnose and fix the issue

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${RED}========================================${NC}"
echo -e "${RED}  502 Bad Gateway - Quick Fix${NC}"
echo -e "${RED}========================================${NC}"
echo ""

# Step 1: Check MongoDB
echo -e "${BLUE}🔍 Checking MongoDB...${NC}"
if systemctl is-active --quiet mongod; then
    echo -e "${GREEN}✓ MongoDB is running${NC}"
else
    echo -e "${YELLOW}⚠️  MongoDB is not running, starting...${NC}"
    systemctl start mongod
    systemctl enable mongod
    echo -e "${GREEN}✓ MongoDB started${NC}"
fi

# Step 2: Check Redis
echo -e "${BLUE}🔍 Checking Redis...${NC}"
if systemctl is-active --quiet redis-server; then
    echo -e "${GREEN}✓ Redis is running${NC}"
else
    echo -e "${YELLOW}⚠️  Redis is not running, starting...${NC}"
    systemctl start redis-server
    systemctl enable redis-server
    echo -e "${GREEN}✓ Redis started${NC}"
fi

# Step 3: Navigate to app directory
echo -e "${BLUE}🔍 Checking application directory...${NC}"
if [ -d "/opt/Email-Sending-Demo" ]; then
    cd /opt/Email-Sending-Demo
    echo -e "${GREEN}✓ Found in /opt/Email-Sending-Demo${NC}"
elif [ -d "/opt/bulk-email-sender" ]; then
    cd /opt/bulk-email-sender
    echo -e "${GREEN}✓ Found in /opt/bulk-email-sender${NC}"
else
    echo -e "${RED}✗ Application directory not found${NC}"
    exit 1
fi

# Step 4: Check .env file
echo -e "${BLUE}🔍 Checking .env file...${NC}"
if [ -f ".env" ]; then
    echo -e "${GREEN}✓ .env file exists${NC}"
    PORT=$(grep -E "^PORT=" .env | cut -d '=' -f2)
    if [ -z "$PORT" ]; then
        echo -e "${YELLOW}⚠️  PORT not set in .env, adding PORT=3000${NC}"
        echo "PORT=3000" >> .env
    else
        echo -e "${BLUE}  Port configured: $PORT${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  .env file not found${NC}"
    if [ -f "env.example" ]; then
        echo -e "${BLUE}Creating .env from env.example...${NC}"
        cp env.example .env
        echo "PORT=3000" >> .env
        echo -e "${GREEN}✓ .env created${NC}"
    fi
fi

# Step 5: Restart PM2
echo -e "${BLUE}🔄 Restarting PM2 processes...${NC}"
pm2 restart all

# Step 6: Wait for app to start
echo -e "${BLUE}⏳ Waiting for application to start...${NC}"
sleep 5

# Step 7: Check PM2 status
echo -e "${BLUE}📊 PM2 Status:${NC}"
pm2 status

# Step 8: Check if app is listening on port 3000
echo ""
echo -e "${BLUE}🔍 Checking if app is listening on port 3000...${NC}"
if netstat -tulpn | grep -q ":3000"; then
    echo -e "${GREEN}✓ Application is listening on port 3000${NC}"
    netstat -tulpn | grep ":3000"
else
    echo -e "${RED}✗ Application is NOT listening on port 3000${NC}"
    echo -e "${YELLOW}Checking PM2 logs for errors:${NC}"
    pm2 logs --lines 20 --nostream
    exit 1
fi

# Step 9: Test local connection
echo ""
echo -e "${BLUE}🔍 Testing local connection...${NC}"
if curl -s http://localhost:3000 > /dev/null; then
    echo -e "${GREEN}✓ Application responds on localhost:3000${NC}"
else
    echo -e "${RED}✗ Application not responding on localhost:3000${NC}"
    echo -e "${YELLOW}Recent logs:${NC}"
    pm2 logs --lines 20 --nostream
    exit 1
fi

# Step 10: Check Nginx configuration
echo ""
echo -e "${BLUE}🔍 Checking Nginx configuration...${NC}"
if nginx -t 2>&1 | grep -q "syntax is ok"; then
    echo -e "${GREEN}✓ Nginx configuration is valid${NC}"
else
    echo -e "${RED}✗ Nginx configuration has errors${NC}"
    nginx -t
    exit 1
fi

# Step 11: Reload Nginx
echo -e "${BLUE}🔄 Reloading Nginx...${NC}"
systemctl reload nginx
echo -e "${GREEN}✓ Nginx reloaded${NC}"

# Step 12: Final verification
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  ✅ Fix Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${BLUE}📊 Final Status:${NC}"
echo ""

# Show PM2 status
pm2 status

echo ""
echo -e "${BLUE}🌐 Your application should now be accessible at:${NC}"
echo -e "${GREEN}   http://$(curl -s ifconfig.me 2>/dev/null || echo 'YOUR_VPS_IP')${NC}"
echo ""

# Show recent logs
echo -e "${BLUE}📝 Recent application logs:${NC}"
pm2 logs --lines 10 --nostream

echo ""
echo -e "${YELLOW}💡 If still seeing 502, check:${NC}"
echo "   pm2 logs                    - View application logs"
echo "   sudo tail -f /var/log/nginx/error.log - View Nginx errors"
echo ""
