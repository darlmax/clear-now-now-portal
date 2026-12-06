#!/usr/bin/env bash
# Builds the upload-ready zips for cPanel / DirectAdmin "Setup Node.js App".
# Usage: scripts/package-cpanel.sh <base-path> <site-url> [app-folder-name]
#   e.g. scripts/package-cpanel.sh /staging https://dataplex.com.ng/staging clear-now-now-staging
set -euo pipefail
BASE="${1:?base path, e.g. /staging}"
URL="${2:?site url, e.g. https://dataplex.com.ng/staging}"
APP="${3:-clear-now-now-staging}"
OUT="deploy/build"

STANDALONE=1 NEXT_PUBLIC_BASE_PATH="$BASE" NEXT_PUBLIC_SITE_URL="$URL" npx next build

rm -rf "$OUT" && mkdir -p "$OUT/$APP" "$OUT/static/_next"
cp -r .next/standalone/. "$OUT/$APP/"
rm -rf "$OUT/$APP/storage" "$OUT/$APP/.env"* # never ship local data or keys
mkdir -p "$OUT/$APP/.next" && cp -r .next/static "$OUT/$APP/.next/static"
[ -d public ] && cp -r public "$OUT/$APP/public"
mkdir -p "$OUT/$APP/storage/uploads"
cp deploy/schema.sql "$OUT/$APP/schema.sql"
cp .env.example "$OUT/$APP/settings-example.txt"
cp -r .next/static "$OUT/static/_next/static"

(cd "$OUT" && zip -qr "$APP.zip" "$APP" && cd static && zip -qr "../$APP-static-assets.zip" _next)
ls -lh "$OUT"/*.zip
