#!/bin/bash

# Environment Setup Script for CI/CD
# This script creates a basic .env file for the application

set -e

echo "⚙️ Setting up environment configuration..."

# Check if .env exists
if [ -f ".env" ]; then
    echo "✅ .env file already exists"
    exit 0
fi

# Create .env from template
if [ -f ".env.example" ]; then
    cp .env.example .env
    echo "✅ Created .env file from template"
else
    # Create basic .env file
    cat > .env << 'EOF'
# Redis Configuration
REDIS_URL=redis://localhost:6379

# SMTP Configuration (REQUIRED - Update these values)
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
    echo "✅ Created basic .env file"
fi

echo "⚠️ IMPORTANT: Please update the following in .env file:"
echo "   - SMTP_USER: Your email address"
echo "   - SMTP_PASS: Your email app password"
echo "   - FROM_EMAIL: Your email address"
echo "   - FROM_NAME: Your name"
echo ""
echo "You can edit the file with: nano .env"
