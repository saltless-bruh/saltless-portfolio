# Login by changing an email

`lab` · `oauth` · `2026-02` · `portswigger web security academy`

![An ID badge on a lanyard, with a paper label for another person taped over the name](login-by-changing-an-email.px.png)

A blog lets users log in with a social account. The social site checks who I am. Then my own browser tells the blog the result, and the blog believes it. I changed one word and became another user.

I did the lab. AI only wrote this page.

## The problem in one picture

```text
 social site              my browser                 blog
     │                        │                        │
     │ 1. "you are wiener,    │                        │
     │     here is a token" ─▶│                        │
     │                        │ 2. email, name, token ▶│
     │                        │    ▲                   │ 3. "welcome"
     │                        │    └─ I can edit this  │
     │                                                 │
     └───────────── nobody asks this question ─────────┘
                  "who does this token belong to?"
```

The token is real, and it is mine. The email beside it is only text that I send.

## Step 1: Log in the normal way and watch

I used "log in with social media" with the test account while Burp recorded the traffic. Most of it is moving between pages. Four requests matter:

| Request | To | What it does |
|---|---|---|
| `GET /auth?...&response_type=token` | social site | starts the login |
| `GET /oauth-callback` | blog | loads a page with a script in it |
| `GET /me` | social site | the script asks for my email and name |
| `POST /authenticate` | blog | the script sends them to the blog |

`response_type=token` is the first sign. It means the **implicit flow**: the token goes to the browser and not directly to the blog's server. So the browser, which I control, carries the message.

## Step 2: Look at the last message

```text
 POST /authenticate

 {
   "email":    "<my email>",
   "username": "wiener",
   "token":    "<my token>"
 }
```

The blog gets a token and an identity in the same message. A careful blog would use the token to ask the social site for the identity. Then the first two lines would not be needed. They are there, and that is a reason to test them.

## Step 3: Change one line

I sent the request to Repeater and changed only the email, to the address of carlos. The username still said `wiener`. The token was still mine.

```text
 "email": "carlos@carlos-montoya.net"   ◀── changed
 "username": "wiener"                   ◀── not changed
 "token": "<my token>"                  ◀── not changed
```

The answer was a 302 and a new session cookie. The three lines do not agree with each other, and the blog did not notice.

I opened that answer in the browser, and I was logged in as carlos. I never saw his password, and I never touched his social account.

## Why it worked

OAuth answers "may this app read this data?". The blog used it for a different question, "who is this user?", and then took the answer from the wrong person. The social site did nothing wrong here. The mistake is in the last step, on the blog's side.

## How to fix it

- Do not take the identity from the browser. Send the token from the blog's server to the social site and use the email that comes back.
- Check that the token was made for this app. A token from another app must not work.
- Use the authorization code flow with PKCE. The implicit flow is old, and current OAuth guidance advises against it.
- For login, use OpenID Connect. Its ID token is signed, so a changed email breaks the signature.

The lab: [Authentication bypass via OAuth implicit flow](https://portswigger.net/web-security/oauth/lab-oauth-authentication-bypass-via-oauth-implicit-flow), a training target made for this.
