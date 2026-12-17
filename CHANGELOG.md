# What's New in BurnerMail

A product changelog tracking new features and improvements for BurnerMail users.

## v1.4 — Cleaner Top Bar, Additive Extensions, Verification Links & Guided Forwarding
- **Revamped top bar:** Simplified the workspace header into one clear active-address bar with instant Copy, Extend, and Forwarding controls, plus a single `+ New Burner` button.
- **Additive lifetime extensions:** Extend any active burner by `+10 minutes`, `+1 hour`, `+1 day`, or `+7 days` on top of its remaining time (up to 30 days).
- **One-time `+burner` forwarding setup:** Switched the default forwarding tag to `+burner` and added a guided 2-step Cloudflare verification flow for first-time users.
- **Verification link detection:** Automatically detects confirmation and magic sign-in links alongside numeric OTP codes, with one-click open and copy.
- **Live unread tab badge & keyboard shortcuts:** Shows unread counts right in your browser tab title (`(1) BurnerMail`) and supports quick shortcuts (`C` to copy address, `N` for new burner, `R` to refresh).
- **Fast search & Headers viewer:** Filter your active burners and inbox messages instantly, and inspect full email authentication headers right inside the message reader.
- **Smoother dialogs:** Fixed modal alignment so popups open cleanly centered with zero jump.

## v1.3 — Full Accessibility & Readability Overhaul
- **Larger, clearer typography:** Increased text sizes and contrast across addresses, inbox lists, OTP banners, and settings dialogs for effortless reading.
- **Deduplicated workspace layout:** Removed duplicate brand headers and repeated inbox controls across panes.

## v1.2 — Instant Burners & Device Persistence
- **Zero-click first burner:** Signing in with no active aliases automatically generates your first realistic burner address right away.
- **Browser fingerprint support:** Added persistent browser fingerprinting for reliable session continuity across refreshes.
- **BurnerMail favicon & open-source release:** Added the ember flame favicon and published the complete open-source repository.

## v1.1 — Multi-Domain Security & Attachment Reliability
- **Stricter forwarding protection:** Restricted forwarding destinations to your own verified Gmail or `+tag` variants.
- **Permanent expired-address tombstones:** Burned and expired addresses stay permanently retired so late mail is rejected and never reissued or leaked.
- **Hardened inbound handling:** Added safe size caps, sandboxed attachment downloads, and batched R2 cleanup.

## v1.0 — Initial Launch
- **Multi-domain disposable inboxes:** Generate realistic human-like burner emails across your Cloudflare domains (`10m` default, up to `30d`).
- **Live web inbox:** Automatic OTP code extraction, HTML and plain text viewing, and R2-backed attachment downloads.
- **Invite-only Google login & Admin portal:** Approve Gmail users, manage per-domain permissions, and sync new Cloudflare domains in one click.
