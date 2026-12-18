#!/bin/bash

# Generate self-signed TLS certificate for LAN deployment
# For production, replace with certificate from internal CA

CERTS_DIR="./certs"
mkdir -p "$CERTS_DIR"

openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
  -keyout "$CERTS_DIR/server.key" \
  -out "$CERTS_DIR/server.crt" \
  -subj "/C=ET/ST=AddisAbaba/L=AddisAbaba/O=CompanyName/OU=IT/CN=it-asset-inventory.local"

echo "✓ Self-signed certificate generated in $CERTS_DIR"
echo "  Valid for 10 years"
echo "  CN: it-asset-inventory.local"
echo ""
echo "⚠️  For production deployment, replace with a certificate from your internal CA"
