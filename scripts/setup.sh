#!/bin/bash

# OpenProject to Huly Migration Tool Setup Script

set -e

echo "🚀 Setting up OpenProject to Huly Migration Tool..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18 or higher."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18 or higher is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Create logs directory
echo "📁 Creating logs directory..."
mkdir -p logs

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "⚠️  Please edit .env file with your configuration before running the migration."
else
    echo "✅ .env file already exists"
fi

# Create logs directory with proper permissions
echo "📁 Setting up logs directory..."
mkdir -p logs
chmod 755 logs

# Test if the setup is working
echo "🧪 Testing setup..."
if node -e "console.log('✅ Node.js setup test passed')" 2>/dev/null; then
    echo "✅ Setup test passed"
else
    echo "❌ Setup test failed"
    exit 1
fi

echo ""
echo "🎉 Setup completed successfully!"
echo ""
echo "Next steps:"
echo "1. Edit .env file with your OpenProject and Huly configuration"
echo "2. Test connection: npm run start test-connection"
echo "3. List projects: npm run start list-projects"
echo "4. Run migration: npm run start migrate-all"
echo ""
echo "For more information, see README.md" 