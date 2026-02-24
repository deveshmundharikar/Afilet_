#!/bin/bash

# Fix Original CSS and JS Files Script
# This script ensures the original CSS and JS files are being served

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🔧 Fixing Original CSS and JS Files${NC}"
echo "======================================"

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Step 1: Checking all static files...${NC}"
echo "CSS files:"
find public/css -name "*.css" 2>/dev/null || echo "No CSS files found"

echo ""
echo "JS files:"
find public/js -name "*.js" 2>/dev/null || echo "No JS files found"

echo ""
echo "Image files:"
find public/images -name "*" 2>/dev/null || echo "No image files found"

echo -e "${GREEN}✅ Step 2: Checking file contents...${NC}"
if [ -f "public/css/style.css" ]; then
    echo "CSS file size: $(ls -lh public/css/style.css | awk '{print $5}')"
    echo "First 5 lines of CSS:"
    head -5 public/css/style.css
else
    echo "❌ style.css not found"
fi

echo ""
if [ -f "public/js/recipents-upload.js" ]; then
    echo "JS file size: $(ls -lh public/js/recipents-upload.js | awk '{print $5}')"
    echo "First 5 lines of JS:"
    head -5 public/js/recipents-upload.js
else
    echo "❌ recipents-upload.js not found"
fi

echo -e "${GREEN}✅ Step 3: Checking Express static configuration...${NC}"
if grep -q "express.static" app.js; then
    echo "✅ Express static configuration found:"
    grep -n "express.static" app.js
else
    echo "❌ Express static configuration not found"
fi

echo -e "${GREEN}✅ Step 4: Checking what's being served...${NC}"
echo "Testing CSS file through Express:"
CSS_RESPONSE=$(curl -s -I http://localhost:3000/css/style.css 2>/dev/null | head -1)
echo "CSS Response: $CSS_RESPONSE"

echo ""
echo "Testing JS file through Express:"
JS_RESPONSE=$(curl -s -I http://localhost:3000/js/recipents-upload.js 2>/dev/null | head -1)
echo "JS Response: $JS_RESPONSE"

echo -e "${GREEN}✅ Step 5: Checking if files are being cached...${NC}"
echo "Clearing any potential cache..."
sudo systemctl reload nginx

echo -e "${GREEN}✅ Step 6: Restarting application...${NC}"
pm2 restart all
pm2 save

echo -e "${GREEN}✅ Step 7: Waiting for app to start...${NC}"
sleep 10

echo -e "${GREEN}✅ Step 8: Testing file content...${NC}"
echo "Downloading CSS content:"
curl -s http://localhost:3000/css/style.css > /tmp/downloaded_css.css 2>/dev/null || echo "Failed to download CSS"
if [ -f "/tmp/downloaded_css.css" ]; then
    echo "Downloaded CSS size: $(ls -lh /tmp/downloaded_css.css | awk '{print $5}')"
    echo "First 5 lines of downloaded CSS:"
    head -5 /tmp/downloaded_css.css
else
    echo "❌ Could not download CSS"
fi

echo ""
echo "Downloading JS content:"
curl -s http://localhost:3000/js/recipents-upload.js > /tmp/downloaded_js.js 2>/dev/null || echo "Failed to download JS"
if [ -f "/tmp/downloaded_js.js" ]; then
    echo "Downloaded JS size: $(ls -lh /tmp/downloaded_js.js | awk '{print $5}')"
    echo "First 5 lines of downloaded JS:"
    head -5 /tmp/downloaded_js.js
else
    echo "❌ Could not download JS"
fi

echo -e "${GREEN}✅ Step 9: Comparing files...${NC}"
if [ -f "public/css/style.css" ] && [ -f "/tmp/downloaded_css.css" ]; then
    if cmp -s public/css/style.css /tmp/downloaded_css.css; then
        echo "✅ CSS files are identical"
    else
        echo "❌ CSS files are different!"
        echo "Original CSS first line: $(head -1 public/css/style.css)"
        echo "Downloaded CSS first line: $(head -1 /tmp/downloaded_css.css)"
    fi
fi

if [ -f "public/js/recipents-upload.js" ] && [ -f "/tmp/downloaded_js.js" ]; then
    if cmp -s public/js/recipents-upload.js /tmp/downloaded_js.js; then
        echo "✅ JS files are identical"
    else
        echo "❌ JS files are different!"
        echo "Original JS first line: $(head -1 public/js/recipents-upload.js)"
        echo "Downloaded JS first line: $(head -1 /tmp/downloaded_js.js)"
    fi
fi

echo ""
echo -e "${GREEN}✅ Step 10: Testing external access...${NC}"
echo "Testing external CSS access:"
EXTERNAL_CSS=$(curl -s -I http://31.97.235.218/css/style.css 2>/dev/null | head -1)
echo "External CSS Response: $EXTERNAL_CSS"

echo ""
echo -e "${GREEN}✅ Diagnosis completed!${NC}"
echo ""
echo -e "${BLUE}💡 Next Steps:${NC}"
echo "1. Check the file comparisons above"
echo "2. If files are different, there might be multiple versions"
echo "3. Clear browser cache completely (Ctrl+Shift+Delete)"
echo "4. Try incognito/private browsing mode"
echo ""
echo -e "${BLUE}🔍 Debug Commands:${NC}"
echo "- Check all CSS files: find public/css -name '*.css' -exec ls -lh {} \\;"
echo "- Check all JS files: find public/js -name '*.js' -exec ls -lh {} \\;"
echo "- Test locally: curl http://localhost:3000/css/style.css"
echo "- Test externally: curl http://31.97.235.218/css/style.css"
