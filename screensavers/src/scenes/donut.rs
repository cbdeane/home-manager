use super::Scene;
use crate::framebuffer::Framebuffer;

pub struct Donut {
    a: f32,
    b: f32,
    frame: usize,
}

impl Donut {
    pub fn new() -> Self {
        Self {
            a: 0.0,
            b: 0.0,
            frame: 0,
        }
    }
}

impl Scene for Donut {
    fn id(&self) -> &'static str {
        "donut"
    }

    fn tick(&mut self) {
        self.a += 0.07;
        self.b += 0.03;
        self.frame = self.frame.wrapping_add(1);
    }

    fn render(&self, fb: &mut Framebuffer) {
        let w = fb.width().max(20);
        let h = fb.height().max(10);
        // ASCII-safe luminance chars — 12 levels
        let lum_chars = ['.', ',', '-', '~', ':', ';', '=', '!', '*', '#', '$', '@'];
        let mut b_buf: Vec<char> = vec![' '; w * h];
        let mut z_buf: Vec<f32> = vec![0.0; w * h];
        let mut c_buf: Vec<u8> = vec![0; w * h];

        // Bigger, higher-res torus: larger radii + viewport-scaled projection.
        // Previous k1 was ~10 and never scaled with terminal size. For fullscreen
        // at font-size 14 the torus stayed tiny; scale k1 with min(w,h) instead.
        let r1 = 1.35f32;
        let r2 = 2.9f32;
        let k2 = 5.0f32;
        // Projected outer radius ≈ k1*(r1+r2)/k2. Target ~0.38*min(w,h) radius
        // (so diameter ~75% of min dimension before the 0.5 y-scale).
        // Solve k1 = target_radius*k2/(r1+r2) => k1 ≈ min*0.38*k2/(r1+r2)
        // Empirically use min*0.45 as clean scale, clamped for tiny terms.
        let k1 = ((w.min(h) as f32 * 0.48).max(18.0)).min(96.0);

        let cos_a = self.a.cos();
        let sin_a = self.a.sin();
        let cos_b = self.b.cos();
        let sin_b = self.b.sin();

        // Higher-res sampling: smaller steps fill gaps at larger scale.
        // Was theta 0.02 (~314 samples) / phi 0.07 (~90 samples) ≈ 28k points.
        // Now theta 0.015 (~418) / phi 0.035 (~179) ≈ 75k points, ~2.6x denser.
        let theta_step = 0.015f32;
        let phi_step = 0.035f32;
        let mut theta: f32 = 0.0;
        while theta < 6.28 {
            let costheta = theta.cos();
            let sintheta = theta.sin();
            let mut phi: f32 = 0.0;
            while phi < 6.28 {
                let cosphi = phi.cos();
                let sinphi = phi.sin();

                let circlex = r2 + r1 * costheta;
                let circley = r1 * sintheta;

                let x =
                    circlex * (cos_b * cosphi + sin_a * sin_b * sinphi) - circley * cos_a * sin_b;
                let y =
                    circlex * (sin_b * cosphi - sin_a * cos_b * sinphi) + circley * cos_a * cos_b;
                let z = k2 + cos_a * circlex * sinphi + circley * sin_a;
                let ooz = 1.0 / z;
                let xp = (w as f32 / 2.0 + k1 * ooz * x) as i32;
                let yp = (h as f32 / 2.0 - k1 * ooz * y * 0.5) as i32;

                let l = cosphi * costheta * sin_b - cos_a * costheta * sinphi - sin_a * sintheta
                    + cos_b * (cos_a * sintheta - costheta * sin_a * sinphi);
                if l > 0.0 && xp >= 0 && xp < w as i32 && yp >= 0 && yp < h as i32 {
                    let idx = (xp + yp * w as i32) as usize;
                    if ooz > z_buf[idx] {
                        z_buf[idx] = ooz;
                        let lum_idx = (l * 8.0) as usize;
                        let lum_idx = lum_idx.min(lum_chars.len() - 1);
                        b_buf[idx] = lum_chars[lum_idx];
                        c_buf[idx] = lum_idx as u8;
                    }
                }

                phi += phi_step;
            }
            theta += theta_step;
        }

        fb.clear();
        let hue_base = (self.frame as f32 * 0.8) % 360.0;
        for y in 0..h {
            for x in 0..w {
                let idx = x + y * w;
                let ch = b_buf[idx];
                if ch == ' ' {
                    // blank - no bg, no fg
                    continue;
                } else {
                    let lum = c_buf[idx] as f32 / (lum_chars.len() as f32);
                    let hue = (hue_base + (x as f32 * 0.5) + lum * 30.0) % 360.0;
                    let (r, g, b) = hsv_to_rgb(hue, 0.9, 0.6 + lum * 0.4);
                    fb.set(x, y, ch, Some((r, g, b)));
                }
            }
        }
    }
}

fn hsv_to_rgb(h: f32, s: f32, v: f32) -> (u8, u8, u8) {
    let h = h % 360.0;
    let c = v * s;
    let x = c * (1.0 - ((h / 60.0) % 2.0 - 1.0).abs());
    let m = v - c;
    let (r1, g1, b1) = match h as u32 {
        0..=59 => (c, x, 0.0),
        60..=119 => (x, c, 0.0),
        120..=179 => (0.0, c, x),
        180..=239 => (0.0, x, c),
        240..=299 => (x, 0.0, c),
        _ => (c, 0.0, x),
    };
    (
        ((r1 + m) * 255.0) as u8,
        ((g1 + m) * 255.0) as u8,
        ((b1 + m) * 255.0) as u8,
    )
}
