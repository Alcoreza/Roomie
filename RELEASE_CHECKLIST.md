# Release checklist (Google Play / App Store)

> **AI agents (Claude, Codex):** when the person asks to publish, submit, release or upload the
> app to a store, or to run a production build for the store, first show them every unchecked
> item below and confirm they want to go ahead. Tick items here as they are done.

Security audit: 30 Nov 2026. Backend hardening and account deletion are live on Supabase
(migrations `20261130090000` and `20261130100000`, `delete-account` deployed, `send-reminder`
redeployed).

## Must do before the first store upload

- [x] Commit the audit changes on `backend-notification` (commit `33c5676`, 30 Nov 2026).
- [ ] Pick the final app ID (`com.myroomie.app` is a placeholder and can't change after the first
      upload). Then update `app.config.ts`, add the new Android app in Firebase, download the new
      `google-services.json` and replace the `GOOGLE_SERVICES_JSON` file variable in EAS.
- [ ] Publish a privacy policy at a public URL. Cover: email, display name, room and money
      records, push token; processors Supabase (Sydney), Expo and Firebase; no selling or ads; how
      to delete the account; a contact email.
- [ ] Publish an account deletion web page at a public URL ("Settings > Delete account" in the
      app, plus a contact email for people who can't open it).
- [ ] Production build with `eas build --profile production`, then test on a real phone: sign up,
      create and join a room, add an expense, record a payment, send a reminder, delete an
      account.
- [ ] Play Console: store listing (description, screenshots, 512 px icon, feature graphic), Data
      safety form, content rating, privacy policy URL, account deletion URL. Marketing posters
      (`posters/`) and the teaser video (`video/renders`) can feed the listing; the teaser's
      Pixabay music is fine for commercial use.
- [ ] Commit `video/` (teaser project and renders, about 36 MB).
- [ ] Closed testing: new personal Play developer accounts need at least 12 testers for 14 days
      before publishing to production.

## Before promoting the app publicly

- [ ] Custom SMTP (Gmail app password, or your own domain with Resend), then turn on **Confirm
      email** in Supabase Auth. Deferred on 30 Nov 2026 for the soft launch. Needed before adding
      a forgot-password flow.
- [ ] Set the Auth Site URL and add `myroomie://**` to the redirect URLs.
- [ ] Forgot-password flow in the app.

## Nice to have

- [ ] Supabase Pro: daily backups, point-in-time recovery and leaked password protection (the one
      live advisor warning, Pro only).
- [ ] Receiver confirmation of payments (open question 3).
- [ ] Leave room, remove member, transfer ownership (open question 11).
- [ ] Data retention period after account deletion (open question 5).
