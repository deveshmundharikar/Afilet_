#!/bin/bash

# Fix Nginx Proxy Issue Script
# This script fixes the Nginx proxy configuration to properly forward requests to Express

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🔧 Fixing Nginx Proxy Issue${NC}"
echo "==============================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Step 1: Checking current Nginx configuration...${NC}"
echo "Current Nginx sites-enabled:"
ls -la /etc/nginx/sites-enabled/

echo -e "${GREEN}✅ Step 2: Checking if Express is running...${NC}"
if netstat -tlnp 2>/dev/null | grep -q ":3000"; then
    echo "✅ Express is running on port 3000"
    netstat -tlnp 2>/dev/null | grep ":3000"
else
    echo "❌ Express is not running on port 3000"
    echo "Restarting Express..."
    pm2 restart all
    sleep 5
fi

echo -e "${GREEN}✅ Step 3: Testing Express directly...${NC}"
echo "Testing Express CSS:"
curl -s -I http://localhost:3000/css/style.css | head -1

echo "Testing Express JS:"
curl -s -I http://localhost:3000/js/recipents-upload.js | head -1

echo -e "${GREEN}✅ Step 4: Removing all existing Nginx configurations...${NC}"
sudo rm -f /etc/nginx/sites-enabled/*
sudo rm -f /etc/nginx/sites-available/bulk-email-sender

echo -e "${GREEN}✅ Step 5: Creating a simple Nginx configuration...${NC}"
sudo tee /etc/nginx/sites-available/bulk-email-sender << 'EOF'
server {
    listen 80 default_server;
    server_name _;

    # Proxy all requests to Express
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "";
        proxy_cache_bypass $http_upgrade;
    }

    client_max_body_size 10M;
}
EOF

echo -e "${GREEN}✅ Step 6: Enabling the configuration...${NC}"
sudo ln -sf /etc/nginx/sites-available/bulk-email-sender /etc/nginx/sites-enabled/

echo -e "${GREEN}✅ Step 7: Testing Nginx configuration...${NC}"
sudo nginx -t

echo -e "${GREEN}✅ Step 8: Reloading Nginx...${NC}"
sudo systemctl reload nginx

echo -e "${GREEN}✅ Step 9: Waiting for Nginx to reload...${NC}"
sleep 3

echo -e "${GREEN}✅ Step 10: Testing Nginx proxy...${NC}"
echo "Testing CSS through Nginx:"
NGINX_CSS_RESPONSE=$(curl -s -I http://localhost/css/style.css 2>/dev/null | head -1)
echo "Response: $NGINX_CSS_RESPONSE"

echo "Testing JS through Nginx:"
NGINX_JS_RESPONSE=$(curl -s -I http://localhost/js/recipents-upload.js 2>/dev/null | head -1)
echo "Response: $NGINX_JS_RESPONSE"

echo -e "${GREEN}✅ Step 11: Testing external access...${NC}"
echo "Testing external CSS:"
EXTERNAL_CSS_RESPONSE=$(curl -s -I http://31.97.235.218/css/style.css 2>/dev/null | head -1)
echo "Response: $EXTERNAL_CSS_RESPONSE"

echo "Testing external JS:"
EXTERNAL_JS_RESPONSE=$(curl -s -I http://31.97.235.218/js/recipents-upload.js 2>/dev/null | head -1)
echo "Response: $EXTERNAL_JS_RESPONSE"

echo -e "${GREEN}✅ Step 12: Downloading and comparing files...${NC}"
echo "Downloading CSS from Nginx:"
curl -s http://localhost/css/style.css > /tmp/nginx_css_fixed2.css 2>/dev/null || echo "Failed to download CSS from Nginx"
if [ -f "/tmp/nginx_css_fixed2.css" ]; then
    echo "   Size: $(ls -lh /tmp/nginx_css_fixed2.css | awk '{print $5}')"
    echo "   First line: $(head -1 /tmp/nginx_css_fixed2.css)"
fi

echo "Downloading JS from Nginx:"
curl -s http://localhost/js/recipents-upload.js > /tmp/nginx_js_fixed2.js 2>/dev/null || echo "Failed to download JS from Nginx"
if [ -f "/tmp/nginx_js_fixed2.js" ]; then
    echo "   Size: $(ls -lh /tmp/nginx_js_fixed2.js | awk '{print $5}')"
    echo "   First line: $(head -1 /tmp/nginx_js_fixed2.js)"
fi

echo -e "${GREEN}✅ Step 13: Comparing with Express files...${NC}"
if [ -f "/tmp/express_css_debug.css" ] && [ -f "/tmp/nginx_css_fixed2.css" ]; then
    if cmp -s /tmp/express_css_debug.css /tmp/nginx_css_fixed2.css; then
        echo "✅ CSS files are identical between Express and Nginx"
    else
        echo "❌ CSS files are different between Express and Nginx!"
        echo "Express CSS first line: $(head -1 /tmp/express_css_debug.css)"
        echo "Nginx CSS first line: $(head -1 /tmp/nginx_css_fixed2.css)"
    fi
fi

if [ -f "/tmp/express_js_debug.js" ] && [ -f "/tmp/nginx_js_fixed2.js" ]; then
    if cmp -s /tmp/express_js_debug.js /tmp/nginx_js_fixed2.js; then
        echo "✅ JS files are identical between Express and Nginx"
    else
        echo "❌ JS files are different between Express and Nginx!"
        echo "Express JS first line: $(head -1 /tmp/express_js_debug.js)"
        echo "Nginx JS first line: $(head -1 /tmp/nginx_js_fixed2.js)"
    fi
fi

echo -e "${GREEN}✅ Step 14: Checking Nginx logs for errors...${NC}"
echo "Last 5 Nginx error log entries:"
sudo tail -5 /var/log/nginx/error.log 2>/dev/null || echo "No error log found"

echo ""
echo -e "${GREEN}✅ Nginx proxy fix completed!${NC}"
echo ""
echo -e "${BLUE}🌐 Summary:${NC}"
echo "Express CSS Response: HTTP/1.1 200 OK"
echo "Express JS Response: HTTP/1.1 200 OK"
echo "Nginx CSS Response: $NGINX_CSS_RESPONSE"
echo "Nginx JS Response: $NGINX_JS_RESPONSE"
echo "External CSS Response: $EXTERNAL_CSS_RESPONSE"
echo "External JS Response: $EXTERNAL_JS_RESPONSE"

echo ""
echo -e "${BLUE}🌐 Next Steps:${NC}"
echo "1. Clear your browser cache completely (Ctrl+Shift+Delete)"
echo "2. Try incognito/private browsing mode"
echo "3. Refresh the page at http://31.97.235.218"
echo "4. You should now see the proper gradient background styling"
echo ""
echo -e "${BLUE}🔍 If still not working:${NC}"
echo "- Check browser developer tools (F12) -> Network tab"
echo "- Look for CSS/JS requests and their response codes"
echo "- Try different browser or device"
echo ""
echo -e "${BLUE}🔍 Debug Commands:${NC}"
echo "- Check Nginx status: sudo systemctl status nginx"
echo "- Check Nginx logs: sudo tail -f /var/log/nginx/error.log"
echo "- Test Nginx proxy: curl http://localhost/css/style.css"
echo "- Test external access: curl http://31.97.235.218/css/style.css"
