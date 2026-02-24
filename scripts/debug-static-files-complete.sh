#!/bin/bash

# Complete Static Files Debug Script
# This script performs comprehensive diagnostics to identify static file issues

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🔍 Complete Static Files Debug${NC}"
echo "================================"

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Step 1: System Information${NC}"
echo "Current directory: $(pwd)"
echo "User: $(whoami)"
echo "Date: $(date)"

echo -e "${GREEN}✅ Step 2: Checking if files exist in project${NC}"
if [ -f "public/css/style.css" ]; then
    echo "✅ style.css exists"
    echo "   Size: $(ls -lh public/css/style.css | awk '{print $5}')"
    echo "   Permissions: $(ls -la public/css/style.css | awk '{print $1}')"
    echo "   Owner: $(ls -la public/css/style.css | awk '{print $3":"$4}')"
    echo "   First 3 lines:"
    head -3 public/css/style.css
else
    echo "❌ style.css missing"
fi

if [ -f "public/js/recipents-upload.js" ]; then
    echo "✅ recipents-upload.js exists"
    echo "   Size: $(ls -lh public/js/recipents-upload.js | awk '{print $5}')"
    echo "   Permissions: $(ls -la public/js/recipents-upload.js | awk '{print $1}')"
    echo "   Owner: $(ls -la public/js/recipents-upload.js | awk '{print $3":"$4}')"
    echo "   First 3 lines:"
    head -3 public/js/recipents-upload.js
else
    echo "❌ recipents-upload.js missing"
fi

echo -e "${GREEN}✅ Step 3: Checking Express app.js configuration${NC}"
if grep -q "express.static" app.js; then
    echo "✅ Express static configuration found:"
    grep -n "express.static" app.js
else
    echo "❌ Express static configuration not found"
fi

echo -e "${GREEN}✅ Step 4: Checking PM2 status${NC}"
pm2 status

echo -e "${GREEN}✅ Step 5: Checking if Express is running on port 3000${NC}"
if netstat -tlnp 2>/dev/null | grep -q ":3000"; then
    echo "✅ Express is running on port 3000"
    netstat -tlnp 2>/dev/null | grep ":3000"
else
    echo "❌ Express is not running on port 3000"
fi

echo -e "${GREEN}✅ Step 6: Testing Express directly${NC}"
echo "Testing CSS through Express:"
CSS_EXPRESS_RESPONSE=$(curl -s -I http://localhost:3000/css/style.css 2>/dev/null | head -1)
echo "Response: $CSS_EXPRESS_RESPONSE"

echo "Testing JS through Express:"
JS_EXPRESS_RESPONSE=$(curl -s -I http://localhost:3000/js/recipents-upload.js 2>/dev/null | head -1)
echo "Response: $JS_EXPRESS_RESPONSE"

echo -e "${GREEN}✅ Step 7: Downloading Express files${NC}"
echo "Downloading CSS from Express:"
curl -s http://localhost:3000/css/style.css > /tmp/express_css_debug.css 2>/dev/null || echo "Failed to download CSS from Express"
if [ -f "/tmp/express_css_debug.css" ]; then
    echo "   Size: $(ls -lh /tmp/express_css_debug.css | awk '{print $5}')"
    echo "   First line: $(head -1 /tmp/express_css_debug.css)"
    echo "   Last line: $(tail -1 /tmp/express_css_debug.css)"
fi

echo "Downloading JS from Express:"
curl -s http://localhost:3000/js/recipents-upload.js > /tmp/express_js_debug.js 2>/dev/null || echo "Failed to download JS from Express"
if [ -f "/tmp/express_js_debug.js" ]; then
    echo "   Size: $(ls -lh /tmp/express_js_debug.js | awk '{print $5}')"
    echo "   First line: $(head -1 /tmp/express_js_debug.js)"
fi

echo -e "${GREEN}✅ Step 8: Checking Nginx status${NC}"
sudo systemctl status nginx --no-pager -l

echo -e "${GREEN}✅ Step 9: Checking Nginx configuration${NC}"
sudo nginx -t

echo -e "${GREEN}✅ Step 10: Testing Nginx proxy${NC}"
echo "Testing CSS through Nginx:"
CSS_NGINX_RESPONSE=$(curl -s -I http://localhost/css/style.css 2>/dev/null | head -1)
echo "Response: $CSS_NGINX_RESPONSE"

echo "Testing JS through Nginx:"
JS_NGINX_RESPONSE=$(curl -s -I http://localhost/js/recipents-upload.js 2>/dev/null | head -1)
echo "Response: $JS_NGINX_RESPONSE"

echo -e "${GREEN}✅ Step 11: Downloading Nginx files${NC}"
echo "Downloading CSS from Nginx:"
curl -s http://localhost/css/style.css > /tmp/nginx_css_debug.css 2>/dev/null || echo "Failed to download CSS from Nginx"
if [ -f "/tmp/nginx_css_debug.css" ]; then
    echo "   Size: $(ls -lh /tmp/nginx_css_debug.css | awk '{print $5}')"
    echo "   First line: $(head -1 /tmp/nginx_css_debug.css)"
fi

echo "Downloading JS from Nginx:"
curl -s http://localhost/js/recipents-upload.js > /tmp/nginx_js_debug.js 2>/dev/null || echo "Failed to download JS from Nginx"
if [ -f "/tmp/nginx_js_debug.js" ]; then
    echo "   Size: $(ls -lh /tmp/nginx_js_debug.js | awk '{print $5}')"
    echo "   First line: $(head -1 /tmp/nginx_js_debug.js)"
fi

echo -e "${GREEN}✅ Step 12: Comparing files${NC}"
if [ -f "/tmp/express_css_debug.css" ] && [ -f "/tmp/nginx_css_debug.css" ]; then
    if cmp -s /tmp/express_css_debug.css /tmp/nginx_css_debug.css; then
        echo "✅ CSS files are identical between Express and Nginx"
    else
        echo "❌ CSS files are different between Express and Nginx!"
        echo "Express CSS first line: $(head -1 /tmp/express_css_debug.css)"
        echo "Nginx CSS first line: $(head -1 /tmp/nginx_css_debug.css)"
    fi
fi

if [ -f "/tmp/express_js_debug.js" ] && [ -f "/tmp/nginx_js_debug.js" ]; then
    if cmp -s /tmp/express_js_debug.js /tmp/nginx_js_debug.js; then
        echo "✅ JS files are identical between Express and Nginx"
    else
        echo "❌ JS files are different between Express and Nginx!"
        echo "Express JS first line: $(head -1 /tmp/express_js_debug.js)"
        echo "Nginx JS first line: $(head -1 /tmp/nginx_js_debug.js)"
    fi
fi

echo -e "${GREEN}✅ Step 13: Testing external access${NC}"
echo "Testing external CSS:"
EXTERNAL_CSS_RESPONSE=$(curl -s -I http://31.97.235.218/css/style.css 2>/dev/null | head -1)
echo "Response: $EXTERNAL_CSS_RESPONSE"

echo "Testing external JS:"
EXTERNAL_JS_RESPONSE=$(curl -s -I http://31.97.235.218/js/recipents-upload.js 2>/dev/null | head -1)
echo "Response: $EXTERNAL_JS_RESPONSE"

echo -e "${GREEN}✅ Step 14: Checking Nginx logs${NC}"
echo "Last 10 Nginx error log entries:"
sudo tail -10 /var/log/nginx/error.log 2>/dev/null || echo "No error log found"

echo "Last 10 Nginx access log entries:"
sudo tail -10 /var/log/nginx/access.log 2>/dev/null || echo "No access log found"

echo -e "${GREEN}✅ Step 15: Checking PM2 logs${NC}"
echo "Last 20 PM2 logs:"
pm2 logs --lines 20 --nostream

echo ""
echo -e "${GREEN}✅ Step 16: Summary${NC}"
echo "=================================="
echo "Express CSS Response: $CSS_EXPRESS_RESPONSE"
echo "Express JS Response: $JS_EXPRESS_RESPONSE"
echo "Nginx CSS Response: $CSS_NGINX_RESPONSE"
echo "Nginx JS Response: $JS_NGINX_RESPONSE"
echo "External CSS Response: $EXTERNAL_CSS_RESPONSE"
echo "External JS Response: $EXTERNAL_JS_RESPONSE"

echo ""
echo -e "${BLUE}🔍 Analysis:${NC}"
if [[ "$CSS_EXPRESS_RESPONSE" == *"200"* ]]; then
    echo "✅ Express is serving CSS correctly"
else
    echo "❌ Express is NOT serving CSS correctly"
fi

if [[ "$JS_EXPRESS_RESPONSE" == *"200"* ]]; then
    echo "✅ Express is serving JS correctly"
else
    echo "❌ Express is NOT serving JS correctly"
fi

if [[ "$CSS_NGINX_RESPONSE" == *"200"* ]]; then
    echo "✅ Nginx is proxying CSS correctly"
else
    echo "❌ Nginx is NOT proxying CSS correctly"
fi

if [[ "$JS_NGINX_RESPONSE" == *"200"* ]]; then
    echo "✅ Nginx is proxying JS correctly"
else
    echo "❌ Nginx is NOT proxying JS correctly"
fi

echo ""
echo -e "${BLUE}💡 Next Steps:${NC}"
echo "1. Check the analysis above to identify the issue"
echo "2. If Express is not serving files, check app.js configuration"
echo "3. If Nginx is not proxying, check Nginx configuration"
echo "4. If external access fails, check firewall/network settings"
echo ""
echo -e "${BLUE}🔍 Debug Commands:${NC}"
echo "- Check Express logs: pm2 logs bulk-email-sender"
echo "- Check Nginx config: sudo cat /etc/nginx/sites-enabled/bulk-email-sender"
echo "- Test Express directly: curl http://localhost:3000/"
echo "- Test Nginx proxy: curl http://localhost/"
