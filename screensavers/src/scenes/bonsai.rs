use super::Scene;
use crate::framebuffer::Framebuffer;
use std::cell::Cell;

// Port of cbonsai https://gitlab.com/jallbrit/cbonsai
// Live-growing bonsai tree. Defaults match cbonsai: life 32, multiplier 5, seed 119 demo.

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum BranchType {
    Trunk = 0,
    ShootLeft = 1,
    ShootRight = 2,
    Dying = 3,
    Dead = 4,
}

impl From<i32> for BranchType {
    fn from(v: i32) -> Self {
        match v {
            0 => BranchType::Trunk,
            1 => BranchType::ShootLeft,
            2 => BranchType::ShootRight,
            3 => BranchType::Dying,
            4 => BranchType::Dead,
            _ => BranchType::Trunk,
        }
    }
}

struct Branch {
    x: i32,
    y: i32,
    ty: BranchType,
    life: i32,
    shoot_cd: i32,
}

struct StoredCell {
    x: i32,
    y: i32,
    ch: char,
    fg: Option<(u8, u8, u8)>,
}

pub struct Bonsai {
    life_start: i32,
    multiplier: i32,
    base_type: i32,
    leaves: Vec<char>,
    colors: [u8; 4],
    seed: u64,
    rng: u64,
    branches: Vec<Branch>,
    cells: Vec<StoredCell>,
    frame: usize,
    shoots: i32,
    shoot_counter: i32,
    branches_count: i32,
    done: bool,
    wait: usize,
    last_w: Cell<usize>,
    last_h: Cell<usize>,
}

impl Bonsai {
    pub fn new() -> Self {
        let seed = 119u64;
        let mut s = Self {
            life_start: 32,
            multiplier: 5,
            base_type: 1,
            leaves: vec!['&'],
            colors: [2, 3, 10, 11],
            seed,
            rng: seed
                .wrapping_mul(0x9e3779b97f4a7c15)
                .wrapping_add(0x85ebca6b),
            branches: Vec::new(),
            cells: Vec::new(),
            frame: 0,
            shoots: 0,
            shoot_counter: 0,
            branches_count: 0,
            done: false,
            wait: 0,
            last_w: Cell::new(0),
            last_h: Cell::new(0),
        };
        s.rng = s.seed.wrapping_mul(6364136223846793005).wrapping_add(1);
        if s.rng == 0 {
            s.rng = 0x9e3779b97f4a7c15;
        }
        s
    }

    fn rng_next(&mut self) -> u64 {
        let mut x = self.rng;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        self.rng = x;
        x.wrapping_mul(0x2545F4914F6CDD1D)
    }
    fn rand_mod(&mut self, m: i32) -> i32 {
        if m <= 0 {
            return 0;
        }
        (self.rng_next() % m as u64) as i32
    }

    fn ansi256_to_rgb(idx: u8) -> (u8, u8, u8) {
        match idx {
            0 => (0, 0, 0),
            1 => (128, 0, 0),
            2 => (0, 128, 0),
            3 => (128, 128, 0),
            4 => (0, 0, 128),
            5 => (128, 0, 128),
            6 => (0, 128, 128),
            7 => (192, 192, 192),
            8 => (128, 128, 128),
            9 => (255, 0, 0),
            10 => (0, 255, 0),
            11 => (255, 255, 0),
            12 => (0, 0, 255),
            13 => (255, 0, 255),
            14 => (0, 255, 255),
            15 => (255, 255, 255),
            16..=231 => {
                let i = idx - 16;
                let r = i / 36;
                let g = (i % 36) / 6;
                let b = i % 6;
                let conv = |v: u8| if v == 0 { 0 } else { 55 + v * 40 };
                (conv(r), conv(g), conv(b))
            }
            232..=255 => {
                let v = 8 + (idx - 232) * 10;
                (v, v, v)
            }
        }
    }

    fn choose_color(&mut self, ty: BranchType) -> Option<(u8, u8, u8)> {
        let (idx, _bold) = match ty {
            BranchType::Trunk | BranchType::ShootLeft | BranchType::ShootRight => {
                if self.rand_mod(2) == 0 {
                    (self.colors[3], true)
                } else {
                    (self.colors[1], false)
                }
            }
            BranchType::Dying => {
                if self.rand_mod(10) == 0 {
                    (self.colors[2], true)
                } else {
                    (self.colors[2], false)
                }
            }
            BranchType::Dead => {
                if self.rand_mod(3) == 0 {
                    (self.colors[0], true)
                } else {
                    (self.colors[0], false)
                }
            }
        };
        let (r, g, b) = Self::ansi256_to_rgb(idx);
        Some((r, g, b))
    }

    fn choose_string(&mut self, ty: BranchType, life: i32, dx: i32, dy: i32) -> String {
        let mut ty = ty;
        if life < 4 {
            ty = BranchType::Dying;
        }
        match ty {
            BranchType::Trunk => {
                if dy == 0 {
                    "~".to_string()
                } else if dx < 0 {
                    "\\".to_string()
                } else if dx == 0 {
                    "|".to_string()
                } else {
                    "/".to_string()
                }
            }
            BranchType::ShootLeft => {
                if dy > 0 {
                    "\\".to_string()
                } else if dy == 0 {
                    "-".to_string()
                } else if dx < 0 {
                    "\\".to_string()
                } else if dx == 0 {
                    "|".to_string()
                } else {
                    "/".to_string()
                }
            }
            BranchType::ShootRight => {
                if dy > 0 {
                    "/".to_string()
                } else if dy == 0 {
                    "-".to_string()
                } else if dx < 0 {
                    "\\".to_string()
                } else if dx == 0 {
                    "|".to_string()
                } else {
                    "/".to_string()
                }
            }
            BranchType::Dying | BranchType::Dead => {
                let len = self.leaves.len() as i32;
                let idx = self.rand_mod(len) as usize;
                let ch = self.leaves[idx];
                ch.to_string()
            }
        }
    }

    #[allow(unused_mut)]
    fn set_deltas(&mut self, ty: BranchType, life: i32, age: i32, multiplier: i32) -> (i32, i32) {
        let mut dx;
        let mut dy;
        match ty {
            BranchType::Trunk => {
                if age <= 2 || life < 4 {
                    dy = 0;
                    dx = self.rand_mod(3) - 1;
                } else if age < (multiplier * 3) {
                    if age % ((multiplier as f32 * 0.5) as i32).max(1) == 0 {
                        dy = -1;
                    } else {
                        dy = 0;
                    }
                    let dice = self.rand_mod(10);
                    if (0..=0).contains(&dice) {
                        dx = -2;
                    } else if (1..=3).contains(&dice) {
                        dx = -1;
                    } else if (4..=5).contains(&dice) {
                        dx = 0;
                    } else if (6..=8).contains(&dice) {
                        dx = 1;
                    } else {
                        dx = 2;
                    }
                } else {
                    let dice = self.rand_mod(10);
                    if dice > 2 {
                        dy = -1;
                    } else {
                        dy = 0;
                    }
                    dx = self.rand_mod(3) - 1;
                }
            }
            BranchType::ShootLeft => {
                let dice = self.rand_mod(10);
                if (0..=1).contains(&dice) {
                    dy = -1;
                } else if (2..=7).contains(&dice) {
                    dy = 0;
                } else {
                    dy = 1;
                }
                let dice2 = self.rand_mod(10);
                if (0..=1).contains(&dice2) {
                    dx = -2;
                } else if (2..=5).contains(&dice2) {
                    dx = -1;
                } else if (6..=8).contains(&dice2) {
                    dx = 0;
                } else {
                    dx = 1;
                }
            }
            BranchType::ShootRight => {
                let dice = self.rand_mod(10);
                if (0..=1).contains(&dice) {
                    dy = -1;
                } else if (2..=7).contains(&dice) {
                    dy = 0;
                } else {
                    dy = 1;
                }
                let dice2 = self.rand_mod(10);
                if (0..=1).contains(&dice2) {
                    dx = 2;
                } else if (2..=5).contains(&dice2) {
                    dx = 1;
                } else if (6..=8).contains(&dice2) {
                    dx = 0;
                } else {
                    dx = -1;
                }
            }
            BranchType::Dying => {
                let dice = self.rand_mod(10);
                if (0..=1).contains(&dice) {
                    dy = -1;
                } else if (2..=8).contains(&dice) {
                    dy = 0;
                } else {
                    dy = 1;
                }
                let dice2 = self.rand_mod(15);
                if dice2 == 0 {
                    dx = -3;
                } else if (1..=2).contains(&dice2) {
                    dx = -2;
                } else if (3..=5).contains(&dice2) {
                    dx = -1;
                } else if (6..=8).contains(&dice2) {
                    dx = 0;
                } else if (9..=11).contains(&dice2) {
                    dx = 1;
                } else if (12..=13).contains(&dice2) {
                    dx = 2;
                } else {
                    dx = 3;
                }
            }
            BranchType::Dead => {
                let dice = self.rand_mod(10);
                if (0..=2).contains(&dice) {
                    dy = -1;
                } else if (3..=6).contains(&dice) {
                    dy = 0;
                } else {
                    dy = 1;
                }
                dx = self.rand_mod(3) - 1;
            }
        }
        (dx, dy)
    }

    fn ensure_started(&mut self) {
        if !self.branches.is_empty() || self.done {
            return;
        }
        let w = self.last_w.get() as i32;
        let h = self.last_h.get() as i32;
        if w == 0 || h == 0 {
            return;
        }
        // Attach trunk to pot center, flush on pot rim
        let base_w = if self.base_type == 1 { 31 } else { 15 };
        let base_h = if self.base_type == 1 { 4 } else { 3 };
        // choose base type that fits
        let mut bt = self.base_type;
        let mut bw = base_w;
        let mut bh = base_h;
        if w < bw + 2 {
            bt = 2;
            bw = 15;
            bh = 3;
        }
        let base_x = (w - bw as i32) / 2;
        let base_y = h - bh as i32;
        let start_x = base_x + bw as i32 / 2;
        let start_y = base_y - 1;
        // store adjusted base_type if we fell back
        self.base_type = bt;
        self.branches.push(Branch {
            x: start_x,
            y: start_y,
            ty: BranchType::Trunk,
            life: self.life_start,
            shoot_cd: self.multiplier,
        });
        self.branches_count = 0;
        self.shoots = 0;
    }

    fn reset_for_new_tree(&mut self) {
        self.cells.clear();
        self.branches.clear();
        self.done = false;
        self.wait = 0;
        self.frame = 0;
        let t = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos() as u64)
            .unwrap_or(0x9e3779b97f4a7c15);
        self.rng = t.wrapping_mul(6364136223846793005).wrapping_add(1);
        if self.rng == 0 {
            self.rng = 0x9e3779b97f4a7c15;
        }
        self.shoot_counter = self.rand_mod(100);
    }
}

impl Scene for Bonsai {
    fn id(&self) -> &'static str {
        "bonsai"
    }

    fn tick(&mut self) {
        self.frame = self.frame.wrapping_add(1);

        if self.done {
            self.wait += 1;
            if self.wait > 60 {
                self.reset_for_new_tree();
            }
            return;
        }

        self.ensure_started();
        if self.branches.is_empty() {
            if !self.cells.is_empty() {
                self.done = true;
                self.wait = 0;
            }
            return;
        }

        let steps_per_tick = 1;
        for _ in 0..steps_per_tick {
            if self.branches.is_empty() {
                break;
            }
            let mut br = self.branches.pop().unwrap();
            if br.life <= 0 {
                continue;
            }
            self.branches_count += 1;
            let age = self.life_start - br.life;
            br.life -= 1;

            let (dx, mut dy) = self.set_deltas(br.ty, br.life, age, self.multiplier);
            let max_y = self.last_h.get() as i32 - if self.base_type == 1 { 4 } else { 3 };
            if dy > 0 && br.y > (max_y - 2) {
                dy -= 1;
            }

            let life = br.life;
            if life < 3 {
                self.branches.push(Branch {
                    x: br.x,
                    y: br.y,
                    ty: BranchType::Dead,
                    life,
                    shoot_cd: 0,
                });
            } else if br.ty == BranchType::Trunk && life < (self.multiplier + 2) {
                self.branches.push(Branch {
                    x: br.x,
                    y: br.y,
                    ty: BranchType::Dying,
                    life,
                    shoot_cd: 0,
                });
            } else if (br.ty == BranchType::ShootLeft || br.ty == BranchType::ShootRight)
                && life < (self.multiplier + 2)
            {
                self.branches.push(Branch {
                    x: br.x,
                    y: br.y,
                    ty: BranchType::Dying,
                    life,
                    shoot_cd: 0,
                });
            } else if br.ty == BranchType::Trunk
                && ((self.rand_mod(3) == 0) || (life % self.multiplier == 0))
            {
                if self.rand_mod(8) == 0 && life > 7 {
                    let new_life = life + (self.rand_mod(5) - 2);
                    self.branches.push(Branch {
                        x: br.x,
                        y: br.y,
                        ty: BranchType::Trunk,
                        life: new_life,
                        shoot_cd: self.multiplier * 2,
                    });
                    br.shoot_cd = self.multiplier * 2;
                } else if br.shoot_cd <= 0 {
                    let shoot_life = life + self.multiplier;
                    self.shoots += 1;
                    self.shoot_counter += 1;
                    let shoot_ty = if self.shoot_counter % 2 == 0 {
                        BranchType::ShootLeft
                    } else {
                        BranchType::ShootRight
                    };
                    self.branches.push(Branch {
                        x: br.x,
                        y: br.y,
                        ty: shoot_ty,
                        life: shoot_life,
                        shoot_cd: self.multiplier,
                    });
                    br.shoot_cd = self.multiplier * 2;
                }
            }
            br.shoot_cd -= 1;

            br.x += dx;
            br.y += dy;

            let w = self.last_w.get() as i32;
            let h = self.last_h.get() as i32;
            let base_h = if self.base_type == 1 { 4 } else { 3 };
            let max_y2 = h - base_h;
            if br.x < 0 {
                br.x = 0;
            }
            if br.x >= w {
                br.x = w - 1;
            }
            if br.y < 0 {
                br.y = 0;
            }
            if br.y >= max_y2 {
                br.y = max_y2 - 1;
            }

            let ty_for_draw = if br.life < 4 {
                BranchType::Dying
            } else {
                br.ty
            };
            let col = self.choose_color(ty_for_draw);
            let s = self.choose_string(ty_for_draw, br.life, dx, dy);
            for (off, ch) in s.chars().enumerate() {
                let nx = br.x + off as i32;
                if nx < 0 || nx >= w {
                    continue;
                }
                self.cells.push(StoredCell {
                    x: nx,
                    y: br.y,
                    ch,
                    fg: col,
                });
            }

            if br.life > 0 {
                self.branches.push(br);
            }
        }

        if self.branches.is_empty() && !self.cells.is_empty() && !self.done {
            self.done = true;
            self.wait = 0;
        }
    }

    fn render(&self, fb: &mut Framebuffer) {
        let w = fb.width().max(20);
        let h = fb.height().max(10);
        self.last_w.set(w);
        self.last_h.set(h);

        fb.clear();

        let base_type = self.base_type;
        let (base_w, base_h) = if base_type == 1 { (31, 4) } else { (15, 3) };
        let mut bw = base_w;
        let mut bh = base_h;
        let mut bt = base_type;
        if w < bw + 2 {
            bw = 15;
            bh = 3;
            bt = 2;
        }
        let base_x = (w.saturating_sub(bw)) / 2;
        let base_y = h.saturating_sub(bh);

        if bt == 1 {
            let leaf = Self::ansi256_to_rgb(self.colors[2]);
            let wood = Self::ansi256_to_rgb(self.colors[3]);
            let dim_leaf = Self::ansi256_to_rgb(self.colors[0]);
            let line0 = ":___________./~~~\\.___________:";
            for (i, ch) in line0.chars().enumerate() {
                let x = base_x + i;
                if x >= w {
                    continue;
                }
                let col = if ch == ':' {
                    Some(Self::ansi256_to_rgb(7))
                } else if ch == '.' || ch == '/' || ch == '\\' || ch == '~' {
                    Some(wood)
                } else if ch == '_' {
                    Some(leaf)
                } else {
                    Some(dim_leaf)
                };
                fb.set(x, base_y, ch, col);
            }
            let line1 = " \\                           / ";
            for (i, ch) in line1.chars().enumerate() {
                let x = base_x + i;
                if x >= w {
                    continue;
                }
                if ch != ' ' {
                    fb.set(x, base_y + 1, ch, Some(Self::ansi256_to_rgb(7)));
                }
            }
            let line2 = "  \\_________________________/ ";
            for (i, ch) in line2.chars().enumerate() {
                let x = base_x + i;
                if x >= w {
                    continue;
                }
                if ch != ' ' {
                    fb.set(x, base_y + 2, ch, Some(Self::ansi256_to_rgb(7)));
                }
            }
            let line3 = "  (_)                     (_)";
            for (i, ch) in line3.chars().enumerate() {
                let x = base_x + i;
                if x >= w {
                    continue;
                }
                if ch != ' ' {
                    fb.set(x, base_y + 3, ch, Some(Self::ansi256_to_rgb(7)));
                }
            }
        } else {
            let line0 = "(---./~~~\\.---)";
            for (i, ch) in line0.chars().enumerate() {
                let x = base_x + i;
                if x >= w {
                    continue;
                }
                let col = if ch == '(' || ch == ')' {
                    Some(Self::ansi256_to_rgb(7))
                } else if ch == '.' || ch == '/' || ch == '\\' || ch == '~' {
                    Some(Self::ansi256_to_rgb(self.colors[3]))
                } else {
                    Some(Self::ansi256_to_rgb(self.colors[2]))
                };
                fb.set(x, base_y, ch, col);
            }
            let line1 = " (           ) ";
            for (i, ch) in line1.chars().enumerate() {
                let x = base_x + i;
                if x >= w {
                    continue;
                }
                if ch != ' ' {
                    fb.set(x, base_y + 1, ch, Some(Self::ansi256_to_rgb(7)));
                }
            }
            let line2 = "  (_________)  ";
            for (i, ch) in line2.chars().enumerate() {
                let x = base_x + i;
                if x >= w {
                    continue;
                }
                if ch != ' ' {
                    fb.set(x, base_y + 2, ch, Some(Self::ansi256_to_rgb(7)));
                }
            }
        }

        for c in &self.cells {
            if c.x < 0 || c.y < 0 {
                continue;
            }
            let x = c.x as usize;
            let y = c.y as usize;
            if x < w && y < h {
                fb.set(x, y, c.ch, c.fg);
            }
        }
    }
}
