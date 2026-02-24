#!/bin/bash

# Debug Static Files Script
# This script helps diagnose static file serving issues

set -e

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🔍 Debugging Static Files Issues${NC}"
echo "=================================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${BLUE}📁 Checking file structure...${NC}"
echo "--------------------------------"

# Check if static files exist
if [ -f "public/css/style.css" ]; then
    echo -e "${GREEN}✅ CSS file exists: public/css/style.css${NC}"
    echo "   Size: $(ls -lh public/css/style.css | awk '{print $5}')"
else
    echo -e "${RED}❌ CSS file missing: public/css/style.css${NC}"
fi

if [ -f "public/js/recipents-upload.js" ]; then
    echo -e "${GREEN}✅ JS file exists: public/js/recipents-upload.js${NC}"
    echo "   Size: $(ls -lh public/js/recipents-upload.js | awk '{print $5}')"
else
    echo -e "${RED}❌ JS file missing: public/js/recipents-upload.js${NC}"
fi

if [ -f "public/images/favicon.ico" ]; then
    echo -e "${GREEN}✅ Favicon exists: public/images/favicon.ico${NC}"
else
    echo -e "${YELLOW}⚠️ Favicon missing: public/images/favicon.ico${NC}"
fi

echo ""
echo -e "${BLUE}🌐 Checking Nginx configuration...${NC}"
echo "----------------------------------------"

# Check Nginx configuration
if [ -f "/etc/nginx/sites-available/bulk-email-sender" ]; then
    echo -e "${GREEN}✅ Nginx config exists${NC}"
    echo "   Location: /etc/nginx/sites-available/bulk-email-sender"
else
    echo -e "${RED}❌ Nginx config missing${NC}"
fi

# Check if Nginx config is enabled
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

echo ""
echo -e "${BLUE}🚀 Checking application status...${NC}"
echo "--------------------------------"

# Check if PM2 is running
if command -v pm2 &> /dev/null; then
    echo -e "${GREEN}✅ PM2 is installed${NC}"
    pm2 status
else
    echo -e "${RED}❌ PM2 is not installed${NC}"
fi

# Check if Node.js app is running
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Node.js app is responding on port 3000${NC}"
else
    echo -e "${RED}❌ Node.js app is not responding on port 3000${NC}"
fi

echo ""
echo -e "${BLUE}🌐 Testing static file access...${NC}"
echo "-------------------------------------"

# Test static file access through different methods
echo "Testing CSS file access:"

# Test through Nginx (external)
echo -n "  External (Nginx): "
if curl -s -I http://31.97.235.218/css/style.css | head -1 | grep -q "200"; then
    echo -e "${GREEN}✅ Working${NC}"
else
    echo -e "${RED}❌ Not working${NC}"
    echo "    Response: $(curl -s -I http://31.97.235.218/css/style.css | head -1)"
fi

# Test through localhost (direct)
echo -n "  Local (Direct): "
if curl -s -I http://localhost:3000/css/style.css | head -1 | grep -q "200"; then
    echo -e "${GREEN}✅ Working${NC}"
else
    echo -e "${RED}❌ Not working${NC}"
    echo "    Response: $(curl -s -I http://localhost:3000/css/style.css | head -1)"
fi

echo ""
echo -e "${BLUE}📋 Checking Nginx logs...${NC}"
echo "----------------------------"

# Show recent Nginx error logs
echo "Recent Nginx error logs:"
sudo tail -5 /var/log/nginx/error.log 2>/dev/null || echo "No error logs found"

echo ""
echo -e "${BLUE}📋 Checking application logs...${NC}"
echo "--------------------------------"

# Show recent PM2 logs
echo "Recent PM2 logs:"
pm2 logs --lines 5 2>/dev/null || echo "No PM2 logs found"

echo ""
echo -e "${BLUE}💡 Troubleshooting Steps${NC}"
echo "=============================="

echo "1. If CSS/JS files exist but aren't loading:"
echo "   - Clear browser cache (Ctrl+F5)"
echo "   - Check browser developer tools (F12) for errors"
echo "   - Try incognito/private browsing mode"

echo ""
echo "2. If Nginx is not serving static files:"
echo "   - Run: sudo systemctl reload nginx"
echo "   - Check: sudo nginx -t"

echo ""
echo "3. If Node.js app is not running:"
echo "   - Run: pm2 restart all"
echo "   - Check: pm2 logs"

echo ""
echo "4. If files are missing:"
echo "   - Run: git pull origin main"
echo "   - Check: ls -la public/css/"

echo ""
echo -e "${YELLOW}🔧 Quick Fix Commands:${NC}"
echo "=========================="
echo "sudo systemctl reload nginx"
echo "pm2 restart all"
echo "pm2 save"
echo "sudo nginx -t"
