#!/bin/bash

# Quick Setup for Production Environment
echo "🚀 Quick Setup for OpenProject to Huly Migration Tool"

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is required. Please install Node.js 18+ first."
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Check if GitHub token is needed
echo "📦 Installing dependencies..."
echo "⚠️  Note: You may need a GitHub token to install @hcengineering packages."
echo "   If installation fails, create a token at: https://github.com/settings/tokens"
echo "   Then run: npm login --scope=@hcengineering --registry=https://npm.pkg.github.com"
echo ""

npm install

# Create logs directory
mkdir -p logs

# Create .env if not exists
if [ ! -f .env ]; then
    echo "📝 Creating .env file..."
    cp .env.example .env
    echo ""
    echo "⚠️  IMPORTANT: Please edit .env file with your actual credentials:"
    echo "   - OPENPROJECT_URL: Your OpenProject instance URL"
    echo "   - OPENPROJECT_API_KEY: Your OpenProject API key"
    echo "   - OPENPROJECT_USERNAME: Your OpenProject username"
    echo "   - HULY_URL: Your Huly instance URL"
    echo "   - HULY_EMAIL: Your Huly email"
    echo "   - HULY_PASSWORD: Your Huly password"
    echo ""
else
    echo "✅ .env file already exists"
fi

echo ""
echo "🎉 Setup completed!"
echo ""
echo "Next steps:"
echo "1. Edit .env file with your credentials"
echo "2. Test connection: npm run start test-connection"
echo "3. List projects: npm run start list-projects"
echo "4. Run migration: npm run start migrate-all"
echo ""
echo "For help: npm run start --help" 