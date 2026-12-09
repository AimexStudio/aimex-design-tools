#!/usr/bin/env bash
# Aimex Design Tools: first-time Firebase setup and first production deploy.
# Run from the repo root on your Mac:   bash scripts/launch.sh
# Optional: a different project ID:     bash scripts/launch.sh my-project-id
# Safe to re-run: steps that are already done are skipped.
set -euo pipefail

PROJECT="${1:-aimex-design-tools}"
APP_SITE="${PROJECT}-app"
EMBED_SITE="${PROJECT}-embed"
REGION="africa-south1"
FB="npx --yes firebase-tools"

say()   { printf '\n\033[1m%s\033[0m\n' "$1"; }
pause() { printf '\n%s\n' "$1"; read -r -p "Press Enter when done... " _; }

cd "$(dirname "$0")/.."

# The Firebase CLI reads .firebaserc before every command, so point it at the real project first.
cat > .firebaserc <<RC
{
  "projects": { "default": "$PROJECT" },
  "targets": {
    "$PROJECT": {
      "hosting": { "app": ["$APP_SITE"], "embed": ["$EMBED_SITE"] }
    }
  }
}
RC
echo ".firebaserc written."

say "1/10  Firebase sign-in (use info@aimexstudio.co.za)"
$FB login

say "2/10  Project: $PROJECT"
if $FB projects:list --json | grep -q "\"projectId\": \"$PROJECT\""; then
  echo "Project already exists, skipping."
else
  $FB projects:create "$PROJECT" --display-name "Aimex Design Tools"
fi

say "3/10  Billing (Blaze plan) — console step"
pause "Open https://console.firebase.google.com/project/$PROJECT/usage/details
Click 'Modify plan' -> Blaze -> choose the AIMEX billing account."

say "4/10  Enable Google Cloud APIs (gcloud, sign in as info@aimexstudio.co.za if asked)"
ACTIVE=$(gcloud auth list --filter=status:ACTIVE --format="value(account)" 2>/dev/null || true)
if [ "$ACTIVE" != "info@aimexstudio.co.za" ]; then
  gcloud auth login info@aimexstudio.co.za
fi
gcloud services enable \
  firestore.googleapis.com \
  firebasestorage.googleapis.com \
  storage.googleapis.com \
  identitytoolkit.googleapis.com \
  securetoken.googleapis.com \
  firebasehosting.googleapis.com \
  firebaserules.googleapis.com \
  --project "$PROJECT"
echo "APIs enabled. Waiting 30s for them to propagate..."
sleep 30

say "4/10  Firestore database ($REGION)"
if $FB firestore:databases:list --project "$PROJECT" 2>/dev/null | grep -q "(default)"; then
  echo "Database exists, skipping."
else
  $FB firestore:databases:create "(default)" --location "$REGION" --project "$PROJECT"
fi

say "5/10  Storage and Google sign-in — console steps"
pause "a) https://console.firebase.google.com/project/$PROJECT/storage
   Click 'Get started' -> 'Start in production mode' -> location $REGION.
b) https://console.firebase.google.com/project/$PROJECT/authentication/providers
   'Get started' -> Google -> Enable -> support email info@aimexstudio.co.za -> Save.
c) Same page -> Settings tab -> Authorised domains -> Add domain: tools.aimexstudio.co.za"

say "6/10  Hosting sites"
for SITE in "$APP_SITE" "$EMBED_SITE"; do
  if $FB hosting:sites:list --project "$PROJECT" | grep -q "$SITE"; then
    echo "$SITE exists, skipping."
  else
    $FB hosting:sites:create "$SITE" --project "$PROJECT"
  fi
done

say "7/10  Web app config -> .env (values are not printed)"
APP_ID=$($FB apps:list WEB --project "$PROJECT" --json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s).result||[];const a=r.find(x=>x.displayName==="Aimex Design Tools");process.stdout.write(a?a.appId:"")})')
if [ -z "$APP_ID" ]; then
  $FB apps:create WEB "Aimex Design Tools" --project "$PROJECT" >/dev/null
  APP_ID=$($FB apps:list WEB --project "$PROJECT" --json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s).result||[];process.stdout.write((r.find(x=>x.displayName==="Aimex Design Tools")||{}).appId||"")})')
fi
$FB apps:sdkconfig WEB "$APP_ID" --project "$PROJECT" --json | node -e '
let s=""; process.stdin.on("data",d=>s+=d).on("end",()=>{
  const c = JSON.parse(s).result.sdkConfig;
  if (!c.storageBucket) { console.error("No storage bucket yet: finish step 5a, then re-run this script."); process.exit(1); }
  const env = [
    "VITE_FIREBASE_API_KEY=" + c.apiKey,
    "VITE_FIREBASE_AUTH_DOMAIN=tools.aimexstudio.co.za",
    "VITE_FIREBASE_PROJECT_ID=" + c.projectId,
    "VITE_FIREBASE_STORAGE_BUCKET=" + c.storageBucket,
    "VITE_FIREBASE_MESSAGING_SENDER_ID=" + c.messagingSenderId,
    "VITE_FIREBASE_APP_ID=" + c.appId,
    "VITE_EMBED_ORIGIN=https://embed.aimexstudio.co.za",
    "VITE_ALLOWED_EMAIL_DOMAIN=aimexstudio.co.za",
    "VITE_USE_EMULATORS=false",
  ].join("\n") + "\n";
  require("fs").writeFileSync(".env.production", env);
  require("fs").writeFileSync(".firebase-bucket", c.storageBucket);
  console.log(".env.production written (bucket: " + c.storageBucket + ")");
});'

say "8/10  Bucket CORS (gcloud, sign in as info@aimexstudio.co.za if asked)"
BUCKET=$(cat .firebase-bucket)
gcloud storage buckets update "gs://$BUCKET" --cors-file=cors.json --project "$PROJECT"

say "9/10  Checks, rules and deploy"
npm run typecheck
npm run lint
npm run build
$FB deploy --only firestore:rules,firestore:indexes,storage,hosting --project "$PROJECT"

say "10/10  Custom domains — console step"
echo "Open https://console.firebase.google.com/project/$PROJECT/hosting/sites"
echo " - $APP_SITE   -> Add custom domain -> tools.aimexstudio.co.za"
echo " - $EMBED_SITE -> Add custom domain -> embed.aimexstudio.co.za"
echo "Firebase shows the DNS records (A + TXT) to add at xneelo. Send them to Claude."
echo
echo "Temporary URLs (sign-in only works on tools.aimexstudio.co.za once DNS is live):"
echo "  https://$APP_SITE.web.app"
echo "  https://$EMBED_SITE.web.app"
