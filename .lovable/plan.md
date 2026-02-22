

# Fix Apple Review Rejection: Functional Legal Links

## Problem

Apple rejected the app because the Privacy Policy and Terms of Use (EULA) links are not fully functional within the app. Specifically:

- The Privacy Policy link in the paywall points to an **external Notion URL** which may not open reliably inside a Capacitor iOS app
- There is no `/privacy-policy` route in the app (unlike `/terms-of-service` which already exists)
- Apple requires **functional in-app links** to both Privacy Policy and Terms of Use (EULA)

## Solution

Create an in-app `/privacy-policy` route (mirroring the existing `/terms-of-service` pattern) and update all paywall legal links to use in-app navigation instead of external URLs.

## Changes

### 1. Create Privacy Policy page (`src/pages/PrivacyPolicy.tsx`)
- New page component mirroring `src/pages/TermsOfService.tsx`
- Reuses the existing `PrivacyPolicyModal` body content
- Refactor `PrivacyPolicyModal.tsx` to export a shared `PrivacyPolicyBody` component (same pattern as `TermsOfServiceBody`)

### 2. Register the route in `src/App.tsx`
- Add `/privacy-policy` route pointing to the new page

### 3. Update paywall links to use in-app paths
- **`src/components/RevenueCatPaywall.tsx`**: Change `PRIVACY_POLICY_URL` from the Notion link to `/privacy-policy`. For iOS, keep Terms linking to Apple's standard EULA; Privacy Policy uses in-app path.
- **`src/components/RevenueCatPaywallModal.tsx`**: Same change -- replace Notion URL with `/privacy-policy`
- **`src/components/Paywall.tsx`**: Verify links open modals (already functional, no change needed)

### 4. Refactor `PrivacyPolicyModal.tsx`
- Extract the content into an exported `PrivacyPolicyBody` component so both the modal and the standalone page can reuse it

## Technical Details

| File | Action |
|------|--------|
| `src/components/PrivacyPolicyModal.tsx` | Extract `PrivacyPolicyBody` export |
| `src/pages/PrivacyPolicy.tsx` | **New file** -- standalone page using `PrivacyPolicyBody` |
| `src/App.tsx` | Add `/privacy-policy` route |
| `src/components/RevenueCatPaywall.tsx` | Change `PRIVACY_POLICY_URL` to `/privacy-policy` |
| `src/components/RevenueCatPaywallModal.tsx` | Change Notion URL to `/privacy-policy` |

## Expected Result

Both Privacy Policy and Terms of Use (EULA) links in the paywall will navigate to functional in-app pages, satisfying Apple's Guideline 3.1.2 requirement for auto-renewable subscription apps.

