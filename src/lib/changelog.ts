export interface ChangelogRelease {
  version: string
  date: string
  title: string
  highlights: Array<{
    feature: string
    summary: string
  }>
}

export const PRODUCT_CHANGELOG: readonly ChangelogRelease[] = [
  {
    version: 'v1.4',
    date: 'Dec 2026',
    title: 'Cleaner top bar, additive extensions, and verification links',
    highlights: [
      {
        feature: 'Revamped top bar',
        summary:
          'One clean bar for your active burner address, Copy, Extend, Forwarding, and a single New Burner button.',
      },
      {
        feature: 'Additive lifetime extensions',
        summary:
          'Add +10 minutes, +1 hour, +1 day, or +7 days onto any active burner (up to 30 days max).',
      },
      {
        feature: 'Guided +burner forwarding setup',
        summary:
          'Default forwarding tag updated to +burner with a clear 2-step Cloudflare verification walkthrough for first-time setup.',
      },
      {
        feature: 'Verification link capture',
        summary:
          'Automatically detects magic login and email confirmation links alongside numeric OTP codes.',
      },
      {
        feature: 'Live tab badge, search, and shortcuts',
        summary:
          'See unread counts in your browser tab, filter burners and messages instantly, and press C to copy or N for a new burner.',
      },
      {
        feature: 'Headers tab & smoother popups',
        summary:
          'Inspect email authentication headers directly in the reader, and enjoy centered popups with no layout jump.',
      },
    ],
  },
  {
    version: 'v1.3',
    date: 'Dec 2026',
    title: 'Accessibility and typography upgrade',
    highlights: [
      {
        feature: 'Larger, clearer typography',
        summary:
          'Bumped font sizes, spacing, and contrast across addresses, inbox lists, and dialogs.',
      },
      {
        feature: 'Cleaner three-pane layout',
        summary:
          'Removed repeated headers and duplicated controls between the sidebar and inbox.',
      },
    ],
  },
  {
    version: 'v1.2',
    date: 'Dec 2026',
    title: 'Instant burners and open-source release',
    highlights: [
      {
        feature: 'Zero-click first burner',
        summary:
          'Automatically creates a ready-to-copy burner address on your first sign-in.',
      },
      {
        feature: 'Open-source & favicon',
        summary:
          'Published the complete BurnerMail source code and added the ember flame favicon.',
      },
    ],
  },
  {
    version: 'v1.0',
    date: 'Dec 2026',
    title: 'Initial launch',
    highlights: [
      {
        feature: 'Multi-domain disposable inboxes',
        summary:
          'Generate realistic burner addresses across your Cloudflare domains with live OTP capture, R2 attachments, optional Gmail forwarding, and invite-only Google sign-in.',
      },
    ],
  },
] as const
