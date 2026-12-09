# Kovan — the Elysium wallet with two signatures

Self-custody wallet for **Elysium mainnet** (chain ID 99901, gas token HYPE). Website: https://kovanwallet.com

Kovan runs entirely in the browser. Keys are created and encrypted on the user's device; there is no backend and no server ever receives a key, a phrase or a password.

## How the key is protected
- The recovery phrase (BIP-39, path `m/44'/60'/0'/0/0`) or private key is encrypted with **AES-256-GCM** (Web Crypto).
- The encryption key comes from the user's password through **PBKDF2-SHA256, 600,000 rounds**, with a random salt.
- The decrypted key exists in memory only for the instant it signs, then is dropped.
- Brute-force throttling on wrong passwords, auto-lock after inactivity, clipboard wiped after 60 s.

## Two signatures on every payment
1. **Password** — decrypts the key.
2. **Recipient check** — the user types the last 4 characters of the address being paid.

## Checks before signing
- The RPC must answer chain ID **99901**; transactions carry the chain ID (EIP-155 / typed).
- Address checksum validation, first-recipient warning.
- Look-alike guard: an address that starts and ends like a past recipient is blocked until confirmed (address poisoning).
- Full review (amount, fee, total, recipient, network) — no blind signing.

## Network
- RPC: `https://rpc.elysium.kinetiq.xyz` (free public RPC)
- Explorer: `https://elysium.kinetiq.xyz/explorer`
- HYPE price: Hyperliquid public API

## Security policy of the site
`vercel.json` sets a strict Content-Security-Policy: scripts only from this origin, network only to the Elysium RPC and the Hyperliquid API, no frames, no trackers, no CDN. Third-party code is limited to `ethers` v6.17 and `qrcode-generator`, served from this repository.

## Run it
It is static files. Serve the folder with any web server (for example `python3 -m http.server`) and open `/index.html`, or deploy to Vercel as-is (`cleanUrls` gives `/app` and `/docs`).

## Files
```
index.html   landing page        app.html   the wallet        docs.html   documentation
css/         kovan.css (shared) · site.css (landing) · app.css (wallet) · docs.css
js/          vault.js (encryption) · app.js (wallet) · engrave.js · chain.js · loader.js · motion.js · site.js · docs.js · config.js
js/vendor/   ethers.umd.min.js (v6.17) · qrcode.js
art/         relief maps for the engravings     tools/   scripts that render them
img/  fonts/ (Instrument Serif, Schibsted Grotesk, Geist Mono — SIL Open Font License)
```

## Status
Beta. The code has not had an independent security audit yet: use small amounts.
