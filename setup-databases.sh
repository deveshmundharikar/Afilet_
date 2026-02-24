#!/bin/bash

echo "🚀 Setting up Redis and MongoDB for local development..."

# Check if Redis is already installed
if command -v redis-server &> /dev/null; then
    echo "✅ Redis is already installed"
    redis-server --version
else
    echo "📦 Installing Redis..."
    
    # Detect OS and install Redis
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        # Linux
        if command -v apt-get &> /dev/null; then
            # Ubuntu/Debian
            sudo apt-get update
            sudo apt-get install -y redis-server
        elif command -v yum &> /dev/null; then
            # CentOS/RHEL
            sudo yum install -y redis
        elif command -v dnf &> /dev/null; then
            # Fedora
            sudo dnf install -y redis
        else
            echo "❌ Unsupported Linux distribution. Please install Redis manually."
            exit 1
        fi
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        if command -v brew &> /dev/null; then
            brew install redis
        else
            echo "❌ Homebrew not found. Please install Homebrew first or install Redis manually."
            exit 1
        fi
    else
        echo "❌ Unsupported OS. Please install Redis manually."
        exit 1
    fi
fi

# Start Redis service
echo "🔧 Starting Redis service..."
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    sudo systemctl start redis-server
    sudo systemctl enable redis-server
    echo "✅ Redis service started and enabled"
elif [[ "$OSTYPE" == "darwin"* ]]; then
    brew services start redis
    echo "✅ Redis service started"
fi

# Test Redis connection
echo "🧪 Testing Redis connection..."
if redis-cli ping | grep -q "PONG"; then
    echo "✅ Redis is running and responding"
else
    echo "❌ Redis is not responding. Please check the installation."
    exit 1
fi

# Check if MongoDB is already installed
if command -v mongod &> /dev/null; then
    echo "✅ MongoDB is already installed"
    mongod --version
else
    echo "📦 Installing MongoDB..."
    
    # Detect OS and install MongoDB
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        # Linux
        if command -v apt-get &> /dev/null; then
            # Ubuntu/Debian
            sudo apt-get update
            sudo apt-get install -y mongodb
        elif command -v yum &> /dev/null; then
            # CentOS/RHEL
            sudo yum install -y mongodb-org
        elif command -v dnf &> /dev/null; then
            # Fedora
            sudo dnf install -y mongodb-org
        else
            echo "❌ Unsupported Linux distribution. Please install MongoDB manually."
            exit 1
        fi
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        if command -v brew &> /dev/null; then
            brew tap mongodb/brew
            brew install mongodb-community
        else
            echo "❌ Homebrew not found. Please install Homebrew first or install MongoDB manually."
            exit 1
        fi
    else
        echo "❌ Unsupported OS. Please install MongoDB manually."
        exit 1
    fi
fi

# Start MongoDB service
echo "🔧 Starting MongoDB service..."
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    sudo systemctl start mongodb
    sudo systemctl enable mongodb
    echo "✅ MongoDB service started and enabled"
elif [[ "$OSTYPE" == "darwin"* ]]; then
    brew services start mongodb-community
    echo "✅ MongoDB service started"
fi

# Test MongoDB connection
echo "🧪 Testing MongoDB connection..."
if mongosh --eval "db.adminCommand('ping')" | grep -q "ok.*1"; then
    echo "✅ MongoDB is running and responding"
else
    echo "❌ MongoDB is not responding. Please check the installation."
    exit 1
fi

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file..."
    cat > .env << EOF
# Redis Configuration (Local)
REDIS_URL=redis://localhost:6379

# SMTP Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Application Configuration
PORT=3000
NODE_ENV=development

# File Upload Configuration
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads

# Email Configuration
FROM_EMAIL=your-email@gmail.com
FROM_NAME=Your Name
EOF
    echo "✅ .env file created"
    echo "⚠️  Please update the SMTP settings in .env with your actual email credentials"
else
    echo "✅ .env file already exists"
fi

echo ""
echo "🎉 Redis and MongoDB setup complete!"
echo "📋 Next steps:"
echo "   1. Update your SMTP settings in .env file"
echo "   2. Run 'npm install' to install dependencies"
echo "   3. Run 'npm run dev' to start the application"
echo ""
echo "🔧 Redis commands:"
echo "   - Start Redis: sudo systemctl start redis-server (Linux) or brew services start redis (macOS)"
echo "   - Stop Redis: sudo systemctl stop redis-server (Linux) or brew services stop redis (macOS)"
echo "   - Redis CLI: redis-cli"
echo "   - Monitor Redis: redis-cli monitor"
echo ""
echo "🔧 MongoDB commands:"
echo "   - Start MongoDB: sudo systemctl start mongodb (Linux) or brew services start mongodb-community (macOS)"
echo "   - Stop MongoDB: sudo systemctl stop mongodb (Linux) or brew services stop mongodb-community (macOS)"
echo "   - MongoDB Shell: mongosh"
echo "   - Monitor MongoDB: mongosh --eval 'db.adminCommand(\"serverStatus\")'"
