#!/bin/bash
# SARAS Backend Local Setup Script
set -e

echo "=== SARAS Backend Setup ==="

# Copy .env if not exists
if [ ! -f .env ]; then
  cp .env.example .env
  echo "[OK] .env created from .env.example"
fi

# Generate app key
php artisan key:generate --ansi

# Generate JWT secret
php artisan jwt:secret --force

# Run migrations and seed
php artisan migrate:fresh --seed

echo ""
echo "=== Setup complete! ==="
echo "Start the backend with: php artisan serve --port=8000"
