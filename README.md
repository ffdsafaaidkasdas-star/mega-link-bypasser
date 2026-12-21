# mega-link-bypasser

a userscript designed for violentmonkey combining functionality of multiple other ad link bypassing userscripts

---

## What this is

An amalgamation of several separate ad-link and short-link bypassing userscripts,⁤ merged into one mega script instead of installing four scripts that fight each other on the same page.︁

Sources combined:

| Source | What was taken from it |
|---|---|
| **Bypass All Shortlinks Debloated** (BloggerPemula / gongchandang49) | The primary engine — its helper layer, router, both bypass passes, and the per-site rules |
| **Evade** (skipped.lol) | work.ink and Linkvertise handling, plus the LootLabs / lockr / Rekonise flows |
| **BYPASS.VIP BYPASSER** | Optional remote resolver fallback and its return-page handler |
| **adbypass / bypass.city** | Gap-filler for plain shorteners and paste sites the others miss |

Rather than running all of them at once,⁤ mega-link-bypasser picks one engine per page and only escalates if that engine fails.⁮

## Install

[![Install](https://img.shields.io/badge/INSTALL-mega--link--bypasser-5ac8b4?style=for-the-badge)](https://raw.githubusercontent.com/ffdsafaaidkasdas-star/mega-link-bypasser/main/mega-link-bypasser.user.js)

**Requirements:** Violentmonkey.⁭ An adblocker (uBlock Origin) is recommended alongside it — many gates detect adblockers before they let you through.⁯

1. Install [Violentmonkey](https://violentmonkey.github.io/get-it/) for your browser.︃
2. Click the **INSTALL** badge above.⁬
3. Violentmonkey opens an install confirmation — click **install**.⁮

If the badge opens as plain text instead of an install prompt,︌ install manually: Violentmonkey dashboard → **+** → **Install from URL**,︋ then paste:

```
https://raw.githubusercontent.com/ffdsafaaidkasdas-star/mega-link-bypasser/main/mega-link-bypasser.user.js
```

## How it works

Detection is tiered — the script tries to identify the page before doing anything,⁭ so it stays quiet on sites it wasn't built for.︇

- **Tier 1 — known-site registry.** The host is matched against the BASS rule set.︋ This is the primary path and covers the large majority of supported sites.︇
- **Tier 2 — service engines.** work.ink, Linkvertise, LootLabs, lockr and Rekonise get their own dedicated engines.
- **Tier 3 — resolver list.** Sites handled only by a remote resolver.⁪ Off by default (see below).⁭
- **Tier 4 — heuristics.** On unlisted sites the page is scored against a checklist (encoded destination in the URL, known gate markup, countdown wording, captcha gate, ad markers, and so on). Only a score **above 75/100** triggers a generic bypass attempt.⁬

If an engine runs out of time without reaching a destination,⁫ the next one in the chain takes over.⁭ Captcha solving pauses the clock rather than counting against it.⁪

**Local-first.** Almost everything runs on your machine. Remote resolvers (bypass.vip / adbypass) are **disabled by default** — nothing is sent to a third party unless you turn that on or press the `remote` button on the status pill. The exceptions are work.ink and Linkvertise, whose hard cases use the Evade backend, and services whose own APIs must be called to complete their flow.

## Settings

Everything is under the Violentmonkey menu (click the extension icon on the page):

| Command | Purpose |
|---|---|
| Detection report | Which tier/engine matched, and the heuristic score breakdown |
| Toggle remote fallback | Allow bypass.vip / adbypass as a last resort (default **off**) |
| Toggle heuristic engine | Enable/disable Tier 4 |
| Toggle AutoDL | Auto-download behaviour on file hosts |
| Log into work.ink (own account) | Use your own account session for work.ink links |
| Linkvertise safety delay | Seconds to wait before bypassing (key systems may need ~30) |
| Force remote now | Hand the current page to a resolver manually |
| Check for updates | Open the raw script |

A small status pill appears bottom-right while an engine is working, with a **stop** button.

## Updates

The script carries `@updateURL` and `@downloadURL` pointing at `main`, so Violentmonkey picks up new commits automatically as long as `@version` is bumped. Enable **Settings → Check for updates** in Violentmonkey if it isn't already.

## Limitations

- Not every site bypasses fully. Some only get timers shortened or buttons auto-clicked — that is the nature of this kind of script.
- The work.ink relay and Linkvertise hard case depend on a third-party backend being reachable, and may require you to be logged into your own work.ink account.
- The LootLabs flow is the most fragile part and the most likely to need adjusting when the service changes.
- Sites rotate domains constantly. If something stops working, open an issue **with the exact link and the site it came from**.

## Credits

All the actual bypass work belongs to the original authors:

- **BloggerPemula** — original Bypass All Shortlinks
- **gongchandang49 / Amm0ni4** — the debloated fork and its extra bypasses
- **skipped.lol** — Evade
- **bypass.vip** and **bypass.city / adbypass** — resolver services
- **AdGuard** — the mega-enlace and acortalink snippets
- Everyone who reported working example links upstream

## Transparency

made with some help from qwen
``# mega-link-bypasser
a userscript designed for violentmonkey combining functionality of multiple other ad link bypassing userscripts
