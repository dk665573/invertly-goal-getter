
#!/bin/bash

echo "🚀 Building Invertly for Mobile Deployment"

# Build web assets
echo "📦 Building web assets..."
npm run build

# Sync with Capacitor
echo "🔄 Syncing with Capacitor..."
npx cap sync

echo "✅ Mobile build complete!"
echo ""
echo "Next steps:"
echo "📱 For iOS: npx cap open ios"
echo "🤖 For Android: npx cap open android"
echo ""
echo "📖 See MOBILE-DEPLOYMENT.md for detailed deployment instructions"
