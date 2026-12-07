# Design System: TPST UNDIP Fermentasi Pupuk Organik

Generated with **UI/UX Pro Max** (`Agriculture/Farm Tech` + `IoT Sensor Dashboard` + `Organic Biophilic` + `App Shell` at Density 8/10, Variance 5/10, Motion 3/10) and calibrated for bright outdoor/semi-open TPST field readability (WCAG AA >= 4.5:1) and mobile touch ergonomics (`>= 44x44px`).

## 1. Visual Direction & Dials
- **Style:** Organic Biophilic + Swiss Precision Data-Dense Operations Dashboard
- **Layout Pattern:** Deep-Forest App Shell Sidebar (`#0D261C`) + High-Contrast Light Outdoor Workspace (`#F4F8F5`) + Crisp White Elevated Cards (`#FFFFFF`)
- **Design Dials:** AntiSlop `ENERGY 1 / RHYTHM 2 / MOTION 1` (UI/UX Pro Max: Variance `5/10`, Motion `3/10` hover/state transitions dengan `prefers-reduced-motion`, Density `8/10` Operations Dashboard)

## 2. Color Tokens (Semantic)
| Role | Hex | Usage |
|---|---|---|
| Sidebar Shell Dark | `#0D261C` | Desktop sidebar & mobile top header contrast anchor |
| Sidebar Surface Active | `#194231` + `#22C55E` bar | Active navigation item surface + 4px left indicator (`7.03:1`) |
| Canvas Background | `#F4F8F5` | Outdoor-readable soft natural canvas |
| Card Surface | `#FFFFFF` | Primary cards, modals, tables |
| Card Border | `#D5E3DA` | Crisp 1px structural card boundaries |
| Input Border (Outdoor AA) | `#738C7E` | Form field borders (`3.63:1` on white, `3.39:1` on canvas, WCAG 1.4.11 PASS) |
| Primary (Earth Green) | `#15803D` | Primary actions, **Pupuk Padat**, healthy status (`5.02:1` white text PASS) |
| Live Green Accent | `#22C55E` | Active live state marker, sidebar active bar, running actuator indicator |
| Hydro Deep / Teal | `#0E7490` (`#0891B2` graphic) | **Pupuk Cair** buttons & white-text badges (`5.36:1` PASS); `#0891B2` khusus grafik/garis |
| Harvest Gold / Warning | `#B45309` / `#F59E0B` | `Pembacaan Usang`, `Mode Simulasi`, pH Asam badge (`#B45309` `5.02:1` white text PASS) |
| Safety Crimson | `#DC2626` | Exclusive to **Emergency Stop** (`4.83:1` PASS) & **Perangkat Offline** |
| Foreground Ink | `#0F1F16` | High-contrast headings & values (`> 13:1` on white) |
| Muted Ink | `#475569` | Secondary labels & metadata (`7.07:1` on `#F4F8F5` canvas PASS) |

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

## 6. Justifikasi Keputusan Desain (AntiSlop R-31)
- **Warna:** Latar terang `#F4F8F5` + sidebar `#0D261C` memaksimalkan keterbacaan di lingkungan operasional semi-terbuka TPST, memisahkan **Pupuk Padat** (`#15803D`) vs **Pupuk Cair** (`#0E7490`), dan menjaga `#DC2626` eksklusif bagi status keselamatan kritis.
- **Tata Letak:** App shell 2-kolom paralel (Padat kiri, Cair kanan) mencerminkan struktur fisik mesin fermentasi TPST, diikuti panel bersama `Motor Pengaduk` dan ringkasan daya `PZEM-004T` satu lebar penuh agar relasi kepemilikan aktuator terlihat instan.
- **Tipografi:** `Plus Jakarta Sans` menjaga keterbacaan label bahasa Indonesia di layar HP maupun monitor, sedangkan `Fira Code` (`tabular-nums`) mencegah angka sensor realtime bergeser horizontal saat nilai berubah.
- **Spasi & Kartu:** Densitas operasional (`16px-20px` padding kartu, radius `14px`, bayangan halus satu tingkat) menjaga seluruh sensor dan tombol Emergency Stop terlihat tanpa scroll berlebih di monitor 1440px.
- **Ikonografi:** Seluruh ikon SVG fungsional dipilih spesifik domain (daun untuk Pupuk Padat, tetesan untuk Pupuk Cair, petir untuk sensor daya listrik PZEM-004T, oktagon untuk Emergency Stop) dan diberi `aria-hidden="true"` karena selalu berpasangan dengan label teks atau `aria-label`.
