# 4. UI/UX Design Brief — MedCore HIMS

## Visual Aesthetic Direction ("Swiss Clinical Telemetry")
MedCore HIMS adopts a high-clarity clinical operations interface combining a crisp neutral mist canvas with a deep navy command rail and surgical teal live telemetry accents. Every layout prioritizes scanability under hospital time pressure: compact KPI strips keep charts above the fold, monospace IDs distinguish document records cleanly, and semantic colors strictly communicate clinical or financial state.

---

## Color Palette & Tokens (`client/src/index.css`)

| Token / Usage | Hex Value | Purpose |
|---|---|---|
| `--background` | `#f4f7fb` | Cool clinical mist application canvas |
| `--card` / `--popover` | `#ffffff` | Elevated content surfaces with subtle `border-slate-200/80` |
| `--primary` | `#0f2942` | Deep clinical navy for headings, active actions, primary brand |
| `--accent` / `--ring` | `#0d9488` | Surgical teal highlights, active states, focus rings |
| `--sidebar` | `#0b1e33` → `#091829` | Deep navy vertical gradient navigation rail (`#14b8a6` active teal highlight) |
| **Bed / Status Semantics** | `#10b981` (Available / Paid), `#f43f5e` / `#e11d48` (Occupied / Unpaid / Urgent), `#f59e0b` (Cleaning / Partially Paid / Pending), `#64748b` (Maintenance / Discharged), `#0284c7` (Booked / Admitted) | Consistent across `StatusBadge` telemetry dots, Recharts legends, and Bed Board `border-l-4` cards |

---

## Typography (`client/index.html` & `client/src/index.css`)
- **Headings (`--font-heading`):** `Plus Jakarta Sans` (`-0.02em` letter-spacing) for clear visual hierarchy across page titles, KPI metrics, and modal headers.
- **Body (`--font-sans`):** `DM Sans` (`14px` default) for legible clinical notes, tables, and form controls.
- **Identifiers & Currency (`--font-mono` / `.tabular-nums`):** `JetBrains Mono` paired with `font-variant-numeric: tabular-nums` for UHID codes (`HIMS-2026-000001`), appointment/admission/bill/payment IDs, time slots, and INR figures (`₹25,000.00`).

---

## Layout & Responsive Behavior
- **Desktop (`>= 1180px`):** Fixed collapsible navy sidebar (`w-60` expanded / `w-[74px]` collapsed rail) with **Clinical**, **IPD & Revenue**, and **System** groups plus sticky header (`h-16`) showing breadcrumbs, role chip, and `VR`-style honorific-stripped user initials.
- **Compact Laptop / Tablet (`768px – 1179px`):** `DashboardLayout` initializes the sidebar in compact icon rail (`w-[74px]`) so navigation remains visible on half-screen windows while allowing 1-click expansion (`>`); all 14 navigation items fit inside `760px` height with custom thin `.sidebar-scroll` dark scrollbars.
- **Mobile (`< 768px`):** Sidebar moves into a `Sheet` slide-over drawer (`w-72`) with a white `<X />` close trigger (`showCloseButton={false}` on radix `SheetContent`); `DataTable` enables horizontal overflow scrolling and forms stack `grid-cols-1`.

---

## Dashboard & Core Component Style
1. **Hospital Command Banner:** Navy-to-teal gradient top banner (`rounded-2xl`) displaying live shift telemetry, census summary, and role-gated quick-action buttons (`Register Patient`, `Book OPD`, `Bed Board`, `Billing`).
2. **Compact Metric Tiles (`StatCard`):** `grid-cols-2 md:grid-cols-4` arrangement keeps all `8` KPIs in 2 tidy rows above the fold; top gradient bar + title/icon header row with full-width `.tabular-nums` value below prevents overlap or wrapping at compact widths.
3. **Custom Recharts Visualizations:**
   - **Ward Bed Occupancy Overview:** Stacked bars with dashed horizontal gridlines (`vertical={false}`), subtle teal hover cursor (`rgba(13, 148, 136, 0.06)`), and custom frosted-glass tooltip (`WardChartTooltip`).
   - **Appointment Status Breakdown:** Thick donut chart with centered total **OPD Visits** counter paired with structured `%`-share status rows.
4. **Operational Queues & Bed Cards:**
   - **Queue / Activity Feeds:** Time-slot pill queue cards and `divide-y` activity timeline with category icon circles (`Hospital`, `IndianRupee`, `CheckCircle2`).
   - **Visual Bed Board (`BedsPage`):** Elevated white bed cards accented with thick `border-l-4` color bars and `StatusBadge` telemetry dots instead of heavy pastel blocks.
   - **Dialogs & Selects (`select.tsx`):** `min-w-0 max-w-full overflow-hidden` + truncation prevents long `ADM-...` labels from causing horizontal scrollbars inside modals.

---

## UX Safety Principles
- Confirmation dialog (`ConfirmDialog`) required before destructive/irreversible clinical transitions (appointment cancellation, discharge finalization, Admin unpaid discharge override).
- Zero silent no-op controls: every button triggers real API mutations, navigation, or modal workflows, and unauthorized actions are both hidden cleanly (`hasPermission`) and enforced on the backend.
