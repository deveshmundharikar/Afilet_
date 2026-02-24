#!/bin/bash

# Complete Environment Setup Script
# This fixes the .env file issue and restarts the application

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${RED}========================================${NC}"
echo -e "${RED}  Fixing Environment Variables Issue${NC}"
echo -e "${RED}========================================${NC}"
echo ""

# Navigate to app directory
if [ -d "/opt/Email-Sending-Demo" ]; then
    cd /opt/Email-Sending-Demo
    echo -e "${GREEN}✓ Working in /opt/Email-Sending-Demo${NC}"
elif [ -d "/opt/bulk-email-sender" ]; then
    cd /opt/bulk-email-sender
    echo -e "${GREEN}✓ Working in /opt/bulk-email-sender${NC}"
else
    echo -e "${RED}✗ Application directory not found${NC}"
    exit 1
fi

# Check if .env exists
echo -e "${BLUE}🔍 Checking .env file...${NC}"
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}⚠️  .env file not found${NC}"
    
    if [ -f "env.example" ]; then
        echo -e "${BLUE}Creating .env from env.example...${NC}"
        cp env.example .env
        echo -e "${GREEN}✓ .env file created${NC}"
    else
        echo -e "${YELLOW}Creating .env file from scratch...${NC}"
        cat > .env << 'EOF'
# Redis Configuration (Local)
REDIS_URL=redis://localhost:6379

# MongoDB Configuration (Local)
MONGODB_URI=mongodb://localhost:27017/bulk-email-sender

# SMTP Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Application Configuration
PORT=3000
NODE_ENV=production

# File Upload Configuration
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads

# Email Configuration
FROM_EMAIL=your-email@gmail.com
FROM_NAME=Your Name
EOF
        echo -e "${GREEN}✓ .env file created${NC}"
    fi
else
    echo -e "${GREEN}✓ .env file exists${NC}"
fi

# Verify required environment variables
echo -e "${BLUE}🔍 Verifying environment variables...${NC}"

# Check REDIS_URL
if ! grep -q "^REDIS_URL=" .env; then
    echo -e "${YELLOW}Adding REDIS_URL...${NC}"
    echo "REDIS_URL=redis://localhost:6379" >> .env
fi

# Check MONGODB_URI
if ! grep -q "^MONGODB_URI=" .env; then
    echo -e "${YELLOW}Adding MONGODB_URI...${NC}"
    echo "MONGODB_URI=mongodb://localhost:27017/bulk-email-sender" >> .env
fi

# Check PORT
if ! grep -q "^PORT=" .env; then
    echo -e "${YELLOW}Adding PORT...${NC}"
    echo "PORT=3000" >> .env
fi

echo -e "${GREEN}✓ Environment variables verified${NC}"

# Display .env contents (without sensitive data)
echo ""
echo -e "${BLUE}📄 Current .env configuration:${NC}"
cat .env | grep -E "^(REDIS_URL|MONGODB_URI|PORT|NODE_ENV)="

# Check MongoDB
echo ""
echo -e "${BLUE}🔍 Checking MongoDB...${NC}"
if systemctl is-active --quiet mongod; then
    echo -e "${GREEN}✓ MongoDB is running${NC}"
else
    echo -e "${YELLOW}Starting MongoDB...${NC}"
    systemctl start mongod
    systemctl enable mongod
    echo -e "${GREEN}✓ MongoDB started${NC}"
fi

# Check Redis
echo -e "${BLUE}🔍 Checking Redis...${NC}"
if systemctl is-active --quiet redis-server; then
    echo -e "${GREEN}✓ Redis is running${NC}"
else
    echo -e "${YELLOW}Starting Redis...${NC}"
    systemctl start redis-server
    systemctl enable redis-server
    echo -e "${GREEN}✓ Redis started${NC}"
fi

# Stop all PM2 processes
echo ""
echo -e "${BLUE}🛑 Stopping all PM2 processes...${NC}"
pm2 delete all 2>/dev/null || true
echo -e "${GREEN}✓ PM2 processes cleared${NC}"

# Start application with updated ecosystem config
echo -e "${BLUE}🚀 Starting application...${NC}"
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Wait for app to start
echo -e "${BLUE}⏳ Waiting for application to start...${NC}"
sleep 5

# Check status
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  ✅ Setup Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Show PM2 status
pm2 status

# Check if app is listening on port 3000
echo ""
echo -e "${BLUE}🔍 Checking if app is listening on port 3000...${NC}"
if netstat -tulpn 2>/dev/null | grep -q ":3000"; then
    echo -e "${GREEN}✓ Application is listening on port 3000${NC}"
    netstat -tulpn | grep ":3000"
else
    echo -e "${RED}✗ Application is NOT listening on port 3000${NC}"
    echo -e "${YELLOW}Checking logs for errors:${NC}"
    pm2 logs --lines 20 --nostream
    exit 1
fi

# Test local connection
echo ""
echo -e "${BLUE}🔍 Testing local connection...${NC}"
if curl -s http://localhost:3000 > /dev/null; then
    echo -e "${GREEN}✓ Application responds on localhost:3000${NC}"
else
    echo -e "${YELLOW}⚠️  Application may still be starting up${NC}"
fi

# Reload Nginx
echo ""
echo -e "${BLUE}🔄 Reloading Nginx...${NC}"
nginx -t && systemctl reload nginx
echo -e "${GREEN}✓ Nginx reloaded${NC}"

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  🎉 All Done!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${BLUE}🌐 Your application should now be accessible at:${NC}"
echo -e "${GREEN}   http://$(curl -s ifconfig.me 2>/dev/null || echo 'YOUR_VPS_IP')${NC}"
echo ""
echo -e "${YELLOW}⚠️  IMPORTANT: Update SMTP credentials in .env:${NC}"
echo "   nano .env"
echo "   Then restart: pm2 restart all"
echo ""
echo -e "${BLUE}📝 Useful commands:${NC}"
echo "   pm2 status          - Check status"
echo "   pm2 logs            - View logs"
echo "   pm2 restart all     - Restart app"
echo ""
