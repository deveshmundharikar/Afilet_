#!/bin/bash

# Check Application Status Script
# This script checks why the app is not responding

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🔍 Checking Application Status${NC}"
echo "=============================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Step 1: Checking PM2 status...${NC}"
pm2 status

echo -e "${GREEN}✅ Step 2: Checking if port 3000 is listening...${NC}"
if netstat -tlnp 2>/dev/null | grep -q ":3000"; then
    echo -e "${GREEN}✅ Port 3000 is listening${NC}"
    netstat -tlnp | grep ":3000"
else
    echo -e "${RED}❌ Port 3000 is not listening${NC}"
fi

echo -e "${GREEN}✅ Step 3: Testing localhost:3000...${NC}"
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Application responds on localhost:3000${NC}"
else
    echo -e "${RED}❌ Application does not respond on localhost:3000${NC}"
    echo "Response: $(curl -s -w "%{http_code}" http://localhost:3000 2>/dev/null || echo "Connection failed")"
fi

echo -e "${GREEN}✅ Step 4: Checking PM2 logs...${NC}"
echo "Recent PM2 logs:"
pm2 logs --lines 20

echo -e "${GREEN}✅ Step 5: Checking Nginx status...${NC}"
if systemctl is-active --quiet nginx; then
    echo -e "${GREEN}✅ Nginx is running${NC}"
else
    echo -e "${RED}❌ Nginx is not running${NC}"
fi

echo -e "${GREEN}✅ Step 6: Testing Nginx configuration...${NC}"
if sudo nginx -t 2>/dev/null; then
    echo -e "${GREEN}✅ Nginx configuration is valid${NC}"
else
    echo -e "${RED}❌ Nginx configuration has errors${NC}"
    sudo nginx -t
fi

echo -e "${GREEN}✅ Step 7: Checking Nginx logs...${NC}"
echo "Recent Nginx error logs:"
sudo tail -10 /var/log/nginx/error.log 2>/dev/null || echo "No error logs found"

echo -e "${GREEN}✅ Step 8: Testing external access...${NC}"
EXTERNAL_IP=$(curl -s ifconfig.me 2>/dev/null || echo "unknown")
echo "Testing external access to http://$EXTERNAL_IP..."
if curl -s -m 10 http://$EXTERNAL_IP > /dev/null 2>&1; then
    echo -e "${GREEN}✅ External access works${NC}"
else
    echo -e "${RED}❌ External access fails${NC}"
fi

echo -e "${GREEN}✅ Step 9: Checking services...${NC}"
echo "Redis status: $(systemctl is-active redis-server)"
echo "MongoDB status: $(systemctl is-active mongod)"

echo ""
echo -e "${BLUE}💡 Quick Fix Commands:${NC}"
echo "========================"
echo "1. Restart PM2: pm2 restart all"
echo "2. Check logs: pm2 logs"
echo "3. Test locally: curl http://localhost:3000"
echo "4. Reload Nginx: sudo systemctl reload nginx"
echo "5. Check if app is listening: netstat -tlnp | grep 3000"
