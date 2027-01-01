# Milestone 34 · A link preview for QuantumShift

1 January 2027 · Codex · [gpt-6.3-astra, high effort](codex-usage.json) · Windows PowerShell · Node 24.13.0

The owner supplied the title, description, public URL and headline. The [page head](../site/index.html) now includes the description, Open Graph tags and a large Twitter card. The [local server](../src/site.mjs) serves `/og-image.png` as `image/png`. The [build](../hosting/build.mjs) includes it in the public folder and the local download. The Content-Security-Policy is unchanged.

I used ImageGen to adapt the top-left panel of [the original screenshot](site-cubes.jpg), keeping the headline and violet cubes and removing the navigation, buttons and smaller text. FFmpeg scaled the image with Lanczos and encoded a 256-color [PNG](../site/og-image.png) at 1200 × 630 pixels and 381,964 bytes.

The new checks first failed on the missing metadata and ZIP entry. After the change, all 102 targeted checks and all 219 tests in `npm test` passed. `node hosting/build.mjs` produced 66 deployment files and a 62-file local edition. I checked all 14 metadata fields in both HTML files and verified that the original PNG, staged copy and ZIP entry were identical.

The change stays local. No live preview, deployment or release was made.
