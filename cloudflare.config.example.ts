import { bindings, defineConfig, triggers } from 'cf/config'

// Copy this file to cloudflare.config.ts and fill in your own domain, account ID, and D1 database ID.
export default defineConfig({
  worker: {
    name: 'burnermail',
    compatibilityDate: '2026-12-01',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: './src/server.ts',
    observability: {
      enabled: true,
    },
    domains: ['burnermail.example.com'],
    triggers: [
      triggers.scheduled({
        schedule: '*/15 * * * *',
      }),
    ],
    env: {
      APP_URL: bindings.text('https://burnermail.example.com'),
      ADMIN_EMAIL: bindings.text('you@gmail.com'),
      CF_ACCOUNT_ID: bindings.text('YOUR_CLOUDFLARE_ACCOUNT_ID'),
      DB: bindings.d1({
        name: 'burnermail-db',
        id: 'YOUR_D1_DATABASE_ID',
      }),
      ATTACHMENTS: bindings.r2({
        name: 'burnermail-attachments',
      }),
    },
  },
})
