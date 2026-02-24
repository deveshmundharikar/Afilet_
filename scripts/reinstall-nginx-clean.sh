#!/bin/bash

# Complete Nginx Reinstall Script
# This script completely removes and reinstalls Nginx to eliminate all caching issues

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🔄 Complete Nginx Reinstall${NC}"
echo "============================="

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Step 1: Stopping all services...${NC}"
sudo systemctl stop nginx
sudo systemctl stop apache2 2>/dev/null || true

echo -e "${GREEN}✅ Step 2: Completely removing Nginx...${NC}"
sudo apt-get remove --purge nginx nginx-common nginx-full -y
sudo apt-get autoremove -y
sudo apt-get autoclean

echo -e "${GREEN}✅ Step 3: Removing all Nginx directories and files...${NC}"
sudo rm -rf /etc/nginx
sudo rm -rf /var/log/nginx
sudo rm -rf /var/cache/nginx
sudo rm -rf /var/lib/nginx
sudo rm -rf /usr/share/nginx
sudo rm -rf /tmp/nginx_cache
sudo rm -rf /tmp/nginx_temp
sudo rm -f /etc/init.d/nginx
sudo rm -f /etc/default/nginx

echo -e "${GREEN}✅ Step 4: Cleaning up any remaining Nginx processes...${NC}"
sudo pkill -f nginx || true
sudo pkill -f nginx || true

echo -e "${GREEN}✅ Step 5: Installing fresh Nginx...${NC}"
sudo apt update
sudo apt install nginx -y

echo -e "${GREEN}✅ Step 6: Starting Nginx service...${NC}"
sudo systemctl start nginx
sudo systemctl enable nginx

echo -e "${GREEN}✅ Step 7: Creating clean Nginx configuration...${NC}"
sudo tee /etc/nginx/sites-available/bulk-email-sender << 'EOF'
server {
    listen 80;
    server_name _;

    # Completely disable caching for all static files
    location ~* \.(css|js|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        add_header Cache-Control "no-cache, no-store, must-revalidate, private";
        add_header Pragma "no-cache";
        add_header Expires "0";
        add_header X-Content-Type-Options "nosniff";
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_no_cache 1;
        proxy_cache_valid 0;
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

echo -e "${GREEN}✅ Step 8: Enabling the configuration...${NC}"
sudo ln -sf /etc/nginx/sites-available/bulk-email-sender /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

echo -e "${GREEN}✅ Step 9: Testing Nginx configuration...${NC}"
sudo nginx -t

echo -e "${GREEN}✅ Step 10: Reloading Nginx...${NC}"
sudo systemctl reload nginx

echo -e "${GREEN}✅ Step 11: Verifying Nginx is running...${NC}"
sudo systemctl status nginx --no-pager -l

echo -e "${GREEN}✅ Step 12: Restarting application...${NC}"
pm2 restart all
pm2 save

echo -e "${GREEN}✅ Step 13: Waiting for app to start...${NC}"
sleep 10

echo -e "${GREEN}✅ Step 14: Testing static files...${NC}"
echo "Testing CSS through Express:"
curl -s -I http://localhost:3000/css/style.css | head -1

echo "Testing CSS through Nginx:"
curl -s -I http://localhost/css/style.css | head -1

echo "Testing JS through Express:"
curl -s -I http://localhost:3000/js/recipents-upload.js | head -1

echo "Testing JS through Nginx:"
curl -s -I http://localhost/js/recipents-upload.js | head -1

echo -e "${GREEN}✅ Step 15: Downloading and comparing actual content...${NC}"
echo "Downloading CSS from Express:"
curl -s http://localhost:3000/css/style.css > /tmp/express_css_new.css
echo "Downloading CSS from Nginx:"
curl -s http://localhost/css/style.css > /tmp/nginx_css_new.css

if [ -f "/tmp/express_css_new.css" ] && [ -f "/tmp/nginx_css_new.css" ]; then
    if cmp -s /tmp/express_css_new.css /tmp/nginx_css_new.css; then
        echo "✅ CSS files are identical between Express and Nginx"
        echo "CSS file size: $(ls -lh /tmp/express_css_new.css | awk '{print $5}')"
        echo "First line: $(head -1 /tmp/express_css_new.css)"
    else
        echo "❌ CSS files are still different!"
        echo "Express CSS first line: $(head -1 /tmp/express_css_new.css)"
        echo "Nginx CSS first line: $(head -1 /tmp/nginx_css_new.css)"
    fi
fi

echo -e "${GREEN}✅ Step 16: Testing external access...${NC}"
echo "Testing external CSS:"
curl -s -I http://31.97.235.218/css/style.css | head -1

echo ""
echo -e "${GREEN}✅ Nginx completely reinstalled and configured!${NC}"
echo ""
echo -e "${BLUE}🌐 Next Steps:${NC}"
echo "1. Clear your browser cache completely (Ctrl+Shift+Delete)"
echo "2. Clear browser data for this site"
echo "3. Try incognito/private browsing mode"
echo "4. Refresh the page at http://31.97.235.218"
echo "5. You should now see the proper gradient background styling"
echo ""
echo -e "${BLUE}🔍 If still not working:${NC}"
echo "- Check browser developer tools (F12) -> Network tab"
echo "- Look for CSS/JS requests and their response codes"
echo "- Check if files are being cached by browser"
echo "- Try different browser or device"
echo ""
echo -e "${BLUE}🔍 Debug Commands:${NC}"
echo "- Check Nginx status: sudo systemctl status nginx"
echo "- Check Nginx logs: sudo tail -f /var/log/nginx/error.log"
echo "- Test directly: curl http://localhost:3000/css/style.css"
echo "- Test through Nginx: curl http://localhost/css/style.css"
