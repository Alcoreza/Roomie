# Set up push reminders (from zero Firebase)

This gets the **Remind** button working on a real Android APK. Allow about 45 minutes the
first time. Run every command in a terminal opened in `D:\Documents\Development\Roomie`.

What each service does:

- **Firebase** is Google's push service. Android phones only accept pushes that come through
  it. It's free, and you only use its "Cloud Messaging" part.
- **EAS** (Expo Application Services) builds the APK in the cloud and holds the Firebase key,
  so Expo can send pushes for you.
- **Supabase** stores who owes whom, checks every reminder, and runs the `send-reminder`
  function, which asks Expo to deliver the push.

Before you start, you need:

- A Google account (for Firebase).
- An Expo account. Sign up for free at expo.dev if you don't have one.
- An Android phone for the APK. To really test a reminder you need **two accounts**: the
  person who reminds (any phone, or Expo Go) and the person who owes money (the phone with
  the APK).

---

## Step 1. Install the notifications package

```bash
npx expo install expo-notifications
npm run check
```

`npm run check` runs the type check, lint, Prettier, Jest and the database tests. All of them
should pass. If anything fails, paste the output in the thread.

## Step 2. Create the EAS project and get its project ID

```bash
npx eas-cli@latest login
npx eas-cli@latest init
```

- `login` asks for your Expo email and password.
- `init` creates a project called "myroomie" on expo.dev and prints a **project ID**, a long
  ID like `a1b2c3d4-....`. Because the app uses `app.config.ts`, it may not save the ID itself.
  It shows a message asking you to add it.
- Open `app.config.ts`. Find this line:
  ```ts
  const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? '';
  ```
  Paste your ID between the last quotes:
  ```ts
  const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? 'a1b2c3d4-....';
  ```
  The project ID is not a secret, so it's fine to commit it.

## Step 3. Create a Firebase project

1. Go to <https://console.firebase.google.com> and sign in with your Google account.
2. Click **Create a project** (or **Add project**).
3. Name it, for example `MyRoomie`, and click **Continue**.
4. Google Analytics: turn it **off** because it isn't needed. Click **Create project** and
   wait about 30 seconds, then click **Continue**.

You don't need to turn on anything else (no Firestore, no Auth, no Hosting).

## Step 4. Add the Android app and download `google-services.json`

1. On the project overview page, click the **Android** icon ("Add app" → Android).
2. **Android package name:** `com.myroomie.app`. It must match `app.config.ts` exactly.
   (This is still the placeholder ID. If you change the package name later, you must repeat
   steps 4 and 5.)
3. App nickname: optional. Debug SHA-1: leave it empty.
4. Click **Register app**.
5. Click **Download google-services.json**. Save it to the **project root**, next to
   `package.json`:
   `D:\Documents\Development\Roomie\google-services.json`
   Make sure Windows didn't rename it to something like `google-services (1).json`.
6. Click **Next** through the "Add Firebase SDK" steps without doing them. Expo handles that.
   Then click **Continue to console**.

`app.config.ts` picks the file up automatically when it exists. Expo's docs say this file is
fine to commit. It identifies the app, and it's not the secret key.

## Step 5. Create the Firebase service account key and give it to EAS

Expo needs this key to send pushes through Firebase on your behalf. **This one is a secret.
Never commit it or share it.**

1. In the Firebase console, click the **gear icon** next to "Project Overview", then
   **Project settings**.
2. Open the **Service accounts** tab.
3. Click **Generate new private key**, then **Generate key**. A `.json` file downloads, named
   something like `myroomie-xxxx-firebase-adminsdk-xxxx.json`.
4. Keep it **outside** the project folder, for example in `Documents\keys\`. (`.gitignore`
   also ignores `*-firebase-adminsdk-*.json`, in case it ends up in the project anyway.)
5. Upload it to EAS:

   ```bash
   npx eas-cli@latest credentials
   ```

   Choose these options, using the arrow keys and Enter:
   - **Android**
   - build profile **preview** (or production; Android uses the same app credentials for both)
   - **Google Service Account**
   - **Manage your Google Service Account Key for Push Notifications (FCM V1)**
   - **Set up a Google Service Account Key for Push Notifications (FCM V1)**
   - **Upload a new service account key**, then give it the path to the downloaded file.

   Or use the dashboard instead: expo.dev → your project → **Credentials** → **Android** →
   `com.myroomie.app` → **FCM V1 service account key** → **Add a service account key** →
   upload → **Save**.

   If the CLI first asks to create an Android keystore (the app's signing key), answer
   **Yes** and let EAS generate and keep it.

## Step 6. Give the build its Supabase settings

`.env.local` is not uploaded to EAS, so the APK needs the same values set on expo.dev.

1. Go to expo.dev → your project → **Environment variables** → **Add variable**.
2. Add these three variables. Tick **preview** as the environment for each one, and set
   visibility to **Plain text**. All three are safe to put in the app.

   | Name                                   | Value                                             |
   | -------------------------------------- | ------------------------------------------------- |
   | `EXPO_PUBLIC_DATA_MODE`                | `supabase`                                        |
   | `EXPO_PUBLIC_SUPABASE_URL`             | same as in your `.env.local`                      |
   | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | same as in your `.env.local` (`sb_publishable_…`) |

   **Never** add the Supabase secret key or `service_role` key here. The app refuses to
   start with one.

## Step 7. Put the reminder backend on Supabase (needs your OK)

This changes the live database, so I'll only do it after you write "OK, push it" in this
thread. If you prefer to run it yourself:

```bash
npx supabase db push --remote --dry-run      # shows what will change, changes nothing
npm run db:push -- --yes                     # applies the new migration
npx supabase functions deploy send-reminder  # uploads the Edge Function
npx supabase db advisors --remote --type all --level info
```

The function finds its Supabase keys automatically, so you don't need to set any secrets.

Optional extra safety: on expo.dev → Account settings → **Access tokens**, turn on
**Enhanced security for push notifications** and create a token. Then run
`npx supabase secrets set EXPO_ACCESS_TOKEN=<token>`. Set the secret first, then turn on
enhanced security, or pushes will fail in between.

## Step 8. Build the APK

```bash
npx eas-cli@latest build -p android --profile preview
```

- The first build takes about 10–20 minutes in Expo's cloud. You can close the terminal; the
  build page on expo.dev shows its progress.
- When it finishes, open the build page **on the Android phone** (or scan the QR code), then
  download and install the APK. Android will ask you to allow installing from your browser
  ("Install unknown apps"). Allow it.

## Step 9. Test

1. On the APK phone, sign in as the person who **owes** money (account B).
2. Open **Balances**. Tap **Turn on** on the "Get reminders from roommates" card, then
   **Allow** on Android's prompt. Or use **Settings → Payment reminders**.
3. On another device, sign in as the person who is **owed** (account A, in the same room).
   Make sure B owes A something.
4. On A's Balances, tap **Remind** next to B. A should see "Reminder sent to B", and the
   button should turn into **Reminded**.
5. B's phone should get "A reminded you about ₱…". Tapping it opens Balances.

What the other messages mean:

- **"B isn't getting reminders right now"**: B hasn't turned notifications on, muted
  reminders, or the token wasn't saved. On B's phone, check Settings → Payment reminders and
  Android Settings → Apps → MyRoomie → Notifications.
- **"You already reminded B today"**: the 20-hour cooldown. To retest sooner, use a different
  pair of people.
- No push arrives, but A saw "Reminder sent": check the function logs in the Supabase
  dashboard (Edge Functions → send-reminder → Logs). Also check that step 5 was done for the
  same package name.

Note: pushes don't work in **Expo Go on Android** (an Expo limitation since SDK 53). Only the
phone that _receives_ reminders needs the APK.
