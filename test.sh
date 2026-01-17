#!/bin/bash

# Test script for Allure AI Analyzer
# This script sets up a test environment and runs the analyzer

set -e

echo "🧪 Allure AI Analyzer - Test Script"
echo "===================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored messages
print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

# Check if .env file exists
if [ ! -f .env ]; then
    print_error ".env file not found"
    print_info "Creating .env from .env.example..."
    cp .env.example .env
    print_info "Please edit .env file with your API keys and run this script again"
    exit 1
fi

print_success ".env file found"

# Check if node_modules exists
if [ ! -d node_modules ]; then
    print_info "Installing dependencies..."
    npm install
    print_success "Dependencies installed"
else
    print_success "Dependencies already installed"
fi

# Check if TypeScript is compiled
if [ ! -d dist ]; then
    print_info "Building TypeScript code..."
    npm run build
    print_success "TypeScript build completed"
else
    print_success "TypeScript build found"
fi

# Create test allure-results directory if it doesn't exist
if [ ! -d allure-results ]; then
    print_info "Creating test allure-results directory..."
    mkdir -p allure-results/data/test-cases
fi

# Check if allure-results has the correct structure
if [ ! -d allure-results/data/test-cases ]; then
    print_info "Creating Allure report structure..."
    mkdir -p allure-results/data/test-cases
fi

# Check if allure-results/data/test-cases has any files
RESULT_COUNT=$(find allure-results/data/test-cases -name "*.json" 2>/dev/null | wc -l | tr -d ' ')

if [ "$RESULT_COUNT" -eq "0" ]; then
    print_info "No Allure report found in allure-results directory"
    print_info "Creating sample Allure report for demonstration..."

    # Create sample test case files in Allure report format
    cat > allure-results/data/test-cases/test-1-passed.json << 'EOF'
{
  "uid": "test-1",
  "name": "Login with valid credentials",
  "fullName": "tests.auth.test_login.test_valid_credentials",
  "time": {"start": 1609459200000, "stop": 1609459205000, "duration": 5000},
  "status": "passed",
  "flaky": false,
  "newFailed": false,
  "newBroken": false,
  "newPassed": false,
  "retriesCount": 0,
  "retriesStatusChange": false,
  "beforeStages": [],
  "testStage": {
    "status": "passed",
    "steps": [],
    "attachments": [],
    "parameters": []
  },
  "afterStages": [],
  "labels": [{"name": "package", "value": "tests.auth"}],
  "parameters": [],
  "links": [],
  "hidden": false,
  "retry": false,
  "source": "test-1-passed.json",
  "parameterValues": []
}
EOF

    cat > allure-results/data/test-cases/test-2-failed.json << 'EOF'
{
  "uid": "test-2",
  "name": "Search product by name",
  "fullName": "tests.products.test_search.test_by_name",
  "time": {"start": 1609459210000, "stop": 1609459245000, "duration": 35000},
  "status": "failed",
  "statusMessage": "TimeoutError: Timeout 30000ms exceeded waiting for element",
  "statusTrace": "Error: Timeout 30000ms exceeded\n    at Timeout._onTimeout (/app/node_modules/playwright/lib/client/timeoutRunner.js:75:20)",
  "flaky": false,
  "newFailed": true,
  "newBroken": false,
  "newPassed": false,
  "retriesCount": 0,
  "retriesStatusChange": false,
  "beforeStages": [],
  "testStage": {
    "status": "failed",
    "statusMessage": "TimeoutError: Timeout 30000ms exceeded waiting for element",
    "statusTrace": "Error: Timeout 30000ms exceeded\n    at Timeout._onTimeout (/app/node_modules/playwright/lib/client/timeoutRunner.js:75:20)",
    "steps": [
      {"name": "Navigate to products page", "time": {"start": 1609459210000, "stop": 1609459215000, "duration": 5000}, "status": "passed", "steps": [], "attachments": [], "parameters": []},
      {"name": "Enter search query", "time": {"start": 1609459215000, "stop": 1609459245000, "duration": 30000}, "status": "failed", "steps": [], "attachments": [], "parameters": []}
    ],
    "attachments": [],
    "parameters": []
  },
  "afterStages": [],
  "labels": [{"name": "package", "value": "tests.products"}],
  "parameters": [],
  "links": [{"name": "JIRA-123", "url": "https://jira.example.com/browse/JIRA-123", "type": "issue"}],
  "hidden": false,
  "retry": false,
  "source": "test-2-failed.json",
  "parameterValues": []
}
EOF

    cat > allure-results/data/test-cases/test-3-failed.json << 'EOF'
{
  "uid": "test-3",
  "name": "Add item to cart",
  "fullName": "tests.cart.test_add_item",
  "time": {"start": 1609459250000, "stop": 1609459285000, "duration": 35000},
  "status": "failed",
  "statusMessage": "TimeoutError: Timeout 30000ms exceeded waiting for selector",
  "statusTrace": "Error: Timeout 30000ms exceeded\n    at Timeout._onTimeout (/app/node_modules/playwright/lib/client/timeoutRunner.js:75:20)",
  "flaky": false,
  "newFailed": true,
  "newBroken": false,
  "newPassed": false,
  "retriesCount": 0,
  "retriesStatusChange": false,
  "beforeStages": [],
  "testStage": {
    "status": "failed",
    "statusMessage": "TimeoutError: Timeout 30000ms exceeded waiting for selector",
    "statusTrace": "Error: Timeout 30000ms exceeded\n    at Timeout._onTimeout (/app/node_modules/playwright/lib/client/timeoutRunner.js:75:20)",
    "steps": [],
    "attachments": [],
    "parameters": []
  },
  "afterStages": [],
  "labels": [{"name": "package", "value": "tests.cart"}],
  "parameters": [],
  "links": [],
  "hidden": false,
  "retry": false,
  "source": "test-3-failed.json",
  "parameterValues": []
}
EOF

    print_success "Sample test results created"
else
    print_success "Found $RESULT_COUNT Allure result files"
fi

echo ""
print_info "Running Allure AI Analyzer..."
echo ""

# Run the analyzer
npm start

echo ""
echo "===================================="
print_success "Test completed!"
echo ""

# Check if reports were generated
if [ -f results/analysis-report.json ]; then
    print_success "JSON report generated: results/analysis-report.json"
fi

if [ -f results/analysis-report.md ]; then
    print_success "Markdown report generated: results/analysis-report.md"
    echo ""
    print_info "Markdown report preview:"
    echo ""
    head -n 30 results/analysis-report.md
fi

echo ""
print_info "You can view the full reports:"
print_info "  - JSON: cat results/analysis-report.json | jq"
print_info "  - Markdown: cat results/analysis-report.md"
