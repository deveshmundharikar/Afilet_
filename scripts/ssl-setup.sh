#!/bin/bash

# SSL Setup Script for Bulk Email Sender
# This script configures SSL certificates using Let's Encrypt

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🔒 SSL Setup Script${NC}"

# Check if running as root
if [[ $EUID -ne 0 ]]; then
   echo -e "${RED}❌ This script must be run as root${NC}"
   exit 1
fi

# Check if domain is provided
if [ -z "$1" ]; then
    echo -e "${YELLOW}⚠️  Usage: $0 <your-domain.com>${NC}"
    echo -e "${YELLOW}   Example: $0 example.com${NC}"
    exit 1
fi

DOMAIN=$1

echo -e "${GREEN}✅ Setting up SSL for domain: $DOMAIN${NC}"

# Check if certbot is installed
if ! command -v certbot &> /dev/null; then
    echo -e "${BLUE}📦 Installing Certbot...${NC}"
    apt update
    apt install -y certbot python3-certbot-nginx
fi

# Update Nginx configuration with domain
echo -e "${BLUE}🔧 Updating Nginx configuration...${NC}"
cat > /etc/nginx/sites-available/bulk-email-sender << EOF
server {
    listen 80;
    server_name $DOMAIN;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }

    # Increase upload size limit
    client_max_body_size 10M;
}
EOF

# Test Nginx configuration
nginx -t

# Reload Nginx
systemctl reload nginx

# Obtain SSL certificate
echo -e "${BLUE}🔐 Obtaining SSL certificate...${NC}"
certbot --nginx -d $DOMAIN --non-interactive --agree-tos --email admin@$DOMAIN

# Setup automatic renewal
echo -e "${BLUE}🔄 Setting up automatic renewal...${NC}"
(crontab -l 2>/dev/null; echo "0 12 * * * /usr/bin/certbot renew --quiet") | crontab -

# Update firewall to allow HTTPS
echo -e "${BLUE}🔒 Updating firewall...${NC}"
ufw allow 443

echo -e "${GREEN}✅ SSL setup completed successfully!${NC}"
echo ""
echo -e "${BLUE}🌐 Your application is now accessible at:${NC}"
echo -e "${GREEN}   https://$DOMAIN${NC}"
echo ""
echo -e "${BLUE}🔧 SSL certificate will auto-renew every 60 days${NC}"
echo -e "${BLUE}   You can manually renew with: certbot renew${NC}"
