use crate::framebuffer::Framebuffer;
use crossterm::{
    cursor::{Hide, MoveTo, Show},
    event::{self, DisableMouseCapture, EnableMouseCapture, Event},
    execute, queue,
    terminal::{
        self, BeginSynchronizedUpdate, Clear, ClearType, DisableLineWrap, EnableLineWrap,
        EndSynchronizedUpdate, EnterAlternateScreen, LeaveAlternateScreen,
    },
};
use std::io::{self, Write};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

static EXIT_REQUESTED: AtomicBool = AtomicBool::new(false);

pub struct Terminal {
    raw_enabled: bool,
    alternate_screen: bool,
    last_size: Option<(u16, u16)>,
    previous_rows: Vec<String>,
}

impl Terminal {
    pub fn new() -> Self {
        let raw_enabled = terminal::enable_raw_mode().is_ok();
        let mut out = io::stdout();
        let alternate_screen = execute!(out, EnterAlternateScreen).is_ok();
        let _ = write!(out, "\x1b]0;ascii-screensaver\x07");
        let _ = execute!(
            out,
            EnableMouseCapture,
            DisableLineWrap,
            Hide,
            Clear(ClearType::All),
            MoveTo(0, 0)
        );
        let _ = out.flush();

        let last_size = terminal::size().ok();

        Self {
            raw_enabled,
            alternate_screen,
            last_size,
            previous_rows: Vec::new(),
        }
    }

    pub fn should_exit(&self) -> bool {
        if EXIT_REQUESTED.load(Ordering::SeqCst) {
            return true;
        }

        while event::poll(Duration::from_millis(0)).unwrap_or(false) {
            match event::read() {
                Ok(Event::Key(_)) | Ok(Event::Mouse(_)) => return true,
                Ok(Event::Resize(_, _))
                | Ok(Event::FocusGained)
                | Ok(Event::FocusLost)
                | Ok(Event::Paste(_)) => {}
                Err(_) => break,
            }
        }

        false
    }

    pub fn size(&self) -> (usize, usize) {
        get_terminal_size()
    }

    #[allow(dead_code)]
    pub fn clear(&self) {
        let mut out = io::stdout();
        let _ = execute!(out, Clear(ClearType::All), MoveTo(0, 0));
        let _ = out.flush();
    }

    /// Present a framebuffer. Clears only on resize (or first frame) to avoid flicker.
    pub fn present(&mut self, fb: &Framebuffer) {
        // crossterm size for resize detection - use crossterm directly
        let cur_size = terminal::size().ok();
        let needs_clear = match (self.last_size, cur_size) {
            (Some((pw, ph)), Some((cw, ch))) => pw != cw || ph != ch,
            (None, Some(_)) => true,
            _ => false,
        };
        if needs_clear {
            self.last_size = cur_size;
            self.previous_rows.clear();
        }

        let mut out = io::stdout();
        let _ = queue!(out, BeginSynchronizedUpdate);
        if needs_clear {
            let _ = queue!(out, Clear(ClearType::All), MoveTo(0, 0));
        }

        let draw_width = fb.width();
        if self.previous_rows.len() != fb.height() {
            self.previous_rows = vec![String::new(); fb.height()];
        }

        for y in 0..fb.height() {
            let row = fb.row_to_ansi(y, draw_width);
            if self.previous_rows[y] != row || needs_clear {
                // No Clear(CurrentLine) — overwriting fixed-width row avoids flash.
                // Clear would briefly blank the line and cause perceived strobe.
                let _ = queue!(out, MoveTo(0, y as u16));
                let _ = write!(out, "{}", row);
                self.previous_rows[y] = row;
            }
        }

        let _ = queue!(out, EndSynchronizedUpdate);
        let _ = out.flush();
    }

    // Keep old write_frame for compatibility if needed, but delegate to present via conversion
    #[allow(dead_code)]
    pub fn write_frame(&self, frame: &str) {
        let mut out = io::stdout();
        let _ = execute!(out, MoveTo(0, 0));
        let _ = write!(out, "{}", frame);
        let _ = out.flush();
    }
}

impl Drop for Terminal {
    fn drop(&mut self) {
        let mut out = io::stdout();
        let _ = write!(out, "\x1b[0m");
        let _ = execute!(
            out,
            DisableMouseCapture,
            EnableLineWrap,
            Show,
            Clear(ClearType::All),
            MoveTo(0, 0)
        );
        if self.alternate_screen {
            let _ = execute!(out, LeaveAlternateScreen);
        }
        let _ = out.flush();
        if self.raw_enabled {
            let _ = terminal::disable_raw_mode();
        }
    }
}

pub fn get_terminal_size() -> (usize, usize) {
    if let Ok((cols, rows)) = terminal::size() {
        if cols > 0 && rows > 0 {
            return (cols as usize, rows as usize);
        }
    }

    if let (Ok(c), Ok(r)) = (
        std::env::var("COLUMNS").map(|v| v.parse::<usize>()),
        std::env::var("LINES").map(|v| v.parse::<usize>()),
    ) {
        if let (Ok(c), Ok(r)) = (c, r) {
            if c > 0 && r > 0 {
                return (c, r);
            }
        }
    }
    (80, 24)
}

#[allow(dead_code)]
pub fn hide_cursor() {
    let mut out = io::stdout();
    let _ = write!(out, "\x1b[?25l");
    let _ = out.flush();
}
#[allow(dead_code)]
pub fn show_cursor() {
    let mut out = io::stdout();
    let _ = write!(out, "\x1b[?25h");
    let _ = out.flush();
}

#[allow(dead_code)]
pub fn color_true(r: u8, g: u8, b: u8) -> String {
    format!("\x1b[38;2;{};{};{}m", r, g, b)
}
#[allow(dead_code)]
pub fn bg_true(r: u8, g: u8, b: u8) -> String {
    format!("\x1b[48;2;{};{};{}m", r, g, b)
}
#[allow(dead_code)]
pub const RESET: &str = "\x1b[0m";
