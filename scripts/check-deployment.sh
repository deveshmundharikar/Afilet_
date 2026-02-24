#!/bin/bash

# Check Deployment Status Script
# This script checks why the application is not running

set -e

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🔍 Checking Deployment Status${NC}"
echo "=============================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${BLUE}📁 Checking project files...${NC}"
echo "----------------------------"

# Check if key files exist
if [ -f "app.js" ]; then
    echo -e "${GREEN}✅ app.js exists${NC}"
else
    echo -e "${RED}❌ app.js missing${NC}"
fi

if [ -f "package.json" ]; then
    echo -e "${GREEN}✅ package.json exists${NC}"
else
    echo -e "${RED}❌ package.json missing${NC}"
fi

if [ -f ".env" ]; then
    echo -e "${GREEN}✅ .env exists${NC}"
else
    echo -e "${RED}❌ .env missing${NC}"
fi

echo ""
echo -e "${BLUE}🚀 Checking application status...${NC}"
echo "--------------------------------"

# Check if PM2 is installed
if command -v pm2 &> /dev/null; then
    echo -e "${GREEN}✅ PM2 is installed${NC}"
else
    echo -e "${RED}❌ PM2 is not installed${NC}"
    echo "   Installing PM2..."
    sudo npm install -g pm2
fi

# Check PM2 processes
echo ""
echo -e "${BLUE}📊 PM2 Status:${NC}"
pm2 status

# Check if Node.js app is running on port 3000
echo ""
echo -e "${BLUE}🔌 Checking port 3000...${NC}"
if netstat -tlnp 2>/dev/null | grep -q ":3000"; then
    echo -e "${GREEN}✅ Port 3000 is in use${NC}"
    netstat -tlnp | grep ":3000"
else
    echo -e "${RED}❌ Port 3000 is not in use${NC}"
fi

# Test if app responds on localhost
echo ""
echo -e "${BLUE}🌐 Testing localhost:3000...${NC}"
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Application responds on localhost:3000${NC}"
else
    echo -e "${RED}❌ Application does not respond on localhost:3000${NC}"
fi

echo ""
echo -e "${BLUE}🌐 Checking Nginx configuration...${NC}"
echo "--------------------------------"

# Check Nginx status
if systemctl is-active --quiet nginx; then
    echo -e "${GREEN}✅ Nginx is running${NC}"
else
    echo -e "${RED}❌ Nginx is not running${NC}"
    echo "   Starting Nginx..."
    sudo systemctl start nginx
fi

# Check Nginx configuration
if [ -f "/etc/nginx/sites-available/bulk-email-sender" ]; then
    echo -e "${GREEN}✅ Nginx config exists${NC}"
else
    echo -e "${RED}❌ Nginx config missing${NC}"
fi

# Check if config is enabled
if [ -L "/etc/nginx/sites-enabled/bulk-email-sender" ]; then
    echo -e "${GREEN}✅ Nginx config is enabled${NC}"
else
    echo -e "${RED}❌ Nginx config is not enabled${NC}"
fi

# Test Nginx configuration
echo ""
echo -e "${BLUE}🔧 Testing Nginx configuration...${NC}"
if sudo nginx -t 2>/dev/null; then
    echo -e "${GREEN}✅ Nginx configuration is valid${NC}"
else
    echo -e "${RED}❌ Nginx configuration has errors${NC}"
    sudo nginx -t
fi

# Check what Nginx is serving
echo ""
echo -e "${BLUE}📋 Checking Nginx logs...${NC}"
echo "Recent Nginx access logs:"
sudo tail -5 /var/log/nginx/access.log 2>/dev/null || echo "No access logs found"

echo ""
echo "Recent Nginx error logs:"
sudo tail -5 /var/log/nginx/error.log 2>/dev/null || echo "No error logs found"

# Check PM2 logs
echo ""
echo -e "${BLUE}📋 Checking PM2 logs...${NC}"
echo "Recent PM2 logs:"
pm2 logs --lines 10 2>/dev/null || echo "No PM2 logs found"

echo ""
echo -e "${BLUE}💡 Quick Fix Commands${NC}"
echo "========================"

echo "1. If PM2 processes are not running:"
echo "   pm2 start ecosystem.config.js"
echo "   pm2 save"

echo ""
echo "2. If Nginx config is missing:"
echo "   ./scripts/fix-static-files-simple.sh"

echo ""
echo "3. If everything looks good but still not working:"
echo "   pm2 restart all"
echo "   sudo systemctl reload nginx"

echo ""
echo "4. If Node.js app is not responding:"
echo "   pm2 logs"
echo "   pm2 restart all"

echo ""
echo -e "${YELLOW}🔧 Emergency Fix:${NC}"
echo "=================="
echo "Run this to restart everything:"
echo "pm2 restart all && pm2 save && sudo systemctl reload nginx"
