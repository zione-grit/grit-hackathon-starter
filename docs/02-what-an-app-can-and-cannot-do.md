# What our app can and cannot do inside Instagram, Facebook and TikTok

For all four teams. Read before you design a feature, so we never promise young people something no app is allowed to do.

**The short version:** an outside app cannot reach inside Instagram, Facebook or TikTok to change a young person's settings, read their feed, or read their DMs. What we *can* do is guide them to the settings the platforms already have, set limits on the phone itself, and work on things the young person chooses to share with us.

Platform rules change often. This is how things stood when I checked in late 2026. If a team thinks something has changed, check the platform's own developer pages before building on it.

## Feature by feature

| Feature in the brief | Possible? | How, realistically |
|---|---|---|
| Comments off, content types, age of content (Control Centre) | **Not by remote control.** No public API lets an outside app change a personal account's settings on Instagram, Facebook or TikTok. | Our app shows a simple checklist and opens the right settings page in each app (a "deep link" or clear steps with pictures). The young person flips the switch themselves. Instagram and Facebook have Teen Accounts; TikTok has Family Pairing and its own limits. We explain these in plain words. |
| App blocking and time limits | **Yes, on the phone, with limits.** | **iPhone:** Apple's Screen Time API can block apps and set time limits on the person's own phone. It needs a special Apple permission (Family Controls) before it can go on the App Store, a Mac and an iPhone to build. Not something to finish in two days. **Android:** apps can read how long other apps were used (usage access, with the person's permission). Blocking needs an accessibility service or device-admin set-up, which Google Play checks closely. For the prototype: mock it. |
| Fact-Check a post | **Yes, if the young person shares it to us.** | They copy the text, share a link, or share a screenshot into our app. Our app does not read their feed. In the prototype, they tap a fake post. |
| Panic button on every screen | **Only inside our own app.** | On iPhone we cannot draw a button over Instagram. On Android a floating button over other apps needs the "display over other apps" permission and Play review. Realistic options: a button on every screen of our app, a home-screen or lock-screen widget, a quick-settings tile (Android), or a Shortcut / Action Button (iPhone). |
| Social Space and What Has Worked | **Yes.** It is our own space, our own rules. | Pseudonyms, our moderation model, escalation to a trained adult. Fully in our hands. |
| Second Thought (spotting manipulation in DMs) | **Not to be built.** | iPhone: no app can read another app's DMs. Android: only through notification reading or accessibility, which means reading every private message. That is the monitoring we have ruled out until the ethics review. At the event, teams may only **discuss and sketch** it, for example a version where the young person pastes one message in on purpose. |

## Official APIs, in one line each

- **Instagram / Facebook (Meta):** the APIs are for business and creator accounts managing their own content and their own business inbox. The old Instagram Basic Display API for personal accounts was switched off in December 2024. No access to a teen's settings, feed or DMs.
- **TikTok:** Login Kit and the Display API show a user's own profile and own videos; the Content Posting API posts for them. No access to settings, feed, comments controls or DMs. The Research API is for approved researchers only.
- **Embeds:** public posts can be embedded or previewed from a link. That is about it.

## Words to avoid in the pitch

Do not say "we turn off your comments for you", "we watch your DMs", "we block harmful content across all your apps" or "the panic button works inside TikTok". Say instead "we guide you to switch it off", "you choose what to share with us", "time limits on your phone", "help is one tap away in our app".
