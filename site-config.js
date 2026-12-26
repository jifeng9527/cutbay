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

  // Replace with your Creem.io Checkout URL (e.g. "https://www.creem.io/payment/prod_xxxxxxxx")
  checkoutURL: "#pricing",

  // Replace with your Creem.io Affiliate Portal URL once enabled
  affiliateURL: "https://www.creem.io",

  // Public support email (Creem review checks for a working contact email)
  supportEmail: "bilibili4569012@gmail.com",

  // Set true once checkoutURL points to your live Creem checkout page
  checkoutLive: false,
  downloadLive: false
};
