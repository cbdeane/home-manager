#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Cell {
    pub ch: char,
    pub fg: Option<(u8, u8, u8)>,
    pub bg: Option<(u8, u8, u8)>,
}

impl Default for Cell {
    fn default() -> Self {
        Self {
            ch: ' ',
            fg: None,
            bg: None,
        }
    }
}

pub struct Framebuffer {
    width: usize,
    height: usize,
    cells: Vec<Cell>,
}

impl Framebuffer {
    pub fn new(width: usize, height: usize) -> Self {
        let w = width.max(1);
        let h = height.max(1);
        Self {
            width: w,
            height: h,
            cells: vec![Cell::default(); w * h],
        }
    }

    pub fn width(&self) -> usize {
        self.width
    }

    pub fn height(&self) -> usize {
        self.height
    }

    pub fn resize(&mut self, width: usize, height: usize) {
        let w = width.max(1);
        let h = height.max(1);
        if self.width == w && self.height == h {
            self.clear();
            return;
        }
        self.width = w;
        self.height = h;
        self.cells = vec![Cell::default(); w * h];
    }

    pub fn clear(&mut self) {
        for c in &mut self.cells {
            *c = Cell::default();
        }
    }

    #[inline]
    fn idx(&self, x: usize, y: usize) -> Option<usize> {
        if x < self.width && y < self.height {
            Some(y * self.width + x)
        } else {
            None
        }
    }

    fn ascii_char(ch: char) -> char {
        if ch.is_ascii() && !ch.is_control() {
            ch
        } else if ch == ' ' {
            ' '
        } else {
            // fallback for non-ascii: map to '?'
            // but to keep visual, map some common unicode to ascii equivalents if needed
            '?'
        }
    }

    fn unicode_char(ch: char) -> char {
        if ch == ' ' {
            ' '
        } else if ch.is_control() {
            '?'
        } else {
            ch
        }
    }

    pub fn set(&mut self, x: usize, y: usize, ch: char, fg: Option<(u8, u8, u8)>) {
        if let Some(i) = self.idx(x, y) {
            self.cells[i] = Cell {
                ch: Self::ascii_char(ch),
                fg,
                bg: None,
            };
        }
    }

    /// Unicode-aware set for block-art (e.g., Nix logo). Stores char verbatim if printable.
    pub fn set_unicode(&mut self, x: usize, y: usize, ch: char, fg: Option<(u8, u8, u8)>) {
        if let Some(i) = self.idx(x, y) {
            self.cells[i] = Cell {
                ch: Self::unicode_char(ch),
                fg,
                bg: None,
            };
        }
    }

    pub fn set_with_bg(
        &mut self,
        x: usize,
        y: usize,
        ch: char,
        fg: Option<(u8, u8, u8)>,
        bg: Option<(u8, u8, u8)>,
    ) {
        // bg will be ignored for blanks during rendering (avoid per-cell bg resets)
        if let Some(i) = self.idx(x, y) {
            let ch = Self::ascii_char(ch);
            // Avoid storing bg for blank spaces per requirement
            let bg = if ch == ' ' { None } else { bg };
            self.cells[i] = Cell { ch, fg, bg };
        }
    }

    pub fn set_unicode_with_bg(
        &mut self,
        x: usize,
        y: usize,
        ch: char,
        fg: Option<(u8, u8, u8)>,
        bg: Option<(u8, u8, u8)>,
    ) {
        if let Some(i) = self.idx(x, y) {
            let ch = Self::unicode_char(ch);
            let bg = if ch == ' ' { None } else { bg };
            self.cells[i] = Cell { ch, fg, bg };
        }
    }

    #[allow(dead_code)]
    pub fn put_str(&mut self, x: usize, y: usize, s: &str, fg: Option<(u8, u8, u8)>) {
        let mut cx = x;
        for ch in s.chars() {
            if cx >= self.width {
                break;
            }
            // ensure 1-cell: only ascii; if non-ascii, they would be replaced by '?' (1 cell)
            self.set(cx, y, ch, fg);
            cx += 1;
        }
    }

    #[allow(dead_code)]
    pub fn put_str_unicode(&mut self, x: usize, y: usize, s: &str, fg: Option<(u8, u8, u8)>) {
        let mut cx = x;
        for ch in s.chars() {
            if cx >= self.width {
                break;
            }
            self.set_unicode(cx, y, ch, fg);
            cx += 1;
        }
    }

    #[allow(dead_code)]
    pub fn put_str_with_bg(
        &mut self,
        x: usize,
        y: usize,
        s: &str,
        fg: Option<(u8, u8, u8)>,
        bg: Option<(u8, u8, u8)>,
    ) {
        let mut cx = x;
        for ch in s.chars() {
            if cx >= self.width {
                break;
            }
            self.set_with_bg(cx, y, ch, fg, bg);
            cx += 1;
        }
    }

    #[allow(dead_code)]
    pub fn put_str_unicode_with_bg(
        &mut self,
        x: usize,
        y: usize,
        s: &str,
        fg: Option<(u8, u8, u8)>,
        bg: Option<(u8, u8, u8)>,
    ) {
        let mut cx = x;
        for ch in s.chars() {
            if cx >= self.width {
                break;
            }
            self.set_unicode_with_bg(cx, y, ch, fg, bg);
            cx += 1;
        }
    }

    #[allow(dead_code)]
    pub fn fill(&mut self, ch: char, fg: Option<(u8, u8, u8)>) {
        let ch = Self::ascii_char(ch);
        let fg = fg;
        for c in &mut self.cells {
            *c = Cell { ch, fg, bg: None };
        }
    }

    /// Render framebuffer to ANSI string with fixed width.
    /// - Each row is exactly width cells (ascii, 1 cell each)
    /// - No per-cell background for blanks (spaces have no bg escape)
    /// - Foreground color is coalesced: escapes emitted only on change, no per-cell reset
    /// - Final reset at end if needed
    #[allow(dead_code)]
    pub fn to_ansi(&self) -> String {
        let mut out = String::with_capacity(self.width * self.height + self.height * 16);
        let mut cur_fg: Option<(u8, u8, u8)> = None;
        let mut cur_bg: Option<(u8, u8, u8)> = None;

        for y in 0..self.height {
            for x in 0..self.width {
                let idx = y * self.width + x;
                let cell = &self.cells[idx];
                // For blanks (space), bg is always None per set_with_bg, and we avoid bg escapes
                let want_bg = if cell.ch == ' ' { None } else { cell.bg };

                // handle bg change
                if want_bg != cur_bg {
                    match want_bg {
                        None => {
                            if cur_bg.is_some() {
                                // reset will also reset fg, so we need to re-apply fg after
                                out.push_str("\x1b[0m");
                                cur_fg = None;
                                cur_bg = None;
                                // re-apply fg if needed
                                if let Some((r, g, b)) = cell.fg {
                                    out.push_str(&format!("\x1b[38;2;{r};{g};{b}m"));
                                    cur_fg = cell.fg;
                                }
                            }
                        }
                        Some((r, g, b)) => {
                            out.push_str(&format!("\x1b[48;2;{r};{g};{b}m"));
                            cur_bg = want_bg;
                        }
                    }
                }

                // handle fg change
                if cell.fg != cur_fg {
                    match cell.fg {
                        None => {
                            if cur_fg.is_some() {
                                // need to reset fg; if bg active, we need full reset + reapply bg
                                if cur_bg.is_some() {
                                    out.push_str("\x1b[0m");
                                    cur_fg = None;
                                    // re-apply bg
                                    if let Some((r, g, b)) = cur_bg {
                                        out.push_str(&format!("\x1b[48;2;{r};{g};{b}m"));
                                    }
                                } else {
                                    out.push_str("\x1b[0m");
                                    cur_fg = None;
                                }
                            }
                        }
                        Some((r, g, b)) => {
                            out.push_str(&format!("\x1b[38;2;{r};{g};{b}m"));
                            cur_fg = cell.fg;
                        }
                    }
                }

                out.push(cell.ch);
            }
            if y + 1 < self.height {
                out.push('\n');
                // Do not reset at end of line; keep color state across newline
                // newline itself doesn't carry color, next cell will handle fg/bg if needed
            }
        }
        if cur_fg.is_some() || cur_bg.is_some() {
            out.push_str("\x1b[0m");
        }
        out
    }

    pub fn row_to_ansi(&self, y: usize, width: usize) -> String {
        if y >= self.height {
            return String::new();
        }

        let width = width.min(self.width);
        let mut out = String::with_capacity(width + 32);
        let mut cur_fg: Option<(u8, u8, u8)> = None;
        let mut cur_bg: Option<(u8, u8, u8)> = None;

        for x in 0..width {
            let idx = y * self.width + x;
            let cell = &self.cells[idx];
            let want_bg = if cell.ch == ' ' { None } else { cell.bg };

            if want_bg != cur_bg {
                match want_bg {
                    None => {
                        if cur_bg.is_some() {
                            out.push_str("\x1b[0m");
                            cur_fg = None;
                            cur_bg = None;
                        }
                    }
                    Some((r, g, b)) => {
                        out.push_str(&format!("\x1b[48;2;{r};{g};{b}m"));
                        cur_bg = want_bg;
                    }
                }
            }

            if cell.fg != cur_fg {
                match cell.fg {
                    None => {
                        if cur_fg.is_some() {
                            out.push_str("\x1b[0m");
                            cur_fg = None;
                            cur_bg = None;
                        }
                    }
                    Some((r, g, b)) => {
                        out.push_str(&format!("\x1b[38;2;{r};{g};{b}m"));
                        cur_fg = cell.fg;
                    }
                }
            }

            out.push(cell.ch);
        }

        if cur_fg.is_some() || cur_bg.is_some() {
            out.push_str("\x1b[0m");
        }

        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_ascii_safe() {
        let mut fb = Framebuffer::new(5, 2);
        fb.set(0, 0, '█', Some((255, 0, 0)));
        assert_eq!(fb.cells[0].ch, '?'); // non-ascii replaced
        fb.set(1, 0, 'A', Some((255, 0, 0)));
        assert_eq!(fb.cells[1].ch, 'A');
    }

    #[test]
    fn test_fixed_width() {
        let mut fb = Framebuffer::new(3, 2);
        fb.set(0, 0, 'a', None);
        fb.set(1, 0, 'b', None);
        fb.set(2, 0, 'c', None);
        fb.set(0, 1, 'd', None);
        let s = fb.to_ansi();
        let lines: Vec<&str> = s.split('\n').collect();
        assert_eq!(lines.len(), 2);
        // lines contain exactly 3 chars each (no escapes in this case)
        assert_eq!(lines[0].len(), 3);
        assert_eq!(lines[1].len(), 3);
    }

    #[test]
    fn test_no_bg_for_blank() {
        let mut fb = Framebuffer::new(2, 1);
        fb.set_with_bg(0, 0, ' ', None, Some((10, 20, 30)));
        // blank should have no bg
        assert_eq!(fb.cells[0].bg, None);
        fb.set_with_bg(1, 0, 'x', None, Some((10, 20, 30)));
        assert_eq!(fb.cells[1].bg, Some((10, 20, 30)));
        let s = fb.to_ansi();
        // should not contain bg escape for first cell
        // first char is space, second is x with bg -> one bg escape
        let bg_count = s.matches("\x1b[48;2;").count();
        assert_eq!(bg_count, 1);
    }

    #[test]
    fn test_coalesced_fg() {
        let mut fb = Framebuffer::new(3, 1);
        let red = Some((255, 0, 0));
        fb.set(0, 0, 'a', red);
        fb.set(1, 0, 'b', red);
        fb.set(2, 0, 'c', red);
        let s = fb.to_ansi();
        // should have single fg escape, not 3, plus final reset
        assert_eq!(s.matches("\x1b[38;2;255;0;0m").count(), 1);
        assert_eq!(s.matches("\x1b[0m").count(), 1);
    }
}
