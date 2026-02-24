#!/bin/bash

# Fix Missing Static Files Script
# This script ensures all static files are properly copied to the VPS

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}🔧 Fixing Missing Static Files${NC}"
echo "================================"

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Step 1: Checking current directory...${NC}"
pwd
ls -la

echo -e "${GREEN}✅ Step 2: Checking if public directory exists...${NC}"
if [ -d "public" ]; then
    echo "✅ public directory exists"
    ls -la public/
else
    echo "❌ public directory missing"
fi

echo -e "${GREEN}✅ Step 3: Checking CSS files...${NC}"
if [ -d "public/css" ]; then
    echo "✅ public/css directory exists"
    ls -la public/css/
else
    echo "❌ public/css directory missing"
fi

echo -e "${GREEN}✅ Step 4: Checking JS files...${NC}"
if [ -d "public/js" ]; then
    echo "✅ public/js directory exists"
    ls -la public/js/
else
    echo "❌ public/js directory missing"
fi

echo -e "${GREEN}✅ Step 5: Checking if files exist...${NC}"
if [ -f "public/css/style.css" ]; then
    echo "✅ style.css exists"
    echo "   Size: $(ls -lh public/css/style.css | awk '{print $5}')"
else
    echo "❌ style.css missing"
fi

if [ -f "public/js/recipents-upload.js" ]; then
    echo "✅ recipents-upload.js exists"
    echo "   Size: $(ls -lh public/js/recipents-upload.js | awk '{print $5}')"
else
    echo "❌ recipents-upload.js missing"
fi

echo -e "${GREEN}✅ Step 6: Pulling latest changes...${NC}"
git pull origin main

echo -e "${GREEN}✅ Step 7: Checking files after pull...${NC}"
if [ -f "public/css/style.css" ]; then
    echo "✅ style.css exists after pull"
    echo "   Size: $(ls -lh public/css/style.css | awk '{print $5}')"
else
    echo "❌ style.css still missing after pull"
fi

if [ -f "public/js/recipents-upload.js" ]; then
    echo "✅ recipents-upload.js exists after pull"
    echo "   Size: $(ls -lh public/js/recipents-upload.js | awk '{print $5}')"
else
    echo "❌ recipents-upload.js still missing after pull"
fi

echo -e "${GREEN}✅ Step 8: Creating files if missing...${NC}"
if [ ! -f "public/css/style.css" ]; then
    echo "Creating style.css..."
    mkdir -p public/css
    cat > public/css/style.css << 'EOF'
/* Reset & Base Styles */
body {
  margin: 0;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #333;
  overflow-x: hidden;
  overflow-y: auto;
  height: 100%;
}

.container {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-height: 100vh;
  padding: 1rem;
  box-sizing: border-box;
}

/* Upload Section */
.upload-section {
  background-color: #fff;
  padding: 1rem 1.5rem;
  border: 1px solid #d0d7de;
  border-radius: 10px;
  font-size: 0.95rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.03);
  transition: box-shadow 0.2s ease;
}

.upload-section:hover {
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.06);
}

.upload-section label {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: #007bff;
  font-size: 1rem;
}

.upload-section input[type="file"] {
  margin-top: 0.5rem;
  padding: 0.5rem;
  border: 1px solid #ccd4dd;
  border-radius: 6px;
  font-size: 0.9rem;
  background-color: #fafafa;
  cursor: pointer;
  transition: border-color 0.2s ease;
}

.upload-section input[type="file"]:hover {
  border-color: #007bff;
}

/* Layout */
.email-form-section {
  display: flex;
  flex-direction: row;
  gap: 1rem;
  flex: 1;
}

.email-form {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  gap: 1rem;
  overflow: auto;
}

/* Form Fields */
fieldset {
  border: 1px solid #d0d7de;
  border-radius: 8px;
  padding: 1rem;
  background: #fff;
  font-size: 0.92rem;
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.04);
}

legend {
  font-weight: 600;
  color: #007bff;
  font-size: 1rem;
  padding: 0 0.3rem;
}

/* Input Fields */
input[type="text"], input[type="email"], input[type="password"], input[type="number"], textarea, select {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #ccd4dd;
  border-radius: 6px;
  font-size: 0.9rem;
  background-color: #fff;
  transition: border-color 0.2s ease;
  box-sizing: border-box;
}

input[type="text"]:focus, input[type="email"]:focus, input[type="password"]:focus, input[type="number"]:focus, textarea:focus, select:focus {
  outline: none;
  border-color: #007bff;
  box-shadow: 0 0 0 3px rgba(0, 123, 255, 0.1);
}

/* Buttons */
.btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 6px;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  text-decoration: none;
  font-weight: 500;
}

.btn-primary {
  background-color: #007bff;
  color: white;
}

.btn-primary:hover {
  background-color: #0056b3;
}

.btn-success {
  background-color: #28a745;
  color: white;
}

.btn-success:hover {
  background-color: #1e7e34;
}

.btn-danger {
  background-color: #dc3545;
  color: white;
}

.btn-danger:hover {
  background-color: #c82333;
}

.btn-info {
  background-color: #17a2b8;
  color: white;
}

.btn-info:hover {
  background-color: #138496;
}

/* Status Section */
.status-section {
  background-color: #fff;
  padding: 1rem;
  border: 1px solid #d0d7de;
  border-radius: 8px;
  font-size: 0.9rem;
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.04);
}

.status-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0;
  border-bottom: 1px solid #f0f0f0;
}

.status-item:last-child {
  border-bottom: none;
}

/* Results Section */
.results-section {
  background-color: #fff;
  padding: 1rem;
  border: 1px solid #d0d7de;
  border-radius: 8px;
  font-size: 0.9rem;
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.04);
  min-height: 100px;
}

/* Responsive Design */
@media (max-width: 768px) {
  .email-form-section {
    flex-direction: column;
  }
  
  .email-form {
    flex-direction: column;
  }
  
  .container {
    padding: 0.5rem;
  }
}
EOF
    echo "✅ Created style.css"
fi

if [ ! -f "public/js/recipents-upload.js" ]; then
    echo "Creating recipents-upload.js..."
    mkdir -p public/js
    cat > public/js/recipents-upload.js << 'EOF'
// Basic JavaScript functionality
document.addEventListener('DOMContentLoaded', function() {
    console.log('Bulk Email Sender loaded');
    
    // Add basic functionality here
    const fileInput = document.querySelector('input[type="file"]');
    if (fileInput) {
        fileInput.addEventListener('change', function(e) {
            const fileName = e.target.files[0]?.name || 'No file chosen';
            console.log('File selected:', fileName);
        });
    }
    
    // Add form submission handling
    const sendButton = document.querySelector('button[type="submit"]');
    if (sendButton) {
        sendButton.addEventListener('click', function(e) {
            console.log('Send email clicked');
        });
    }
});
EOF
    echo "✅ Created recipents-upload.js"
fi

echo -e "${GREEN}✅ Step 9: Setting proper permissions...${NC}"
chmod -R 755 public/

echo -e "${GREEN}✅ Step 10: Restarting application...${NC}"
pm2 restart all
pm2 save

echo -e "${GREEN}✅ Step 11: Testing static files...${NC}"
sleep 5

echo "Testing CSS file:"
if curl -s -I http://localhost:3000/css/style.css | head -1 | grep -q "200"; then
    echo "✅ CSS file is now accessible"
else
    echo "❌ CSS file still not accessible"
fi

echo "Testing JS file:"
if curl -s -I http://localhost:3000/js/recipents-upload.js | head -1 | grep -q "200"; then
    echo "✅ JS file is now accessible"
else
    echo "❌ JS file still not accessible"
fi

echo ""
echo -e "${GREEN}✅ Static files fix completed!${NC}"
echo ""
echo -e "${BLUE}🌐 Next Steps:${NC}"
echo "1. Clear your browser cache (Ctrl+F5 or Cmd+Shift+R)"
echo "2. Refresh the page at http://31.97.235.218"
echo "3. You should now see the proper styling"
echo ""
echo -e "${BLUE}🔍 Test Commands:${NC}"
echo "- Test CSS: curl http://localhost:3000/css/style.css"
echo "- Test JS: curl http://localhost:3000/js/recipents-upload.js"
echo "- Check files: ls -la public/css/ && ls -la public/js/"
