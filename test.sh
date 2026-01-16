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
    mkdir -p allure-results
fi

# Check if allure-results has any files
RESULT_COUNT=$(find allure-results -name "*-result.json" 2>/dev/null | wc -l | tr -d ' ')

if [ "$RESULT_COUNT" -eq "0" ]; then
    print_info "No Allure results found in allure-results directory"
    print_info "Creating sample test results for demonstration..."

    # Create sample test results
    cat > allure-results/sample-test-1-result.json << 'EOF'
{
  "uuid": "test-1",
  "name": "Login with valid credentials",
  "fullName": "tests.auth.test_login.test_valid_credentials",
  "status": "passed",
  "start": 1609459200000,
  "stop": 1609459205000,
  "statusDetails": {},
  "steps": [],
  "attachments": [],
  "parameters": [],
  "labels": []
}
EOF

    cat > allure-results/sample-test-2-result.json << 'EOF'
{
  "uuid": "test-2",
  "name": "Search product by name",
  "fullName": "tests.products.test_search.test_by_name",
  "status": "failed",
  "start": 1609459210000,
  "stop": 1609459245000,
  "statusDetails": {
    "message": "TimeoutError: Timeout 30000ms exceeded waiting for element",
    "trace": "Error: Timeout 30000ms exceeded\n    at Timeout._onTimeout (/app/node_modules/playwright/lib/client/timeoutRunner.js:75:20)"
  },
  "steps": [
    {
      "name": "Navigate to products page",
      "status": "passed"
    },
    {
      "name": "Enter search query",
      "status": "failed",
      "statusDetails": {
        "message": "Element not found: input[name='search']"
      }
    }
  ],
  "attachments": [],
  "parameters": [],
  "labels": []
}
EOF

    cat > allure-results/sample-test-3-result.json << 'EOF'
{
  "uuid": "test-3",
  "name": "Add item to cart",
  "fullName": "tests.cart.test_add_item",
  "status": "failed",
  "start": 1609459250000,
  "stop": 1609459285000,
  "statusDetails": {
    "message": "TimeoutError: Timeout 30000ms exceeded waiting for selector",
    "trace": "Error: Timeout 30000ms exceeded\n    at Timeout._onTimeout (/app/node_modules/playwright/lib/client/timeoutRunner.js:75:20)"
  },
  "steps": [],
  "attachments": [],
  "parameters": [],
  "labels": []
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
if [ -f analysis-report.json ]; then
    print_success "JSON report generated: analysis-report.json"
fi

if [ -f analysis-report.md ]; then
    print_success "Markdown report generated: analysis-report.md"
    echo ""
    print_info "Markdown report preview:"
    echo ""
    head -n 30 analysis-report.md
fi

echo ""
print_info "You can view the full reports:"
print_info "  - JSON: cat analysis-report.json | jq"
print_info "  - Markdown: cat analysis-report.md"
