/**
 * CutBay Website — Single-Point Release & Commerce Configuration
 * Update URLs here once your Cloudflare R2 / GitHub Releases & Creem.io product are live.
 */
window.CUTBAY_SITE_CONFIG = {
  version: "1.2.0",
  dmgFilename: "CutBay-1.2.0-arm64.dmg",
  dmgSizeLabel: "6.5 MB",
  priceUSD: 39,

  // Replace with your hosted notarized DMG URL (e.g. Cloudflare R2 or GitHub Releases)
  downloadURL: "https://github.com/jifeng9527/cutbay/releases/download/v1.2.0/CutBay-1.2.0-arm64.dmg",

  // Live Creem.io Checkout URL (accepts payments as soon as Creem KYC review completes)
  checkoutURL: "https://www.creem.io/product/prod_1boXsB4maID0vbUji4Q1Rn",

  // Live Creem.io Affiliate Join Portal URL (30% commission)
  affiliateURL: "https://affiliates.creem.io/join/cutbay",

  // Public support email (Creem review checks for a working contact email)
  supportEmail: "bilibili4569012@gmail.com",

  // Set true once checkoutURL points to your live Creem checkout page
  checkoutLive: true,
  downloadLive: false
};
