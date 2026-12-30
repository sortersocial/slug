// One strip of ruled paper. Coordinates are CSS pixels, uv stays in
// undeformed paper space. Only the two boundaries are pinned.
const COLS: usize = 24;
const MAX_FOLDS: usize = 30;
const STRIDE: usize = 6;
const LIMIT: usize = MAX_FOLDS * 8 * COLS * 6 * STRIDE;
static mut MESH: [f32; LIMIT] = [0.; LIMIT];

#[no_mangle]
pub extern "C" fn vertices() -> *const f32 {
    (&raw const MESH).cast()
}

fn surface(
    out: &mut [f32],
    w: f32,
    src: f32,
    dst: f32,
    source_h: f32,
    h: f32,
    strength: f32,
    cursor: f32,
    lift: f32,
) -> usize {
    if w <= 0. || h <= 0. || source_h <= 0. {
        return 0;
    }
    let ratio = (h / source_h).min(1.);
    let tension = (1. - source_h / h).max(0.) * strength;
    let strain = (1. - ratio * ratio).sqrt();
    let folds = ((source_h.max(h * tension) / 135.).round() as usize).clamp(1, MAX_FOLDS);
    let n = folds as f32;
    let depth = (source_h * strain / (2. * n)).min(69.) * strength;
    // Sample either side of each hinge, with a short bevel at its tip.
    let knots = [0., 0.045, 0.22, 0.455, 0.5, 0.545, 0.78, 0.955, 1.];
    let mut len = 0;
    let mut prev = [[0.; STRIDE]; COLS + 1];
    for k in 0..folds {
        for (j, &t) in knots.iter().enumerate() {
            let t: f32 = t;
            let s = (k as f32 + t) / n;
            let triangle = 1. - (2. * t - 1.).abs();
            let wave = if j == 4 { 0.965 } else { triangle };
            let envelope = if j == 0 || j == 8 {
                0.
            } else {
                (s * std::f32::consts::PI).sin()
            };
            let mut row = [[0.; STRIDE]; COLS + 1];
            for (i, v) in row.iter_mut().enumerate() {
                let u = i as f32 / COLS as f32;
                let x = u * w;
                let arc = (u * 4.5 + k as f32 * 1.4).sin();
                let curl = (u * 14. + k as f32).cos();
                let d = depth * (1. + 0.075 * arc + 0.018 * curl);
                // Dragging toward the reader opens the nearest pleat.
                let pull = lift * (-((s - cursor) * n * 1.5).powi(2)).exp() * envelope;
                // Tension bows the sheet out and narrows the long letterforms
                // at their waist. Keep the ends exactly on the seam.
                let bow = tension * 4. * s * (1. - s);
                let x = x + (0.5 - u) * w * bow * 0.065;
                let z = d * wave * (1. + 0.5 * pull) + 19. * bow * (1. - 0.6 * (u - 0.5).abs());
                let skew = (0.086 * arc + 0.018 * curl + 0.10 * pull) * strain * strength;
                let y = dst + s * h + wave * h / n * skew;
                *v = [x, y, z, u * w, src + source_h * s, wave * strain * strength];
            }
            if j > 0 {
                for i in 0..COLS {
                    for v in [
                        prev[i],
                        prev[i + 1],
                        row[i],
                        row[i],
                        prev[i + 1],
                        row[i + 1],
                    ] {
                        out[len..len + STRIDE].copy_from_slice(&v);
                        len += STRIDE;
                    }
                }
            }
            prev = row;
        }
    }
    len
}

// A single synchronous owner in each WASM instance. JS consumes the view
// before requesting another interval.
#[no_mangle]
pub extern "C" fn fold(
    w: f32,
    src: f32,
    dst: f32,
    source_h: f32,
    h: f32,
    strength: f32,
    cursor: f32,
    lift: f32,
) -> usize {
    let out = unsafe { &mut *(&raw mut MESH) };
    surface(out, w, src, dst, source_h, h, strength, cursor, lift)
}

#[test]
fn hinges() {
    let mut mesh = vec![0.; LIMIT];
    for height in [0.1, 23., 199., 200., 30000.] {
        let len = surface(&mut mesh, 500., 7., 40., 200., height, 1., 0.5, 1.);
        assert_eq!(mesh[1], 40.);
        assert_eq!(mesh[len - 5], 40. + height);
        assert_eq!(mesh[len - 2], 207.);
        assert_eq!(mesh[len - 4], 0.);
        for tri in mesh[..len].chunks_exact(18) {
            assert!(tri.iter().all(|x| x.is_finite()));
            let area =
                (tri[6] - tri[0]) * (tri[13] - tri[1]) - (tri[7] - tri[1]) * (tri[12] - tri[0]);
            assert!(area > 0.);
            assert!(tri[2] >= 0.);
            if height == 200. {
                assert_eq!(tri[2], 0.)
            }
        }
    }
}
