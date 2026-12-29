# RoughTrim Website & Creem Launch Checklist

Static, zero-dependency dark-studio website (`index.html`, `privacy.html`, `terms.html`, `refund.html`, `styles.css`, `app.js`, `site-config.js`, `updates.json`, `assets/`).

## 1. Deploy in 1 Minute (Free)

### Option A — Cloudflare Pages (Recommended)
1. Push this repo to GitHub (or upload the `website/` folder directly in Cloudflare Pages → *Direct Upload*).
2. Build settings (if connecting Git):
   - **Build command**: *(leave empty)*
   - **Build output directory**: `website`
3. Bind your custom domain (e.g. `roughtrim.com`).

### Option B — Vercel
1. Import the repo in Vercel and set **Root Directory** to `website` (Framework Preset: *Other*).
2. Deploy and attach your custom domain.

## 2. Host the Notarized DMG
Upload `dist/RoughTrim-1.2.1-arm64.dmg` to either:
- **Cloudflare R2** (zero egress fees, e.g. `https://roughtrim.com/downloads/RoughTrim-1.2.1-arm64.dmg`), or
- **GitHub Releases** (public release asset URL).

Then update `downloadURL` and set `downloadLive: true` in `website/site-config.js` (and ensure `website/updates.json` matches the live `downloadURL` + `sha256` from `dist/updates.json`).

## 3. Creem.io Setup Checklist (Mainland China Individual → Alipay CNY)
1. Register at `https://www.creem.io` and complete **Individual KYC** with your exact personal ID/passport (must match your real-name **Alipay** account).
2. Create product **RoughTrim Pro**:
   - **Pricing**: `$39` One-time payment
   - **License Keys**: Enable automatic license key generation (3 activations per key)
   - **CRITICAL**: Turn **ON** *"Let apps check keys without an API key"* so RoughTrim's macOS client can call `/v1/licenses/activate`, `/validate`, and `/deactivate` directly without embedding a secret key in the app.
   - **Affiliates**: Enable 30% commission.
3. Paste your live checkout URL into:
   - `website/site-config.js` (`checkoutURL` + `checkoutLive: true`)
   - `website/site-config.js` (`affiliateURL`)
   - `Sources/RoughTrimCore/State/ReleaseConfig.swift` (`checkoutURL` and `affiliateURL`) — or set `RoughTrimCheckoutURL` in `Info.plist`.
4. Submit your store URL (`https://roughtrim.com`) for Creem review. All required pages are already included:
   - Product & Pricing: `index.html#pricing`
   - Refund Policy: `refund.html`
   - Privacy Policy: `privacy.html`
   - Terms & EULA: `terms.html`
   - Contact email: `bilibili4569012@gmail.com` (update `supportEmail` in `site-config.js` and the legal pages to a real inbox before submitting review!).
