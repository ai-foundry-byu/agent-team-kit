# Sign-in with Google, on Supabase: a setup spec

How to add "Continue with Google" to an app, and how to keep it working when the app gets a new address.
Email and password stay as the second way in.

The code is small. Most failures are a missing address in one of three lists, so this page is mostly about those lists.

**Adding this to an existing app?** See [`NEW-OR-EXISTING.md`](./NEW-OR-EXISTING.md). Look for a sign-in that is there already.

## 1. Does the app need accounts?

| The app | Do this |
|---|---|
| Keeps nothing about a person, or keeps it in their own browser | No sign-in. Skip this page |
| Saves a person's work, or shows different people different things | Sign-in, with an owner on every record |

A Google button with nothing behind it to save is a step people have to take for no benefit.

## 2. Who does what

| Step | Who |
|---|---|
| Create the Google project and client | The account owner, or an agent they have told to |
| Copy the client secret into Supabase or the host | **A person.** An agent never types, reads or prints it |
| Add addresses to the three lists | An agent can |
| Write the button and the return page | An agent |
| Finish one real sign-in on the live site | A person |

## 3. Choose the path

| | A. Through Supabase | B. Through your own server |
|---|---|---|
| Work | Least. `signInWithOAuth` does it | Your server exchanges the code, then calls Supabase with the ID token |
| Address Google returns to | `https://<ref>.supabase.co/auth/v1/callback` | `https://<your address>/<your return path>` |
| What Google's page can name when the app's branding is not verified | The Supabase address | Your address |
| Where the secret lives | Supabase | The host's environment settings |

Start with **A**. Move to **B** if the Supabase address on Google's page puts people off.

## 4. The three lists

`<app>` is the live address, such as `https://example.com`. `<back>` is the app's return path, such as `/api/auth/callback`.

| List | Where | Path A | Path B |
|---|---|---|---|
| **1. Google, authorized redirect URIs** | Google Cloud, Google Auth Platform, Clients | `https://<ref>.supabase.co/auth/v1/callback` | `<app><back>`, for every address the app has |
| **2. Supabase, redirect URLs** | Authentication, URL Configuration | `<app>/**` | `<app>/**`, because password reset links use it |
| **3. Supabase, site URL** | The same page | `<app>` | `<app>` |

- Google matches list 1 exactly: `http` or `https`, `www` or not, and a slash at the end all count.
- If an address is missing from list 2, Supabase sends the person to the site URL. It looks like sign-in worked and went to the wrong place.

## 5. Set it up

1. **Google project.** One per app, so its name and logo are the app's. Under **Branding**, set the name, support email, home page and privacy policy.
2. **Audience.** External. Publish it to **In production**. In **Testing**, only the listed test users can sign in. Asking only for `openid`, `email` and `profile` does not need Google's review of sensitive data. Showing a logo or name may need brand verification.
3. **Client.** Type **Web application**. Fill list 1.
4. **The secret.** A person pastes the client ID and secret into Supabase (Authentication, Sign In / Providers, Google). For path B they also go in the host as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Put the names, never the values, in `.env.example`.
5. **Lists 2 and 3.**
6. **The button** (path A):
   ```ts
   await supabase.auth.signInWithOAuth({
     provider: 'google',
     options: { redirectTo: `${window.location.origin}/api/auth/callback` }
   })
   ```
7. **The return page** calls `exchangeCodeForSession(code)`, shows a plain message if it fails, and sends the person to a page inside the app. If it accepts a "next page" value, it allows only paths on this site.
8. **On a laptop,** the local Supabase has its own settings: `[auth.external.google]` in `supabase/config.toml`, with the values read from the environment. Its return address is `http://127.0.0.1:54321/auth/v1/callback`. Use a separate Google client for it. Email and password is enough for most local work.

## 6. When the app gets a new address

Do all of these on the same day. Keep the old address in every list until nobody uses it.

1. Point the domain at the host, and wait until `https://` works.
2. Send `www` to the main address, or the other way round. Sign-in is kept per address, so two live addresses means signing in twice.
3. Path B: add the new return address to list 1.
4. Add the new address to list 2.
5. Change list 3, and any address written in email templates or the host's settings.
6. Run the check below on the new address.

## 7. Rules

- **R1.** Signing in proves who someone is. It does not decide what they may do. Roles are checked on the server.
- **R2.** Anyone with a Google account can create a user in Supabase. If the app is by invitation, being let in is a separate record that only the server writes, and row level security checks it on every table.
- **R3.** An account made with a password may belong to someone who does not own that email address. When Google first opens an existing account whose email was never confirmed, end its other sessions and remove the old password.
- **R4.** The secret never goes in the code, the chat, a `NEXT_PUBLIC_` name or a screenshot.
- **R5.** The button shows that it is working as soon as it is pressed, and a failure says what to do next.
- **R6.** In a phone app, open Google in the system browser. Google refuses sign-in inside an embedded web view. Apple also has a rule about offering another sign-in choice beside Google (App Review Guideline 4.8), so read it before submitting.

## 8. Check it

1. Press the button on the live address. Google's account list should appear and name the app. `redirect_uri_mismatch` means list 1.
2. Choose an account. You should land inside the app, at the same address you started from. Landing elsewhere means list 2 or 3.
3. Reload. You should still be signed in. Sign out, and you should be out.
4. Try with an account that has never been invited. It should see only what a new person may see.
5. Ask for a password reset. The link should open the live address.

Seeing Google's account list proves only step 1. Do not call sign-in finished until a person has done step 2.
