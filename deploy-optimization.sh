#!/bin/bash

# VPS Optimization Deployment Script
# This script deploys the optimized email sending configuration

echo "🚀 Starting VPS Optimization Deployment..."
echo ""

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Step 1: Stop existing processes
echo -e "${YELLOW}Step 1: Stopping existing PM2 processes...${NC}"
pm2 stop all
pm2 delete all
echo -e "${GREEN}✅ Stopped all processes${NC}"
echo ""

# Step 2: Verify configuration files
echo -e "${YELLOW}Step 2: Verifying configuration files...${NC}"
if [ ! -f "ecosystem.config.js" ]; then
    echo -e "${RED}❌ ecosystem.config.js not found!${NC}"
    exit 1
fi
if [ ! -f "workprocess/mailer.js" ]; then
    echo -e "${RED}❌ workprocess/mailer.js not found!${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Configuration files verified${NC}"
echo ""

# Step 3: Create logs directory
echo -e "${YELLOW}Step 3: Creating logs directory...${NC}"
mkdir -p logs
echo -e "${GREEN}✅ Logs directory ready${NC}"
echo ""

# Step 4: Start optimized configuration
echo -e "${YELLOW}Step 4: Starting optimized PM2 configuration...${NC}"
pm2 start ecosystem.config.js --env production
echo -e "${GREEN}✅ Started optimized workers${NC}"
echo ""

# Step 5: Save PM2 configuration
echo -e "${YELLOW}Step 5: Saving PM2 configuration...${NC}"
pm2 save
echo -e "${GREEN}✅ PM2 configuration saved${NC}"
echo ""

# Step 6: Display status
echo -e "${YELLOW}Step 6: Current PM2 status:${NC}"
pm2 status
echo ""

# Step 7: Display optimization summary
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}🎉 VPS Optimization Deployment Complete!${NC}"
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "${YELLOW}Configuration Summary:${NC}"
echo "  • Workers: 2 (one per CPU core)"
echo "  • Concurrency: 20 per worker (40 total parallel emails)"
echo "  • Memory: 3GB per worker (6GB total)"
echo "  • SMTP: Connection pooling enabled"
echo "  • Expected throughput: 40-80 emails/second"
echo ""
echo -e "${YELLOW}Monitoring Commands:${NC}"
echo "  • View status:    pm2 status"
echo "  • Monitor live:   pm2 monit"
echo "  • View logs:      pm2 logs"
echo "  • Worker logs:    pm2 logs bulk-email-worker"
echo ""
echo -e "${YELLOW}Next Steps:${NC}"
echo "  1. Test with a small batch of emails"
echo "  2. Monitor performance with 'pm2 monit'"
echo "  3. Check logs for any errors"
echo "  4. Scale up to full campaigns"
echo ""
echo -e "${GREEN}Your VPS is now optimized for maximum email sending! 🚀${NC}"
echo ""
