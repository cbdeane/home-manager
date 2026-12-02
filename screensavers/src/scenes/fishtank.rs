use super::Scene;
use crate::framebuffer::Framebuffer;

#[derive(Clone)]
struct Fish {
    x: f32,
    y: f32,
    vx: f32,
    size: usize, // 0 small, 1 medium, 2 large
    hue: f32,
    dir: i32, // 1 right, -1 left
}

struct Bubble {
    // Normalized 0..1 across width (x) and 0..1 across height (y, 0 top .. 1 bottom)
    x: f32,
    y: f32,
    vy: f32,
    phase: f32,
}

pub struct FishTank {
    fish: Vec<Fish>,
    bubbles: Vec<Bubble>,
    frame: usize,
    weed_phase: f32,
}

impl FishTank {
    pub fn new() -> Self {
        let fish = vec![
            Fish {
                x: 10.0,
                y: 8.0,
                vx: 0.6,
                size: 1,
                hue: 25.0,
                dir: 1,
            },
            Fish {
                x: 30.0,
                y: 12.0,
                vx: 0.4,
                size: 2,
                hue: 200.0,
                dir: -1,
            },
            Fish {
                x: 50.0,
                y: 6.0,
                vx: 0.5,
                size: 1,
                hue: 10.0,
                dir: 1,
            },
            Fish {
                x: 15.0,
                y: 15.0,
                vx: 0.35,
                size: 0,
                hue: 50.0,
                dir: 1,
            },
            Fish {
                x: 65.0,
                y: 10.0,
                vx: 0.45,
                size: 2,
                hue: 320.0,
                dir: -1,
            },
        ];
        // Bubbles normalized 0..1, spread across width
        let bubbles = vec![
            Bubble {
                x: 0.25,
                y: 0.85,
                vy: 0.018,
                phase: 0.0,
            },
            Bubble {
                x: 0.55,
                y: 0.95,
                vy: 0.022,
                phase: 1.2,
            },
            Bubble {
                x: 0.72,
                y: 0.70,
                vy: 0.015,
                phase: 2.5,
            },
            Bubble {
                x: 0.15,
                y: 0.90,
                vy: 0.019,
                phase: 0.7,
            },
            Bubble {
                x: 0.88,
                y: 0.65,
                vy: 0.016,
                phase: 1.8,
            },
            Bubble {
                x: 0.40,
                y: 0.78,
                vy: 0.017,
                phase: 3.1,
            },
            Bubble {
                x: 0.62,
                y: 0.88,
                vy: 0.020,
                phase: 0.9,
            },
        ];
        Self {
            fish,
            bubbles,
            frame: 0,
            weed_phase: 0.0,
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

impl Scene for FishTank {
    fn id(&self) -> &'static str {
        "fishtank"
    }

    fn tick(&mut self) {
        self.frame = self.frame.wrapping_add(1);
        self.weed_phase += 0.07;
        for f in &mut self.fish {
            f.x += f.vx * f.dir as f32;
            f.y += (self.frame as f32 * 0.02 + f.hue * 0.01).sin() * 0.07;
            // Wrap fish toroidally with margin so they fully exit before re-enter
            // Keep x in -20..w+20 virtual; will modulo in render, so no clamp needed here
            if f.x > 400.0 {
                f.x -= 420.0;
            }
            if f.x < -20.0 {
                f.x += 420.0;
            }
        }
        for b in &mut self.bubbles {
            b.y -= b.vy;
            // gentle horizontal wobble normalized
            b.x += (b.phase + self.frame as f32 * 0.05).sin() * 0.0025;
            if b.x < 0.0 {
                b.x += 1.0;
            }
            if b.x > 1.0 {
                b.x -= 1.0;
            }
            if b.y < 0.02 {
                b.y = 0.96 + (b.phase * 1.7 % 0.03);
                // respawn x pseudo-random across full width
                let rnd =
                    ((self.frame as f32 * 0.37 + b.phase * 17.0).sin().abs() * 0.8 + 0.1) % 1.0;
                b.x = rnd;
            }
        }
    }

    fn render(&self, fb: &mut Framebuffer) {
        let w = fb.width().max(20);
        let h = fb.height().max(10);
        fb.clear();

        let mut occupied = vec![vec![false; w]; h];

        // Bubbles — normalized coords mapped to current w/h, so they distribute
        // across entire width even on fullscreen, fixing top-left cluster.
        for b in &self.bubbles {
            let bx = (b.x * w as f32).clamp(0.0, w as f32 - 1.0) as usize;
            let by = (b.y * h as f32).clamp(0.0, h as f32 - 1.0) as usize;
            if by < h && bx < w {
                // main bubble 'o' with brighter cyan
                fb.set(bx, by, 'o', Some((170, 220, 255)));
                occupied[by][bx] = true;
            }
            // trail dot one row below (rising)
            if by + 1 < h && self.frame % 2 == 0 {
                let by2 = by + 1;
                if !occupied[by2][bx] {
                    fb.set(bx, by2, '.', Some((150, 200, 255)));
                    occupied[by2][bx] = true;
                }
            }
            // occasional second trail for larger view
            if by + 2 < h && self.frame % 3 == 0 {
                let by2 = by + 2;
                if !occupied[by2][bx] {
                    fb.set(bx, by2, '\'', Some((130, 190, 245)));
                }
            }
        }

        // Fish — richer sprites, with eye and fins
        for f in &self.fish {
            let max_x = w as f32;
            let mut fx = f.x % max_x;
            if fx < 0.0 {
                fx += max_x;
            }
            let fx = fx as usize % w;
            // y with bobbing, clamp inside tank border
            let fy = (f.y as usize) % h;
            let fy = fy.clamp(1, h.saturating_sub(2));

            // Sprite selection: size 0 small (eye), size1 medium with stripes, size2 large 2-row
            let (body_rows, body_len) = match (f.dir, f.size) {
                (1, 0) => (vec![">><o".to_string()], 4), // right small: tail '>' body '><' head 'o'
                (-1, 0) => (vec!["o><<".to_string()], 4), // left small mirrored
                (1, 1) => (vec!["><{{o>".to_string()], 7), // right medium with eye
                (-1, 1) => (vec!["<o}}><".to_string()], 7), // left medium
                (1, 2) => (vec!["  ^   ".to_string(), ">{o}}-)>".to_string()], 8), // right large 2-row, dorsal fin ^ at middle
                (-1, 2) => (vec!["   ^  ".to_string(), "<-{o{<".to_string()], 7),  // left large
                _ => (vec!["><o".to_string()], 3),
            };

            let (r, g, b) = Self::hsv_to_rgb(f.hue, 0.7, 0.9);
            // belly highlight slightly brighter
            let (r2, g2, b2) = (
                (r as u16 + 18).min(255) as u8,
                (g as u16 + 18).min(255) as u8,
                (b as u16 + 18).min(255) as u8,
            );

            for (row_idx, row_str) in body_rows.iter().enumerate() {
                let yy = if body_rows.len() == 2 {
                    // 2-row fish: row 0 is fin at fy-1, row1 is body at fy
                    if row_idx == 0 {
                        fy.saturating_sub(1)
                    } else {
                        fy
                    }
                } else {
                    fy
                };
                if yy >= h {
                    continue;
                }
                for (i, ch) in row_str.chars().enumerate() {
                    if ch == ' ' {
                        continue;
                    }
                    let xx = if f.dir > 0 {
                        fx as i32 + i as i32 - 2 // offset so head centered at fx
                    } else {
                        fx as i32 - i as i32 + 2
                    };
                    if xx >= 0 && (xx as usize) < w {
                        let xxu = xx as usize;
                        // color: eye 'o'/'O' '@' slightly brighter, braces slightly dimmer
                        let col = if ch == 'o' || ch == 'O' || ch == '@' {
                            (255, 255, 255)
                        } else if ch == '{' || ch == '}' || ch == '-' {
                            (r2, g2, b2)
                        } else if ch == '^' {
                            (r, g, b)
                        } else {
                            (r, g, b)
                        };
                        if !occupied[yy][xxu] || ch == 'o' {
                            fb.set(xxu, yy, ch, Some(col));
                            occupied[yy][xxu] = true;
                        }
                    }
                }
            }
            // keep original length for tail calc compatibility (not needed now as sprites include tail)
            let _ = body_len;
        }

        // seaweed at bottom - ASCII '|' and '~'
        let weed_count = (w / 10).max(3);
        for i in 0..weed_count {
            let base_x = (i * 10 + 3 + (i * 7 % 5)) % w;
            let height_weed =
                3 + (i % 4) + ((self.weed_phase + i as f32).sin().abs() * 3.0) as usize;
            for dy in 0..height_weed {
                let y = h - 1 - dy;
                if y >= h {
                    continue;
                }
                let sway =
                    ((self.weed_phase + i as f32 * 0.7 + dy as f32 * 0.3).sin() * 1.8) as i32;
                let x = base_x as i32 + sway;
                if x >= 0 && (x as usize) < w {
                    let x = x as usize;
                    if !occupied[y][x] {
                        let ch = if dy == height_weed - 1 { '~' } else { '|' };
                        let gr = 90 + (dy * 18) as u8;
                        fb.set(x, y, ch, Some((28, gr.min(170), 38)));
                        occupied[y][x] = true;
                    }
                }
            }
        }

        // bottom sand - two-tone
        for x in 0..w {
            let y = h - 1;
            if !occupied[y][x] {
                let ch = if x % 7 == 0 { '-' } else { '=' };
                let shade = if ch == '-' { 165 } else { 180 };
                fb.set(x, y, ch, Some((shade, 155, 110)));
            }
        }
        // second sand row for deeper look on tall terminals
        if h > 12 {
            for x in 0..w {
                let y = h - 2;
                if !occupied[y][x] && x % 9 == 0 {
                    fb.set(x, y, '.', Some((160, 140, 110)));
                }
            }
        }
    }
}
