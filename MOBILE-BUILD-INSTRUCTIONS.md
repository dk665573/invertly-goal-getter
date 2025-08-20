# Mobile Build Instructions

## Version 1.0.1

This file serves as build instructions for the Invertly Goal Tracker mobile app.

### Security & Compliance Status ✅
- **Customer table RLS fixed** - Removed user access to prevent email harvesting
- **Icons prepared** - See MOBILE-ICON-SETUP.md for native icon installation
- **Web references cleaned** - Removed unnecessary web icon references

### Build Process
1. Run `npm run build` to build web assets
2. Run `npx cap sync` to sync with Capacitor
3. **Add app icons** - Follow MOBILE-ICON-SETUP.md guide
4. Open native IDE with `npx cap open ios` or `npx cap open android`
5. Build from native IDE

### Manual Supabase Configuration Required
⚠️ **Action Required**: Configure these settings in Supabase dashboard:
1. **OTP Expiry**: Reduce from default to 10 minutes
   - Go to: https://supabase.com/dashboard/project/phfbcfrkdfjkaeneebya/auth/providers
2. **Leaked Password Protection**: Enable protection
   - Go to: https://supabase.com/dashboard/project/phfbcfrkdfjkaeneebya/auth/providers

### Version Notes
- Version Code: 2
- This ensures proper app store deployment without version conflicts

### App Store Compliance
- ✅ Legal documents (Privacy Policy, Terms of Service)
- ✅ Database security (RLS policies)
- ✅ Subscription handling
- ⚠️ Manual Supabase auth configuration required
- ⚠️ App icons need to be added to native projects

### Last Updated
December 2024