# E-Invoicing Compliance Center — Prototype

**Live demo:** https://e-invoicing-compliance-center.vercel.app

A working prototype of an AI compliance agent modeled on AppZen's E-Invoicing product:
handles global digital invoicing compliance by validating country-specific tax mandates,
signatures, and VAT across dozens of countries — with every validation step narrated in
plain language, not a spinner, not a black box.

## Run it locally

```
npm install
npm run dev
```

Then open the local URL Vite prints (usually `http://localhost:5173`).

## What it does

- **Invoice queue** of 8 synthetic invoices spanning 8 jurisdictions across Europe, the
  Americas, the Middle East, and Asia (Italy, France, Poland, Mexico, Saudi Arabia, Brazil,
  India, Germany) — each governed by a different real-world e-invoicing mandate (FatturaPA/
  SDI, Chorus Pro, KSeF, CFDI 4.0, ZATCA Fatoora, NF-e, GST e-invoicing/IRP, XRechnung/Peppol).
- For every invoice, the agent reveals its reasoning **step by step**: country & mandate
  detection, mandate/format check, tax ID & rate validation, signature/certificate check, and
  government platform submission — each with concrete evidence (the actual tax ID checked,
  the certificate expiry, the specific missing field) instead of a generic "processing" state.
- Every invoice lands on one of four explainable outcomes: **cleared & submitted**
  (compliant, zero touch), **awaiting government acknowledgment** (submitted, no error, just
  pending), **sent to a compliance specialist's queue** (a named person, with the exact defect
  and suggested actions), or **rejected by the tax authority** (a hard rejection flagged for
  escalation, not a routine fix).
- **The reasoning trail is retained, not ephemeral.** Every processed invoice sits in a
  history list — reopen it later to see the exact evidence the compliance decision was based
  on, the same way an auditor would need to.

### Two buyer-persona views

The prototype renders the **same underlying validation engine** two different ways:

- **AP Specialist / Auditor view** — a hands-on validation screen. Runs the queue, opens
  each invoice's trail, and works a personal "My Queue" of items routed to them specifically
  (a failed tax-ID checksum to confirm with the vendor, an expired certificate to chase, a
  missing routing code to request) with one-click resolution actions.
- **AP Director / Manager view** — a pure oversight dashboard, zero hands-on validation.
  Straight-through clearance rate, an outcome-breakdown bar, a per-specialist workload table
  (pending / oldest / resolved today), country coverage, a tax-authority-rejection callout,
  and a recent-activity feed.

Switch between the two with the persona toggle at the top of the Compliance Center tab.

This is the same explainability response as the sibling Autonomous AP and AP Inbox Service
Center prototypes, applied to the highest-stakes AP surface of all: a wrong tax ID or an
expired certificate here doesn't just cause a delay, it can make an invoice legally invalid.

## What's real vs. assumed

| Item | Status |
|---|---|
| Validation logic (what clears automatically, waits on acknowledgment, needs a specialist, or gets hard-rejected, and why) | Real logic — mirrors how an explainable compliance agent evaluates country/mandate detection, format requirements, tax ID/rate correctness, and signature/certificate validity |
| Persona views (AP Specialist/Auditor vs. AP Director/Manager) | Real UI/UX split built on one shared validation engine, consistent with the pattern used in the AP Inbox Service Center prototype |
| Vendors, buyer entities, tax IDs, invoice numbers, amounts | Invented for the demo |
| Confidence scores, queue timestamps | Randomly scripted per invoice for illustration — not from any live ERP or trained model |
| Country/mandate detection, tax ID & rate validation, signature/certificate checks | Scripted narration of what a real compliance engine would report — not a live XSD schema validation or a real checksum/certificate check |
| Government platform submission & response (SDI, Chorus Pro, KSeF, PAC, ZATCA, SEFAZ, IRP, Peppol) | Simulated status only — no live connection to any real government clearance API |
| Specialist "resolve" actions | Simulated state change only — no live vendor-master or ERP connection |
| Coverage across 40+ countries | Represented narratively (a "countries covered" stat and note in the Vision tab) — only 8 jurisdictions are actually modeled in this prototype |
| Vision & requirements content (architecture, non-goals, open questions, phasing) | Product framing for this prototype, drawn from AppZen's published E-Invoicing capabilities — not a finalized AppZen spec |

## Stack

Single-page React app (Vite), Tailwind for styling, lucide-react for icons. Everything lives
in [`src/App.jsx`](src/App.jsx).
