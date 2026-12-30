<p align="center">
  <strong>English</strong> · <a href="README.fa.md">فارسی</a>
</p>

# Crystal Workshop · کارگاه بلور

<p align="center">
  <strong>An interactive teaching site for a solid-state physics course</strong><br/>
  <sub>Build unit cells · reciprocal lattice · X-ray diffraction · 3D supercell · timed contest</sub>
</p>

<p align="center">
  <a href="https://xdmustafa.github.io/Crystal-Workshop/"><img src="https://img.shields.io/badge/Live%20site-xdmustafa.github.io%2FCrystal--Workshop-2a6b5e?style=for-the-badge&logo=githubpages&logoColor=white" alt="Live site"></a>
  <a href="https://github.com/XDMustafa/Crystal-Workshop"><img src="https://img.shields.io/badge/Repo-XDMustafa%2FCrystal--Workshop-7b2040?style=for-the-badge&logo=github&logoColor=white" alt="Repository"></a>
</p>

A plain static site — HTML, CSS and modular JavaScript — with no build step and no server.
It needs only a modern browser with WebGL.

> **Live:** [xdmustafa.github.io/Crystal-Workshop](https://xdmustafa.github.io/Crystal-Workshop/)
>
> **Repository:** [XDMustafa/Crystal-Workshop](https://github.com/XDMustafa/Crystal-Workshop) — branch `main`; GitHub Pages builds from the root of `main`.

---

## Overview

Everything runs in the browser. Three.js and KaTeX are vendored under `vendor/`, so the site works
offline and has no CDN dependency. Mathematical notation is typeset from LaTeX with KaTeX, and UI
numerals stay in Latin digits in both languages so they align with the Persian typeface.

The interface follows the author's blog (same oklch palette, Dibaj for Persian reading text and
Estedad for the UI). There is no top bar and no side column: the crystal sits full-screen behind
everything, and every control is a frosted-glass layer floating in one of the four corners —
brand + menu (structure chips, modes, links) top-start, theme/language/repo/blog top-end, a
collapsible controls/explanation sheet bottom-start, and a collapsible chart sheet bottom-end.
The glass layers blur whatever part of the rotating or zoomed scene passes behind them; on
phones the 2D wave square is docked above an open sheet so its surface and beam marker stay
visible, and the 3D scene is recentred in the free area.

## Modes (menu order)

1. **Build** — build SC/BCC/FCC/HCP unit cells by slicing atoms; work out the fraction each site contributes and tally the atoms inside the cell.
2. **Nbrs** — pick an atom and light up its nearest neighbours; show coordination number and nearest-neighbour distance.
3. **Pack** — grow the atoms until they touch; compare packing efficiency against SC/BCC/FCC/HCP.
4. **Quiz** — the four model-sheet questions with feedback and explanations; the distance options are typeset with LaTeX.
5. **Stack** — stack close-packed A/B/C layers and classify HCP, FCC or a stacking fault.
6. **Fold** — animate a paper net folding into the unit cell.
7. **W–S** — Wigner–Seitz cell and the first Brillouin zone.
8. **Recip** — interactive reciprocal lattice: direct cell, reciprocal points in units of `2π/a`, primitive basis `b₁, b₂, b₃`, click a point for `(hkl)` and `|G|`, overlay the direct partner lattice, show the Brillouin zone, and swap `BCC ↔ FCC`.
9. **XRD** — powder-diffraction simulation for `a = 3.6 Å`: change `θ` with the slider or by dragging on the chart, pick the anode wavelength (Cu/Co/Cr/Mo Kα), reveal allowed peaks progressively, show Bragg's law `2d sin θ = nλ` live, auto-scan, a 3D plane/beam geometry, and the live 2D wave panel (drag the beam-hit marker on the surface to move the detector).
10. **Super** — a `3×3×3` supercell for SC/BCC/FCC with equivalent and boundary-site counts, axis and layer selection, a translucent plane, and clickable atoms with cell coordinates.
11. **Contest** — a 120-second challenge: build the cell and answer four questions for points, pause and resume by switching modes, see your result and rank, and share a challenge link.
12. **Phonons** — lattice vibrations for SC/BCC/FCC in a nearest-neighbour spring model (inspired by Phonon Studio): a dispersion chart along a high-symmetry path of the Brillouin zone, drag to pick the wave vector `q` and branch, and a `3×3×3` crystal vibrating in that normal mode with adjustable amplitude.

## Physics and formulas

### Reciprocal lattice

In units of `2π/a`:

| Direct lattice | Allowed `(hkl)` | Reciprocal lattice | Edge |
| --- | --- | --- | --- |
| SC | all integer triples | SC | `1` |
| BCC | `h + k + l` even | FCC | `2` |
| FCC | all even or all odd | BCC | `2` |

Interplanar spacing and reciprocal-vector length:

```
d = a / √(h² + k² + l²)        |G| = 2π / d
```

The primitive reciprocal basis vectors used in the scene:

- SC: `b₁ = (1,0,0)`, `b₂ = (0,1,0)`, `b₃ = (0,0,1)`
- BCC: `b₁ = (0,1,1)`, `b₂ = (1,0,1)`, `b₃ = (1,1,0)`
- FCC: `b₁ = (−1,1,1)`, `b₂ = (1,−1,1)`, `b₃ = (1,1,−1)`

### Diffraction

Reflections follow the same selection rules: BCC keeps `h + k + l` even, FCC keeps all even or
all odd, SC keeps everything. Bragg's law is `2d sin θ = nλ`; higher orders of a family appear as
`(2h, 2k, 2l)` at larger angles. Peak intensity combines the family's multiplicity with a
Lorentz–polarisation factor and a Debye–Waller attenuation.

For `a = 3.6 Å` and `λ = 1.54 Å`, the first allowed reflections are:

| Structure | First peaks `(hkl)` | `2θ` |
| --- | --- | --- |
| SC | `(100)`, `(110)`, `(111)` | 24.7°, 35.2°, 43.5° |
| BCC | `(110)`, `(200)`, `(211)` | 35.2°, 50.7°, 63.2° |
| FCC | `(111)`, `(200)`, `(220)` | 43.5°, 50.7°, 74.5° |

The **anode chips** (Cu Kα 1.54 Å, Co Kα 1.79 Å, Cr Kα 2.29 Å, Mo Kα 0.71 Å) choose the
wavelength. Every peak, Bragg box, guide line and wave drive frequency is recomputed from `λ`:
a shorter wavelength spreads the pattern to higher angles and brings more planes into the
20°–130° window, so Mo Kα shows many more reflections than Cu Kα.

#### Live wave (2D numerical simulation)

The XRD mode also has a **live wave** panel beside the analytic chart. It solves the 2D wave
equation on the GPU with second-order finite differences:

```
u_next = 2u − u_prev + (c Δt/Δx)² · ∇²u ,   c Δt/Δx = 0.5 ≤ 1/√2
```

The state `(u, u_prev, ⟨u²⟩)` lives in two `RGBA16F` render targets ping-ponged by one fragment
shader (512×512 on desktop, 256×256 on phones); an 8-bit encoded fallback is used when float
render targets are unavailable. The crystal is seven planes spaced `d`, modelled as bands of lower
wave speed (`κ = 1.015`) — regions of differing wave speed rather than hard circles. A plane wave
enters from the left edge, a quadratic sponge on the top, right, bottom and the crystal part of the
left edge absorbs outgoing waves, and a drive frequency compensated for the numerical dispersion
keeps the wavelength equal to `λ` at the current angle. `λ/d` of each structure is set from its
first allowed reflection (`d = a` for SC, `a/√2` for BCC, `a/√3` for FCC), so the guide lines are
`2d sin θ = nλ` in the range 10°–65°.

The detector is a phase-sensitive aperture perpendicular to the specular direction: it projects
the complex analytic field `(u, u_prev)` onto the specular plane wave with a Tukey window, and a
second aperture in the incident wave measures the incident amplitude. The chart shows `R`, the
ratio of the specular (mirror) reflection amplitude to the incident wave amplitude, auto-scaled,
with the current θ marker. Moving the
θ slider, dragging the analytic chart or clicking a peak chip restarts the simulation from
scratch; so does picking another anode, which also clears the collected points because they
belong to the old wavelength. The beam-hit marker on the surface is draggable: dragging sideways
on the live canvas moves the impact point along the surface and the virtual detector with it,
without restarting or clearing the wave state: the displayed field stays as it is, only the
detector aperture and the marker move (a plane wave is translation-invariant along the surface,
to within the finite simulated patch); a plain click while paused resumes playing.

**This simulation is 2D and qualitative.** It is a single plane section, not a 3D powder pattern:
only one family of planes per structure is modelled, with no multiplicity, Lorentz–polarisation
factor or Debye–Waller attenuation, and the crystal is a weak 7-layer stack whose reflectivity is
only a few percent. The n = 1 peak is broad and sits near 10–12° (the theoretical guide line is
12.35°), and n = 2 appears as a weak bump near 24–26° (guide 25.33°); the exact heights and peak
positions depend on the finite stack, the effective index of the layers and the grid resolution.
Improving the accuracy of the simulated curve is a separate follow-up. Pause stops the stepping,
Reset clears the collected points for the current structure, the mode button switches between `u`
and `⟨u²⟩`, and the view toggle keeps the original 3D Bragg geometry reachable.

### Phonons (nearest-neighbour spring model)

The Phonons mode is a small lattice-dynamics toy after the idea of
[Phonon Studio](https://github.com/TMM-Group/Phonon-Studio) (BSD-3-Clause; only the concept of
joining a dispersion chart to an animated crystal is borrowed — the code here is our own):

```
D(q) = (K/M) Σ_R n nᵀ (1 − cos 2π q·R) ,   ω(q) = √λ
```

The crystal is SC, BCC or FCC (one atom per primitive cell) with one central spring `K` per
nearest-neighbour pair of mass `M`. `D(q)` is real symmetric 3×3 and is diagonalised with a small
Jacobi routine, giving three acoustic branches in units of `√(K/M)`. The chart samples a
high-symmetry path in units of `2π/a` — SC: `Γ–X–M–Γ–R–X`, BCC: `Γ–H–N–Γ–P–H`, FCC:
`Γ–X–W–K–Γ–L` — and dragging on it picks `q` and the nearest branch. The `3×3×3` crystal then
moves as `u(R, t) = A ε cos(2π q·R − ωt)`, with `ε` the eigenvector of that branch.

**It is a toy model:** central forces only (no bond bending), so for example the transverse branch
of SC drops to zero at X, the frequencies are only relative (in units of `√(K/M)`), at `Γ` the
acoustic mode is a rigid translation with zero frequency, and HCP (two atoms per primitive cell)
is left out. The dispersion is qualitative, not a real material calculation.

### Supercell

A `3×3×3` block holds `27 × N` equivalent atoms — 27 (SC), 54 (BCC) or 108 (FCC). Atoms sitting on
the shared boundaries are drawn as well, so the number of spheres on screen is larger: 64 for SC,
91 for BCC and 172 for FCC.

### Contest scoring

| Event | Points |
| --- | --- |
| Correct site placed | `+10` |
| Mistake | `−2` |
| Cell completed | `+25` |
| Correct answer | `+15` |
| Each second left | `+1` |

## How the challenge link works

A result link looks like this:

```
https://xdmustafa.github.io/Crystal-Workshop/#challenge=bcc&score=271
```

It is **fully client-side** and needs no server or database:

- The structure and target score live in the URL `#fragment`, which browsers never send to the server.
- Anyone who opens the link starts the same structure with "beat this score" as the target.
- Nothing is stored or transmitted, and players are not notified of each other's attempts; to pass a
  new score on, send the new result link.
- A leaderboard, notifications, accounts or centrally stored results would need a backend or a
  serverless database; this version does not have one.
- Any static host, including GitHub Pages, is enough for challenge links.

## Run locally

The files are static with no build step:

```bash
cd "Crystal Workshop"
python3 -m http.server 8080
# http://localhost:8080
```

Or press **Run** in FreeMilk. The layout is designed for phones as well; it is checked at 393×852.

## Publish on GitHub Pages

1. Create an empty GitHub repository (for example `crystal-workshop`).
2. Point the local repository at it and push:
   ```bash
   git remote add origin https://github.com/<user>/crystal-workshop.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**, branch `main`,
   folder `/ (root)`.
4. The public URL becomes `https://<user>.github.io/crystal-workshop/`; send that to your professor.
   Challenge links use the same domain.

## Project layout

```
index.html          entry page, CSS/JS and KaTeX loading
style.css           blog palette/type, full-screen stage, corner glass layers
app.js              state, modes, contest, challenge links
scene.js            cells, atoms, Three.js scene and palette
recip.js            reciprocal lattice and the BCC↔FCC proof
xrd.js              diffraction physics, 2θ chart, Bragg geometry
wave.js             live 2D wave-equation Bragg simulation and R(θ) chart
phonon.js           nearest-neighbour phonon dispersion and vibration
super.js            3D supercell and cell coordinates
stack.js            layer-stacking game
fold.js             paper-net folding animation
ws.js               Wigner–Seitz cell
i18n.js             Persian/English strings
fonts/              Estedad and Dibaj fonts (woff2)
vendor/three.*.js   local Three.js
vendor/katex/       KaTeX 0.16.22 and its fonts
```

## Technical notes

- Persian reading text uses local copies of **Dibaj** (regular and bold) with **Estedad** as the
  fallback; UI controls use Estedad. The fonts are vendored rather than linked so that Persian
  renders correctly on phones and offline.
- UI numerals use Latin digits in both languages for better alignment with the Persian typeface;
  formulas are typeset from LaTeX with KaTeX.
- Inline formulas are wrapped in an isolated left-to-right run, so a list such as `b₁, b₂, b₃` keeps
  its order inside right-to-left Persian text.
- Charts live in their own glass sheet (bottom-end corner): the diffraction `I(2θ)` and live wave
  `R(θ)` charts share tabs in XRD mode, and the phonon dispersion chart gets the whole sheet; each
  chart can be hidden with its corner pill. `prefers-reduced-motion` stops the automatic 3D orbit
  and the sheet transitions.
- Motion follows the design-engineering rules used across the UI: exact transitioned properties
  (never `all`), custom `ease-out` curves under 200 ms, `:active` press feedback, hover styles
  gated behind `(hover: hover) and (pointer: fine)`, transform/opacity-only bar animations, and a
  visible `:focus-visible` ring.
- All libraries are vendored locally; there is no CDN dependency.
- Modern WebGL-capable browsers are supported.
- After changing `style.css`, bump the `?v=` query in `index.html` so browsers pick up the new file.

## Roadmap

- **Manim** — a 2–3 minute animation of atom slicing and fraction counting; the script must be run on
  the user's own machine, and is left for last.
- **Miller planes** — an optional page where the user enters `(hkl)` and sees the cutting plane
  inside the cell.