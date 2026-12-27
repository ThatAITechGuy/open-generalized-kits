# Focus Timer & Website Blocker

**Rank:** #2 | **Build time:** 1.5-2 weeks | **Launch cost:** $50 | **Price:** $2.99/mo

## Status: Not Started

## Features

### Free Tier
- Basic Pomodoro timer (25/5 min)
- Block up to 3 websites during focus
- Daily focus time counter

### Paid Tier ($2.99/mo)
- Custom timer durations
- Unlimited blocked websites
- Scheduling (auto-block during work hours)
- Weekly/monthly analytics with charts
- Nuclear mode (can't disable until session ends)
- Ambient sounds (rain, white noise, cafe)
- Streak tracking and goals
- Long break after 4 sessions

## Architecture
- `chrome.alarms` — timer tick, session end, schedule triggers
- `chrome.declarativeNetRequest` — dynamic URL blocking rules
- `chrome.storage.session` — timer state (endTime, timerState)
- `chrome.storage.local` — block list, stats, settings, streaks
- `chrome.storage.sync` — settings sync across devices
- Blocked page (bundled HTML) — friendly "stay focused" redirect

## Key Competitors
- StayFocusd: free, 1M+ users — no timer, no premium
- Cold Turkey: $39 one-time desktop app
- Forest: 500k+ users, gamification but no actual site blocking
- Freedom: $3.33/mo multi-device

## TODOs
- [ ] Build timer state machine (IDLE/FOCUS/BREAK)
- [ ] Build declarativeNetRequest dynamic rule management
- [ ] Build blocked page with countdown
- [ ] Build popup with timer display and controls
- [ ] Build options with block list, schedules, analytics
- [ ] Add stats tracking (daily/weekly focus minutes)
- [ ] Add ExtensionPay integration
- [ ] Create icons and screenshots
- [ ] Submit to CWS + AMO
