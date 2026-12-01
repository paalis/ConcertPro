# ConcertPro – acoustic estimation model

> **Veiledende beregning. Erstatter ikke produsentens prediksjonsprogram eller måling på stedet.**
>
> This is a broadband, *estimate-only* model meant for early system design and
> sanity checks. It is not a simulation. No rigging/load/safety calculations exist
> in ConcertPro, and nothing in the tool makes claims about rigging safety.

All code lives in `src/acoustics/` as pure, side-effect free functions with unit
tests in `src/acoustics/*.test.ts`. The heatmap runs the same functions inside a
Web Worker (`src/acoustics/worker.ts`).

## Units and conventions

| Quantity | Unit |
|---|---|
| Distance | m |
| Angles | degrees (internally radians where noted) |
| Level | dB SPL (re 20 µPa), broadband |
| Time | ms |
| Temperature | °C |

Coordinate system: Y up. Origin at the middle of the stage edge, on floor level.
+Z towards the audience, +X towards the audience's right hand side when they
face the stage (= house right = stage left).

Speaker orientation is stored as `yaw` (deg, rotation about +Y, positive turns
the axis from +Z towards +X), `tilt` (deg, positive aims up) and `roll`.
The on-axis unit vector is

```
a = (cos(tilt)·sin(yaw), sin(tilt), cos(tilt)·cos(yaw))
```

## 1. Point source distance law

```
L(d) = L1m + G − 20·log10(max(d, d_min)),   d_min = 1 m
```

* `L1m` – the model's SPL at 1 m (user-entered, typically the maximum SPL).
* `G` – per-instance gain offset in dB (default 0, usually ≤ 0).
* Doubling distance → −6.02 dB. Inside 1 m the level is clamped to `L1m + G`.

Air absorption is ignored (broadband estimate; it mainly matters for HF at long
throws, which this model does not resolve).

## 2. Off-axis attenuation (directivity)

The direction from the source's acoustic centre to the receiver is transformed
into the speaker's local frame (x right, y up, z forward). From the local vector
`(x, y, z)`:

```
θh = atan2(x, z)                      horizontal angle, −180°…180°
θv = atan2(y, sqrt(x² + z²))          vertical angle,   −90°…90°
```

### `wide` (tops, fills, monitors, line array modules)

Each plane is attenuated separately with a quadratic law that gives exactly −6 dB
at half the nominal (−6 dB) coverage angle and keeps growing smoothly outside it:

```
A(θ, C) = −6 · (θ / (C/2))²            [dB]
A_total = max(A(θh, Ch) + A(θv, Cv), A_floor),   A_floor = −30 dB
```

Examples for `C = 90°`: 0° → 0 dB, 22.5° → −1.5 dB, 45° → −6 dB, 90° → −24 dB,
≥ ~100° → −30 dB (floor).

### `omni` (sub, omni)

`A = 0 dB` in all directions.

### `cardioid` (simple cardioid, e.g. cardioid sub arrangements)

Using the 3D angle `φ` between the axis and the receiver direction:

```
A = max(20·log10((1 + cos φ) / 2), A_floor)
```

On-axis 0 dB, 90° → −6.02 dB, rear null clamped to the floor (−30 dB).

## 3. Summation of several sources

All sources are summed **incoherently** (power sum):

```
L_tot = 10·log10( Σ 10^(Li/10) )
```

Two equal sources → +3.01 dB. Ten equal sources → +10 dB.

Consequences / known limitations:

* No interference (comb filtering, power alley between L/R subs, cardioid
  cancellation from multiple boxes) is modelled.
* Line arrays are modelled as N independent point sources (one per module,
  located at the module's front-face centre, aimed by its own tilt). Real line
  arrays couple coherently in the near field and lose ~3 dB per doubling there;
  this model will typically *under*-estimate level at long throw and give a
  smoother vertical distribution than reality.
* Sub and full-range sources are summed in one broadband number unless the
  source filter in the results panel is used (`Alle`, `Topp/fill`, `Kun sub`).
  Use the filter to look at sub coverage separately.
* No reflections, room modes, absorption, or barriers. The floor/room is not an
  obstacle. Indoor results are free-field estimates.

## 4. Speed of sound and delay

```
c(T) = 331.3 + 0.606·T          [m/s], T in °C (default 20 °C → 343.42 m/s)
t    = d / c · 1000             [ms]
```

34.3 m at 343 m/s → 100 ms.

### Arrival per source at a listening position

`t_arr,i = d_i / c · 1000 + D_i`, where `D_i` is the processing delay already
set on that speaker/array (ms, default 0).

### Suggested delay for fill / delay speakers

Every speaker has a *role*: `main`, `sub`, `fill`, `delay`, `monitor`
(derived from the model category, editable). For the selected listening
position `P`:

```
t_ref     = min over main sources of t_arr,main(P)       (first main arrival)
D_suggest = max(0, t_ref − d_fill(P)/c·1000 + H)
```

`H` is an optional precedence (Haas) offset, default 0 ms, editable in project
settings (many engineers use +5…+15 ms so the main system stays the perceived
source). The suggestion is the *total* processing delay to set on the fill, not
a delta. If no main sources exist, no suggestion is shown.

## 5. Heatmap over audience zones

* Each audience zone is a rectangle (width × depth, rotated by yaw) evaluated at
  its listener height (ear height above floor, default 1.6 m standing / 1.2 m
  seated).
* Grid: cell centres every `res` metres (default 0.5 m) inside the rectangle.
* Each cell: `L_tot` from section 3, using the active source filter.
* Per zone: `min`, `mean` (arithmetic mean of dB values), `max`,
  variation `±(max − min)/2`, and deviation from target `mean − L_target`.
  Also reported: share of cells within ±3 dB of target.
* Colour scale: *viridis* (perceptually uniform and colour-blind friendly).
  Range is auto (min/max of all zones, rounded to whole dB) or fixed.
* Computed in a Web Worker; results are tagged with a request id so stale
  results are discarded. Editing remains interactive because the main thread
  never runs the grid.

## 6. Simplifications – summary

| Simplified | Effect |
|---|---|
| Broadband, single number per source | No frequency dependence; directivity is the nominal −6 dB coverage at all frequencies |
| Quadratic off-axis law | Smooth approximation; real polar patterns have lobes |
| Incoherent sum | No interference, no array coupling, no cardioid sub cancellation |
| Point source per module | Line arrays under-estimated at long throw |
| Free field | No reflections, no obstruction by stage/people, no ground effect |
| SPL at 1 m as entered | Accuracy is only as good as the model data the user enters |

## 7. Reference values covered by unit tests

* Doubling distance: −6.02 dB.
* 1 m vs 10 m: −20 dB.
* Two equal sources: +3.01 dB.
* `c(20 °C)` = 343.42 m/s; 34.3 m at 343 m/s = 100 ms.
* Wide directivity: −6 dB exactly at half coverage, 0 dB on-axis, floor at −30 dB.
* Cardioid: −6.02 dB at 90°, floor at 180°.
