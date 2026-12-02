pub mod aurora;
pub mod bonsai;
pub mod donut;
pub mod dvd_nix;
pub mod fishtank;
pub mod planet;

use crate::framebuffer::Framebuffer;

pub trait Scene {
    #[allow(dead_code)]
    fn id(&self) -> &'static str;
    fn tick(&mut self);
    fn render(&self, fb: &mut Framebuffer);
}

#[derive(Debug, Clone)]
pub struct SceneMeta {
    pub id: &'static str,
    pub name: &'static str,
    pub description: &'static str,
    pub aliases: &'static [&'static str],
}

pub const SCENES: &[SceneMeta] = &[
    SceneMeta {
        id: "dvd-nix",
        name: "DVD Nix",
        description: "Bouncing Nix logo a la DVD screensaver with truecolor",
        aliases: &["dvd", "nix", "dvd-nix"],
    },
    SceneMeta {
        id: "fishtank",
        name: "Fishtank",
        description: "Serene fishtank with swimming fish and rising bubbles",
        aliases: &["fish", "tank", "fishtank", "fish-tank"],
    },
    SceneMeta {
        id: "aurora",
        name: "Aurora",
        description: "Northern lights aurora with flowing truecolor waves",
        aliases: &["aurora", "borealis", "northern"],
    },
    SceneMeta {
        id: "donut",
        name: "Donut",
        description: "Spinning ASCII torus donut with shading and truecolor",
        aliases: &["donut", "torus", "doughnut"],
    },
    SceneMeta {
        id: "bonsai",
        name: "Bonsai",
        description: "Live-growing bonsai tree (cbonsai port, seed 119 demo)",
        aliases: &["bonsai", "tree", "cbonsai", "bonzai"],
    },
    SceneMeta {
        id: "planet",
        name: "Planet",
        description: "Spinning planet globe with continents (ascsaver inspired)",
        aliases: &["planet", "globe", "earth", "world"],
    },
];

pub fn all_metas() -> &'static [SceneMeta] {
    SCENES
}

pub fn find_meta(id_or_alias: &str) -> Option<&'static SceneMeta> {
    let q = id_or_alias.trim().to_lowercase();
    for m in SCENES {
        if m.id.eq_ignore_ascii_case(&q) {
            return Some(m);
        }
        for a in m.aliases {
            if a.eq_ignore_ascii_case(&q) {
                return Some(m);
            }
        }
    }
    None
}

pub fn resolve_id(id_or_alias: &str) -> Option<&'static str> {
    find_meta(id_or_alias).map(|m| m.id)
}

pub fn create_scene(id: &str) -> Option<Box<dyn Scene>> {
    let resolved = resolve_id(id).unwrap_or(id);
    match resolved {
        "dvd-nix" => Some(Box::new(dvd_nix::DvdNix::new())),
        "fishtank" => Some(Box::new(fishtank::FishTank::new())),
        "aurora" => Some(Box::new(aurora::Aurora::new())),
        "donut" => Some(Box::new(donut::Donut::new())),
        "bonsai" => Some(Box::new(bonsai::Bonsai::new())),
        "planet" => Some(Box::new(planet::Planet::new())),
        _ => None,
    }
}

pub fn enabled_metas(enabled: &[String]) -> Vec<&'static SceneMeta> {
    if enabled.is_empty() {
        return SCENES.iter().collect();
    }
    let set: std::collections::HashSet<String> = enabled.iter().map(|s| s.to_lowercase()).collect();
    SCENES
        .iter()
        .filter(|m| set.contains(&m.id.to_lowercase()))
        .collect()
}

pub fn json_list(enabled: &[String]) -> String {
    // produce JSON array of objects with id,name,description,enabled,aliases
    let enabled_set: std::collections::HashSet<String> =
        enabled.iter().map(|s| s.to_lowercase()).collect();
    let mut out = String::from("[");
    for (i, m) in SCENES.iter().enumerate() {
        if i > 0 {
            out.push(',');
        }
        let is_enabled = enabled_set.contains(&m.id.to_lowercase());
        out.push('{');
        out.push_str(&format!("\"id\":\"{}\"", escape(&m.id)));
        out.push_str(&format!(",\"name\":\"{}\"", escape(&m.name)));
        out.push_str(&format!(",\"description\":\"{}\"", escape(&m.description)));
        out.push_str(&format!(",\"enabled\":{}", is_enabled));
        out.push_str(",\"aliases\":[");
        for (j, a) in m.aliases.iter().enumerate() {
            if j > 0 {
                out.push(',');
            }
            out.push_str(&format!("\"{}\"", escape(a)));
        }
        out.push_str("]");
        out.push('}');
    }
    out.push(']');
    out
}

fn escape(s: &str) -> String {
    let mut out = String::new();
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if c.is_control() => out.push_str(&format!("\\u{:04x}", c as u32)),
            _ => out.push(c),
        }
    }
    out
}

// simple pseudo-random based on time
pub fn random_index(n: usize) -> usize {
    if n == 0 {
        return 0;
    }
    use std::time::{SystemTime, UNIX_EPOCH};
    let mut seed = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos() as u64)
        .unwrap_or(0x9e3779b97f4a7c15);
    // xorshift
    seed ^= seed >> 12;
    seed ^= seed << 25;
    seed ^= seed >> 27;
    seed = seed.wrapping_mul(0x2545F4914F6CDD1D);
    (seed as usize) % n
}

pub fn pick_random(enabled: &[String]) -> String {
    let metas = enabled_metas(enabled);
    if metas.is_empty() {
        // fallback to all
        let idx = random_index(SCENES.len());
        return SCENES[idx].id.to_string();
    }
    let idx = random_index(metas.len());
    metas[idx].id.to_string()
}
