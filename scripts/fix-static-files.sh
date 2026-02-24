#!/bin/bash

# Fix Static Files Script
# This script fixes CSS and JS loading issues

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🔧 Fixing Static Files Serving${NC}"
echo "================================"

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found. Please run this script from the project root."
    exit 1
fi

echo -e "${GREEN}✅ Fixing Nginx configuration...${NC}"

# Update Nginx configuration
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

# Test Nginx configuration
echo -e "${BLUE}🔍 Testing Nginx configuration...${NC}"
sudo nginx -t

# Reload Nginx
echo -e "${BLUE}🔄 Reloading Nginx...${NC}"
sudo systemctl reload nginx

# Check static files
echo -e "${BLUE}📁 Checking static files...${NC}"
if [ -f "public/css/style.css" ]; then
    echo "✅ CSS file exists"
else
    echo "❌ CSS file missing"
fi

if [ -f "public/js/recipents-upload.js" ]; then
    echo "✅ JS file exists"
else
    echo "❌ JS file missing"
fi

# Clear browser cache hint
echo -e "${GREEN}✅ Static files configuration updated!${NC}"
echo ""
echo -e "${BLUE}💡 Next Steps:${NC}"
echo "1. Clear your browser cache (Ctrl+F5 or Cmd+Shift+R)"
echo "2. Refresh the page"
echo "3. Check browser developer tools (F12) for any remaining errors"
echo ""
echo -e "${BLUE}🔍 Debug Commands:${NC}"
echo "- Check Nginx logs: sudo tail -f /var/log/nginx/error.log"
echo "- Check application logs: pm2 logs"
echo "- Test static file access: curl http://31.97.235.218/css/style.css"
