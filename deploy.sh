#!/usr/bin/env bash
# ------------------------------------------------------------------------------
# CampusVault production deploy script (Neon/Supabase + Cloudinary + Vercel)
#
# This script does REAL work: it migrates your production Postgres database,
# pushes environment variables to Vercel, and triggers a production deployment.
# It does NOT create Neon/Supabase or Cloudinary accounts for you — those require a
# browser login. Create them once, then export the values below.
#
# Usage:
#   cp .env.deploy.example .env.deploy   # fill in the values
#   set -a && . ./.env.deploy && set +a
#   ./deploy.sh
#
# Required environment variables:
#   DATABASE_URL            Neon/Supabase pooled or direct connection string (sslmode=require)
#   SESSION_SECRET          >= 32 random characters  (openssl rand -base64 48)
#   NEXT_PUBLIC_APP_URL     https://your-app.vercel.app
#   CLOUDINARY_CLOUD_NAME   only when STORAGE_DRIVER=cloudinary
#   CLOUDINARY_API_KEY
#   CLOUDINARY_API_SECRET
#   VERCEL_TOKEN            https://vercel.com/account/tokens
#   VERCEL_PROJECT_NAME     e.g. campusvault
#
# Optional:
#   VERCEL_ORG_ID / VERCEL_PROJECT_ID   if linking an existing project
#   SMTP_*                  real email delivery
#   SEED_ON_DEPLOY=true     DESTRUCTIVE: wipes and reseeds the database
#   REQUIRE_UPLOAD_APPROVAL=true
# ------------------------------------------------------------------------------
set -euo pipefail

red()   { printf '\033[31m%s\033[0m\n' "$*"; }
green() { printf '\033[32m%s\033[0m\n' "$*"; }
blue()  { printf '\033[34m%s\033[0m\n' "$*"; }

die() { red "ERROR: $*"; exit 1; }

blue "==> CampusVault deploy"

command -v node >/dev/null || die "node is required"
command -v pnpm >/dev/null || die "pnpm is required (corepack enable)"
command -v npx   >/dev/null || die "npx is required"

required=(
  DATABASE_URL
  SESSION_SECRET
  NEXT_PUBLIC_APP_URL
  VERCEL_TOKEN
  VERCEL_PROJECT_NAME
)

for name in "${required[@]}"; do
  if [ -z "${!name:-}" ]; then
    die "Missing required environment variable: $name (see .env.deploy.example)"
  fi
done

if [ "${#SESSION_SECRET}" -lt 32 ]; then
  die "SESSION_SECRET must be at least 32 characters. Generate one with: openssl rand -base64 48"
fi

case "$DATABASE_URL" in
  *sslmode=require*) : ;;
  *) red "WARNING: DATABASE_URL does not contain sslmode=require. Managed Postgres (Neon/Supabase) requires SSL in production." ;;
esac

STORAGE="${STORAGE_DRIVER:-cloudinary}"
if [ "$STORAGE" != "cloudinary" ] && [ "$STORAGE" != "supabase" ]; then
  die "STORAGE_DRIVER must be 'cloudinary' or 'supabase' in production. Local disk is not persistent on Vercel."
fi
if [ "$STORAGE" = "cloudinary" ]; then
  for name in CLOUDINARY_CLOUD_NAME CLOUDINARY_API_KEY CLOUDINARY_API_SECRET; do
    [ -n "${!name:-}" ] || die "$name is required when STORAGE_DRIVER=cloudinary"
  done
fi
if [ "$STORAGE" = "supabase" ]; then
  [ -n "${SUPABASE_URL:-}" ] || die "SUPABASE_URL is required when STORAGE_DRIVER=supabase"
  [ -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ] || die "SUPABASE_SERVICE_ROLE_KEY is required when STORAGE_DRIVER=supabase"
fi

VERCEL=(npx --yes vercel@latest)

blue "==> Installing dependencies"
pnpm install --frozen-lockfile

blue "==> Generating Prisma client"
pnpm prisma generate

blue "==> Running production migrations"
pnpm prisma migrate deploy

if [ "${SEED_ON_DEPLOY:-false}" = "true" ]; then
  red "SEED_ON_DEPLOY=true — this DELETES all existing data before seeding demo data."
  read -r -p "Type 'seed' to continue: " confirm
  [ "$confirm" = "seed" ] || die "Aborted."
  SEED_ADMIN_EMAIL="${SEED_ADMIN_EMAIL:-admin@campusvault.app}" \
  SEED_ADMIN_PASSWORD="${SEED_ADMIN_PASSWORD:-Admin@12345}" \
    pnpm db:seed
fi

blue "==> Linking Vercel project: $VERCEL_PROJECT_NAME"
"${VERCEL[@]}" link --yes --project "$VERCEL_PROJECT_NAME" --token "$VERCEL_TOKEN" >/dev/null

# Keep this list in sync with src/lib and .env.example.
env_names=(
  DATABASE_URL
  SESSION_SECRET
  NEXT_PUBLIC_APP_URL
  STORAGE_DRIVER
  CLOUDINARY_CLOUD_NAME
  CLOUDINARY_API_KEY
  CLOUDINARY_API_SECRET
  CLOUDINARY_UPLOAD_FOLDER
  SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY
  SUPABASE_STORAGE_BUCKET
  SMTP_HOST
  SMTP_PORT
  SMTP_USER
  SMTP_PASS
  SMTP_FROM
  REQUIRE_UPLOAD_APPROVAL
  MAX_UPLOAD_MB
)

blue "==> Syncing environment variables to Vercel (production)"
for name in "${env_names[@]}"; do
  value="${!name:-}"
  if [ -z "$value" ]; then
    # Do not push empty values except for the local-storage driver, which must
    # be cloudinary in production anyway.
    continue
  fi

  "${VERCEL[@]}" env rm "$name" production --yes --token "$VERCEL_TOKEN" >/dev/null 2>&1 || true
  printf '%s' "$value" | "${VERCEL[@]}" env add "$name" production --token "$VERCEL_TOKEN" >/dev/null
  green "  set $name"
done

blue "==> Deploying to production"
deploy_output="$("${VERCEL[@]}" --prod --yes --token "$VERCEL_TOKEN" 2>&1)"
printf '%s\n' "$deploy_output"

url="$(printf '%s\n' "$deploy_output" | grep -Eo 'https://[a-zA-Z0-9._-]+\.vercel\.app' | tail -1 || true)"

green ""
green "Deployment finished."
if [ -n "$url" ]; then
  green "Production URL: $url"
else
  green "Open the Vercel dashboard to find the production URL."
fi
green ""
green "Post-deploy checks:"
green "  1. Open \$NEXT_PUBLIC_APP_URL and sign in as the seeded admin."
green "  2. Upload a PDF — confirm it lands in your Cloudinary media library."
green "  3. Download it and confirm the download counter increments."
green "  4. Set REQUIRE_UPLOAD_APPROVAL=true and verify the moderation queue."
