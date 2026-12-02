mod config;
mod framebuffer;
mod scenes;
mod terminal;

use config::{config_to_json, Config};
use framebuffer::Framebuffer;
use scenes::{create_scene, find_meta, json_list, pick_random, Scene};
use std::env;
use std::process;
use std::time::{Duration, Instant};

fn main() {
    let args: Vec<String> = env::args().collect();
    if args.len() < 2 {
        print_help();
        process::exit(0);
    }

    let cmd = args[1].as_str();

    // Ensure config exists (load_or_create) early for commands that need it
    // But avoid creating for help? still okay.

    match cmd {
        "list" => {
            handle_list(&args);
        }
        "current" => {
            handle_current(&args);
        }
        "set" => {
            handle_set(&args);
        }
        "run" => {
            let scene_arg = if args.len() > 2 {
                Some(args[2].as_str())
            } else {
                None
            };
            handle_run(scene_arg);
        }
        "help" | "--help" | "-h" => {
            print_help();
        }
        "--version" | "-V" | "version" => {
            println!("ascii-screensaver 0.1.0");
        }
        // scene aliases as top-level commands: e.g., `ascii-screensaver dvd-nix`
        _ => {
            if let Some(meta) = find_meta(cmd) {
                // alias for run <scene>
                handle_run(Some(meta.id));
            } else {
                eprintln!("unknown command or scene: {}", cmd);
                eprintln!("Try 'ascii-screensaver --help' for usage.");
                process::exit(1);
            }
        }
    }
}

fn print_help() {
    println!(
        r#"ascii-screensaver - ANSI truecolor ascii screensavers

USAGE:
    ascii-screensaver <command> [options]
    ascii-screensaver <scene>          # alias for 'run <scene>'

COMMANDS:
    list --json                        List available scenes as JSON
    current --json                     Show current config as JSON
    set <key> <value>                  Set config key
        keys: selected, idle-seconds, rotate, rotate-seconds
    run [scene]                        Run screensaver (scene or configured)
    help, --help, -h                   Show this help

SCENES:
    dvd-nix, fishtank, aurora, donut, bonsai, planet
    aliases: dvd, nix, fish, tank, borealis, torus, bonsai, globe, etc.
    special: random

CONFIG:
    ~/.config/ascii-screensaver/config.toml (created with defaults if absent)

EXAMPLES:
    ascii-screensaver list --json
    ascii-screensaver current --json
    ascii-screensaver set selected random
    ascii-screensaver set idle-seconds 300
    ascii-screensaver set rotate true
    ascii-screensaver set rotate-seconds 600
    ascii-screensaver run
    ascii-screensaver run donut
    ascii-screensaver donut

RENDERER:
    Uses ANSI truecolor, hides cursor, clears screen.
    Exit on any key (q, ESC, Ctrl-C) or SIGTERM (hypridle).
"#
    );
}

fn handle_list(args: &[String]) {
    let want_json = args.iter().any(|a| a == "--json" || a == "-j");
    let cfg = config::load_or_create();
    if want_json {
        let json = json_list(&cfg.enabled);
        println!("{}", json);
    } else {
        // human readable fallback
        println!("Available scenes:");
        for meta in scenes::all_metas() {
            let enabled = cfg.enabled.iter().any(|e| e.eq_ignore_ascii_case(meta.id));
            println!(
                "  {:12} {:20} [{}] aliases: {}",
                meta.id,
                meta.name,
                if enabled { "enabled" } else { "disabled" },
                meta.aliases.join(", ")
            );
        }
    }
}

fn handle_current(args: &[String]) {
    let want_json = args.iter().any(|a| a == "--json" || a == "-j");
    let cfg = config::load_or_create();
    if want_json {
        let j = config_to_json(&cfg);
        println!("{}", j);
    } else {
        // toml-like print
        println!("selected = \"{}\"", cfg.selected);
        println!("idle_seconds = {}", cfg.idle_seconds);
        println!("rotate = {}", cfg.rotate);
        println!("rotate_seconds = {}", cfg.rotate_seconds);
        println!(
            "enabled = [{}]",
            cfg.enabled
                .iter()
                .map(|s| format!("\"{}\"", s))
                .collect::<Vec<_>>()
                .join(", ")
        );
    }
}

fn handle_set(args: &[String]) {
    if args.len() < 4 {
        eprintln!("usage: ascii-screensaver set <key> <value>");
        eprintln!("keys: selected, idle-seconds, rotate, rotate-seconds");
        process::exit(1);
    }
    let key_raw = args[2].as_str();
    let value_raw = args[3].as_str();
    let key = key_raw.replace('-', "_").to_lowercase();

    let mut cfg = config::load_or_create();

    match key.as_str() {
        "selected" => {
            let val = value_raw.trim().to_lowercase();
            // validate: must be scene id/alias or "random"
            if val == "random" {
                cfg.selected = "random".to_string();
            } else if let Some(meta) = find_meta(&val) {
                cfg.selected = meta.id.to_string();
            } else {
                eprintln!(
                    "invalid value for selected: {} (expected scene id or 'random')",
                    value_raw
                );
                eprintln!(
                    "available: random, {}",
                    scenes::SCENES
                        .iter()
                        .map(|m| m.id)
                        .collect::<Vec<_>>()
                        .join(", ")
                );
                process::exit(1);
            }
        }
        "idle_seconds" | "idle_secs" | "idle" => match value_raw.parse::<u64>() {
            Ok(v) => {
                cfg.idle_seconds = v;
            }
            Err(_) => {
                eprintln!(
                    "invalid value for idle-seconds: {} (expected integer seconds)",
                    value_raw
                );
                process::exit(1);
            }
        },
        "rotate" => {
            let vlow = value_raw.to_lowercase();
            let b = match vlow.as_str() {
                "true" | "1" | "yes" | "on" => true,
                "false" | "0" | "no" | "off" => false,
                _ => {
                    eprintln!(
                        "invalid value for rotate: {} (expected true/false)",
                        value_raw
                    );
                    process::exit(1);
                }
            };
            cfg.rotate = b;
        }
        "rotate_seconds" | "rotate_secs" => match value_raw.parse::<u64>() {
            Ok(v) => {
                cfg.rotate_seconds = v;
            }
            Err(_) => {
                eprintln!(
                    "invalid value for rotate-seconds: {} (expected integer seconds)",
                    value_raw
                );
                process::exit(1);
            }
        },
        _ => {
            eprintln!(
                "unknown key: {} (allowed: selected, idle-seconds, rotate, rotate-seconds)",
                key_raw
            );
            process::exit(1);
        }
    }

    let path = config::config_path();
    if let Err(e) = config::save(&cfg, &path) {
        eprintln!("failed to save config to {}: {}", path.display(), e);
        process::exit(1);
    }
    println!("set {} = {}", key_raw, value_raw);
}

fn handle_run(scene_arg: Option<&str>) {
    let cfg = config::load_or_create();

    // Determine initial scene id
    let mut initial_id: String = if let Some(arg) = scene_arg {
        // arg may be scene alias or "random"
        if arg.eq_ignore_ascii_case("random") {
            pick_random(&cfg.enabled)
        } else if let Some(meta) = find_meta(arg) {
            meta.id.to_string()
        } else {
            eprintln!("unknown scene: {}", arg);
            eprintln!(
                "available: random, {}",
                scenes::SCENES
                    .iter()
                    .map(|m| m.id)
                    .collect::<Vec<_>>()
                    .join(", ")
            );
            process::exit(1);
        }
    } else {
        // no arg: use config selected
        if cfg.selected.eq_ignore_ascii_case("random") {
            pick_random(&cfg.enabled)
        } else if let Some(meta) = find_meta(&cfg.selected) {
            meta.id.to_string()
        } else {
            eprintln!(
                "config selected '{}' is invalid, falling back to random",
                cfg.selected
            );
            pick_random(&cfg.enabled)
        }
    };

    // If still empty, fallback
    if initial_id.is_empty() {
        initial_id = pick_random(&cfg.enabled);
    }

    run_loop(initial_id, cfg);
}

fn run_loop(mut current_id: String, cfg: Config) {
    // Initialize terminal - uses crossterm for size/input per requirements
    let mut term = terminal::Terminal::new();

    // Create initial scene
    let mut scene: Box<dyn Scene> = create_scene(&current_id).unwrap_or_else(|| {
        eprintln!(
            "failed to create scene '{}', falling back to dvd-nix",
            current_id
        );
        create_scene("dvd-nix").expect("dvd-nix must exist")
    });

    let mut last_rotate = Instant::now();
    let rotate_enabled =
        cfg.rotate && cfg.selected.eq_ignore_ascii_case("random") && cfg.rotate_seconds > 0;
    let rotate_duration = Duration::from_secs(cfg.rotate_seconds);
    let rotation_order = ordered_enabled_scenes(&cfg.enabled);

    // frame timing: ~15 FPS (66ms) - lowered per renderer stabilization
    let frame_duration = Duration::from_millis(66);

    // framebuffer - fixed-width ASCII-safe frames, cleared only on resize/full redraw
    let (init_w, init_h) = term.size();
    let mut fb = Framebuffer::new(init_w.saturating_sub(1).max(1), init_h);

    loop {
        // check input exit flag (any key)
        if term.should_exit() {
            break;
        }

        // check rotate
        if rotate_enabled && last_rotate.elapsed() >= rotate_duration {
            let next_id = next_scene_id(&rotation_order, &current_id);
            if let Some(new_scene) = create_scene(&next_id) {
                current_id = next_id;
                scene = new_scene;
            }
            last_rotate = Instant::now();
        }

        // tick scene
        scene.tick();

        let (w, h) = term.size();
        // Resize framebuffer only when terminal size changed; clear only on resize/full redraw
        let w = w.saturating_sub(1).max(1);
        if fb.width() != w || fb.height() != h {
            fb.resize(w, h);
        } else {
            fb.clear();
        }
        scene.render(&mut fb);
        term.present(&fb);

        // frame pacing
        std::thread::sleep(frame_duration);

        // also check should_exit after sleep to be responsive
        if term.should_exit() {
            break;
        }
    }
    // Terminal Drop restores cursor, raw mode, and alternate screen.
}

fn ordered_enabled_scenes(enabled: &[String]) -> Vec<String> {
    scenes::enabled_metas(enabled)
        .into_iter()
        .map(|meta| meta.id.to_string())
        .collect()
}

fn next_scene_id(order: &[String], current_id: &str) -> String {
    if order.is_empty() {
        return pick_random(order);
    }

    let current_index = order.iter().position(|id| id == current_id);
    let next_index = current_index.map_or(0, |index| (index + 1) % order.len());
    order[next_index].clone()
}
