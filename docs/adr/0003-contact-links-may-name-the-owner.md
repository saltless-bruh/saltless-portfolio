# Contact links may name the owner; the page text still does not

The profile repo's ADR 0001 kept the site handle-only: the real name is never rendered. That held
while the site's only contact was GitHub. A recruiter, who is who the site is for, needs a real name
in the end, so on 2026-12-21 the owner chose to publish LinkedIn, Telegram and an email on `/contact`
(and LinkedIn on `/resume`), knowing each one leads to the name.

What changes and what does not:

- **LAZIE stays the brand.** No page text renders the real name, and the forbidden-names scan in
  `src/content.ts` still guards that. The handle is now a brand, not anonymity.
- **The contact routes are allowed to reveal it.** Their URLs and the profiles behind them do.
- **The email is never in the page whole.** `content.json` holds it as two halves and the client
  joins them on a click, so an address-harvesting regex over the HTML or this repository finds
  nothing. A reader without JavaScript does not see the email; LinkedIn and Telegram are plain links.
- **The phone number is never published.** It is in the owner's CVs and stays there.
- **Employer, school and competition names are shown as they are**, taken from the owner's CVs.
