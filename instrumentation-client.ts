import { initBotId } from 'botid/client/core'

/**
 * Vercel BotID (block 3): invisible bot check on the guest checkout, whose
 * Server Action posts to the checkout page itself — reached as
 * /checkout on a store's own host, or /s/{subdomain}/checkout (with or
 * without the locale) on any host. The server side is checkBotId() in
 * createGuestStorefrontOrderAction. Skipped under `next dev`.
 */
initBotId({
  protect: [
    { path: '/checkout', method: 'POST' },
    { path: '/*/checkout', method: 'POST' },
    { path: '/s/*/checkout', method: 'POST' },
    { path: '/*/s/*/checkout', method: 'POST' },
  ],
})
