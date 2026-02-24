#!/bin/bash

# Fix Static Files in Nginx Script
# This script configures Nginx to serve CSS and JS files properly

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}🔧 Fixing Static Files in Nginx${NC}"
echo "=================================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Step 1: Checking static files...${NC}"
if [ -f "public/css/style.css" ]; then
    echo "✅ CSS file exists: public/css/style.css"
    echo "   Size: $(ls -lh public/css/style.css | awk '{print $5}')"
else
    echo "❌ CSS file missing: public/css/style.css"
fi

if [ -f "public/js/recipents-upload.js" ]; then
    echo "✅ JS file exists: public/js/recipents-upload.js"
    echo "   Size: $(ls -lh public/js/recipents-upload.js | awk '{print $5}')"
else
    echo "❌ JS file missing: public/js/recipents-upload.js"
fi

echo -e "${GREEN}✅ Step 2: Updating Nginx configuration...${NC}"
sudo tee /etc/nginx/sites-available/bulk-email-sender << 'EOF'
server {
    listen 80;
    server_name _;

    # Serve static files directly
    location /css/ {
        alias /opt/bulk-email-sender/public/css/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location /js/ {
        alias /opt/bulk-email-sender/public/js/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location /images/ {
        alias /opt/bulk-email-sender/public/images/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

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

echo -e "${GREEN}✅ Step 3: Enabling Nginx configuration...${NC}"
sudo ln -sf /etc/nginx/sites-available/bulk-email-sender /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

echo -e "${GREEN}✅ Step 4: Testing Nginx configuration...${NC}"
if sudo nginx -t; then
    echo "✅ Nginx configuration is valid"
else
    echo "❌ Nginx configuration has errors"
    exit 1
fi

echo -e "${GREEN}✅ Step 5: Reloading Nginx...${NC}"
sudo systemctl reload nginx

echo -e "${GREEN}✅ Step 6: Testing static file access...${NC}"
echo "Testing CSS file access:"
if curl -s -I http://31.97.235.218/css/style.css | head -1 | grep -q "200"; then
    echo "✅ CSS file is accessible"
else
    echo "❌ CSS file is not accessible"
    echo "Response: $(curl -s -I http://31.97.235.218/css/style.css | head -1)"
fi

echo "Testing JS file access:"
if curl -s -I http://31.97.235.218/js/recipents-upload.js | head -1 | grep -q "200"; then
    echo "✅ JS file is accessible"
else
    echo "❌ JS file is not accessible"
    echo "Response: $(curl -s -I http://31.97.235.218/js/recipents-upload.js | head -1)"
fi

echo ""
echo -e "${GREEN}✅ Static files configuration completed!${NC}"
echo ""
echo -e "${BLUE}🌐 Next Steps:${NC}"
echo "1. Clear your browser cache (Ctrl+F5 or Cmd+Shift+R)"
echo "2. Refresh the page at http://31.97.235.218"
echo "3. You should now see the original CSS styling"
echo ""
echo -e "${BLUE}🔍 Test Commands:${NC}"
echo "- Test CSS: curl http://31.97.235.218/css/style.css"
echo "- Test JS: curl http://31.97.235.218/js/recipents-upload.js"
echo "- Check Nginx logs: sudo tail -f /var/log/nginx/error.log"
