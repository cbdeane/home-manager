use super::Scene;
use crate::framebuffer::Framebuffer;

pub struct Planet {
    angle: f32,
    frame: usize,
}

impl Planet {
    pub fn new() -> Self {
        Self {
            angle: 0.0,
            frame: 0,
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
}

impl Scene for Planet {
    fn id(&self) -> &'static str {
        "planet"
    }

    fn tick(&mut self) {
        self.angle += 0.045;
        if self.angle > 6.283185 {
            self.angle -= 6.283185;
        }
        self.frame = self.frame.wrapping_add(1);
    }

    fn render(&self, fb: &mut Framebuffer) {
        let w = fb.width().max(20);
        let h = fb.height().max(10);
        fb.clear();

        // Starfield background
        for y in 0..h {
            for x in 0..w {
                let star = ((x * 37 + y * 73 + self.frame / 2) % 300) == 0;
                if star && (x as f32 - w as f32 * 0.5).abs() > w as f32 * 0.25 {
                    fb.set(x, y, '.', Some((90, 90, 110)));
                }
            }
        }

        let cx = w as f32 * 0.5;
        let cy = h as f32 * 0.5;
        // Sphere radius ~38% of min dimension, aspect corrected for terminal cells (chars taller)
        let r = (w.min(h) as f32 * 0.38).clamp(8.0, 80.0);
        let r2 = r * r;
        let tilt = 0.18f32;

        // Light direction (upper right)
        let lx = 0.55f32;
        let ly = -0.55f32;
        let lz = 0.62f32;

        let chars = [' ', '.', ':', '-', '=', '+', '*', '#', '%', '@'];
        let cos_a = self.angle.cos();
        let sin_a = self.angle.sin();
        let cos_t = tilt.cos();
        let sin_t = tilt.sin();

        // Bounding box
        let x0 = (cx - r).max(0.0) as i32;
        let x1 = (cx + r).min(w as f32 - 1.0) as i32;
        let y0 = (cy - r * 0.52).max(0.0) as i32;
        let y1 = (cy + r * 0.52).min(h as f32 - 1.0) as i32;

        for py in y0..=y1 {
            for px in x0..=x1 {
                let dx = px as f32 - cx;
                let dy = (py as f32 - cy) * 1.9; // correct aspect (chars ~2x tall)
                let d2 = dx * dx + dy * dy;
                if d2 > r2 {
                    continue;
                }
                let z = (r2 - d2).sqrt();
                // Normal
                let nx = dx / r;
                let ny = dy / r;
                let nz = z / r;

                // Rotate around Y by angle, and tilt around X
                // First Y rotation
                let nx1 = nx * cos_a + nz * sin_a;
                let nz1 = -nx * sin_a + nz * cos_a;
                let ny1 = ny;
                // Tilt around X
                let ny2 = ny1 * cos_t - nz1 * sin_t;
                let nz2 = ny1 * sin_t + nz1 * cos_t;
                let nx2 = nx1;

                // Texture: continents via spherical coordinates
                let lon = nx2.atan2(nz2); // -pi..pi
                let lat = (ny2).asin(); // -pi/2..pi/2
                                        // Continent pattern: mix of low freq sines
                let c1 = (lon * 3.0).sin() * (lat * 2.2).cos();
                let c2 = (lon * 7.0 + 1.1).sin() * 0.3 + (lat * 5.0).cos() * 0.3;
                let continent = c1 + c2;
                let is_land = continent > 0.12;

                // Shading
                let lum = (nx2 * lx + ny2 * ly + nz2 * lz).max(0.0);
                // terminator softness
                let shade = (lum * 0.85 + 0.15).clamp(0.0, 1.0);
                let shade_idx = (shade * (chars.len() - 1) as f32) as usize;
                let ch = chars[shade_idx.min(chars.len() - 1)];

                if ch == ' ' {
                    continue;
                }

                // Colors: land vs sea, modulated by lum and latitude for ice
                let (r, g, b) = if is_land {
                    // land: green/brown, deserts at low lat, ice at poles
                    let lat_abs = lat.abs();
                    if lat_abs > 1.25 {
                        // ice caps
                        let v = 0.7 + shade * 0.3;
                        Self::hsv_to_rgb(200.0, 0.15, v)
                    } else if continent > 0.45 {
                        // mountains/brown
                        let v = 0.45 + shade * 0.45;
                        Self::hsv_to_rgb(28.0, 0.55, v)
                    } else {
                        // forest
                        let v = 0.45 + shade * 0.45;
                        Self::hsv_to_rgb(110.0, 0.65, v)
                    }
                } else {
                    // sea: deep to shallow blue
                    let depth = (1.0 - shade) * 0.4 + 0.2;
                    let v = 0.35 + shade * 0.55;
                    let s = 0.7 + depth * 0.2;
                    Self::hsv_to_rgb(210.0, s, v)
                };

                // Night side dim
                let (r, g, b) = if lum < 0.15 {
                    (
                        (r as f32 * 0.35) as u8,
                        (g as f32 * 0.35) as u8,
                        (b as f32 * 0.5) as u8,
                    )
                } else {
                    (r, g, b)
                };

                fb.set(px as usize, py as usize, ch, Some((r, g, b)));
            }
        }

        // Atmosphere rim glow: draw ring just outside sphere
        for py in y0..=y1 {
            for px in x0..=x1 {
                let dx = px as f32 - cx;
                let dy = (py as f32 - cy) * 1.9;
                let d = (dx * dx + dy * dy).sqrt();
                if d > r && d < r + 1.4 {
                    let alpha = 1.0 - (d - r) / 1.4;
                    if alpha > 0.3 && self.frame % 2 == 0 {
                        fb.set(px as usize, py as usize, '.', Some((100, 130, 180)));
                    }
                }
            }
        }
    }
}
