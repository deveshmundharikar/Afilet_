#!/bin/bash

# VPS Setup Script for Bulk Email Sender
# This script automates the complete setup of a VPS for deployment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_NAME="bulk-email-sender"
PROJECT_DIR="/opt/$PROJECT_NAME"
SERVICE_USER="deploy"
NODE_VERSION="18"

echo -e "${BLUE}🚀 Starting VPS Setup for Bulk Email Sender${NC}"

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

# Check if running as root
if [[ $EUID -ne 0 ]]; then
   print_error "This script must be run as root"
   exit 1
fi

# Update system
print_status "Updating system packages..."
apt update && apt upgrade -y

# Install essential packages
print_status "Installing essential packages..."
apt install -y curl wget git unzip software-properties-common apt-transport-https ca-certificates gnupg lsb-release

# Install Node.js
print_status "Installing Node.js $NODE_VERSION..."
curl -fsSL https://deb.nodesource.com/setup_$NODE_VERSION.x | bash -
apt install -y nodejs

# Install PM2 globally
print_status "Installing PM2..."
npm install -g pm2

# Install Redis
print_status "Installing Redis..."
apt install -y redis-server

# Install MongoDB
print_status "Installing MongoDB..."
wget -qO - https://www.mongodb.org/static/pgp/server-7.0.asc | apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu $(lsb_release -cs)/mongodb-org/7.0 multiverse" | tee /etc/apt/sources.list.d/mongodb-org-7.0.list
apt update
apt install -y mongodb-org

# Create deploy user
print_status "Creating deploy user..."
if ! id "$SERVICE_USER" &>/dev/null; then
    useradd -m -s /bin/bash $SERVICE_USER
    usermod -aG sudo $SERVICE_USER
    echo "$SERVICE_USER ALL=(ALL) NOPASSWD:ALL" | tee /etc/sudoers.d/$SERVICE_USER
fi

# Create project directory
print_status "Creating project directory..."
mkdir -p $PROJECT_DIR
chown $SERVICE_USER:$SERVICE_USER $PROJECT_DIR

# Install Nginx
print_status "Installing and configuring Nginx..."
apt install -y nginx

# Create Nginx configuration
cat > /etc/nginx/sites-available/$PROJECT_NAME << EOF
server {
    listen 80;
    server_name _;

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

# Enable site
ln -sf /etc/nginx/sites-available/$PROJECT_NAME /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

# Test Nginx configuration
nginx -t

# Install Certbot for SSL (optional - only if you have a domain later)
print_status "Installing Certbot for SSL (optional)..."
apt install -y certbot python3-certbot-nginx

# Setup firewall
print_status "Configuring firewall..."
ufw allow ssh
ufw allow 80
# ufw allow 443  # Uncomment if you add SSL later
ufw --force enable

# Create PM2 ecosystem file
print_status "Creating PM2 ecosystem configuration..."
cat > $PROJECT_DIR/ecosystem.config.js << EOF
module.exports = {
  apps: [
    {
      name: 'bulk-email-app',
      script: 'app.js',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      }
    },
    {
      name: 'bulk-email-worker',
      script: 'workprocess/mailer.js',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production'
      }
    }
  ]
};
EOF

# Create deployment script
print_status "Creating deployment script..."
cat > $PROJECT_DIR/deploy.sh << 'EOF'
#!/bin/bash
set -e

echo "🚀 Starting deployment..."

# Pull latest changes
git pull origin main

# Install dependencies
npm ci --production

# Create uploads directory if it doesn't exist
mkdir -p uploads
chmod 755 uploads

# Restart PM2 processes
pm2 restart all

# Save PM2 configuration
pm2 save

echo "✅ Deployment completed successfully!"
EOF

chmod +x $PROJECT_DIR/deploy.sh
chown $SERVICE_USER:$SERVICE_USER $PROJECT_DIR/deploy.sh

# Create environment file template
print_status "Creating environment file template..."
cat > $PROJECT_DIR/.env.example << EOF
# Redis Configuration
REDIS_URL=redis://localhost:6379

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

# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/bulk-email-sender
EOF

chown $SERVICE_USER:$SERVICE_USER $PROJECT_DIR/.env.example

# Create systemd service for auto-start
print_status "Creating systemd service..."
cat > /etc/systemd/system/$PROJECT_NAME.service << EOF
[Unit]
Description=Bulk Email Sender
After=network.target

[Service]
Type=forking
User=$SERVICE_USER
WorkingDirectory=$PROJECT_DIR
ExecStart=/usr/bin/pm2 start ecosystem.config.js
ExecReload=/usr/bin/pm2 reload all
ExecStop=/usr/bin/pm2 stop all
Restart=always

[Install]
WantedBy=multi-user.target
EOF

# Enable and start services
print_status "Starting services..."
systemctl daemon-reload
systemctl enable nginx
systemctl start nginx
systemctl enable redis-server
systemctl start redis-server
systemctl enable mongod
systemctl start mongod
systemctl enable $PROJECT_NAME
systemctl start $PROJECT_NAME

# Setup log rotation
print_status "Setting up log rotation..."
cat > /etc/logrotate.d/$PROJECT_NAME << EOF
$PROJECT_DIR/logs/*.log {
    daily
    missingok
    rotate 52
    compress
    delaycompress
    notifempty
    create 644 $SERVICE_USER $SERVICE_USER
    postrotate
        pm2 reloadLogs
    endscript
}
EOF

# Create logs directory
mkdir -p $PROJECT_DIR/logs
chown $SERVICE_USER:$SERVICE_USER $PROJECT_DIR/logs

print_status "VPS setup completed successfully!"
echo ""
echo -e "${BLUE}📋 Next Steps:${NC}"
echo "1. Clone your repository to $PROJECT_DIR"
echo "2. Copy .env.example to .env and configure your settings"
echo "3. Run 'npm ci --production' to install dependencies"
echo "4. Run 'pm2 start ecosystem.config.js' to start the application"
echo "5. Access your app at: http://$(curl -s ifconfig.me)"
echo ""
echo -e "${BLUE}🔧 Useful Commands:${NC}"
echo "- Check status: pm2 status"
echo "- View logs: pm2 logs"
echo "- Restart app: pm2 restart all"
echo "- Deploy updates: ./deploy.sh"
echo ""
echo -e "${BLUE}🌐 Access your application at:${NC}"
echo "http://$(curl -s ifconfig.me)"
echo ""
print_warning "SSL setup is optional. If you get a domain later, run: sudo ./scripts/ssl-setup.sh your-domain.com"
