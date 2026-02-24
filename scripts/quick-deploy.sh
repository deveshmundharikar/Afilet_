#!/bin/bash

# Quick Deploy Script for Bulk Email Sender
# This script can be run manually for quick deployments

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🚀 Quick Deploy Script${NC}"

# Check if we're in the project directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found. Please run this script from the project root.${NC}"
    exit 1
fi

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}⚠️  Warning: .env file not found. Please create one from .env.example${NC}"
    echo -e "${YELLOW}   cp .env.example .env${NC}"
    echo -e "${YELLOW}   Then edit .env with your production settings${NC}"
    read -p "Continue anyway? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

echo -e "${GREEN}✅ Starting deployment...${NC}"

# Pull latest changes (if git repository)
if [ -d ".git" ]; then
    echo -e "${BLUE}📥 Pulling latest changes...${NC}"
    git pull origin main || git pull origin master || echo "No remote changes to pull"
fi

# Start Redis and MongoDB services
echo -e "${BLUE}📦 Starting Redis and MongoDB services...${NC}"
sudo systemctl start redis-server
sudo systemctl start mongod

# Install dependencies
echo -e "${BLUE}📦 Installing dependencies...${NC}"
npm ci --production

# Create uploads directory if it doesn't exist
echo -e "${BLUE}📁 Creating uploads directory...${NC}"
mkdir -p uploads
chmod 755 uploads

# Create logs directory if it doesn't exist
mkdir -p logs

# Restart PM2 processes
echo -e "${BLUE}🔄 Restarting PM2 processes...${NC}"
if pm2 list | grep -q "bulk-email"; then
    pm2 restart all
else
    pm2 start ecosystem.config.js
fi

# Save PM2 configuration
pm2 save

echo -e "${GREEN}✅ Deployment completed successfully!${NC}"
echo ""
echo -e "${BLUE}🔧 Useful commands:${NC}"
echo "- Check status: pm2 status"
echo "- View logs: pm2 logs"
echo "- Monitor: pm2 monit"
echo ""
