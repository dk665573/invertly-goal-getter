

# Plan: Paywall Feature Cleanup + iPad Full-Width Layout

## Overview

This plan addresses two separate issues:
1. **Paywall** - Clean up the premium features list to show only the 4 requested features
2. **iPad Layout** - Make the app use full screen width on iPad while keeping the narrow mobile layout on iPhone

---

## Part 1: Paywall Feature Cleanup

### Current State
The paywall currently lists these features:
- Unlimited habits tracking
- Unlimited goal sessions
- Advanced analytics
- Custom reminders
- Ad-free experience

### Target State
Replace with exactly these 4 features:
- Unlimited goals
- Unlimited habit generation
- Unlimited habit reminders
- Premium support

### Files to Update
1. `src/components/RevenueCatPaywall.tsx` (line 431-437)
2. `src/components/RevenueCatPaywallModal.tsx` (line 421-427)
3. `src/components/Paywall.tsx` (line 36-42) - the fallback paywall

---

## Part 2: iPad Full-Width Layout

### Current Problem
The recent update added `md:max-w-2xl` breakpoints which expand content from 512px to 672px on tablets. However, on an iPad Air 11-inch (820px), this still leaves significant empty space on the sides.

### Solution
Change the tablet breakpoint strategy:
- **iPhone (below 768px)**: Keep `max-w-lg` (512px) for the narrow phone layout
- **iPad/Tablet (768px+)**: Remove max-width constraints entirely so content uses full available width

### Technical Changes

**1. Index.tsx - Goals Flow Container (line 408)**
- Current: `max-w-lg md:max-w-2xl lg:max-w-3xl`
- Change to: `max-w-lg md:max-w-none`

**2. Index.tsx - Habits View Container (line 611)**
- Current: `max-w-4xl`
- Change to: `max-w-lg md:max-w-none`

**3. Index.tsx - Account View Container (line 621)**
- Current: `max-w-lg`
- Change to: `max-w-lg md:max-w-none`

**4. HabitTracker.tsx - Empty State (line 558)**
- Current: `max-w-lg md:max-w-2xl`
- Change to: `max-w-lg md:max-w-none`

**5. HabitTracker.tsx - Main Container (line 586)**
- Current: `max-w-lg md:max-w-2xl`
- Change to: `max-w-lg md:max-w-none`

**6. GoalHistory.tsx - Main Container (line 30)**
- Current: `max-w-lg md:max-w-2xl`
- Change to: `max-w-lg md:max-w-none`

**7. Navigation.tsx - Inner Container (line 38)**
- Current: `max-w-md md:max-w-lg`
- Change to: `max-w-md md:max-w-none` (allow nav to spread on tablets)

---

## Files to Modify

| File | Changes |
|------|---------|
| `src/components/RevenueCatPaywall.tsx` | Update features list to 4 items |
| `src/components/RevenueCatPaywallModal.tsx` | Update features list to 4 items |
| `src/components/Paywall.tsx` | Update features list to 4 items |
| `src/pages/Index.tsx` | Change `md:max-w-2xl/3xl` to `md:max-w-none` |
| `src/components/HabitTracker.tsx` | Change `md:max-w-2xl` to `md:max-w-none` |
| `src/components/GoalHistory.tsx` | Change `md:max-w-2xl` to `md:max-w-none` |
| `src/components/Navigation.tsx` | Change `md:max-w-lg` to `md:max-w-none` |

---

## Expected Results

**Paywall**: Will display exactly:
- Unlimited goals
- Unlimited habit generation  
- Unlimited habit reminders
- Premium support

**iPad Air 11-inch**: Content will stretch to use the full 820px width with horizontal padding, making the app feel native to iPad rather than a stretched phone layout.

**iPhone**: Layout remains unchanged with the narrow centered design.

