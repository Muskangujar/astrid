# Astrid: The Seven Millennium Prize Problems

An interactive, editorial web monograph covering all seven Clay Mathematics Institute Millennium Prize Problems. Built with plain HTML, CSS, and JavaScript (no framework or build step required), featuring interactive Canvas simulations, plain-word breakdowns of the mathematics, worked examples, historical chronologies, foundational research papers, and status notes as of 21 December 2026.

## Problems Included

| # | Problem | Page | In one line | Status (21 Dec 2026) |
|---|---|---|---|---|
| 01 | Poincaré conjecture | `poincare.html` | Is a 3D shape with no un-shrinkable loops basically a sphere? | Solved by Grigori Perelman (human), officially accepted |
| 02 | Riemann hypothesis | `riemann.html` | How regularly are primes spread? | AI-assisted proof claimed |
| 03 | Navier-Stokes | `navier-stokes.html` | Can smooth fluid flow "blow up"? | AI solution claimed |
| 04 | Birch and Swinnerton-Dyer | `birch-swinnerton-dyer.html` | When does a curve have infinitely many fraction solutions? | AI proof claimed |
| 05 | Yang-Mills and mass gap | `yang-mills.html` | Does particle theory hold up, with a minimum mass? | Only half claimed |
| 06 | P vs NP | `p-vs-np.html` | If checking is quick, is solving quick too? | Open |
| 07 | Hodge conjecture | `hodge.html` | Can certain holes in shapes be built from equation-defined pieces? | Open |

## Features

- **Dedicated essay per problem:** Each page includes a Basic Understanding section, interactive simulations, readable equation translations with worked examples, a chronology, impact notes, current status, and links to foundational research papers and official Clay descriptions.
- **Interactive simulations (zero dependencies):**
  - Poincaré: shrinkable loop on a sphere vs. trapped loop on a torus.
  - Riemann: 1D prime counter, 2D complex domain coloring, 3D magnitude landscape, and 4D critical-line curve.
  - Navier-Stokes: 2D vortex sandbox with adjustable viscosity (click to add whirlpools).
  - Birch and Swinnerton-Dyer: modulo-`p` running product explorer for rank 0, 1, and 2 elliptic curves.
  - Yang-Mills: standing-wave analogy with an energy-floor mass gap gauge.
  - P vs NP: Subset Sum exponential search-space visualizer.
  - Hodge: draggable 3D torus cycle explorer with toggleable homology cycles.
- **Editorial design system:** Instrument Serif display headings, Source Serif 4 body copy, and IBM Plex Mono indices and metadata, paired with an asymmetric monograph layout and sticky left-rail contents navigation.
- **Interactive Meteor Grid background:** Custom 3D-projected Canvas field (`meteor-grid.js`) with sweeping scan waves, flying meteors, mouse parallax, and click-to-send shockwave pulses that shatter meteors in flight.
- **Theme & accessibility:** Dark obsidian-ember default with a light mode toggle, responsive mobile layout, keyboard focus states, skip links, and `prefers-reduced-motion` support.

## Project Structure

```text
index.html                  Hub page with status tally, filters, and contents ledger
poincare.html               #01 Poincaré conjecture
riemann.html                #02 Riemann hypothesis
navier-stokes.html          #03 Navier-Stokes existence and smoothness
birch-swinnerton-dyer.html  #04 Birch and Swinnerton-Dyer conjecture
yang-mills.html             #05 Yang-Mills existence and mass gap
p-vs-np.html                #06 P vs NP problem
hodge.html                  #07 Hodge conjecture
style.css                   Shared editorial stylesheet
site.js                     Theme toggle, mobile nav, reading progress, filters, reveals
script.js                   Riemann zeta 1D/2D/3D/4D visualizations
problems.js                 Interactive simulations for the other six problems
meteor-grid.js              3D-projected interactive Meteor Grid background engine
```

## Running Locally

No build tools or package installation needed. Open `index.html` directly in any modern browser, or serve the folder locally:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Contact

Have feedback, corrections, or want to reach out?

- **Email:** [muskangujar220104@gmail.com](mailto:muskangujar220104@gmail.com)
- **Medium:** [medium.com/@muskangujar_](https://medium.com/@muskangujar_)

## Credits

Created by Muskan (2026), built with help from Claude and Antigravity. Linked research papers, official Clay Mathematics Institute descriptions, and Wikipedia articles belong to their respective authors.
