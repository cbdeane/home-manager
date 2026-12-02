use super::Scene;
use crate::framebuffer::Framebuffer;

pub struct Aurora {
    frame: usize,
}

impl Aurora {
    pub fn new() -> Self {
        Self { frame: 0 }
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
}

impl Scene for Aurora {
    fn id(&self) -> &'static str {
        "aurora"
    }

    fn tick(&mut self) {
        self.frame = self.frame.wrapping_add(1);
    }

    fn render(&self, fb: &mut Framebuffer) {
        let w = fb.width().max(10);
        let h = fb.height().max(10);
        let t = self.frame as f32 * 0.04;

        fb.clear();

        for y in 0..h {
            for x in 0..w {
                let xf = x as f32;
                let yf = y as f32;

                let is_star = y < h / 3
                    && ((x as usize * 31 + y as usize * 17 + 7) % 97 == 0)
                    && (xf * 0.5 + yf * 0.3 + t).sin().abs() > 0.3;

                let mut intensity: f32 = 0.0;
                let mut hue: f32 = 160.0;
                let mut best_a: f32 = 0.0;

                let layers = [
                    (160.0, 0.02, 0.015, 6.0, 0.8),
                    (190.0, 0.015, 0.02, 8.0, 0.55),
                    (280.0, 0.025, 0.01, 5.0, 0.7),
                ];

                for (lh, freq, speed, amp, center_ratio) in layers {
                    let center_y = h as f32 * center_ratio;
                    let wave_y = center_y
                        + (xf * freq + t * speed * 40.0).sin() * amp
                        + (xf * freq * 0.5 + t * 0.7).cos() * (amp * 0.5);
                    let dist = (yf - wave_y).abs();
                    let a = (-dist * 0.25).exp() * 0.9;
                    if a > best_a {
                        best_a = a;
                        hue = lh + (xf * 0.1 + t * 5.0).sin() * 15.0;
                    }
                    intensity = intensity.max(a);
                }

                if is_star && intensity < 0.2 {
                    fb.set(x, y, '.', Some((220, 220, 255)));
                } else if intensity > 0.05 {
                    let v = (0.5 + intensity * 0.5).clamp(0.0, 1.0);
                    let s = 0.85;
                    let (r, g, b) = Self::hsv_to_rgb(hue, s, v);
                    // ASCII-safe 1-cell glyphs - replace block chars with ascii
                    let ch = if intensity > 0.7 {
                        '#'
                    } else if intensity > 0.5 {
                        '*'
                    } else if intensity > 0.3 {
                        '+'
                    } else if intensity > 0.15 {
                        ':'
                    } else {
                        '.'
                    };
                    let shimmer = ((xf * 0.1 + yf * 0.2 + t * 2.0).sin() * 10.0) as i16;
                    let (r, g, b) = (
                        (r as i16 + shimmer).clamp(0, 255) as u8,
                        (g as i16 + shimmer).clamp(0, 255) as u8,
                        (b as i16 + shimmer).clamp(0, 255) as u8,
                    );
                    fb.set(x, y, ch, Some((r, g, b)));
                } else if y >= h - 3 {
                    let mountain =
                        ((xf * 0.03 + t * 0.01).sin() * 2.0 + (xf * 0.07).cos() * 1.0).abs();
                    let threshold = 1.5;
                    if (h as f32 - yf) < mountain + 1.0 && mountain > threshold - 0.5 {
                        // ASCII-safe mountain: '^' instead of ▲
                        fb.set(x, y, '^', Some((20, 20, 30)));
                    } else {
                        // blank - no bg to avoid per-cell bg resets
                    }
                } else {
                    // blank night sky - no per-cell background truecolor for blanks
                    // leave as space with no bg
                }
            }
        }
    }
}
