use super::Scene;
use crate::framebuffer::Framebuffer;

pub struct DvdNix {
    x: f32,
    y: f32,
    vx: f32,
    vy: f32,
    hue: f32,
    frame: usize,
}

impl DvdNix {
    pub fn new() -> Self {
        Self {
            x: 5.0,
            y: 3.0,
            vx: 0.8,
            vy: 0.5,
            hue: 0.0,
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

// Exact Nix logo from fastfetch --logo nixos (20 lines, ~41 chars wide, block art)
const NIX_LOGO: &[&str] = &[
    "          ▗▄▄▄       ▗▄▄▄▄    ▄▄▄▖",
    "          ▜███▙       ▜███▙  ▟███▛",
    "           ▜███▙       ▜███▙▟███▛",
    "            ▜███▙       ▜██████▛",
    "     ▟█████████████████▙ ▜████▛     ▟▙",
    "    ▟███████████████████▙ ▜███▙    ▟██▙",
    "           ▄▄▄▄▖           ▜███▙  ▟███▛",
    "          ▟███▛             ▜██▛ ▟███▛",
    "         ▟███▛               ▜▛ ▟███▛",
    "▟███████████▛                  ▟██████████▙",
    "▜██████████▛                  ▟███████████▛",
    "      ▟███▛ ▟▙               ▟███▛",
    "     ▟███▛ ▟██▙             ▟███▛",
    "    ▟███▛  ▜███▙           ▝▀▀▀▀",
    "    ▜██▛    ▜███▙ ▜██████████████████▛",
    "     ▜▛     ▟████▙ ▜████████████████▛",
    "           ▟██████▙         ▜███▙",
    "          ▟███▛▜███▙         ▜███▙",
    "         ▟███▛  ▜███▙         ▜███▙",
    "         ▝▀▀▀    ▀▀▀▀▘         ▀▀▀▘",
];

impl Scene for DvdNix {
    fn id(&self) -> &'static str {
        "dvd-nix"
    }

    fn tick(&mut self) {
        self.x += self.vx;
        self.y += self.vy;
        self.hue = (self.hue + 0.5) % 360.0;
        self.frame = self.frame.wrapping_add(1);
    }

    fn render(&self, fb: &mut Framebuffer) {
        let w = fb.width().max(10);
        let h = fb.height().max(5);

        // Logo dimensions from NIX_LOGO (chars, not bytes)
        let logo_w = NIX_LOGO
            .iter()
            .map(|s| s.chars().count())
            .max()
            .unwrap_or(11);
        let logo_h = NIX_LOGO.len();

        // Bounce area: leave 1 cell border so we never hit autowrap edge.
        // If terminal is smaller than logo, clamp to allow clipping but no panic.
        let max_x = w.saturating_sub(logo_w + 2) as f32;
        let max_y = h.saturating_sub(logo_h + 2) as f32;
        let max_x = max_x.max(1.0);
        let max_y = max_y.max(1.0);

        let raw_x = 2.0 + (self.frame as f32 * self.vx);
        let raw_y = 1.0 + (self.frame as f32 * self.vy);

        fn ping_pong(v: f32, max: f32) -> f32 {
            let period = 2.0 * max;
            let m = v % period;
            let m = if m < 0.0 { m + period } else { m };
            if m > max {
                period - m
            } else {
                m
            }
        }

        let px = ping_pong(raw_x, max_x) as usize;
        let py = ping_pong(raw_y, max_y) as usize;

        // Hue cycles slowly; boost on virtual bounce (when ping_pong near edge we
        // add a subtle shift so color pop feels like DVD hit).
        let near_edge_x = (ping_pong(raw_x, max_x) - 0.0).abs() < 0.6
            || (ping_pong(raw_x, max_x) - max_x).abs() < 0.6;
        let near_edge_y = (ping_pong(raw_y, max_y) - 0.0).abs() < 0.6
            || (ping_pong(raw_y, max_y) - max_y).abs() < 0.6;
        let hue_boost = if near_edge_x || near_edge_y {
            12.0
        } else {
            0.0
        };
        let (r, g, b) = Self::hsv_to_rgb((self.hue + hue_boost) % 360.0, 0.9, 0.95);

        fb.clear();

        // subtle starfield background: deterministic
        for y in 0..h {
            for x in 0..w {
                let star = ((x * 13 + y * 7 + self.frame / 3) % 200) == 0;
                if star
                    && y > 0
                    && y < h - 1
                    && !(y >= py && y < py + logo_h && x >= px && x < px + logo_w)
                {
                    fb.set(x, y, '.', Some((100, 100, 140)));
                }
            }
        }

        // draw logo on top — unicode-aware
        for (ly, line) in NIX_LOGO.iter().enumerate() {
            let y = py + ly;
            if y >= h {
                continue;
            }
            for (lx, ch) in line.chars().enumerate() {
                let x = px + lx;
                if x >= w {
                    continue;
                }
                if ch != ' ' {
                    fb.set_unicode(x, y, ch, Some((r, g, b)));
                }
            }
        }
    }
}
