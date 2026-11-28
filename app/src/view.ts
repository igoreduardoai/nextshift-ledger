import {
  Camera,
  ChevronDown,
  CircleCheck,
  ClipboardCheck,
  Clock,
  Cloud,
  Code,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Info,
  Inbox,
  PlaneTakeoff,
  RefreshCw,
  ShieldCheck,
  Type,
  Wifi,
  createElement,
  type IconNode,
} from "lucide";
import type { HealthReport } from "./firebase-ai-adapter";
import type { ColumnView } from "./run-columns";
import type { QueuedHandover } from "./queue";
import { pendingCount } from "./queue";
import { TYPED_LINE, GAUGE_URL } from "./fixture";

type Child = Node | string;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

function icon(node: IconNode, cls = "size-4"): SVGElement {
  const svg = createElement(node);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("stroke-width", "1.75");
  svg.setAttribute("class", `${cls} shrink-0`);
  return svg;
}

const BTN_BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50 cursor-pointer";
const BTN_PRIMARY = `${BTN_BASE} h-12 px-5 bg-primary text-white text-base font-semibold shadow-[0_1px_2px_rgba(16,24,40,0.10),0_2px_6px_rgba(15,107,107,0.30)] hover:bg-primary-hover hover:shadow-[0_2px_4px_rgba(16,24,40,0.12),0_4px_12px_rgba(15,107,107,0.35)] active:translate-y-px aria-busy:cursor-progress aria-busy:opacity-100 aria-busy:bg-primary-hover`;
const BTN_OUTLINE = `${BTN_BASE} h-10 px-4 border border-control bg-surface text-ink hover:bg-subtle`;
const CARD = "min-w-0 rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(16,24,40,0.06)]";

type Tone = "ok" | "wait" | "cloud" | "idle" | "mock";
const TONE: Record<Tone, string> = {
  ok: "bg-ok-bg text-ok",
  wait: "bg-wait-bg text-wait",
  cloud: "bg-cloud-bg text-cloud",
  idle: "bg-idle-bg text-idle",
  mock: "bg-mock-bg text-mock",
};
const TONE_ICON: Record<Tone, IconNode> = {
  ok: CircleCheck,
  wait: Clock,
  cloud: Cloud,
  idle: Clock,
  mock: FlaskConical,
};

function chip(tone: Tone, label: string): HTMLElement {
  return el(
    "span",
    { class: `inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[tone]}` },
    icon(TONE_ICON[tone], "size-3.5"),
    label,
  );
}

function disclosure(label: string, testid: string, ...body: Child[]): HTMLDetailsElement {
  return el(
    "details",
    { class: "group mt-3", "data-testid": testid },
    el(
      "summary",
      {
        class:
          "inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
      },
      icon(Code, "size-4"),
      label,
      icon(ChevronDown, "size-4 transition-transform group-open:rotate-180"),
    ),
    el("div", { class: "mt-3 space-y-2" }, ...body),
  );
}

const PRE =
  "max-h-72 overflow-auto rounded-lg bg-code px-3 py-2.5 font-mono text-[12.5px] leading-relaxed text-code-ink whitespace-pre-wrap [overflow-wrap:anywhere]";

export interface ColumnRefs {
  photoBadge: HTMLElement;
  textBadge: HTMLElement;
  proof: HTMLElement;
  route: HTMLElement;
  ledger: HTMLElement;
  excerpt: HTMLElement;
  photoChip: HTMLElement;
  textChip: HTMLElement;
  note: HTMLElement;
}

export interface AppRefs {
  banner: HTMLElement;
  alert: HTMLElement;
  run: HTMLButtonElement;
  download: HTMLButtonElement;
  queue: HTMLButtonElement;
  sync: HTMLButtonElement;
  csv: HTMLElement;
  health: HTMLElement;
  queueCount: HTMLElement;
  queueList: HTMLElement;
  airplane: ColumnRefs;
  online: ColumnRefs;
  summary: HTMLElement;
}

function statusRow(iconNode: IconNode, label: string, chipSlot: HTMLElement, badge: HTMLElement): HTMLElement {
  return el(
    "div",
    { class: "flex items-start gap-3 py-2.5" },
    el("span", { class: "mt-0.5 grid size-8 place-items-center rounded-lg bg-subtle text-muted" }, icon(iconNode, "size-4")),
    el(
      "div",
      { class: "min-w-0 flex-1" },
      el("div", { class: "flex flex-wrap items-center justify-between gap-2" }, el("span", { class: "text-sm font-medium" }, label), chipSlot),
      badge,
    ),
  );
}

function column(kind: "airplane" | "online", title: string): { section: HTMLElement; refs: ColumnRefs } {
  const badgeCls = "badge mt-1 font-mono text-xs text-muted break-words";
  const photoBadge = el("p", { class: `${badgeCls} photo`, "data-testid": `badge-${kind}-photo` }, "Photo path: not run");
  const textBadge = el("p", { class: badgeCls, "data-testid": `badge-${kind}-text` }, "Text path: not run");
  const photoChip = el("span", {}, chip("idle", "Not run"));
  const textChip = el("span", {}, chip("idle", "Not run"));
  const proof = el("p", { class: "proof text-sm text-ok", "data-testid": `proof-${kind}` }, "");
  const route = el(
    "p",
    { class: "proof mt-2 text-xs text-muted", "data-testid": `route-${kind}` },
    "Photo route: not run. Text route: not run.",
  );
  const excerpt = el("pre", { class: `${PRE} excerpt`, "data-testid": `excerpt-${kind}` }, "");
  const ledger = el("pre", { class: PRE, "data-testid": `ledger-${kind}` }, "");
  const note = el("p", { class: "text-base leading-relaxed text-muted", "data-testid": `note-${kind}` }, "Not run yet.");
  const offline = kind === "airplane";
  const section = el(
    "section",
    { class: `column ${CARD} flex flex-col p-5 sm:p-6`, "data-testid": `column-${kind}`, "aria-labelledby": `h-${kind}` },
    el(
      "div",
      { class: "flex items-center justify-between gap-3" },
      el(
        "h3",
        { id: `h-${kind}`, class: "flex items-center gap-2 text-lg font-semibold" },
        icon(offline ? PlaneTakeoff : Wifi, "size-5 text-primary"),
        title,
      ),
      el(
        "span",
        { class: "rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-muted" },
        offline ? "No network" : "Network on",
      ),
    ),
    el(
      "div",
      { class: "mt-4 flex items-center gap-4 rounded-xl bg-subtle p-3" },
      el("img", {
        class: "gauge h-20 w-28 rounded-lg object-cover ring-1 ring-line",
        alt: "Synthetic drawing of a gauge marked AHU-3 at 52 F. Not a photograph of a mechanical room.",
        src: GAUGE_URL,
        width: "112",
        height: "80",
        "data-testid": `gauge-${kind}`,
      }),
      el(
        "div",
        { class: "min-w-0" },
        el("p", { class: "text-xs font-medium text-muted" }, "Same photo and typed line"),
        el("p", { class: "typed mt-1 text-base font-semibold", "data-testid": `typed-line-${kind}` }, TYPED_LINE),
      ),
    ),
    el(
      "div",
      { class: "mt-5" },
      el("h4", { class: "text-sm font-semibold" }, "Handover note"),
      el("div", { class: "mt-1.5" }, note),
    ),
    el(
      "div",
      { class: "mt-4 divide-y divide-line border-y border-line" },
      statusRow(Camera, "Photo", photoChip, photoBadge),
      statusRow(Type, "Text", textChip, textBadge),
    ),
    el(
      "div",
      { class: "mt-4 flex items-start gap-2 rounded-xl bg-ok-bg p-3", hidden: "" },
      icon(ShieldCheck, "mt-0.5 size-4 text-ok"),
      proof,
    ),
    route,
    disclosure("Show source", `source-${kind}`, el("p", { class: "text-xs font-medium text-muted" }, "What the cloud request contained"), excerpt, el("p", { class: "text-xs font-medium text-muted" }, "Ledger"), ledger),
  );
  return { section, refs: { photoBadge, textBadge, proof, route, ledger, excerpt, photoChip, textChip, note } };
}

export function mountApp(root: HTMLElement, bannerText: string): AppRefs {
  const mockMode = bannerText.startsWith("Mock mode");
  const banner = el("p", { class: "banner text-sm leading-relaxed text-muted", "data-testid": "mode-banner" }, bannerText);
  const statusLine = el(
    "p",
    { class: "text-sm text-muted", "data-testid": "status-line" },
    mockMode
      ? "Mock mode: no Firebase project is loaded, so the online column uses stand-in replies."
      : "Connected to Firebase AI Logic. Setup details are under Diagnostics.",
  );
  const alert = el("p", {
    class: "alert mt-4 rounded-xl border border-err/30 bg-err-bg px-4 py-3 text-sm text-err",
    "data-testid": "alert",
    role: "alert",
    hidden: "",
  });
  const run = el(
    "button",
    { type: "button", class: `${BTN_PRIMARY} w-full`, "data-testid": "run-both" },
    icon(ClipboardCheck, "size-5"),
    "Draft handover",
  );
  const download = el(
    "button",
    { type: "button", class: BTN_OUTLINE, "data-testid": "download-csv" },
    icon(Download),
    "Download CSV",
  );
  download.disabled = true;
  const queue = el(
    "button",
    { type: "button", class: BTN_OUTLINE, "data-testid": "queue-offline" },
    icon(Inbox),
    "Queue offline handover",
  );
  queue.disabled = true;
  const sync = el("button", { type: "button", class: BTN_OUTLINE, "data-testid": "sync-queue" }, icon(RefreshCw), "Sync text rewrite");
  const csv = el("pre", { class: `${PRE} max-h-40 text-xs`, "data-testid": "csv-preview" }, "CSV appears here after the handover runs.");
  const health = el("pre", { class: PRE, "data-testid": "health-report" }, "");
  const queueCount = el("p", { class: "text-sm font-medium", "data-testid": "queue-count" }, "Queued for text rewrite: 0");
  const queueList = el("ul", { class: "mt-2 space-y-1.5 text-sm text-muted", "data-testid": "queue-list" });
  const airplane = column("airplane", "Airplane mode");
  const online = column("online", "Online");
  const summary = el(
    "div",
    { "aria-live": "polite", "data-testid": "result-summary" },
    el("p", { class: "text-sm font-medium text-muted" }, "Result"),
    el("p", { class: "mt-1 text-2xl font-semibold tracking-tight" }, "Not run yet"),
    el("p", { class: "mt-2 text-sm text-muted" }, "Runs both columns on synthetic data. No sign-in, no key."),
  );
  const results = el(
    "div",
    { class: "columns grid gap-5 md:grid-cols-2", "aria-live": "polite", "data-testid": "hero-columns" },
    airplane.section,
    online.section,
  );

  root.replaceChildren(
    el(
      "header",
      { class: "border-b border-line bg-surface" },
      el(
        "div",
        { class: "mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6" },
        el(
          "div",
          { class: "flex min-w-0 items-center gap-3" },
          el("span", { class: "grid size-9 place-items-center rounded-lg bg-primary text-white" }, icon(ClipboardCheck, "size-5")),
          el(
            "div",
            { class: "min-w-0" },
            el("h1", { class: "text-base font-semibold leading-tight" }, "NextShift Ledger"),
            el("p", { class: "hidden text-sm text-muted sm:block" }, "Night-shift handover, drafted on the device"),
          ),
        ),
        chip(mockMode ? "mock" : "ok", mockMode ? "Mock mode" : "Firebase AI Logic"),
      ),
      el(
        "div",
        { class: "mx-auto flex max-w-6xl items-start gap-2 px-4 pb-3 sm:px-6" },
        icon(Info, "mt-0.5 size-4 text-muted"),
        statusLine,
      ),
    ),
    el(
      "main",
      { class: "mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10" },
      el(
        "section",
        { class: "grid items-center gap-6 lg:grid-cols-12", "aria-labelledby": "hero-title" },
        el(
          "div",
          { class: "lg:col-span-7" },
          el(
            "h2",
            { id: "hero-title", class: "text-3xl font-semibold tracking-tight text-balance sm:text-4xl" },
            "The gauge photo stays on this device.",
          ),
          el(
            "p",
            { class: "lede mt-3 max-w-[60ch] text-base leading-relaxed text-muted sm:text-lg" },
            "A night-shift stationary engineer types one line and snaps the gauge before leaving the basement. NextShift Ledger turns it into the morning handover, runs it in airplane mode and online, and shows exactly what reached the cloud.",
          ),
        ),
        el("div", { class: `lg:col-span-5 ${CARD} p-5 sm:p-6` }, summary, el("div", { class: "mt-5" }, run)),
      ),
      alert,
      el("h2", { class: "sr-only" }, "Airplane mode and online, side by side"),
      el("div", { class: "mt-8" }, results),
      el(
        "div",
        { class: "mt-5 grid gap-5 md:grid-cols-2" },
        el(
          "section",
          { class: `${CARD} p-5 sm:p-6`, "data-testid": "csv-panel", "aria-labelledby": "csv-h" },
          el("h3", { id: "csv-h", class: "flex items-center gap-2 text-lg font-semibold" }, icon(FileSpreadsheet, "size-5 text-primary"), "Morning spreadsheet"),
          el(
            "p",
            { class: "note mt-1.5 text-sm text-muted" },
            "A text-only CSV for the shift spreadsheet. It has no image column. This browser session is not two signed-in users.",
          ),
          el("div", { class: "actions mt-4 flex flex-wrap gap-2" }, download),
          el("p", { class: "mt-4 text-xs font-medium text-muted" }, "Preview"),
          el("div", { class: "mt-1.5" }, csv),
        ),
        el(
          "section",
          { class: `${CARD} p-5 sm:p-6`, "data-testid": "queue-panel", "aria-labelledby": "queue-h" },
          el("h3", { id: "queue-h", class: "flex items-center gap-2 text-lg font-semibold" }, icon(Inbox, "size-5 text-primary"), "Offline queue"),
          el(
            "p",
            { class: "note mt-1.5 text-sm text-muted" },
            "Keeps the allow-listed text on this device until there is signal. Sync rewrites that text. The photo is never stored in the queue.",
          ),
          el("div", { class: "mt-4" }, queueCount, queueList),
          el("div", { class: "actions mt-4 flex flex-wrap gap-2" }, queue, sync),
        ),
      ),
      el(
        "section",
        { class: `mt-5 ${CARD} p-5 sm:p-6`, "data-testid": "health-panel", "aria-labelledby": "health-heading" },
        el("h3", { id: "health-heading", class: "text-lg font-semibold" }, "Diagnostics"),
        el(
          "p",
          { class: "note mt-1.5 text-sm text-muted" },
          "Health report for the last run. A route shows on-device only when the SDK reports on-device. A cloud fallback stays cloud.",
        ),
        disclosure("Show setup details", "setup-details", banner),
        disclosure("Show diagnostics", "health-source", health),
      ),
      el(
        "p",
        { class: "note mt-8 text-sm text-muted" },
        "Synthetic data only. No stationary engineer has been interviewed. Demand is unknown. Whether this Chrome build has Gemini Nano downloaded is unknown until a configured project runs the on-device model. Built by Igor Eduardo.",
      ),
    ),
  );

  return {
    banner,
    alert,
    run,
    download,
    queue,
    sync,
    csv,
    health,
    queueCount,
    queueList,
    airplane: airplane.refs,
    online: online.refs,
    summary,
  };
}

export function showAlert(refs: AppRefs, message: string): void {
  refs.alert.hidden = false;
  refs.alert.textContent = message;
}

export function clearAlert(refs: AppRefs): void {
  refs.alert.hidden = true;
  refs.alert.textContent = "";
}

function photoTone(view: ColumnView): [Tone, string] {
  const row = view.result.ledger.find((entry) => entry.step === "photo");
  if (!row) return ["idle", "Not reported"];
  if (row.imageBytesSent > 0) return ["cloud", "Sent to cloud"];
  if (view.result.extraction === "rules-fallback") return ["wait", "On-device unavailable, rules fallback"];
  return ["ok", view.photoBadge.includes("mock") ? "Kept on device (mock)" : "Kept on device"];
}

function textTone(view: ColumnView): [Tone, string] {
  const row = view.result.ledger.find((entry) => entry.step === "text_polish");
  if (row?.inferenceSource === "error") return ["wait", "Cloud call failed"];
  if (row?.cloudModelCalled) return ["cloud", "Cloud, text only"];
  if (view.kind === "airplane") return ["wait", "Queued offline"];
  return ["idle", "Not called"];
}

function cloudCalls(view: ColumnView): number {
  const match = /Cloud calls: (\d+)/.exec(view.proof);
  return match ? Number(match[1]) : 0;
}

function imageBytes(view: ColumnView): number {
  return view.result.ledger.reduce((sum, row) => sum + row.imageBytesSent, 0);
}

export function paintColumn(refs: ColumnRefs, view: ColumnView): void {
  refs.photoBadge.textContent = view.photoBadge;
  refs.textBadge.textContent = view.textBadge;
  refs.textBadge.classList.toggle(
    "text-ran",
    view.result.ledger.some((row) => row.step === "text_polish" && row.cloudModelCalled),
  );
  const [pt, pl] = photoTone(view);
  const [tt, tl] = textTone(view);
  refs.photoChip.replaceChildren(chip(pt, pl));
  refs.textChip.replaceChildren(chip(tt, tl));
  refs.proof.textContent = view.proof;
  refs.proof.parentElement?.toggleAttribute("hidden", view.proof.trim() === "");
  refs.route.textContent = view.routeLine;
  refs.excerpt.textContent = view.cloudExcerpt;
  refs.ledger.textContent = view.result.visibleLedger;
  const sentence = view.result.polishedSentence || view.result.fields.raw_observation;
  refs.note.className = "text-base leading-relaxed text-ink";
  refs.note.textContent = view.result.abstained ? view.result.abstainReason || "No reading parsed. No value was guessed." : sentence;
}

export function paintSummary(refs: AppRefs, airplane: ColumnView, online: ColumnView): void {
  const bytes = imageBytes(airplane) + imageBytes(online);
  const stayed = bytes === 0;
  const callsA = cloudCalls(airplane);
  const callsO = cloudCalls(online);
  const fellBack = airplane.result.extraction === "rules-fallback" || online.result.extraction === "rules-fallback";
  refs.summary.replaceChildren(
    el("p", { class: "text-sm font-medium text-muted" }, "Result"),
    el(
      "p",
      { class: "mt-2 flex items-baseline gap-2" },
      el("span", { class: `text-5xl font-semibold tracking-tight tabular-nums ${stayed ? "text-ok" : "text-err"}` }, String(bytes)),
      el("span", { class: "text-base font-medium" }, "image bytes reached the cloud"),
    ),
    el(
      "ul",
      { class: "mt-3 space-y-1.5 text-sm" },
      el("li", { class: "flex items-center gap-2" }, icon(PlaneTakeoff, "size-4 text-muted"), `Airplane mode: ${callsA} cloud ${callsA === 1 ? "call" : "calls"}`),
      el("li", { class: "flex items-center gap-2" }, icon(Wifi, "size-4 text-muted"), `Online: ${callsO} cloud ${callsO === 1 ? "call" : "calls"}${callsO > 0 ? (online.result.ledger.some((row) => row.inferenceSource === "error") ? ", failed" : ", text only") : ""}`),
    ),
    ...(fellBack
      ? [
          el(
            "p",
            { class: "mt-3 text-xs text-muted", "data-testid": "fallback-notice" },
            "On-device model unavailable in this browser. Equipment, reading, and action came from rules on the typed line. The photo was not read and was not sent.",
          ),
        ]
      : []),
  );
  const label = refs.run.lastChild;
  if (label) label.textContent = "Run again";
}

export function paintHealth(refs: AppRefs, report: HealthReport): void {
  refs.health.textContent = JSON.stringify(report, null, 2);
}

export function paintQueue(refs: AppRefs, rows: QueuedHandover[]): void {
  refs.queueCount.textContent = `Queued for text rewrite: ${pendingCount(rows)}`;
  refs.queueList.replaceChildren(
    ...rows.map((row) => {
      const sentence = row.polishedSentence ? ` — ${row.polishedSentence}` : "";
      const synced = row.status === "synced";
      return el(
        "li",
        { "data-status": row.status, class: "flex items-start gap-2" },
        icon(synced ? CircleCheck : Clock, `mt-0.5 size-4 ${synced ? "text-ok" : "text-wait"}`),
        el("span", {}, `${row.fields.equipment_id} — ${row.status}${sentence}`),
      );
    }),
  );
}
