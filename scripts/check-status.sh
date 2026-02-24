#!/bin/bash

# Status Check Script for Bulk Email Sender
# This script checks the health of all services

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🔍 Status Check for Bulk Email Sender${NC}"
echo "=========================================="

# Function to check service status
check_service() {
    local service_name=$1
    local service_display=$2
    
    if systemctl is-active --quiet $service_name; then
        echo -e "${GREEN}✅ $service_display: Running${NC}"
    else
        echo -e "${RED}❌ $service_display: Not running${NC}"
    fi
}

# Function to check port
check_port() {
    local port=$1
    local service_name=$2
    
    if netstat -tuln | grep -q ":$port "; then
        echo -e "${GREEN}✅ $service_name (Port $port): Active${NC}"
    else
        echo -e "${RED}❌ $service_name (Port $port): Not listening${NC}"
    fi
}

# Check system services
echo -e "${BLUE}📋 System Services:${NC}"
check_service "nginx" "Nginx"
check_service "docker" "Docker"
check_service "bulk-email-sender" "Bulk Email Sender Service"

# Check PM2 processes
echo -e "\n${BLUE}📋 PM2 Processes:${NC}"
if command -v pm2 &> /dev/null; then
    pm2_status=$(pm2 jlist 2>/dev/null | jq -r '.[] | "\(.name): \(.pm2_env.status)"' 2>/dev/null || echo "PM2 not available")
    if [[ $pm2_status == *"online"* ]]; then
        echo -e "${GREEN}✅ PM2: Running${NC}"
        pm2 list
    else
        echo -e "${RED}❌ PM2: Not running properly${NC}"
    fi
else
    echo -e "${RED}❌ PM2: Not installed${NC}"
fi

# Check ports
echo -e "\n${BLUE}📋 Port Status:${NC}"
check_port "80" "HTTP"
check_port "443" "HTTPS"
check_port "3000" "Node.js App"
check_port "6379" "Redis"
check_port "27017" "MongoDB"

# Check Redis and MongoDB services
echo -e "\n${BLUE}📋 Database Services:${NC}"
if systemctl is-active --quiet redis-server; then
    echo -e "${GREEN}✅ Redis: Running${NC}"
else
    echo -e "${RED}❌ Redis: Not running${NC}"
    echo "Run 'sudo systemctl start redis-server' to start Redis"
fi

if systemctl is-active --quiet mongod; then
    echo -e "${GREEN}✅ MongoDB: Running${NC}"
else
    echo -e "${RED}❌ MongoDB: Not running${NC}"
    echo "Run 'sudo systemctl start mongod' to start MongoDB"
fi

# Check disk space
echo -e "\n${BLUE}📋 Disk Space:${NC}"
df -h / | awk 'NR==2 {if($5 > 80) print "⚠️  Disk usage: " $5 " (High)"; else print "✅ Disk usage: " $5 " (OK)"}'

# Check memory usage
echo -e "\n${BLUE}📋 Memory Usage:${NC}"
free -h | awk 'NR==2 {if($3/$2 > 0.8) print "⚠️  Memory usage: " int($3/$2*100) "% (High)"; else print "✅ Memory usage: " int($3/$2*100) "% (OK)"}'

# Check application health
echo -e "\n${BLUE}📋 Application Health:${NC}"
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Web Application: Responding${NC}"
else
    echo -e "${RED}❌ Web Application: Not responding${NC}"
fi

# Check Redis connection
echo -e "\n${BLUE}📋 Database Connections:${NC}"
if command -v redis-cli &> /dev/null; then
    if redis-cli ping > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Redis: Connected${NC}"
    else
        echo -e "${RED}❌ Redis: Connection failed${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  Redis CLI: Not available${NC}"
fi

# Check MongoDB connection
if command -v mongosh &> /dev/null; then
    if mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; then
        echo -e "${GREEN}✅ MongoDB: Connected${NC}"
    else
        echo -e "${RED}❌ MongoDB: Connection failed${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  MongoDB Shell: Not available${NC}"
fi

echo -e "\n${BLUE}==========================================${NC}"
echo -e "${BLUE}🔧 Quick Commands:${NC}"
echo "- Restart app: pm2 restart all"
echo "- View logs: pm2 logs"
echo "- Start Redis: sudo systemctl start redis-server"
echo "- Start MongoDB: sudo systemctl start mongod"
echo "- Check nginx: systemctl status nginx"
echo "- Deploy: ./scripts/quick-deploy.sh"
