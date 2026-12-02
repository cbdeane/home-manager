use std::env;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone)]
pub struct Config {
    pub selected: String,
    pub idle_seconds: u64,
    pub rotate: bool,
    pub rotate_seconds: u64,
    pub enabled: Vec<String>,
}

pub const ALL_SCENES: &[&str] = &["dvd-nix", "fishtank", "aurora", "donut", "bonsai", "planet"];

impl Default for Config {
    fn default() -> Self {
        Self {
            selected: "random".to_string(),
            idle_seconds: 300,
            rotate: true,
            rotate_seconds: 300,
            enabled: ALL_SCENES.iter().map(|s| s.to_string()).collect(),
        }
    }
}

pub fn config_path() -> PathBuf {
    if let Ok(home) = env::var("HOME") {
        PathBuf::from(home)
            .join(".config")
            .join("ascii-screensaver")
            .join("config.toml")
    } else {
        PathBuf::from("config.toml")
    }
}

pub fn ensure_config_dir(path: &Path) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    Ok(())
}

pub fn load_or_create() -> Config {
    let path = config_path();
    if !path.exists() {
        let cfg = Config::default();
        let _ = ensure_config_dir(&path);
        let _ = save(&cfg, &path);
        return cfg;
    }
    match fs::read_to_string(&path) {
        Ok(content) => parse(&content),
        Err(_) => Config::default(),
    }
}

#[allow(dead_code)]
pub fn load() -> Config {
    load_or_create()
}

pub fn save(cfg: &Config, path: &Path) -> std::io::Result<()> {
    ensure_config_dir(path)?;
    let content = serialize(cfg);
    fs::write(path, content)
}

#[allow(dead_code)]
pub fn save_default(cfg: &Config) -> std::io::Result<()> {
    let path = config_path();
    save(cfg, &path)
}

fn serialize(cfg: &Config) -> String {
    let mut out = String::new();
    out.push_str("# ascii-screensaver config\n");
    out.push_str(&format!("selected = \"{}\"\n", escape_toml(&cfg.selected)));
    out.push_str(&format!("idle_seconds = {}\n", cfg.idle_seconds));
    // also allow hyphen variants via comments? we just write underscored
    out.push_str(&format!("rotate = {}\n", cfg.rotate));
    out.push_str(&format!("rotate_seconds = {}\n", cfg.rotate_seconds));
    out.push_str("enabled = [");
    for (i, s) in cfg.enabled.iter().enumerate() {
        if i > 0 {
            out.push_str(", ");
        }
        out.push_str(&format!("\"{}\"", escape_toml(s)));
    }
    out.push_str("]\n");
    out
}

fn escape_toml(s: &str) -> String {
    s.replace('\\', "\\\\").replace('"', "\\\"")
}

pub fn parse(content: &str) -> Config {
    let mut cfg = Config::default();
    // we will track if enabled was explicitly set
    let mut enabled_set = false;
    let mut enabled_tmp: Vec<String> = Vec::new();

    for raw_line in content.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        // remove inline comment not inside quotes? simplify: split at # if not inside quotes
        let line = strip_inline_comment(line);
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        if let Some(eq) = line.find('=') {
            let key = line[..eq].trim();
            let val = line[eq + 1..].trim();
            // normalize key: allow hyphen or underscore
            let key_norm = key.replace('-', "_");
            match key_norm.as_str() {
                "selected" => {
                    if let Some(v) = parse_string(val) {
                        cfg.selected = v;
                    }
                }
                "idle_seconds" => {
                    if let Some(v) = parse_u64(val) {
                        cfg.idle_seconds = v;
                    }
                }
                "rotate" => {
                    if let Some(v) = parse_bool(val) {
                        cfg.rotate = v;
                    }
                }
                "rotate_seconds" => {
                    if let Some(v) = parse_u64(val) {
                        cfg.rotate_seconds = v;
                    }
                }
                "enabled" => {
                    if let Some(arr) = parse_string_array(val) {
                        enabled_tmp = arr;
                        enabled_set = true;
                    }
                }
                _ => {}
            }
        }
    }
    if enabled_set {
        // filter to valid scenes? keep even invalid? filter to known scenes
        // keep original if empty? fallback to all
        if enabled_tmp.is_empty() {
            // keep default? but empty means none enabled, keep empty
        }
        cfg.enabled = enabled_tmp;
        if cfg.enabled.is_empty() {
            // ensure at least one? keep empty but random will fallback
        }
        // if enabled was set but contains invalid entries, filter? we keep as is but normalize
        // remove duplicates and keep order
        let mut seen = std::collections::HashSet::new();
        let mut filtered = Vec::new();
        for s in cfg.enabled.drain(..) {
            let mut s = s.trim().to_string();
            if s.is_empty() {
                continue;
            }
            // migrate legacy "lava" -> "bonsai" (fully removed)
            if s.eq_ignore_ascii_case("lava")
                || s.eq_ignore_ascii_case("lava-lamp")
                || s.eq_ignore_ascii_case("lamp")
            {
                s = "bonsai".to_string();
            }
            let s_lower = s.to_lowercase();
            if seen.insert(s_lower) {
                filtered.push(s);
            }
        }
        cfg.enabled = filtered;
        if cfg.enabled.is_empty() {
            cfg.enabled = ALL_SCENES.iter().map(|s| s.to_string()).collect();
        }
    } else {
        // no explicit enabled -> use default, but also migrate if default still has lava (shouldn't)
    }
    // also migrate selected if it was lava
    if cfg.selected.eq_ignore_ascii_case("lava")
        || cfg.selected.eq_ignore_ascii_case("lava-lamp")
        || cfg.selected.eq_ignore_ascii_case("lamp")
    {
        cfg.selected = "bonsai".to_string();
    }
    // sanitize selected: keep as is, validation done elsewhere
    cfg
}

fn strip_inline_comment(line: &str) -> String {
    // find # outside quotes
    let mut in_single = false;
    let mut in_double = false;
    let mut escaped = false;
    for (i, c) in line.char_indices() {
        if escaped {
            escaped = false;
            continue;
        }
        if c == '\\' && (in_single || in_double) {
            escaped = true;
            continue;
        }
        if c == '"' && !in_single {
            in_double = !in_double;
        } else if c == '\'' && !in_double {
            in_single = !in_single;
        } else if c == '#' && !in_single && !in_double {
            return line[..i].to_string();
        }
    }
    line.to_string()
}

fn parse_string(val: &str) -> Option<String> {
    let v = val.trim();
    if v.starts_with('"') && v.ends_with('"') && v.len() >= 2 {
        let inner = &v[1..v.len() - 1];
        Some(unescape(inner))
    } else if v.starts_with('\'') && v.ends_with('\'') && v.len() >= 2 {
        let inner = &v[1..v.len() - 1];
        Some(inner.to_string())
    } else {
        // bare word: take until whitespace or comma
        let token = v
            .split_whitespace()
            .next()
            .unwrap_or("")
            .trim_matches(',')
            .trim_matches('\"')
            .trim_matches('\'');
        if token.is_empty() {
            None
        } else {
            Some(token.to_string())
        }
    }
}

fn unescape(s: &str) -> String {
    let mut out = String::new();
    let mut chars = s.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '\\' {
            if let Some(n) = chars.next() {
                match n {
                    'n' => out.push('\n'),
                    't' => out.push('\t'),
                    '\\' => out.push('\\'),
                    '"' => out.push('"'),
                    '\'' => out.push('\''),
                    _ => {
                        out.push('\\');
                        out.push(n);
                    }
                }
            } else {
                out.push('\\');
            }
        } else {
            out.push(c);
        }
    }
    out
}

fn parse_u64(val: &str) -> Option<u64> {
    let v = val
        .trim()
        .trim_matches(',')
        .trim_matches('"')
        .trim_matches('\'');
    // remove trailing comment already done, try parse
    v.parse::<u64>().ok()
}

fn parse_bool(val: &str) -> Option<bool> {
    let v = val.trim().trim_matches(',').to_lowercase();
    let v = v.trim_matches('"').trim_matches('\'');
    match v {
        "true" | "1" | "yes" | "on" => Some(true),
        "false" | "0" | "no" | "off" => Some(false),
        _ => None,
    }
}

fn parse_string_array(val: &str) -> Option<Vec<String>> {
    let v = val.trim();
    if !v.starts_with('[') {
        return None;
    }
    let end = v.find(']')?;
    let inner = &v[1..end];
    let mut res = Vec::new();
    let mut current = String::new();
    let mut in_quotes = false;
    let mut escaped = false;
    let mut quote_char = '"';
    for c in inner.chars() {
        if escaped {
            current.push(c);
            escaped = false;
            continue;
        }
        if c == '\\' && in_quotes {
            escaped = true;
            current.push(c);
            continue;
        }
        if (c == '"' || c == '\'') && !escaped {
            if !in_quotes {
                in_quotes = true;
                quote_char = c;
            } else if c == quote_char {
                in_quotes = false;
            }
            current.push(c);
        } else if c == ',' && !in_quotes {
            let token = current.trim();
            if !token.is_empty() {
                if let Some(s) = parse_string(token) {
                    res.push(s);
                }
            }
            current.clear();
        } else {
            current.push(c);
        }
    }
    let token = current.trim();
    if !token.is_empty() {
        if let Some(s) = parse_string(token) {
            res.push(s);
        }
    }
    Some(res)
}

// JSON helpers for config
pub fn config_to_json(cfg: &Config) -> String {
    let mut out = String::new();
    out.push('{');
    out.push_str(&format!("\"selected\":\"{}\"", escape_json(&cfg.selected)));
    out.push_str(&format!(",\"idle_seconds\":{}", cfg.idle_seconds));
    out.push_str(&format!(",\"rotate\":{}", cfg.rotate));
    out.push_str(&format!(",\"rotate_seconds\":{}", cfg.rotate_seconds));
    out.push_str(",\"enabled\":[");
    for (i, s) in cfg.enabled.iter().enumerate() {
        if i > 0 {
            out.push(',');
        }
        out.push_str(&format!("\"{}\"", escape_json(s)));
    }
    out.push_str("]");
    out.push('}');
    out
}

pub fn escape_json(s: &str) -> String {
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

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn test_parse_basic() {
        let s = r#"
selected = "dvd-nix"
idle_seconds = 600
rotate = false
rotate_seconds = 123
enabled = ["dvd-nix", "aurora"]
"#;
        let cfg = parse(s);
        assert_eq!(cfg.selected, "dvd-nix");
        assert_eq!(cfg.idle_seconds, 600);
        assert_eq!(cfg.rotate, false);
        assert_eq!(cfg.rotate_seconds, 123);
        assert_eq!(cfg.enabled, vec!["dvd-nix", "aurora"]);
    }
}
