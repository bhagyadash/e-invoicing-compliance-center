import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import {
  Globe,
  Landmark,
  Receipt,
  FileSignature,
  Send,
  ShieldCheck,
  ShieldAlert,
  Users,
  Clock,
  Ban,
  ListChecks,
  Play,
  SkipForward,
  Eye,
  Loader2,
  Info,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowDown,
  Layers,
  XCircle,
  HelpCircle,
  RefreshCw,
  Target,
  UserCheck,
  Gauge,
  Archive,
  FileText,
} from 'lucide-react'

// --- Sample e-invoicing data --------------------------------------------------
// Vendors, buyer entities, tax IDs, and the agent's reasoning trail below are
// scripted for this demo. They are not pulled from a live ERP or any real
// government clearance platform. Vendor style mirrors the sibling Autonomous AP
// and AP Inbox Service Center prototypes, since all three sit in the same AP
// product line.

const STEP_META = {
  countryDetect: { icon: Globe, label: 'Country & mandate detection' },
  mandateCheck: { icon: Landmark, label: 'Mandate & format check' },
  taxValidate: { icon: Receipt, label: 'Tax ID & rate validation' },
  signatureValidate: { icon: FileSignature, label: 'Signature / certificate check' },
  submit: { icon: Send, label: 'Government platform submission' },
}
const STEP_ORDER = ['countryDetect', 'mandateCheck', 'taxValidate', 'signatureValidate', 'submit']

const OUTCOME_META = {
  compliant_submitted: { label: 'Cleared & submitted', icon: ShieldCheck, tone: 'emerald' },
  correction_needed: { label: 'Sent to compliance specialist queue', icon: Users, tone: 'amber' },
  pending_clearance: { label: 'Submitted — awaiting government acknowledgment', icon: Clock, tone: 'sky' },
  rejected: { label: 'Rejected by tax authority', icon: Ban, tone: 'rose' },
}

const TONE_CLASSES = {
  emerald: { border: 'border-emerald-500/40', bg: 'bg-emerald-500/10', text: 'text-emerald-300', chip: 'text-emerald-400 ring-emerald-500/30 bg-emerald-500/10', dot: 'bg-emerald-400' },
  amber: { border: 'border-amber-500/40', bg: 'bg-amber-500/10', text: 'text-amber-300', chip: 'text-amber-400 ring-amber-500/30 bg-amber-500/10', dot: 'bg-amber-400' },
  sky: { border: 'border-sky-500/40', bg: 'bg-sky-500/10', text: 'text-sky-300', chip: 'text-sky-400 ring-sky-500/30 bg-sky-500/10', dot: 'bg-sky-400' },
  rose: { border: 'border-rose-500/40', bg: 'bg-rose-500/10', text: 'text-rose-300', chip: 'text-rose-400 ring-rose-500/30 bg-rose-500/10', dot: 'bg-rose-400' },
}

const RAW_INVOICES = [
  {
    vendor: 'Officine Meccaniche Rossi S.r.l.',
    buyerEntity: 'Acme EU Operations S.r.l. (Milan)',
    country: 'Italy',
    flag: '🇮🇹',
    standard: 'FatturaPA / SDI',
    invoiceNumber: 'IT-88213',
    amount: '€18,420.00',
    receivedAt: '7:52 AM',
    steps: {
      countryDetect: { detail: 'Buyer entity Acme EU Operations S.r.l. registered in Milan, Italy (VAT prefix IT). Seller also IT-registered — a domestic B2B transaction. Italy mandate applies.', confidence: 99 },
      mandateCheck: { detail: 'Italy requires real-time clearance through SDI (Sistema di Interscambio) in FatturaPA XML 1.2.2 format before the invoice is legally valid. Format and clearance model confirmed.', confidence: 98 },
      taxValidate: { detail: 'Seller VAT number IT03847660157 passes Italian checksum validation. Standard 22% IVA applied correctly to all line items — no reduced-rate goods on this invoice.', confidence: 99 },
      signatureValidate: { detail: "Invoice XML signed with the seller's qualified digital signature (CAdES), certificate issued by an accredited Italian certification authority — valid, not expired.", confidence: 98 },
      submit: { detail: "Submitted to SDI. Accepted — a 'ricevuta di consegna' (delivery receipt) returned within 4 seconds. Legally cleared and delivered to the buyer's SDI channel.", confidence: 99 },
    },
    route: 'compliant_submitted',
    reason: 'Fully compliant FatturaPA submission — valid VAT, valid signature, cleared by SDI in real time. No human review needed.',
  },
  {
    vendor: 'Dupont Fournitures SARL',
    buyerEntity: 'Ministère de la Transition Écologique',
    country: 'France',
    flag: '🇫🇷',
    standard: 'Factur-X / Chorus Pro',
    invoiceNumber: 'FR-52290',
    amount: '€6,175.40',
    receivedAt: '8:04 AM',
    steps: {
      countryDetect: { detail: 'Buyer is a French public-sector entity. Seller Dupont Fournitures SARL is FR-registered. Business-to-government transaction — Chorus Pro mandate applies.', confidence: 98 },
      mandateCheck: { detail: "France requires B2G invoices to be submitted through Chorus Pro in Factur-X (hybrid PDF/XML) format, referencing a valid purchasing-entity engagement code. Format and channel confirmed.", confidence: 97 },
      taxValidate: { detail: 'Seller SIRET 40483304800022 and VAT number FR40398440843 both pass checksum validation. Standard 20% TVA applied correctly.', confidence: 98 },
      signatureValidate: { detail: 'No separate digital signature required for Chorus Pro submissions — authentication is handled via platform API credentials, which are valid and current.', confidence: 96 },
      submit: { detail: "Submitted to Chorus Pro with engagement code SE-2291-DGEC. Accepted — status 'Déposée' confirmed, routed to the buyer's approval workflow.", confidence: 98 },
    },
    route: 'compliant_submitted',
    reason: 'Valid B2G submission with a correct engagement code and passing tax validation — cleared through Chorus Pro with no human review needed.',
  },
  {
    vendor: 'Zaklad Produkcyjny Nowak Sp. z o.o.',
    buyerEntity: 'Acme EU Operations Sp. z o.o. (Warsaw)',
    country: 'Poland',
    flag: '🇵🇱',
    standard: 'KSeF (FA(2))',
    invoiceNumber: 'PL-30071',
    amount: 'zł24,860.00',
    receivedAt: '8:12 AM',
    queuedAgo: '20m ago',
    assignee: 'Priya Nair',
    steps: {
      countryDetect: { detail: "Buyer and seller both PL-registered — Zaklad Produkcyjny Nowak Sp. z o.o. is the seller. Domestic B2B transaction. Poland's KSeF mandate applies.", confidence: 97 },
      mandateCheck: { detail: 'Poland requires invoices to be submitted through KSeF (Krajowy System e-Faktur) in FA(2) XML schema before they are considered issued. Format and platform confirmed.', confidence: 96 },
      taxValidate: {
        detail: 'Seller NIP 526-000-12-46 fails checksum validation — the 10th check digit does not match the computed value for this NIP. Cannot confirm this is a valid, registered Polish tax ID.',
        confidence: 22,
        issue: true,
      },
      signatureValidate: { detail: 'Digital signature / qualified certificate used to authenticate the KSeF session is valid and current — not the blocking issue here.', confidence: 95 },
      submit: { detail: 'Submission to KSeF held — cannot register an invoice against a tax ID that fails validation.', confidence: 30 },
    },
    route: 'correction_needed',
    reason: "Seller's NIP fails Poland's checksum validation — routed to a compliance specialist to confirm the correct tax ID with the vendor before resubmitting to KSeF.",
    actions: [
      { key: 'request', label: 'Request corrected NIP from vendor' },
      { key: 'hold', label: 'Hold until corrected' },
    ],
  },
  {
    vendor: 'Proveedora Industrial de Monterrey S.A. de C.V.',
    buyerEntity: 'Acme LatAm Operations S.A. de C.V.',
    country: 'Mexico',
    flag: '🇲🇽',
    standard: 'CFDI 4.0',
    invoiceNumber: 'MX-71190',
    amount: '$142,300.00 MXN',
    receivedAt: '8:20 AM',
    queuedAgo: '55m ago',
    assignee: 'Jordan Lee',
    steps: {
      countryDetect: { detail: "Seller Proveedora Industrial de Monterrey S.A. de C.V. and buyer's Mexican subsidiary are both MX-registered. Mexico's CFDI mandate applies.", confidence: 98 },
      mandateCheck: { detail: 'Mexico requires invoices to be stamped (timbrado) as CFDI 4.0 XML through a PAC (Proveedor Autorizado de Certificación) before they are valid for tax purposes. Format and clearance model confirmed.', confidence: 97 },
      taxValidate: { detail: "Seller RFC PIM950214XY3 and buyer RFC pass checksum validation. 16% IVA applied correctly; 'Uso CFDI' code G03 (Gastos en general) is valid for this transaction type.", confidence: 96 },
      signatureValidate: {
        detail: "Seller's CSD (Certificado de Sello Digital) used to stamp this invoice expired 6 days ago — the PAC cannot legally timbrar an invoice with an expired certificate.",
        confidence: 18,
        issue: true,
      },
      submit: { detail: 'Submission to the PAC withheld — cannot stamp (timbrar) this CFDI without a valid, current CSD certificate on file.', confidence: 25 },
    },
    route: 'correction_needed',
    reason: "Seller's digital certificate (CSD) used to sign this invoice has expired — Mexico's CFDI mandate requires a valid certificate at the moment of stamping. Routed to a specialist to request a re-issued invoice once the vendor renews its certificate.",
    actions: [
      { key: 'request', label: 'Request re-issued invoice' },
      { key: 'hold', label: 'Hold until certificate renewed' },
    ],
  },
  {
    vendor: 'Al-Rashid Trading Est.',
    buyerEntity: 'Acme Gulf Operations LLC',
    country: 'Saudi Arabia',
    flag: '🇸🇦',
    standard: 'ZATCA Fatoora (Phase 2)',
    invoiceNumber: 'SA-90042',
    amount: 'SAR 51,760.00',
    receivedAt: '8:28 AM',
    steps: {
      countryDetect: { detail: "Seller Al-Rashid Trading Est., Saudi Arabia (VAT prefix 3). Domestic B2B transaction. Saudi Arabia's ZATCA e-invoicing mandate (Phase 2) applies.", confidence: 97 },
      mandateCheck: { detail: "Phase 2 requires real-time clearance through ZATCA's Fatoora platform, with a cryptographic invoice hash chain and QR code embedded before the invoice is issued. Format and clearance model confirmed.", confidence: 96 },
      taxValidate: { detail: 'Seller VAT number 300012345600003 passes checksum validation. Standard 15% VAT applied correctly.', confidence: 97 },
      signatureValidate: {
        detail: "Invoice hash chain broken — the 'previous invoice hash' field does not match the hash of the last cleared invoice in this seller's chain, and the QR code's cryptographic stamp fails verification.",
        confidence: 9,
        issue: true,
      },
      submit: {
        detail: "Submitted to ZATCA's Fatoora clearance API — hard-rejected with error code XSD-HASH-MISMATCH. The invoice cannot be issued until the hash chain is repaired at the source system.",
        confidence: 5,
        issue: true,
      },
    },
    route: 'rejected',
    reason: "ZATCA rejected this invoice outright — a broken cryptographic hash chain means it was likely generated out of sequence or by a misconfigured system. This is a hard rejection, not a routine correction: held and flagged for the vendor's e-invoicing system to be fixed at the source before any invoice from this chain can clear.",
  },
  {
    vendor: 'Distribuidora Brasil Ltda.',
    buyerEntity: 'Acme LatAm Operations Ltda.',
    country: 'Brazil',
    flag: '🇧🇷',
    standard: 'NF-e',
    invoiceNumber: 'BR-60318',
    amount: 'R$33,940.00',
    receivedAt: '8:36 AM',
    steps: {
      countryDetect: { detail: "Seller Distribuidora Brasil Ltda., Brazil (CNPJ registered). Domestic B2B transaction. Brazil's NF-e mandate applies.", confidence: 98 },
      mandateCheck: { detail: 'Brazil requires real-time authorization (autorização) of the NF-e XML through SEFAZ (the state tax authority) before goods can legally ship. Format and clearance model confirmed.', confidence: 97 },
      taxValidate: { detail: 'Seller CNPJ 12.345.678/0001-90 passes checksum validation. ICMS, IPI, and PIS/COFINS all computed and applied at the correct state and federal rates for this goods category.', confidence: 96 },
      signatureValidate: { detail: 'XML signed with the seller\'s A1 digital certificate (ICP-Brasil), valid and current — not expired.', confidence: 98 },
      submit: { detail: 'Submitted to SEFAZ-SP. Authorized — protocolo de autorização returned within 2 seconds. Legally valid to accompany the shipment.', confidence: 99 },
    },
    route: 'compliant_submitted',
    reason: 'Fully compliant NF-e — valid tax computation across three tax types, valid certificate, authorized by SEFAZ in real time. No human review needed.',
  },
  {
    vendor: 'Bharat Components Pvt. Ltd.',
    buyerEntity: 'Acme India Operations Pvt. Ltd.',
    country: 'India',
    flag: '🇮🇳',
    standard: 'GST e-invoicing (IRP)',
    invoiceNumber: 'IN-48221',
    amount: '₹9,84,500.00',
    receivedAt: '8:43 AM',
    steps: {
      countryDetect: { detail: "Seller Bharat Components Pvt. Ltd., India (GSTIN registered). Domestic B2B transaction over the e-invoicing threshold. India's GST e-invoicing mandate applies.", confidence: 97 },
      mandateCheck: { detail: 'India requires invoices above the turnover threshold to be registered with an IRP (Invoice Registration Portal) to receive an IRN and QR code before the invoice is valid for input tax credit. Format and channel confirmed.', confidence: 96 },
      taxValidate: { detail: 'Seller GSTIN 27AAAPZ1234C1Z5 passes checksum validation. CGST + SGST split correctly applied for this intra-state transaction at 18%.', confidence: 97 },
      signatureValidate: { detail: "Not applicable — India's IRP model uses portal-issued IRN/QR authentication rather than a seller-held digital certificate.", confidence: 100 },
      submit: {
        detail: 'Submitted to the IRP. Registration accepted, but the IRN and signed QR code had not yet been returned as of this check — within the platform\'s normal acknowledgment window.',
        confidence: 82,
      },
    },
    route: 'pending_clearance',
    reason: 'Submitted successfully and within normal processing time — awaiting the IRP to return the IRN and QR code. No error, no action needed; this will clear automatically once the acknowledgment arrives.',
  },
  {
    vendor: 'Müller Werkzeugbau GmbH',
    buyerEntity: 'Bundesverwaltungsamt',
    country: 'Germany',
    flag: '🇩🇪',
    standard: 'XRechnung / Peppol BIS',
    invoiceNumber: 'DE-30456',
    amount: '€11,280.00',
    receivedAt: '8:51 AM',
    queuedAgo: '30m ago',
    assignee: 'Priya Nair',
    steps: {
      countryDetect: { detail: 'Buyer is a German federal government agency. Seller Müller Werkzeugbau GmbH is DE-registered. Business-to-government transaction — XRechnung/Peppol mandate applies.', confidence: 97 },
      mandateCheck: {
        detail: "Germany requires B2G invoices in XRechnung format (Peppol BIS Billing 3.0) submitted via a Peppol access point, referencing a valid Leitweg-ID (routing ID) for the receiving agency — this invoice's Peppol envelope is missing the Leitweg-ID field required to route it.",
        confidence: 34,
        issue: true,
      },
      taxValidate: { detail: 'Seller VAT number DE812398432 passes checksum validation. Standard 19% USt applied correctly to all line items.', confidence: 96 },
      signatureValidate: { detail: 'Peppol access point authentication certificate valid and current — not the blocking issue here.', confidence: 95 },
      submit: { detail: 'Submission to the Peppol access point withheld — cannot route an XRechnung invoice to a government buyer without a valid Leitweg-ID.', confidence: 28 },
    },
    route: 'correction_needed',
    reason: 'Missing the mandatory Leitweg-ID routing code required for German B2G invoices — routed to a specialist to obtain the correct code from the buyer\'s procurement contact before resubmission.',
    actions: [
      { key: 'request', label: 'Request Leitweg-ID from buyer' },
      { key: 'hold', label: 'Hold until code obtained' },
    ],
  },
]

const INVOICES = RAW_INVOICES.map((inv, i) => {
  const trail = STEP_ORDER.map((phase) => ({ phase, ...inv.steps[phase] }))
  return { id: i + 1, ...inv, trail }
})

const STEP_DELAY_MS = 600
const DECISION_DELAY_MS = 500
const SETTLE_DELAY_MS = 800

// --- Reasoning trail UI ---------------------------------------------------------

function ConfidenceChip({ value }) {
  const tone = value >= 90 ? TONE_CLASSES.emerald.chip : value >= 75 ? TONE_CLASSES.sky.chip : TONE_CLASSES.amber.chip
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-mono font-medium ring-1 ring-inset ${tone}`}>
      {value}% confidence
    </span>
  )
}

function TrailStep({ step, visible }) {
  const meta = STEP_META[step.phase]
  const Icon = step.issue ? AlertTriangle : meta.icon
  return (
    <div
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 transition-all duration-500 ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
      } ${step.issue ? 'border-amber-500/30 bg-amber-500/[0.06]' : 'border-slate-800 bg-slate-900/40'}`}
    >
      <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${step.issue ? 'bg-amber-500/10 text-amber-400' : 'bg-sky-500/10 text-sky-400'}`}>
        <Icon size={14} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{meta.label}</span>
          {typeof step.confidence === 'number' && <ConfidenceChip value={step.confidence} />}
        </div>
        <p className="mt-1 text-sm leading-relaxed text-slate-300">{step.detail}</p>
      </div>
    </div>
  )
}

function ThinkingStep() {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900/40 px-4 py-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-slate-400">
        <Loader2 size={14} className="animate-spin" />
      </div>
      <span className="text-sm text-slate-500">Agent is checking the next signal…</span>
    </div>
  )
}

function DecisionBanner({ invoice, visible }) {
  if (!visible) return null
  const meta = OUTCOME_META[invoice.route]
  const tone = TONE_CLASSES[meta.tone]
  const OutcomeIcon = meta.icon
  return (
    <div className={`flex items-start gap-3 rounded-lg border px-4 py-3.5 transition-all duration-500 ${tone.border} ${tone.bg}`}>
      <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-950/20 ${tone.text}`}>
        <OutcomeIcon size={15} />
      </div>
      <div>
        <div className={`text-sm font-semibold ${tone.text}`}>{meta.label}</div>
        <div className="mt-0.5 text-xs text-slate-400">{invoice.reason}</div>
      </div>
    </div>
  )
}

function InvoicePanel({ invoice, revealCount, decisionShown, thinking }) {
  if (!invoice) {
    return (
      <div className="flex h-full min-h-[420px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-800 text-center text-slate-500">
        <ListChecks size={28} className="text-slate-700" />
        <p className="max-w-xs text-sm">Select an invoice from the queue, or click “Process next invoice” to watch the agent validate it.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
            <span>{invoice.flag}</span>
            {invoice.country} — {invoice.standard}
          </div>
          <div className="mt-1 text-base font-semibold text-slate-100">{invoice.invoiceNumber} — {invoice.vendor}</div>
          <div className="mt-0.5 text-xs text-slate-500">Buyer: {invoice.buyerEntity}</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">{invoice.receivedAt}</div>
          <div className="mt-1 font-mono text-sm text-slate-300">{invoice.amount}</div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {invoice.trail.map((step, i) => (
          <TrailStep key={step.phase} step={step} visible={i < revealCount} />
        ))}
        {thinking && <ThinkingStep />}
      </div>

      <DecisionBanner invoice={invoice} visible={decisionShown} />
    </div>
  )
}

// --- Shared compliance engine (queue + live trail) --------------------------------

function QueueRow({ invoice, onSelect, selected, isActive }) {
  return (
    <button
      onClick={() => onSelect(invoice.id)}
      className={`flex w-full items-start justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
        selected ? 'border-sky-500/50 bg-sky-500/[0.06]' : 'border-slate-800 bg-slate-900/40 hover:border-slate-700'
      }`}
    >
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-slate-200">
          {invoice.flag} {invoice.invoiceNumber} — {invoice.vendor}
        </div>
        <div className="truncate text-xs text-slate-500">{invoice.country} · {invoice.standard}</div>
      </div>
      {isActive && <Loader2 size={13} className="mt-0.5 shrink-0 animate-spin text-sky-400" />}
    </button>
  )
}

function HistoryRow({ invoice, onSelect, selected }) {
  const meta = OUTCOME_META[invoice.route]
  const tone = TONE_CLASSES[meta.tone]
  return (
    <button
      onClick={() => onSelect(invoice.id)}
      className={`flex w-full items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-2.5 text-left text-sm transition-colors last:border-b-0 ${
        selected ? 'bg-sky-500/[0.06]' : 'hover:bg-slate-800/40'
      }`}
    >
      <div className="min-w-0">
        <span className="font-medium text-slate-200">{invoice.flag} {invoice.invoiceNumber}</span>
        <span className="ml-2 text-xs text-slate-500">{invoice.vendor}</span>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${tone.chip}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
          {meta.label}
        </span>
        <Eye size={13} className="text-slate-600" />
      </div>
    </button>
  )
}

function useComplianceEngine() {
  const [queue, setQueue] = useState(() => INVOICES.map((e) => e.id))
  const [history, setHistory] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [revealCount, setRevealCount] = useState(0)
  const [decisionShown, setDecisionShown] = useState(false)
  const [autoRun, setAutoRun] = useState(false)
  const timers = useRef([])

  const byId = useMemo(() => Object.fromEntries(INVOICES.map((e) => [e.id, e])), [])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const processNext = useCallback(() => {
    setQueue((q) => {
      if (activeId !== null || q.length === 0) return q
      const [id, ...rest] = q
      const invoice = byId[id]

      setActiveId(id)
      setSelectedId(id)
      setRevealCount(0)
      setDecisionShown(false)

      invoice.trail.forEach((_, i) => {
        const t = setTimeout(() => setRevealCount((c) => Math.max(c, i + 1)), STEP_DELAY_MS * (i + 1))
        timers.current.push(t)
      })
      const decisionAt = STEP_DELAY_MS * invoice.trail.length + DECISION_DELAY_MS
      timers.current.push(setTimeout(() => setDecisionShown(true), decisionAt))
      timers.current.push(
        setTimeout(() => {
          setHistory((h) => [id, ...h])
          setActiveId(null)
        }, decisionAt + SETTLE_DELAY_MS),
      )

      return rest
    })
  }, [activeId, byId])

  useEffect(() => {
    if (autoRun && activeId === null && queue.length > 0) {
      const t = setTimeout(() => processNext(), 250)
      timers.current.push(t)
    }
    if (autoRun && queue.length === 0 && activeId === null) setAutoRun(false)
  }, [autoRun, activeId, queue.length, processNext])

  return { queue, history, activeId, selectedId, setSelectedId, revealCount, decisionShown, autoRun, setAutoRun, processNext, byId }
}

// --- Compliance Specialist / Auditor persona ---------------------------------------

function ActionButton({ label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="rounded-md border border-slate-700 bg-slate-800/60 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-sky-500/50 hover:text-sky-300"
    >
      {label}
    </button>
  )
}

function MyQueueItem({ invoice, resolution, onResolve }) {
  const meta = OUTCOME_META[invoice.route]
  const tone = TONE_CLASSES[meta.tone]
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-medium text-slate-200">{invoice.flag} {invoice.invoiceNumber} — {invoice.vendor}</div>
          <div className="text-xs text-slate-500">{invoice.country} · {invoice.standard}</div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
          <Clock size={10} />
          {invoice.queuedAgo}
        </span>
      </div>
      <p className={`mt-2 rounded-md border px-3 py-2 text-xs leading-relaxed ${tone.border} ${tone.bg} ${tone.text}`}>{invoice.reason}</p>
      {resolution ? (
        <div className="mt-3 flex items-center gap-2 text-xs text-emerald-400">
          <CheckCircle2 size={13} />
          Resolved — {resolution.actionLabel}
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {invoice.actions.map((a) => (
            <ActionButton key={a.key} label={a.label} onClick={() => onResolve(invoice.id, a.label)} />
          ))}
        </div>
      )}
    </div>
  )
}

const SPECIALISTS = ['Jordan Lee', 'Priya Nair']

function SpecialistView({ engine, resolutions, onResolve }) {
  const { queue, history, activeId, selectedId, setSelectedId, revealCount, decisionShown, autoRun, setAutoRun, processNext, byId } = engine
  const [me, setMe] = useState(SPECIALISTS[0])

  const displayed = selectedId ? byId[selectedId] : null
  const displayedIsActive = selectedId !== null && selectedId === activeId
  const displayRevealCount = displayedIsActive ? revealCount : displayed ? displayed.trail.length : 0
  const displayDecisionShown = displayedIsActive ? decisionShown : Boolean(displayed)
  const thinking = displayedIsActive && revealCount < (displayed?.trail.length ?? 0)

  const myQueue = history
    .map((id) => byId[id])
    .filter((e) => e.route === 'correction_needed' && e.assignee === me && !resolutions[e.id])
  const myResolvedToday = history
    .map((id) => byId[id])
    .filter((e) => e.route === 'correction_needed' && e.assignee === me && resolutions[e.id])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-2 rounded-xl border border-sky-500/20 bg-sky-500/[0.04] px-4 py-3 text-xs text-sky-200/80">
        <Sparkles size={14} className="mt-0.5 shrink-0 text-sky-400" />
        <p>
          This is the tactical, day-to-day screen: watch the agent validate each inbound e-invoice — country/mandate
          detection, tax ID and rate validation, signature/certificate check, government platform submission — then work
          only the items it couldn&apos;t clear on its own.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <ListChecks size={15} className="text-sky-400" />
                Invoice queue
              </div>
              <span className="font-mono text-xs text-slate-500">{queue.length}</span>
            </div>
            <div className="flex flex-col gap-2">
              {queue.length === 0 && <p className="text-xs text-slate-500">Queue is empty — every invoice has been validated.</p>}
              {queue.map((id) => (
                <QueueRow key={id} invoice={byId[id]} onSelect={setSelectedId} selected={selectedId === id} isActive={activeId === id} />
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-2">
              <button
                onClick={processNext}
                disabled={activeId !== null || queue.length === 0}
                className="flex items-center justify-center gap-1.5 rounded-md bg-sky-500 px-3 py-2 text-sm font-medium text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
              >
                <Play size={14} />
                Process next invoice
              </button>
              <button
                onClick={() => setAutoRun(true)}
                disabled={autoRun || queue.length === 0}
                className="flex items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/60 px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <SkipForward size={14} />
                {autoRun ? 'Running…' : 'Run all remaining'}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60">
            <div className="border-b border-slate-800 px-4 py-3 text-sm font-medium text-slate-200">Validated — trail retained</div>
            {history.length === 0 ? (
              <p className="px-4 py-4 text-xs text-slate-500">Validated invoices will appear here — click any row to re-open its full reasoning trail.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto">
                {history.map((id) => (
                  <HistoryRow key={id} invoice={byId[id]} onSelect={setSelectedId} selected={selectedId === id} />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <InvoicePanel invoice={displayed} revealCount={displayRevealCount} decisionShown={displayDecisionShown} thinking={thinking} />

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <UserCheck size={15} className="text-sky-400" />
                My queue
              </div>
              <div className="flex gap-1 rounded-full border border-slate-800 bg-slate-900/60 p-1">
                {SPECIALISTS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setMe(s)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      me === s ? 'bg-slate-700 text-slate-100' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {myQueue.length === 0 ? (
              <p className="text-xs text-slate-500">
                Nothing waiting for {me} right now. Process the queue on the left — anything the agent can&apos;t confidently
                clear on its own lands here, assigned by vendor/country ownership.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {myQueue.map((e) => (
                  <MyQueueItem key={e.id} invoice={e} resolution={resolutions[e.id]} onResolve={onResolve} />
                ))}
              </div>
            )}

            {myResolvedToday.length > 0 && (
              <div className="mt-5 border-t border-slate-800 pt-4">
                <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Resolved by {me} today</div>
                <div className="flex flex-col gap-1.5">
                  {myResolvedToday.map((e) => (
                    <div key={e.id} className="flex items-center gap-2 text-xs text-slate-400">
                      <CheckCircle2 size={12} className="text-emerald-400" />
                      <span className="text-slate-300">{e.flag} {e.invoiceNumber}</span>
                      <span className="text-slate-600">— {resolutions[e.id].actionLabel}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// --- AP Director / Manager persona ------------------------------------------------

function StatCard({ label, value, sub, tone = 'text-slate-100', icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
        {Icon && <Icon size={12} />}
        {label}
      </div>
      <div className={`mt-1.5 font-mono text-2xl font-semibold ${tone}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  )
}

function OutcomeBreakdownBar({ counts, total }) {
  if (total === 0) return <p className="text-xs text-slate-500">No invoices processed yet.</p>
  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800">
        {Object.entries(counts).map(([route, count]) => {
          if (!count) return null
          const tone = TONE_CLASSES[OUTCOME_META[route].tone]
          return <div key={route} className={tone.dot} style={{ width: `${(count / total) * 100}%` }} />
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {Object.entries(counts).map(([route, count]) => {
          const meta = OUTCOME_META[route]
          const tone = TONE_CLASSES[meta.tone]
          return (
            <div key={route} className="flex items-center gap-1.5 text-xs text-slate-400">
              <span className={`h-2 w-2 rounded-full ${tone.dot}`} />
              {meta.label}
              <span className="font-mono text-slate-300">{count}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function DirectorView({ engine, resolutions }) {
  const { queue, history, byId } = engine
  const processed = history.map((id) => byId[id])

  const counts = useMemo(() => {
    const c = { compliant_submitted: 0, correction_needed: 0, pending_clearance: 0, rejected: 0 }
    processed.forEach((e) => (c[e.route] += 1))
    return c
  }, [processed])

  const straightThroughRate = processed.length ? Math.round((counts.compliant_submitted / processed.length) * 100) : 0
  const pendingSpecialistItems = processed.filter((e) => e.route === 'correction_needed' && !resolutions[e.id])
  const rejectedItems = processed.filter((e) => e.route === 'rejected')
  const countriesCovered = useMemo(() => new Set(processed.map((e) => e.country)).size, [processed])

  const workload = useMemo(() => {
    return SPECIALISTS.map((name) => {
      const pending = pendingSpecialistItems.filter((e) => e.assignee === name)
      const resolvedCount = processed.filter((e) => e.route === 'correction_needed' && e.assignee === name && resolutions[e.id]).length
      return { name, pendingCount: pending.length, oldest: pending[0]?.queuedAgo ?? '—', resolvedCount }
    })
  }, [pendingSpecialistItems, processed, resolutions])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-2 rounded-xl border border-sky-500/20 bg-sky-500/[0.04] px-4 py-3 text-xs text-sky-200/80">
        <Gauge size={14} className="mt-0.5 shrink-0 text-sky-400" />
        <p>
          This is the oversight screen — no hands-on validation here. It shows what the agent decided across jurisdictions,
          where compliance risk is concentrated, and where the team&apos;s attention (or a tax-authority escalation) is
          actually needed right now.
        </p>
      </div>

      {history.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 px-5 py-8 text-center text-sm text-slate-500">
          Nothing processed yet. Switch to the <span className="text-slate-300">AP Specialist / Auditor</span> view and run
          the queue to populate this dashboard.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <StatCard icon={FileText} label="Processed today" value={processed.length} sub={`${queue.length} left in queue`} />
            <StatCard icon={ShieldCheck} label="Straight-through rate" value={`${straightThroughRate}%`} tone="text-emerald-400" sub="cleared with zero touch" />
            <StatCard icon={Users} label="Compliance queue" value={pendingSpecialistItems.length} tone="text-amber-400" sub="awaiting a human action" />
            <StatCard icon={Ban} label="Rejected" value={rejectedItems.length} tone="text-rose-400" sub="by a tax authority" />
            <StatCard icon={Globe} label="Countries covered" value={countriesCovered} tone="text-sky-400" sub="out of 40+ supported" />
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-200">
              <Gauge size={15} className="text-sky-400" />
              Outcome breakdown
            </div>
            <OutcomeBreakdownBar counts={counts} total={processed.length} />
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-200">
              <Users size={15} className="text-sky-400" />
              Team workload
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-2 pr-3 font-medium">Specialist</th>
                    <th className="px-3 pb-2 text-right font-medium">Pending</th>
                    <th className="px-3 pb-2 text-right font-medium">Oldest item</th>
                    <th className="px-3 pb-2 text-right font-medium">Resolved today</th>
                  </tr>
                </thead>
                <tbody>
                  {workload.map((w) => (
                    <tr key={w.name} className="border-t border-slate-800/80">
                      <td className="py-2.5 pr-3 font-medium text-slate-200">{w.name}</td>
                      <td className={`px-3 py-2.5 text-right font-mono ${w.pendingCount > 0 ? 'text-amber-400' : 'text-slate-500'}`}>{w.pendingCount}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-400">{w.oldest}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-emerald-400">{w.resolvedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {rejectedItems.length > 0 && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.05] p-5">
              <div className="mb-3 flex items-center gap-2 text-sm font-medium text-rose-300">
                <ShieldAlert size={15} />
                Tax authority rejections — needs escalation
              </div>
              <div className="flex flex-col gap-3">
                {rejectedItems.map((e) => (
                  <div key={e.id} className="rounded-lg border border-rose-500/20 bg-slate-950/30 p-3">
                    <div className="text-sm font-medium text-slate-200">{e.flag} {e.invoiceNumber} — {e.vendor}</div>
                    <div className="text-xs text-slate-500">{e.country} · {e.standard}</div>
                    <p className="mt-1.5 text-xs leading-relaxed text-rose-200/80">{e.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-800 bg-slate-900/60">
            <div className="border-b border-slate-800 px-5 py-3 text-sm font-medium text-slate-200">Recent activity</div>
            <div className="max-h-72 overflow-y-auto">
              {processed.map((e) => {
                const meta = OUTCOME_META[e.route]
                const tone = TONE_CLASSES[meta.tone]
                return (
                  <div key={e.id} className="flex items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-2.5 text-sm last:border-b-0">
                    <div className="min-w-0">
                      <span className="font-medium text-slate-200">{e.flag} {e.invoiceNumber}</span>
                      <span className="ml-2 text-xs text-slate-500">{e.vendor}</span>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${tone.chip}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                      {meta.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// --- Persona-driven engine view ---------------------------------------------------

const PERSONAS = [
  { key: 'specialist', label: 'AP Specialist / Auditor' },
  { key: 'director', label: 'AP Director / Manager' },
]

function ComplianceCenterView() {
  const engine = useComplianceEngine()
  const [persona, setPersona] = useState('specialist')
  const [resolutions, setResolutions] = useState({})

  const onResolve = useCallback((invoiceId, actionLabel) => {
    setResolutions((r) => ({ ...r, [invoiceId]: { actionLabel, at: 'just now' } }))
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900/60 p-1 w-fit">
        {PERSONAS.map((p) => (
          <button
            key={p.key}
            onClick={() => setPersona(p.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              persona === p.key ? 'bg-slate-700 text-slate-100' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {persona === 'specialist' ? (
        <SpecialistView engine={engine} resolutions={resolutions} onResolve={onResolve} />
      ) : (
        <DirectorView engine={engine} resolutions={resolutions} />
      )}

      <div className="flex items-start gap-2 text-xs text-slate-500">
        <Info size={14} className="mt-0.5 shrink-0" />
        <p>
          Sample data only — vendors, tax IDs, amounts, and government platform responses are scripted for this demo, not
          pulled from a live ERP or any real clearance API. The validation logic (what clears automatically vs. needs a
          human vs. gets hard-rejected, and why) mirrors how an explainable compliance agent would evaluate each signal.
        </p>
      </div>
    </div>
  )
}

// --- Vision & requirements view -------------------------------------------------

const ARCH_STEPS = [
  {
    title: 'ERP / AP system connection',
    detail: 'Live connection to the ERP or AP platform that generates outbound invoices and receives inbound ones. Assumed input in this prototype — it starts from an already-generated, scripted queue.',
    icon: FileText,
    status: 'adjacent',
  },
  {
    title: 'Country & mandate detection',
    detail: 'Identifies buyer/seller jurisdiction from entity registration and determines which e-invoicing mandate applies. Simulated in this prototype.',
    icon: Globe,
    status: 'built',
  },
  {
    title: 'Mandate & format check',
    detail: 'Confirms the required schema (FatturaPA, CFDI, KSeF, XRechnung, etc.), clearance model (real-time, post-audit, or B2G-only), and submission channel. Simulated in this prototype.',
    icon: Landmark,
    status: 'built',
  },
  {
    title: 'Tax ID & rate validation',
    detail: 'VAT/tax ID checksum validation and tax rate correctness against goods/service category and jurisdiction. Simulated in this prototype.',
    icon: Receipt,
    status: 'built',
  },
  {
    title: 'Signature / certificate check',
    detail: 'Digital signature, certificate, or cryptographic stamp validation appropriate to that country\'s scheme. Simulated in this prototype.',
    icon: FileSignature,
    status: 'built',
  },
  {
    title: 'Government platform submission & explainable outcome',
    detail: 'Cleared & submitted, awaiting acknowledgment, sent to a specialist, or rejected outright — with the exact reason retained. The core mechanic built in this prototype.',
    icon: Send,
    status: 'built',
  },
  {
    title: 'Compliance specialist action & resolution',
    detail: 'The actions a specialist takes on a routed item — request a corrected tax ID, request a re-issued invoice, escalate a hard rejection. Simulated (lightweight) in this prototype.',
    icon: UserCheck,
    status: 'built',
  },
  {
    title: 'Manager oversight dashboard',
    detail: 'Straight-through rate, outcome breakdown, team workload, and country coverage. Built in this prototype.',
    icon: Gauge,
    status: 'built',
  },
  {
    title: 'Archival & audit-trail retention',
    detail: 'Cleared invoices must be retained in jurisdiction-specific formats for 5–10 years depending on the country. Not built — the reasoning trail is retained in-session only.',
    icon: Archive,
    status: 'planned',
  },
  {
    title: 'Mandate & certificate change monitoring',
    detail: "Countries update their e-invoicing schemas and clearance rules on their own schedule, and vendor certificates expire. Today this agent only catches problems at submission time, not in advance. Not built.",
    icon: RefreshCw,
    status: 'planned',
  },
  {
    title: 'Feedback loop',
    detail: "Specialist resolutions (corrected tax IDs, renewed certificates, resolved rejections) don't yet retrain the validation rules or pre-empt the same issue on the next invoice from that vendor. Not built.",
    icon: Layers,
    status: 'planned',
  },
]

const NON_GOALS = [
  'Not connecting to real government clearance platforms (SDI, KSeF, ZATCA, IRP, Chorus Pro, SEFAZ, Peppol access points) — scripted responses only.',
  'Not generating or validating real XML/schema files against official XSDs — validation logic is scripted narration, not a live schema-conformance check.',
  'Not managing digital certificates or CSDs directly (renewal, provisioning) — this agent only detects an expired or invalid one at submission time.',
  'Not covering all 40+ supported countries — 8 representative jurisdictions across Europe, the Americas, the Middle East, and Asia in this prototype.',
  'No multi-currency FX conversion or consolidated global tax reporting — single-invoice validation only.',
]

const OPEN_QUESTIONS = [
  { q: 'Mandate change monitoring', detail: 'How do we get notified when a country updates its e-invoicing schema or clearance rules before it breaks a live submission?' },
  { q: 'Certificate renewal ownership', detail: "Whose responsibility is it to renew a vendor's or our own signing certificate before it expires?" },
  { q: 'Rejection escalation', detail: 'Who owns fixing a hard rejection from a tax authority — AP, IT, or the vendor whose system generated the invoice?' },
  { q: 'Coverage prioritization', detail: "Which of the 40+ countries should be onboarded first beyond this prototype's 8?" },
  { q: 'Archival requirements', detail: 'How long, and in what format, must cleared invoices be retained per jurisdiction — this varies from 5 to 10 years?' },
]

const PHASES = [
  {
    label: 'Phase 1 · Built',
    scope: 'Scripted-queue compliance engine with explainable validation — country/mandate detection, tax ID and rate validation, signature/certificate check, and a submission outcome — viewable from both the AP Specialist/Auditor and AP Director/Manager perspective. This is the tab today.',
  },
  {
    label: 'Phase 2',
    scope: 'Live connections to a subset of real clearance platforms (starting with the EU Peppol network) replacing the scripted queue, plus real XSD schema validation.',
  },
  {
    label: 'Phase 3',
    scope: 'Mandate and certificate change monitoring, jurisdiction-specific archival/retention, and a real hand-off into the Autonomous AP pipeline for cleared invoices.',
  },
  {
    label: 'Phase 4',
    scope: 'Expand jurisdiction coverage toward the full 40+ country target; feedback loop where specialist resolutions retrain validation rules over time.',
  },
]

function SectionCard({ icon: Icon, title, sub, children }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-1 flex items-center gap-2">
        <Icon size={15} className="text-sky-400" />
        <h3 className="text-sm font-medium text-slate-200">{title}</h3>
      </div>
      {sub && <p className="mb-4 text-xs text-slate-500">{sub}</p>}
      {children}
    </div>
  )
}

function StepStatusBadge({ status }) {
  if (status === 'built') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-400 ring-1 ring-inset ring-emerald-500/30">
        built
      </span>
    )
  }
  if (status === 'adjacent') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-sky-400 ring-1 ring-inset ring-sky-500/30">
        assumed input
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-700/60 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-400 ring-1 ring-inset ring-slate-600/50">
      not yet built
    </span>
  )
}

function VisionView() {
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-5 py-4 text-xs text-slate-400">
        This reframes the project as a pre-launch requirements review. The <span className="text-slate-200">E-Invoicing Compliance Center</span>{' '}
        tab is Phase 1 — one shared validation engine, explained, viewable from two different seats. Everything below is the
        surface that hasn&apos;t been built: real clearance platform connections, ongoing mandate monitoring, and archival
        that meets each jurisdiction's retention rules.
      </div>

      <SectionCard icon={AlertTriangle} title="The problem this solves" sub="Why global e-invoicing compliance is a legal-risk problem, not just a formatting one.">
        <p className="text-sm leading-relaxed text-slate-300">
          Over 40 countries now require some form of digital invoicing compliance — a specific tax ID format, a specific
          signature or certificate scheme, a specific clearance model (real-time, post-audit, or business-to-government
          only), and a specific submission channel. Get any one of those wrong and the invoice isn't just late — it's
          legally invalid, ineligible for input tax credit, or rejected outright by the tax authority, often only
          discovered at audit time. This is the compliance layer that has to run before an invoice can be considered
          issued or received, country by country, mandate by mandate.
        </p>
      </SectionCard>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="mb-2 flex items-center gap-2">
            <Target size={15} className="text-sky-400" />
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Target</span>
          </div>
          <div className="font-mono text-xl font-semibold text-sky-300">100% first-pass clearance</div>
          <div className="mt-1 text-xs text-slate-400">Every invoice validated against the correct country's mandate before submission, not after a rejection.</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="mb-2 flex items-center gap-2">
            <Target size={15} className="text-sky-400" />
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Target</span>
          </div>
          <div className="font-mono text-xl font-semibold text-sky-300">Zero stale-mandate submissions</div>
          <div className="mt-1 text-xs text-slate-400">
            No invoice is ever submitted against an out-of-date schema or an expired signing certificate — both checked
            explicitly, every time, with the evidence shown.
          </div>
        </div>
      </div>

      <SectionCard icon={Layers} title="System architecture" sub="What this actually requires, end to end.">
        <div className="flex flex-col">
          {ARCH_STEPS.map((s, i) => {
            const StepIcon = s.icon
            return (
              <div key={s.title}>
                <div className="flex items-start gap-3 py-2">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                      s.status === 'built'
                        ? 'border-emerald-500/50 text-emerald-400'
                        : s.status === 'adjacent'
                        ? 'border-sky-500/50 text-sky-400'
                        : 'border-slate-600 text-slate-400'
                    }`}
                  >
                    <StepIcon size={15} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-slate-200">{s.title}</span>
                      <StepStatusBadge status={s.status} />
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">{s.detail}</div>
                  </div>
                </div>
                {i < ARCH_STEPS.length - 1 && (
                  <div className="ml-4 flex h-4 items-center">
                    <ArrowDown size={12} className="text-slate-700" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard icon={Ban} title="Non-goals (this prototype)" sub="What we're explicitly not building here.">
          <ul className="flex flex-col gap-2.5">
            {NON_GOALS.map((n) => (
              <li key={n} className="flex items-start gap-2 text-xs text-slate-400">
                <XCircle size={13} className="mt-0.5 shrink-0 text-rose-400" />
                {n}
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard icon={HelpCircle} title="Open questions" sub="Decisions this room needs to make.">
          <ul className="flex flex-col gap-3">
            {OPEN_QUESTIONS.map((o) => (
              <li key={o.q} className="text-xs">
                <span className="font-medium text-slate-200">{o.q}. </span>
                <span className="text-slate-400">{o.detail}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <SectionCard icon={RefreshCw} title="Phasing" sub="What ships first, and why.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PHASES.map((p) => (
            <div key={p.label} className="rounded-lg border border-slate-800 p-4">
              <div className="mb-2 font-mono text-xs text-sky-400">{p.label}</div>
              <div className="text-xs text-slate-400">{p.scope}</div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  )
}

// --- App shell ------------------------------------------------------------------

const TABS = [
  { key: 'compliance', label: 'E-Invoicing Compliance Center' },
  { key: 'vision', label: 'Vision & requirements' },
]

export default function App() {
  const [view, setView] = useState('compliance')

  return (
    <div className="min-h-screen bg-[#0b1220] text-slate-100">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-sky-400">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              E-Invoicing Compliance Center — Prototype
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
              {view === 'compliance' ? 'Global e-invoicing compliance agent' : 'Vision & requirements'}
            </h1>
            <p className="max-w-2xl text-sm text-slate-400">
              {view === 'compliance'
                ? 'Every invoice gets the same explainable validation — country & mandate detection, tax ID/rate check, signature check, government platform submission — then clears automatically, waits on an acknowledgment, routes to a specialist, or gets rejected outright. Switch personas below to see how that same work looks from two different seats.'
                : "The E-Invoicing Compliance Center tab is Phase 1 only. This is the requirements review for what a production compliance layer needs: real clearance platform connections, ongoing mandate monitoring, and jurisdiction-specific archival."}
            </p>
          </div>

          <div className="flex gap-1 rounded-full border border-slate-800 bg-slate-900/60 p-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setView(t.key)}
                className={`rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                  view === t.key ? 'bg-slate-700 text-slate-100' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {view === 'compliance' ? <ComplianceCenterView /> : <VisionView />}
      </div>
    </div>
  )
}
