#!/bin/bash

# Deployment Script for Bulk Email Sender
# This script handles the complete deployment process with error checking

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
APP_DIR="/opt/Email-Sending-Demo"
BACKUP_DIR="/opt/backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Functions
log_info() {
    echo -e "${BLUE}ℹ ${NC}$1"
}

log_success() {
    echo -e "${GREEN}✓${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

log_error() {
    echo -e "${RED}✗${NC} $1"
}

# Check if running as root or with sudo
if [ "$EUID" -ne 0 ]; then 
    log_error "Please run as root or with sudo"
    exit 1
fi

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Bulk Email Sender Deployment${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Step 1: Check if directory exists
log_info "Checking application directory..."
if [ ! -d "$APP_DIR" ]; then
    log_error "Application directory $APP_DIR does not exist!"
    log_warning "Please run the initial setup first:"
    echo "  curl -fsSL https://raw.githubusercontent.com/Tejas-Bansod/Email-Sending-Demo/main/quick-setup.sh | sudo bash"
    exit 1
fi
log_success "Application directory found"

# Step 2: Navigate to app directory
cd "$APP_DIR" || exit 1

# Step 3: Create backup
log_info "Creating backup..."
mkdir -p "$BACKUP_DIR"
BACKUP_FILE="$BACKUP_DIR/backup_$TIMESTAMP.tar.gz"
tar -czf "$BACKUP_FILE" --exclude='node_modules' --exclude='uploads' --exclude='.git' . 2>/dev/null || true
log_success "Backup created: $BACKUP_FILE"

# Step 4: Check if it's a git repository
log_info "Checking git repository..."
if [ ! -d ".git" ]; then
    log_error "Not a git repository!"
    log_warning "Initializing git repository..."
    git init
    git remote add origin https://github.com/Tejas-Bansod/Email-Sending-Demo.git
    git fetch origin
    git checkout -b main origin/main
fi
log_success "Git repository verified"

# Step 5: Stash local changes (if any)
log_info "Checking for local changes..."
if ! git diff-index --quiet HEAD --; then
    log_warning "Local changes detected, stashing..."
    git stash
fi

# Step 6: Pull latest changes
log_info "Pulling latest changes from repository..."
git pull origin main || {
    log_error "Failed to pull from repository"
    log_warning "Attempting to restore from backup..."
    tar -xzf "$BACKUP_FILE" -C "$APP_DIR"
    exit 1
}
log_success "Code updated successfully"

# Step 7: Check for package-lock.json
log_info "Checking for package-lock.json..."
if [ ! -f "package-lock.json" ]; then
    log_warning "package-lock.json not found, generating..."
    npm install --package-lock-only
fi
log_success "package-lock.json verified"

# Step 8: Install dependencies
log_info "Installing dependencies..."
npm ci --production || {
    log_error "Failed to install dependencies"
    log_warning "Attempting to restore from backup..."
    tar -xzf "$BACKUP_FILE" -C "$APP_DIR"
    exit 1
}
log_success "Dependencies installed"

# Step 9: Check PM2 processes
log_info "Checking PM2 processes..."
if ! pm2 list | grep -q "bulk-email"; then
    log_warning "PM2 processes not found, starting application..."
    pm2 start ecosystem.config.js
    pm2 save
else
    log_info "Restarting PM2 processes..."
    pm2 restart all
fi
log_success "Application restarted"

# Step 10: Health check
log_info "Performing health check..."
sleep 5  # Wait for app to start

# Check if processes are running
if pm2 list | grep -q "online"; then
    log_success "Health check passed - Application is running"
else
    log_error "Health check failed - Application is not running properly"
    log_warning "Check logs with: pm2 logs"
    exit 1
fi

# Step 11: Display status
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Deployment Completed Successfully!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${BLUE}📊 Application Status:${NC}"
pm2 list

echo ""
echo -e "${BLUE}📝 Useful Commands:${NC}"
echo "  pm2 logs              - View application logs"
echo "  pm2 monit             - Monitor resources"
echo "  pm2 restart all       - Restart application"
echo "  pm2 stop all          - Stop application"
echo ""
echo -e "${BLUE}🔄 Rollback (if needed):${NC}"
echo "  tar -xzf $BACKUP_FILE -C $APP_DIR"
echo "  pm2 restart all"
echo ""
