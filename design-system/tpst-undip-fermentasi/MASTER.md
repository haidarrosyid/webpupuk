# Design System: TPST UNDIP Fermentasi Pupuk Organik

Generated with **UI/UX Pro Max** (`Agriculture/Farm Tech` + `IoT Sensor Dashboard` + `Organic Biophilic` + `App Shell` at Density 8/10, Variance 5/10, Motion 3/10) and calibrated for bright outdoor/semi-open TPST field readability (WCAG AA >= 4.5:1) and mobile touch ergonomics (`>= 44x44px`).

## 1. Visual Direction & Dials
- **Style:** Organic Biophilic + Swiss Precision Data-Dense Operations Dashboard
- **Layout Pattern:** Deep-Forest App Shell Sidebar (`#0D261C`) + High-Contrast Light Outdoor Workspace (`#F4F8F5`) + Crisp White Elevated Cards (`#FFFFFF`)
- **Design Dials:** Variance `5/10` (Balanced / Modern) · Motion `3/10` (Subtle 150-300ms purposeful transitions, `prefers-reduced-motion` respected) · Density `8/10` (Operations Dashboard)

## 2. Color Tokens (Semantic)
| Role | Hex | Usage |
|---|---|---|
| Sidebar Shell Dark | `#0D261C` | Desktop sidebar & mobile top header contrast anchor |
| Sidebar Surface Active | `#194231` | Active navigation item surface |
| Canvas Background | `#F4F8F5` | Outdoor-readable soft natural canvas |
| Card Surface | `#FFFFFF` | Primary cards, modals, tables |
| Card Border | `#D5E3DA` | Crisp 1px structural boundaries |
| Primary (Earth Green) | `#15803D` | Primary actions, **Pupuk Padat**, healthy status (`READY`) |
| Live Green Accent | `#22C55E` | Active live state marker, running actuator indicator |
| Hydro Cyan / Teal | `#0891B2` | **Pupuk Cair**, pH ideal zone, ultrasonic tank gauge |
| Harvest Gold / Warning | `#A16207` / `#F59E0B` | `Pembacaan Usang`, `Mode Simulasi`, kelembapan/pH warning (`#FEF3C7` surface) |
| Safety Crimson | `#DC2626` | Exclusive to **Emergency Stop** & **Perangkat Offline** |
| Foreground Ink | `#0F1F16` | High-contrast headings & values (`> 13:1` on white) |
| Muted Ink | `#475569` | Secondary labels & metadata (`>= 7:1` on white) |

## 3. Typography
- **UI & Headings:** `Plus Jakarta Sans` / `Fira Sans` (`700` headings, `600` labels, `400/500` body, base `>= 14px`)
- **Sensor Metrics & Timestamps:** `Fira Code` / `JetBrains Mono` with `font-variant-numeric: tabular-nums` so live sensor numbers stay horizontally rock-steady.

## 4. Data Visualization Rules (UI/UX Pro Max Chart Intelligence)
- **Kelembapan Pupuk Padat:** Semi-circle Arc Gauge with explicit `50%` (configurable) target tick marker + text label (never color alone).
- **NPK 6-in-1:** Compact Horizontal Bullet Charts (`Nitrogen`, `Fosfor`, `Kalium`) with qualitative background range bands + numeric value + unit.
- **pH Pupuk Cair:** 0-14 Spectrum Bar with labeled `Asam (<6)`, `Ideal (6-8)`, and `Basa (>8)` bands + exact indicator pin.
- **Tangki JSN-SR04T:** Vertical Cylindrical Tank Cutaway visualizing top `20 cm` blind zone, liquid level fill (`%` & `Liter`), and `15%` / `95%` safety marks.
- **Riwayat Tren:** Line/Area Chart with shaded ideal band, anomaly marker circles for out-of-threshold spikes, and `<= 300` point downsampling preserving extrema.

## 5. UX Safety & Accessibility Rules
- Zero emojis as icons (use crisp vector SVG icons everywhere).
- All interactive controls `>= 44x44px` with `cursor-pointer` and visible `2px` focus rings.
- **Konfirmasi Pengaman** modals trap Tab focus, close on `Escape`, and restore opener focus on close.
- No em dashes (`—`) in UI copy; use canonical `GLOSSARY.md` terms strictly.
