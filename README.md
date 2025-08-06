# OpenProject to Huly Migration Tool

A comprehensive data migration tool that transfers projects, tasks, users, and time entries from OpenProject to Huly using REST APIs. This tool provides seamless migration with intelligent user mapping, status conversion, and progress tracking.

## 📋 Table of Contents

- [Features](#-features)
- [System Requirements](#-system-requirements)
- [Installation](#-installation)
- [Configuration](#-configuration)
- [Usage](#-usage)
- [Docker](#-docker)
- [API Reference](#-api-reference)
- [Troubleshooting](#-troubleshooting)
- [Contributing](#-contributing)

## ✨ Features

- 🔄 **Project Migration**: Automatically migrate all projects from OpenProject to Huly
- 📝 **Task Migration**: Convert work packages to tasks with full metadata preservation
- 👥 **Smart User Mapping**: Intelligent user matching between OpenProject and Huly
- ⏱️ **Time Entries**: Migrate time tracking data with proper linking
- 🏷️ **Labels & Status**: Automatic status mapping and label creation
- 📊 **Progress Tracking**: Comprehensive migration state management
- 🔄 **Resume Support**: Continue migration from where it left off
- 🧪 **Testing Tools**: Connection testing and validation utilities
- 📈 **Batch Processing**: Efficient handling of large datasets
- 🔒 **Error Recovery**: Robust error handling and retry mechanisms

## 🖥️ System Requirements

- **Node.js**: 18.0.0 or higher
- **npm** or **yarn** package manager
- **GitHub Token**: Required for @hcengineering packages installation
- **OpenProject Instance**: API access with appropriate permissions
- **Huly Instance**: Admin access to target workspace

## 📦 Package Dependencies

This project uses several Huly-specific packages that require GitHub authentication:

### Required Huly Packages

- `@hcengineering/api-client`: Huly API client library
- `@hcengineering/core`: Core Huly functionality
- `@hcengineering/document`: Document management
- `@hcengineering/rank`: Ranking system
- `@hcengineering/tracker`: Issue/task tracking
- `@hcengineering/tags`: Tag management

### Access Requirements

These packages are hosted on GitHub Packages and require:

- GitHub account with access to Huly repositories
- Personal Access Token with `read:packages` scope
- Proper npm/yarn configuration for GitHub registry

## 🚀 Installation

### 1. Clone Repository

```bash
git clone <repository-url>
cd openproject-to-huly
```

### 2. Install Dependencies

```bash
# Using npm
npm install

# Or using yarn
yarn install
```

### 3. Configure GitHub Token (if needed)

If you encounter issues installing @hcengineering packages:

```bash
# Create GitHub token at: https://github.com/settings/tokens
npm login --scope=@hcengineering --registry=https://npm.pkg.github.com
```

**Detailed GitHub Token Setup:**

1. **Create GitHub Personal Access Token:**

   - Go to [GitHub Settings](https://github.com/settings/tokens)
   - Click "Generate new token (classic)"
   - Select scopes: `read:packages`
   - Copy the generated token

2. **Configure npm for Huly packages:**

   ```bash
   # Login to GitHub npm registry
   npm login --scope=@hcengineering --registry=https://npm.pkg.github.com

   # When prompted, use:
   # Username: your-github-username
   # Password: your-github-token
   # Email: your-github-email
   ```

3. **Alternative: Using .npmrc file:**

   ```bash
   # Create or edit .npmrc file
   echo "@hcengineering:registry=https://npm.pkg.github.com/" >> .npmrc
   echo "//npm.pkg.github.com/:_authToken=YOUR_GITHUB_TOKEN" >> .npmrc
   ```

4. **Verify installation:**
   ```bash
   # Check if packages are accessible
   npm view @hcengineering/api-client
   ```

### 4. Quick Setup

```bash
# Run automated setup script
chmod +x scripts/quick-setup.sh
./scripts/quick-setup.sh
```

### 5. Verify Installation

```bash
# Check if all packages are installed correctly
npm list @hcengineering/api-client
npm list @hcengineering/core
npm list @hcengineering/tracker

# Test if the application can be built
npm run build

# Verify configuration
npm run start test-connection
```

## ⚙️ Configuration

### 1. Create Environment File

```bash
cp .env.example .env
```

### 2. OpenProject Configuration

```env
# OpenProject Configuration
OPENPROJECT_URL=https://your-openproject-instance.com/
OPENPROJECT_API_KEY=your-api-key-here
OPENPROJECT_USERNAME=your-username
```

**Getting API Key from OpenProject:**

1. Log into your OpenProject instance
2. Navigate to **My Account** → **Access Token**
3. Create a new token with API access permissions
4. Copy the token to your `.env` file

### 3. Huly Configuration

```env
# Huly Configuration
HULY_URL=https://your-huly-instance.com
HULY_EMAIL=your-email@domain.com
HULY_PASSWORD=your-password
HULY_WORKSPACE=your-workspace-name
```

### 4. Application Configuration

```env
# Application Configuration
LOG_LEVEL=info
BATCH_SIZE=50
DELAY_BETWEEN_REQUESTS=1000
```

## 🎯 Usage

### Build Project

```bash
npm run build
```

### Test Connections

```bash
# Test connections to both OpenProject and Huly
npm run start test-connection
```

### List Projects

```bash
# List all projects from OpenProject
npm run start list-projects
```

### Migrate All Data

```bash
# Migrate all projects, tasks, and users
npm run start migrate-all
```

### Migrate Specific Project

```bash
# Migrate a specific project by ID
npm run start migrate-project <project-id>
```

### Development Mode

```bash
npm run dev
```

## 🐳 Docker

### Using Docker Compose

```bash
# Build and run with Docker
docker-compose up --build
```

### Run Migration Tool in Container

```bash
# Run migration tool
docker-compose run migration-tool npm run start migrate-all

# Test connections
docker-compose run migration-tool npm run start test-connection
```

## 📚 API Reference

### Commands

| Command                | Description              |
| ---------------------- | ------------------------ |
| `migrate-all`          | Migrate all data         |
| `migrate-project <id>` | Migrate specific project |
| `test-connection`      | Test API connections     |
| `list-projects`        | List all projects        |

### Configuration Options

| Variable                 | Description                          | Default |
| ------------------------ | ------------------------------------ | ------- |
| `LOG_LEVEL`              | Log level (debug, info, warn, error) | info    |
| `BATCH_SIZE`             | Number of items processed per batch  | 50      |
| `DELAY_BETWEEN_REQUESTS` | Delay between API requests (ms)      | 1000    |

## 🔧 Troubleshooting

### Common Issues

#### 1. GitHub Token Error

```
Error: 401 Unauthorized
Error: npm ERR! 404 Not Found: @hcengineering/api-client
```

**Solution:**

1. **Verify GitHub Token:**

   ```bash
   # Check if token is valid
   curl -H "Authorization: token YOUR_GITHUB_TOKEN" https://api.github.com/user
   ```

2. **Re-authenticate with npm:**

   ```bash
   npm login --scope=@hcengineering --registry=https://npm.pkg.github.com
   ```

3. **Check .npmrc configuration:**

   ```bash
   # Verify .npmrc file content
   cat .npmrc

   # Should contain:
   # @hcengineering:registry=https://npm.pkg.github.com/
   # //npm.pkg.github.com/:_authToken=YOUR_GITHUB_TOKEN
   ```

4. **Clear npm cache and retry:**

   ```bash
   npm cache clean --force
   rm -rf node_modules package-lock.json
   npm install
   ```

5. **Alternative: Use yarn instead:**
   ```bash
   yarn config set @hcengineering:registry https://npm.pkg.github.com/
   yarn install
   ```

#### 2. OpenProject API Error

```
Error: 401 Unauthorized
```

**Solution:**

- Verify API key in OpenProject settings
- Ensure user has API access permissions
- Check OpenProject URL format (must end with `/`)

#### 3. Huly Connection Error

```
Error: Connection failed
```

**Solution:**

- Verify Huly credentials
- Ensure workspace exists and is accessible
- Check network connectivity to Huly instance

#### 4. User Mapping Issues

```
Warning: No matching user found
```

**Solution:**

- Check `user-map.json` file
- Ensure users exist in Huly workspace
- Re-run user mapping process

### Debug Mode

```bash
# Run with debug logging
LOG_LEVEL=debug npm run start migrate-all
```

### Reset Migration State

```bash
# Remove migration state to start fresh
rm migration-state.json user-map.json
```

## 📁 Project Structure

```
openproject-to-huly/
├── src/
│   ├── config/          # Application configuration
│   ├── services/        # API services
│   ├── transformers/    # Data transformers
│   ├── types/          # TypeScript type definitions
│   └── utils/          # Utility functions
├── examples/           # Example scripts
├── tests/             # Unit tests
├── scripts/           # Setup scripts
├── logs/              # Log files
└── dist/              # Compiled output
```

## 🔄 Migration Process

### 1. User Mapping

- Automatically map users between OpenProject and Huly
- Uses email and name matching algorithms
- Saves mapping to `user-map.json`

### 2. Project Migration

- Migrate projects from OpenProject
- Requires identifier input for each project
- Creates projects in Huly workspace

### 3. Task Migration

- Convert work packages to tasks
- Map status and priority values
- Create automatic labels based on work package types
- Assign mapped users to tasks

### 4. Time Entries

- Migrate time tracking data
- Link with corresponding tasks and users

## 📊 Monitoring

### Log Files

- `logs/combined.log`: All application logs
- `logs/error.log`: Error logs only

### State Files

- `migration-state.json`: Migration progress state
- `user-map.json`: User mapping data

## 🧪 Testing

```bash
# Run unit tests
npm test

# Run tests with coverage
npm test -- --coverage
```

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

## 🆘 Support

If you encounter issues:

1. Check the [Troubleshooting](#-troubleshooting) section
2. Review logs in the `logs/` directory
3. Create an issue with detailed information
4. Contact the development team

## 🔍 Advanced Usage

### Custom Migration Scripts

```typescript
import { MigrationService } from "./src/services/migration-service";

const migrationService = new MigrationService();

// Migrate specific data types
await migrationService.mapUsers();
await migrationService.migrateProjects();
await migrationService.migrateWorkPackages();
```

### Environment Variables

| Variable              | Description              | Example                        |
| --------------------- | ------------------------ | ------------------------------ |
| `OPENPROJECT_URL`     | OpenProject instance URL | `https://project.company.com/` |
| `OPENPROJECT_API_KEY` | OpenProject API key      | `abc123def456...`              |
| `HULY_URL`            | Huly instance URL        | `https://task.company.com`     |
| `HULY_EMAIL`          | Huly admin email         | `admin@company.com`            |
| `HULY_PASSWORD`       | Huly admin password      | `secure-password`              |
| `HULY_WORKSPACE`      | Target workspace name    | `main-workspace`               |

---

**Note:** Always backup your data before running the migration tool. This tool only reads data from OpenProject and creates new entries in Huly, it does not modify or delete original data.
