# gitphoto

**gitphoto** ([gitphoto.com](https://gitphoto.com)) is a digital photo gallery and album platform designed for photographers and photography lovers to store, organize, deliver, and monetize their work without visual noise or ads — seamlessly across mobile and desktop.

It combines a **serene, photography-first experience** by default with an **on-demand technical and financial transparency layer** for photographers and developers who want full visibility into storage traceability, real cloud costs, Git workflows, and open revenue sharing.

---

## Core Philosophy

- **Zero friction where it matters:** create a gallery or trip, upload photos or videos via multi-select or drag-and-drop, and enjoy a fullscreen accessible viewer immediately on mobile or desktop.
- **Visual calm & zero ads:** photographs take center stage across every plan (`adsEnabled: false`). No intrusive banners, clutter, or unnecessary chrome.
- **On-demand technical depth:** advanced capabilities — EXIF metadata (with GPS stripped by default), cloud `StorageLocation` traceability, Git + Zod workflows, and cost audits — stay tucked away until you choose to reveal them.
- **Radical transparency:** public, strictly aggregated, and anonymous metrics at `/transparency` covering cloud distribution, real infrastructure costs, and contributor pool accounting.

---

## Key Features

### Galleries, Trips & Editorial Design
- **Six purpose-built gallery categories:** organize work into **Trips**, **Client Galleries**, **Events** (with customizable event date/time/venue cards), **Studio Sessions**, **Product Catalogs**, and **General Galleries + Shop**.
- **Bento & Mosaic layouts:** configure 1 to 8 columns, spacing, border styles, vertical gap filling (`fillVertically`), per-photo focal pan and zoom, and drag-and-drop live reordering with multi-select batch actions.
- **Editorial typography & retro frames:** add editable notes, headlines, and text blocks in classic typefaces (Bodoni, Helvetica, Bebas Neue, Garamond), plus analog film borders (Kodak, Fuji, vintage slides, black/white) with optional EXIF frame stamping.
- **Mood palettes & dark mode:** switch between Light, Dark, or System appearance paired with 8 curated Mood color palettes (plus Random mode).

### Pro Delivery, Protection & Client Experience
- **Watermarking & right-click protection:** configurable text/tiled watermarks and custom right-click notices to protect shared photography.
- **Granular privacy & timed sharing:** unique indefinite or time-limited share URLs (`/g/[token]` and `/share/[token]`), plus gallery-level and per-photo password locks.
- **White-Label branding & cinematic covers:** present client work under your own brand identity with 5 cinematic cover headers, fullscreen slideshow playback, native mobile sharing, and AI gallery search.
- **Clients Hub & Marketing Automations:** manage client deliveries from `/clients` and run 11 automated print & seasonal sales campaigns (Early Bird, Abandoned Cart, Gallery Expiration, Print Incentive, Black Friday, Holiday specials, and more).

### Integrated Photo & Camera Gear Marketplace
- **Direct gallery storefront:** sell fine-art prints, merchandise (mugs, t-shirts, calendars), high-resolution downloads, and usage licenses directly inside the gallery without breaking its editorial calm.
- **Photographer gear kit & P2P Escrow marketplace (`/market`):** catalog your cameras, lenses, film stocks, filters, and bags in your profile, tag gear per photo or trip, and optionally list items for sale with category-specific specs, shipping addresses, and P2P Escrow protection.
- **Stripe Connect Direct Charges:** marketplace sales enforce a `€10` minimum price floor and process via Stripe Connect direct charges with transparent platform fees (`8%` on Free/Archive, `3%` on Photographer + Git / Studio).

### Transparent Plans, Cloud Traceability & Contributor Pool
- **Powered by Google & AWS:** decoupled `StorageLocation` architecture supporting local storage, Google Cloud, and multi-region AWS S3 with verified region, storage class, and byte-level traceability.
- **Four ad-free plans** (single source of truth in `@potoalbum/album-schema`):
  - **Free** (`€0`): `1 GB` storage · `1` trip · `5 GB/mo` CDN · `8%` marketplace fee · `0` ads
  - **Archive** (`€2.90/mo`, billed annually at `€34.80/yr`): `200 GB` storage · unlimited trips · `200 GB/mo` CDN · `8%` marketplace fee · `0` ads
  - **Photographer + Git** (`€6.90/mo` annual or `€7.90/mo` monthly): `450 GB` storage · unlimited trips · `450 GB/mo` CDN · Git + Zod workflow · `3%` marketplace fee · `0` ads
  - **Studio** (`€14.90/mo` annual or `€16.90/mo` monthly): `1 TB` storage · unlimited trips · `1 TB/mo` CDN · White-Label + Clients Hub + Automations · `3%` marketplace fee · `0` ads
  - Includes a capped **100 Founder Slots** program.
- **Tiered Contributor Pool over real gross margin:** after deducting real Stripe fees (read directly from `balance_transaction.fee` and `fee_details`), storage costs, and CDN egress costs, **15%** of real gross margin goes to the open contributor pool — automatically scaling to **20%** once the platform exceeds **500** active paid subscribers (minimum payout threshold: `€50`; floored at `€0` if gross margin is negative).
- **Public Transparency Portal (`/transparency`):** open, anonymous, aggregated view of stored volume, cloud provider distribution, six independent quotas, real gross-margin contributor pool breakdown, and `revenue-ledger` attribution weights.

---

## Tech Stack

- **Monorepo:** `pnpm` workspaces + strict TypeScript
- **Schema & validation:** `@potoalbum/album-schema` (Zod)
- **Web application:** Next.js (App Router), React 19, Tailwind CSS v4
- **Backend & storage:** Supabase (Auth, PostgreSQL with RLS, Storage) + multi-region AWS S3 / GCP traceability
- **Billing & marketplace:** Stripe Checkout, Stripe Connect (Direct Charges), and HMAC-verified Stripe Webhooks

---

## Repository Structure

```text
.
├── packages/
│   └── album-schema/   # Single source of truth: Zod schemas, plan catalog, pure formulas & unit tests
└── apps/
    └── web/            # Next.js App Router web app (landing, dashboard, galleries, marketplace, /transparency)
```

---

## Local Development

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm dev
```

Open `http://localhost:3000` (or `https://gitphoto.com` in production) to explore gitphoto and `/transparency` to view the public transparency portal.

To create an optimized production build:

```bash
pnpm build
```
