#!/bin/bash

# Comprehensive Deployment Script for Bulk Email Sender
# This script handles the complete deployment process

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🚀 Comprehensive Deployment Script${NC}"
echo "====================================="

# Function to print status
print_status() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    print_error "package.json not found. Please run this script from the project root."
    exit 1
fi

# Check if .env file exists
if [ ! -f ".env" ]; then
    print_warning ".env file not found. Please create one from .env.example"
    echo "   cp .env.example .env"
    echo "   Then edit .env with your production settings"
    read -p "Continue anyway? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

print_status "Starting comprehensive deployment..."

# Step 1: Pull latest changes
if [ -d ".git" ]; then
    print_status "Pulling latest changes from repository..."
    git pull origin main || git pull origin master || echo "No remote changes to pull"
fi

# Step 2: Install dependencies
print_status "Installing dependencies..."
npm ci --production

# Step 3: Create necessary directories
print_status "Creating necessary directories..."
mkdir -p uploads
mkdir -p logs
chmod 755 uploads

# Step 4: Start Redis and MongoDB services
print_status "Starting Redis and MongoDB services..."
sudo systemctl start redis-server
sudo systemctl start mongod

# Step 5: Restart PM2 processes
print_status "Restarting PM2 processes..."
if pm2 list | grep -q "bulk-email"; then
    pm2 restart all
else
    pm2 start ecosystem.config.js
fi

# Step 6: Save PM2 configuration
pm2 save

# Step 7: Check application health
print_status "Checking application health..."
sleep 5

# Check if application is responding
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    print_status "Application is responding correctly"
else
    print_warning "Application may not be responding yet. Check logs with: pm2 logs"
fi

# Step 8: Display status
print_status "Deployment completed successfully!"
echo ""
echo -e "${BLUE}📊 Current Status:${NC}"
pm2 status
echo ""
echo -e "${BLUE}🔧 Useful Commands:${NC}"
echo "- Check status: pm2 status"
echo "- View logs: pm2 logs"
echo "- Monitor: pm2 monit"
echo "- Check health: ./scripts/check-status.sh"
echo ""
echo -e "${BLUE}🌐 Access your application at:${NC}"
echo "http://$(curl -s ifconfig.me 2>/dev/null || echo 'your-server-ip')"
