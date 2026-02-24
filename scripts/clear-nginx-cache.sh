#!/bin/bash

# Clear Nginx Cache and Fix Static Files Script
# This script clears all Nginx cache and ensures correct static file serving

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🧹 Clearing Nginx Cache and Fixing Static Files${NC}"
echo "=============================================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Step 1: Stopping Nginx...${NC}"
sudo systemctl stop nginx

echo -e "${GREEN}✅ Step 2: Clearing Nginx cache directories...${NC}"
sudo rm -rf /var/cache/nginx/*
sudo rm -rf /var/lib/nginx/cache/*
sudo rm -rf /tmp/nginx_cache/*

echo -e "${GREEN}✅ Step 3: Removing all Nginx site configurations...${NC}"
sudo rm -f /etc/nginx/sites-enabled/*
sudo rm -f /etc/nginx/sites-available/bulk-email-sender

echo -e "${GREEN}✅ Step 4: Creating fresh Nginx configuration...${NC}"
sudo tee /etc/nginx/sites-available/bulk-email-sender << 'EOF'
server {
    listen 80;
    server_name _;

    # Disable caching for static files
    location ~* \.(css|js|png|jpg|jpeg|gif|ico|svg)$ {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        add_header Pragma "no-cache";
        add_header Expires "0";
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # All other requests
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    client_max_body_size 10M;
}
EOF

echo -e "${GREEN}✅ Step 5: Enabling the new configuration...${NC}"
sudo ln -sf /etc/nginx/sites-available/bulk-email-sender /etc/nginx/sites-enabled/

echo -e "${GREEN}✅ Step 6: Testing Nginx configuration...${NC}"
sudo nginx -t

echo -e "${GREEN}✅ Step 7: Starting Nginx...${NC}"
sudo systemctl start nginx

echo -e "${GREEN}✅ Step 8: Checking if static files exist in project...${NC}"
if [ -f "public/css/style.css" ]; then
    echo "✅ style.css exists in project"
    echo "   Size: $(ls -lh public/css/style.css | awk '{print $5}')"
    echo "   First line: $(head -1 public/css/style.css)"
else
    echo "❌ style.css missing from project"
fi

if [ -f "public/js/recipents-upload.js" ]; then
    echo "✅ recipents-upload.js exists in project"
    echo "   Size: $(ls -lh public/js/recipents-upload.js | awk '{print $5}')"
    echo "   First line: $(head -1 public/js/recipents-upload.js)"
else
    echo "❌ recipents-upload.js missing from project"
fi

echo -e "${GREEN}✅ Step 9: Restarting application...${NC}"
pm2 restart all
pm2 save

echo -e "${GREEN}✅ Step 10: Waiting for app to start...${NC}"
sleep 10

echo -e "${GREEN}✅ Step 11: Testing static files through Express...${NC}"
echo "Testing CSS file:"
CSS_RESPONSE=$(curl -s -I http://localhost:3000/css/style.css 2>/dev/null | head -1)
echo "CSS Response: $CSS_RESPONSE"

echo "Testing JS file:"
JS_RESPONSE=$(curl -s -I http://localhost:3000/js/recipents-upload.js 2>/dev/null | head -1)
echo "JS Response: $JS_RESPONSE"

echo -e "${GREEN}✅ Step 12: Testing through Nginx...${NC}"
echo "Testing CSS through Nginx:"
NGINX_CSS_RESPONSE=$(curl -s -I http://localhost/css/style.css 2>/dev/null | head -1)
echo "Nginx CSS Response: $NGINX_CSS_RESPONSE"

echo "Testing JS through Nginx:"
NGINX_JS_RESPONSE=$(curl -s -I http://localhost/js/recipents-upload.js 2>/dev/null | head -1)
echo "Nginx JS Response: $NGINX_JS_RESPONSE"

echo -e "${GREEN}✅ Step 13: Downloading and comparing files...${NC}"
echo "Downloading CSS content:"
curl -s http://localhost:3000/css/style.css > /tmp/express_css.css 2>/dev/null || echo "Failed to download CSS from Express"
curl -s http://localhost/css/style.css > /tmp/nginx_css.css 2>/dev/null || echo "Failed to download CSS from Nginx"

if [ -f "/tmp/express_css.css" ] && [ -f "/tmp/nginx_css.css" ]; then
    if cmp -s /tmp/express_css.css /tmp/nginx_css.css; then
        echo "✅ CSS files are identical between Express and Nginx"
    else
        echo "❌ CSS files are different between Express and Nginx!"
        echo "Express CSS first line: $(head -1 /tmp/express_css.css)"
        echo "Nginx CSS first line: $(head -1 /tmp/nginx_css.css)"
    fi
fi

echo ""
echo -e "${GREEN}✅ Step 14: Testing external access...${NC}"
echo "Testing external CSS access:"
EXTERNAL_CSS=$(curl -s -I http://31.97.235.218/css/style.css 2>/dev/null | head -1)
echo "External CSS Response: $EXTERNAL_CSS"

echo ""
echo -e "${GREEN}✅ Nginx cache cleared and configuration updated!${NC}"
echo ""
echo -e "${BLUE}🌐 Next Steps:${NC}"
echo "1. Clear your browser cache completely (Ctrl+Shift+Delete)"
echo "2. Try incognito/private browsing mode"
echo "3. Refresh the page at http://31.97.235.218"
echo "4. You should now see the proper styling with gradient background"
echo ""
echo -e "${BLUE}🔍 Debug Commands:${NC}"
echo "- Check Nginx status: sudo systemctl status nginx"
echo "- Check Nginx logs: sudo tail -f /var/log/nginx/error.log"
echo "- Test Express directly: curl http://localhost:3000/css/style.css"
echo "- Test Nginx proxy: curl http://localhost/css/style.css"
echo "- Check file contents: head -5 public/css/style.css"
