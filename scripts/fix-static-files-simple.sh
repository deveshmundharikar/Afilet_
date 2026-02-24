#!/bin/bash

# Simple Fix for Static Files
# This script uses a simpler approach: let Express handle static files

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🔧 Simple Static Files Fix${NC}"
echo "============================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found. Please run this script from the project root."
    exit 1
fi

echo -e "${GREEN}✅ Updating Nginx configuration to proxy everything...${NC}"

# Update Nginx configuration to proxy everything (let Express handle static files)
sudo tee /etc/nginx/sites-available/bulk-email-sender << 'EOF'
server {
    listen 80;
    server_name _;

    # Proxy everything to Express (including static files)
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
        
        # Add headers for static files
        proxy_set_header Accept-Encoding gzip;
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

# Restart the application
echo -e "${BLUE}🔄 Restarting application...${NC}"
pm2 restart all
pm2 save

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

echo -e "${GREEN}✅ Configuration updated!${NC}"
echo ""
echo -e "${BLUE}💡 Next Steps:${NC}"
echo "1. Clear your browser cache (Ctrl+F5 or Cmd+Shift+R)"
echo "2. Refresh the page"
echo "3. Check browser developer tools (F12) for any remaining errors"
echo ""
echo -e "${BLUE}🔍 Test Commands:${NC}"
echo "- Test CSS: curl http://31.97.235.218/css/style.css"
echo "- Test JS: curl http://31.97.235.218/js/recipents-upload.js"
echo "- Check logs: pm2 logs"
