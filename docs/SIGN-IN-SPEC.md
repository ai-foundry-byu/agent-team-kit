# Sign-in, on Supabase: a setup spec

Every app with accounts offers **three ways in: Google, a magic link, and email with a password**. This page says how they
fit on one screen, how to set up Google, and how to keep all three working when the app gets a new address.

The code is small. Most failures are a missing address in one of three lists, so much of this page is about those lists.

**Adding this to an existing app?** See [`NEW-OR-EXISTING.md`](./NEW-OR-EXISTING.md). Look for a sign-in that is there already.

## 1. Does the app need accounts?

| The app | Do this |
|---|---|
| Keeps nothing about a person, or keeps it in their own browser | No sign-in. Skip this page |
| Saves a person's work, or shows different people different things | Sign-in, with an owner on every record |

A Google button with nothing behind it to save is a step people have to take for no benefit.

## 2. The three ways in

| Order | Way in | Good for | Its weak point |
|---|---|---|---|
| 1 | **Continue with Google** | Most people. Nothing to remember | Some people have no Google account, or their workplace blocks it |
| 2 | **Email and password** | Daily use, shared computers, password managers, test accounts for agents | Forgotten passwords |
| 3 | **Email me a sign-in link** | People who forgot the password, or never made one | Depends on email arriving |

**One screen.** One button has the strongest color, and there is one email box for both email ways in.

```
┌────────────────────────────────────────┐
│                 [logo]                 │
│           Sign in to App Name          │
│                                        │
│  ┌──────────────────────────────────┐  │
│  │  G   Continue with Google        │  │  1. outlined, full width
│  └──────────────────────────────────┘  │     "Last used" beside the one they used here
│                                        │
│  ───────────────  or  ───────────────  │
│                                        │
│  Email                                 │
│  ┌──────────────────────────────────┐  │  one box, used by 2 and 3
│  │ you@example.com                  │  │
│  └──────────────────────────────────┘  │
│  Password             Forgot password? │
│  ┌──────────────────────────────────┐  │
│  │ ••••••••••                 Show  │  │
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │             Sign in              │  │  2. filled: the Enter key does this
│  └──────────────────────────────────┘  │
│        Email me a sign-in link         │  3. a text button, no password needed
│                                        │
│       New here? Create an account      │  left out when the app is by invitation
└────────────────────────────────────────┘
```

After **Email me a sign-in link**, the form is replaced in the same place:

```
┌────────────────────────────────────────┐
│            Check your email            │
│                                        │
│   If you@example.com has an account,   │
│   a sign-in link is on its way.        │
│   It works once, for one hour.         │
│                                        │
│   Send it again (in 0:45)              │
│   Use a different email                │
└────────────────────────────────────────┘
```

**How they work together:**

| When | What happens |
|---|---|
| The page opens | The cursor is in the email box on a computer. On a phone it is not, so the keyboard does not cover the Google button |
| They signed in on this browser before | "Last used" appears beside that way in. The order never changes |
| They press the link button with no email typed | The cursor goes to the email box: "Enter your email first" |
| The password is wrong | The email stays. "That email and password don't match. Try again, or email yourself a sign-in link." It shows for every failure, so it never reveals who has an account or how they signed up |
| Any button is pressed | That button shows it is working at the same width, and the others are off until it finishes |
| They close Google's page, or it fails | They come back to this screen: "Google sign-in didn't finish. Try again, or use your email" |
| The link is old or used | A page says so, with the email box and **Send a new link** |
| It works | They go to the page they were trying to open, or home |

Create an account uses the same layout and order, so nobody learns a second screen. A person who came by Google or a link can add a
password later in their account settings. Match the time in the message to the setting in Supabase.

**One account.** All three lead to the same person. Supabase joins a Google sign-in to an existing account when the email is the same
and has been confirmed. Test it: use all three with one email address, and count one row in the users table.

**The link, done properly:**

- Connect a real email service, such as Resend, first. Supabase's built-in sender is for testing only and allows a few messages an hour.
- Some work and school mail systems open every link to check it, which uses up a one-time link before the person clicks. Send the link
  to a page in the app with a **Sign in** button, and use the link's token (`verifyOtp` with `token_hash`) only when that button is pressed.
  This also lets someone ask on a laptop and open the email on a phone.
- Say the same thing whether or not the address has an account: "If that address has an account, a link is on its way."
- If the app is by invitation, pass `shouldCreateUser: false`, so asking for a link never makes an account.
- Limit how often one address can ask, and show when they can ask again.

**Leave one out only for a reason,** written in `FOUNDATION.md`. A client whose staff all sign in with a company system is one.

## 3. Who does what

| Step | Who |
|---|---|
| Create the Google project and client | The account owner, or an agent they have told to |
| Copy the client secret into Supabase or the host | **A person.** An agent never types, reads or prints it |
| Add addresses to the three lists | An agent can |
| Write the button and the return page | An agent |
| Finish one real sign-in on the live site | A person |

## 4. Choose the path for Google

| | A. Through Supabase | B. Through your own server |
|---|---|---|
| Work | Least. `signInWithOAuth` does it | Your server exchanges the code, then calls Supabase with the ID token |
| Address Google returns to | `https://<ref>.supabase.co/auth/v1/callback` | `https://<your address>/<your return path>` |
| What Google's page can name when the app's branding is not verified | The Supabase address | Your address |
| Where the secret lives | Supabase | The host's environment settings |

Start with **A**. Move to **B** if the Supabase address on Google's page puts people off.

## 5. The three lists

`<app>` is the live address, such as `https://example.com`. `<back>` is the app's return path, such as `/api/auth/callback`.

| List | Where | Path A | Path B |
|---|---|---|---|
| **1. Google, authorized redirect URIs** | Google Cloud, Google Auth Platform, Clients | `https://<ref>.supabase.co/auth/v1/callback` | `<app><back>`, for every address the app has |
| **2. Supabase, redirect URLs** | Authentication, URL Configuration | `<app>/**` | `<app>/**`, because sign-in and password reset links use it |
| **3. Supabase, site URL** | The same page | `<app>` | `<app>` |

- Google matches list 1 exactly: `http` or `https`, `www` or not, and a slash at the end all count.
- If an address is missing from list 2, Supabase sends the person to the site URL. It looks like sign-in worked and went to the wrong place.

## 6. Set up Google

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

## 7. When the app gets a new address

Do all of these on the same day. Keep the old address in every list until nobody uses it.

1. Point the domain at the host, and wait until `https://` works.
2. Send `www` to the main address, or the other way round. Sign-in is kept per address, so two live addresses means signing in twice.
3. Path B: add the new return address to list 1.
4. Add the new address to list 2.
5. Change list 3, and any address written in email templates or the host's settings.
6. Run the check below on the new address.

## 8. Rules

- **R1.** Signing in proves who someone is. It does not decide what they may do. Roles are checked on the server.
- **R2.** Anyone with a Google account can create a user in Supabase. If the app is by invitation, being let in is a separate record that only the server writes, and row level security checks it on every table.
- **R3.** An account made with a password may belong to someone who does not own that email address. When Google first opens an existing account whose email was never confirmed, end its other sessions and remove the old password.
- **R4.** The secret never goes in the code, the chat, a `NEXT_PUBLIC_` name or a screenshot.
- **R5.** The button shows that it is working as soon as it is pressed, and a failure says what to do next.
- **R6.** In a phone app, open Google in the system browser. Google refuses sign-in inside an embedded web view. Apple also has a rule about offering another sign-in choice beside Google (App Review Guideline 4.8), so read it before submitting.

## 9. Check it

1. Press the button on the live address. Google's account list should appear and name the app. `redirect_uri_mismatch` means list 1.
2. Choose an account. You should land inside the app, at the same address you started from. Landing elsewhere means list 2 or 3.
3. Reload. You should still be signed in. Sign out, and you should be out.
4. Try with an account that has never been invited. It should see only what a new person may see.
5. Ask for a sign-in link and a password reset. Both should arrive, and open the live address.
6. Use all three ways with one email address. There should be one account.

Seeing Google's account list proves only step 1. Do not call sign-in finished until a person has done step 2.
