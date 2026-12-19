//! Split layout operations. The server applies them; clients only draw the
//! result. Rectangles are fractions of the tab's area (0–1 on each axis).

use crate::proto::{Axis, Direction, Layout, PaneId, SplitDirection};

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Rect {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
}

impl Rect {
    pub const UNIT: Rect = Rect { x: 0.0, y: 0.0, w: 1.0, h: 1.0 };
    fn cx(&self) -> f32 {
        self.x + self.w / 2.0
    }
    fn cy(&self) -> f32 {
        self.y + self.h / 2.0
    }
}

const MIN_SHARE: f32 = 0.05;

/// Every pane with its rectangle.
pub fn rects(layout: &Layout, area: Rect) -> Vec<(PaneId, Rect)> {
    let mut out = Vec::new();
    walk(layout, area, &mut out);
    out
}

fn walk(layout: &Layout, area: Rect, out: &mut Vec<(PaneId, Rect)>) {
    match layout {
        Layout::Pane(id) => out.push((*id, area)),
        Layout::Split { axis, children } => {
            let mut offset = 0.0;
            for (share, child) in children {
                let r = match axis {
                    Axis::Horizontal => Rect { x: area.x + offset * area.w, y: area.y, w: share * area.w, h: area.h },
                    Axis::Vertical => Rect { x: area.x, y: area.y + offset * area.h, w: area.w, h: share * area.h },
                };
                walk(child, r, out);
                offset += share;
            }
        }
    }
}

/// Splits `pane`, placing `new` toward `direction` with `share` of the
/// space. `Auto` splits across the pane's parent split, so repeated splits
/// alternate between side by side and stacked; a pane alone in its tab
/// splits along its longer side (`aspect` is its width over height).
pub fn split(layout: &mut Layout, pane: PaneId, new: PaneId, direction: SplitDirection, share: f32, aspect: f32) -> bool {
    let direction = match direction {
        SplitDirection::Auto => {
            let wide = match parent_axis(layout, pane) {
                Some(Axis::Horizontal) => false,
                Some(Axis::Vertical) => true,
                None => aspect >= 1.0,
            };
            if wide {
                SplitDirection::Right
            } else {
                SplitDirection::Down
            }
        }
        d => d,
    };
    let share = share.clamp(0.1, 0.9);
    let (axis, after) = match direction {
        SplitDirection::Right => (Axis::Horizontal, true),
        SplitDirection::Left => (Axis::Horizontal, false),
        SplitDirection::Down => (Axis::Vertical, true),
        SplitDirection::Up => (Axis::Vertical, false),
        SplitDirection::Auto => unreachable!(),
    };
    split_in(layout, pane, new, axis, after, share)
}

/// The axis of the split that directly holds `pane`, if any.
fn parent_axis(layout: &Layout, pane: PaneId) -> Option<Axis> {
    match layout {
        Layout::Pane(_) => None,
        Layout::Split { axis, children } => {
            if children.iter().any(|(_, c)| matches!(c, Layout::Pane(id) if *id == pane)) {
                return Some(*axis);
            }
            children.iter().find_map(|(_, c)| parent_axis(c, pane))
        }
    }
}

fn split_in(layout: &mut Layout, pane: PaneId, new: PaneId, axis: Axis, after: bool, share: f32) -> bool {
    match layout {
        Layout::Pane(id) if *id == pane => {
            let old = Layout::Pane(pane);
            let fresh = Layout::Pane(new);
            let children = if after {
                vec![(1.0 - share, old), (share, fresh)]
            } else {
                vec![(share, fresh), (1.0 - share, old)]
            };
            *layout = Layout::Split { axis, children };
            true
        }
        Layout::Pane(_) => false,
        Layout::Split { axis: own, children } => {
            // A split along the same axis gains a sibling rather than a
            // nested split, as Rex does.
            if let Some(i) = children.iter().position(|(_, c)| matches!(c, Layout::Pane(id) if *id == pane))
                && *own == axis
            {
                let total = children[i].0;
                let new_share = total * share;
                children[i].0 = total - new_share;
                let at = if after { i + 1 } else { i };
                children.insert(at, (new_share, Layout::Pane(new)));
                return true;
            }
            children.iter_mut().any(|(_, c)| split_in(c, pane, new, axis, after, share))
        }
    }
}

/// Moves `pane` beside `target` on `direction`'s side (a dock: dragging a
/// pane onto an edge of another), sharing `target`'s space half and half.
/// Returns false when they are the same pane, either is missing, or
/// `pane` is the layout's only pane.
pub fn dock(layout: &mut Layout, pane: PaneId, target: PaneId, direction: SplitDirection, aspect: f32) -> bool {
    if pane == target || !layout.contains(pane) || !layout.contains(target) {
        return false;
    }
    if !remove(layout, pane) {
        return false;
    }
    split(layout, target, pane, direction, 0.5, aspect)
}

/// Removes `pane`; its space goes to its siblings. Returns false when it
/// was the last pane (the caller closes the tab).
pub fn remove(layout: &mut Layout, pane: PaneId) -> bool {
    if let Layout::Pane(id) = layout {
        return *id != pane;
    }
    remove_in(layout, pane);
    normalize(layout);
    true
}

fn remove_in(layout: &mut Layout, pane: PaneId) {
    if let Layout::Split { children, .. } = layout {
        if let Some(i) = children.iter().position(|(_, c)| matches!(c, Layout::Pane(id) if *id == pane)) {
            let (share, _) = children.remove(i);
            if !children.is_empty() {
                // Give it to the neighbour that grew it: the previous one,
                // else the next.
                let j = if i > 0 { i - 1 } else { 0 };
                children[j].0 += share;
            }
            return;
        }
        for (_, c) in children.iter_mut() {
            remove_in(c, pane);
        }
    }
}

/// Collapses one-child splits and same-axis nesting, and renormalises
/// shares.
pub fn normalize(layout: &mut Layout) {
    if let Layout::Split { axis, children } = layout {
        for (_, c) in children.iter_mut() {
            normalize(c);
        }
        // Flatten a child split on the same axis into this one.
        let mut flat = Vec::with_capacity(children.len());
        for (share, child) in children.drain(..) {
            match child {
                Layout::Split { axis: a, children: inner } if a == *axis => {
                    for (s, c) in inner {
                        flat.push((share * s, c));
                    }
                }
                other => flat.push((share, other)),
            }
        }
        *children = flat;
        let total: f32 = children.iter().map(|(s, _)| *s).sum();
        if total > 0.0 {
            for (s, _) in children.iter_mut() {
                *s /= total;
            }
        }
        if children.len() == 1 {
            let (_, only) = children.pop().unwrap();
            *layout = only;
        }
    }
}

/// The split at `path`.
pub fn at_path_mut<'a>(layout: &'a mut Layout, path: &[u16]) -> Option<&'a mut Layout> {
    let mut node = layout;
    for &i in path {
        match node {
            Layout::Split { children, .. } => node = &mut children.get_mut(i as usize)?.1,
            Layout::Pane(_) => return None,
        }
    }
    Some(node)
}

pub fn set_shares(layout: &mut Layout, path: &[u16], shares: &[f32]) -> bool {
    let Some(Layout::Split { children, .. }) = at_path_mut(layout, path) else {
        return false;
    };
    if shares.len() != children.len() {
        return false;
    }
    let clamped: Vec<f32> = shares.iter().map(|s| s.max(MIN_SHARE)).collect();
    let total: f32 = clamped.iter().sum();
    for ((s, _), new) in children.iter_mut().zip(clamped) {
        *s = new / total;
    }
    true
}

/// Moves the edge of `pane` facing `direction` by `amount` (a fraction of
/// the split's size; negative shrinks).
pub fn resize(layout: &mut Layout, pane: PaneId, direction: Direction, amount: f32) -> bool {
    let axis = match direction {
        Direction::Left | Direction::Right => Axis::Horizontal,
        Direction::Up | Direction::Down => Axis::Vertical,
    };
    let toward_end = matches!(direction, Direction::Right | Direction::Down);
    resize_in(layout, pane, axis, toward_end, amount).unwrap_or(false)
}

/// `Some(done)` once the pane was found below this node.
fn resize_in(layout: &mut Layout, pane: PaneId, axis: Axis, toward_end: bool, amount: f32) -> Option<bool> {
    let Layout::Split { axis: own, children } = layout else {
        return match layout {
            Layout::Pane(id) if *id == pane => Some(false),
            _ => None,
        };
    };
    let i = children.iter().position(|(_, c)| c.contains(pane))?;
    if let Some(true) = resize_in(&mut children[i].1, pane, axis, toward_end, amount) {
        return Some(true);
    }
    if *own != axis {
        return Some(false);
    }
    let j = if toward_end { i + 1 } else { i.checked_sub(1)? };
    if j >= children.len() {
        return Some(false);
    }
    let grow = amount.clamp(-(children[i].0 - MIN_SHARE), children[j].0 - MIN_SHARE);
    children[i].0 += grow;
    children[j].0 -= grow;
    Some(true)
}

pub fn balance(layout: &mut Layout) {
    if let Layout::Split { children, .. } = layout {
        let n = children.len() as f32;
        for (s, c) in children.iter_mut() {
            *s = 1.0 / n;
            balance(c);
        }
    }
}

pub fn swap(layout: &mut Layout, a: PaneId, b: PaneId) {
    match layout {
        Layout::Pane(id) => {
            if *id == a {
                *id = b;
            } else if *id == b {
                *id = a;
            }
        }
        Layout::Split { children, .. } => children.iter_mut().for_each(|(_, c)| swap(c, a, b)),
    }
}

/// The pane next to `pane` toward `direction`: the nearest whose span
/// overlaps along the other axis, preferring the one closest to its centre.
pub fn neighbor(layout: &Layout, pane: PaneId, direction: Direction) -> Option<PaneId> {
    beside(layout, pane, direction, false)
}

/// The same, but past the tab's edge comes the pane at the opposite one, in
/// the same row or column.
pub fn neighbor_around(layout: &Layout, pane: PaneId, direction: Direction) -> Option<PaneId> {
    beside(layout, pane, direction, true)
}

fn beside(layout: &Layout, pane: PaneId, direction: Direction, around: bool) -> Option<PaneId> {
    let all = rects(layout, Rect::UNIT);
    let (_, from) = *all.iter().find(|(id, _)| *id == pane)?;
    const EPS: f32 = 1e-4;
    // Where the pane looked for begins or ends.
    let edge = match direction {
        Direction::Left if around && from.x < EPS => 1.0,
        Direction::Left => from.x,
        Direction::Right if around && from.x + from.w > 1.0 - EPS => 0.0,
        Direction::Right => from.x + from.w,
        Direction::Up if around && from.y < EPS => 1.0,
        Direction::Up => from.y,
        Direction::Down if around && from.y + from.h > 1.0 - EPS => 0.0,
        Direction::Down => from.y + from.h,
    };
    all.iter()
        .filter(|(id, _)| *id != pane)
        .filter(|(_, r)| match direction {
            Direction::Left => (r.x + r.w - edge).abs() < EPS && overlaps(r.y, r.h, from.y, from.h),
            Direction::Right => (r.x - edge).abs() < EPS && overlaps(r.y, r.h, from.y, from.h),
            Direction::Up => (r.y + r.h - edge).abs() < EPS && overlaps(r.x, r.w, from.x, from.w),
            Direction::Down => (r.y - edge).abs() < EPS && overlaps(r.x, r.w, from.x, from.w),
        })
        .min_by(|(_, a), (_, b)| {
            let da = match direction {
                Direction::Left | Direction::Right => (a.cy() - from.cy()).abs(),
                _ => (a.cx() - from.cx()).abs(),
            };
            let db = match direction {
                Direction::Left | Direction::Right => (b.cy() - from.cy()).abs(),
                _ => (b.cx() - from.cx()).abs(),
            };
            da.total_cmp(&db)
        })
        .map(|(id, _)| *id)
}

fn overlaps(a: f32, al: f32, b: f32, bl: f32) -> bool {
    a < b + bl - 1e-4 && b < a + al - 1e-4
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dock_moves_a_pane_beside_another() {
        // [1 | 2 | 3]: dock 3 below 1 → [(1 / 3) | 2].
        let mut l = Layout::Pane(1);
        split(&mut l, 1, 2, SplitDirection::Right, 0.5, 1.0);
        split(&mut l, 2, 3, SplitDirection::Right, 0.5, 1.0);
        assert!(dock(&mut l, 3, 1, SplitDirection::Down, 1.0));
        assert_eq!(l.panes().len(), 3);
        match &l {
            Layout::Split { axis: Axis::Horizontal, children } => {
                assert_eq!(children.len(), 2);
                match &children[0].1 {
                    Layout::Split { axis: Axis::Vertical, children: col } => {
                        assert!(matches!(col[0].1, Layout::Pane(1)));
                        assert!(matches!(col[1].1, Layout::Pane(3)));
                    }
                    other => panic!("{other:?}"),
                }
                assert!(matches!(children[1].1, Layout::Pane(2)));
            }
            other => panic!("{other:?}"),
        }
        // Onto itself, or the only pane: nothing moves.
        assert!(!dock(&mut l, 2, 2, SplitDirection::Left, 1.0));
        let mut one = Layout::Pane(9);
        assert!(!dock(&mut one, 9, 9, SplitDirection::Left, 1.0));
        // Docking to the left of a pane puts it first.
        let mut l = Layout::Pane(1);
        split(&mut l, 1, 2, SplitDirection::Right, 0.5, 1.0);
        assert!(dock(&mut l, 2, 1, SplitDirection::Left, 1.0));
        match &l {
            Layout::Split { children, .. } => assert!(matches!(children[0].1, Layout::Pane(2))),
            other => panic!("{other:?}"),
        }
    }

    #[test]
    fn split_close_and_flatten() {
        let mut l = Layout::Pane(1);
        assert!(split(&mut l, 1, 2, SplitDirection::Right, 0.5, 1.0));
        assert!(split(&mut l, 2, 3, SplitDirection::Right, 0.5, 1.0));
        // Same axis: three siblings, not nested.
        match &l {
            Layout::Split { axis: Axis::Horizontal, children } => assert_eq!(children.len(), 3),
            other => panic!("{other:?}"),
        }
        assert!(split(&mut l, 3, 4, SplitDirection::Down, 0.5, 1.0));
        assert_eq!(l.panes(), vec![1, 2, 3, 4]);
        assert!(remove(&mut l, 3));
        assert_eq!(l.panes(), vec![1, 2, 4]);
        assert!(remove(&mut l, 2));
        assert!(remove(&mut l, 4));
        assert_eq!(l, Layout::Pane(1));
        assert!(!remove(&mut l, 1));
    }

    #[test]
    fn neighbors_and_resize() {
        let mut l = Layout::Pane(1);
        split(&mut l, 1, 2, SplitDirection::Right, 0.5, 1.0);
        split(&mut l, 2, 3, SplitDirection::Down, 0.5, 1.0);
        assert_eq!(neighbor(&l, 1, Direction::Right), Some(2));
        assert_eq!(neighbor(&l, 3, Direction::Up), Some(2));
        assert_eq!(neighbor(&l, 3, Direction::Left), Some(1));
        assert_eq!(neighbor(&l, 1, Direction::Left), None);
        assert!(resize(&mut l, 1, Direction::Right, 0.1));
        let r = rects(&l, Rect::UNIT);
        assert!((r[0].1.w - 0.6).abs() < 1e-4);
        balance(&mut l);
        let r = rects(&l, Rect::UNIT);
        assert!((r[0].1.w - 0.5).abs() < 1e-4);
    }

    #[test]
    fn focus_goes_around() {
        // [1 | (2 / 3) | 4]
        let mut l = Layout::Pane(1);
        split(&mut l, 1, 2, SplitDirection::Right, 0.5, 1.0);
        split(&mut l, 2, 4, SplitDirection::Right, 0.5, 1.0);
        split(&mut l, 2, 3, SplitDirection::Down, 0.5, 1.0);
        assert_eq!(neighbor_around(&l, 1, Direction::Left), Some(4));
        assert_eq!(neighbor_around(&l, 4, Direction::Right), Some(1));
        assert_eq!(neighbor_around(&l, 2, Direction::Up), Some(3));
        assert_eq!(neighbor_around(&l, 3, Direction::Down), Some(2));
        // Inside the tab, the pane next to it as ever.
        assert_eq!(neighbor_around(&l, 3, Direction::Right), Some(4));
        assert_eq!(neighbor_around(&l, 3, Direction::Up), Some(2));
        // Alone in its column, or in its tab, it keeps the focus.
        assert_eq!(neighbor_around(&l, 1, Direction::Up), None);
        assert_eq!(neighbor_around(&Layout::Pane(9), 9, Direction::Left), None);
        // Seven equal panes: the shares' rounding does not hide the far edge.
        let mut row = Layout::Pane(1);
        for id in 2..=7 {
            split(&mut row, id - 1, id, SplitDirection::Right, 0.5, 1.0);
        }
        balance(&mut row);
        assert_eq!(neighbor_around(&row, 7, Direction::Right), Some(1));
        assert_eq!(neighbor_around(&row, 1, Direction::Left), Some(7));
        // Moving a pane stops at the edge.
        assert_eq!(neighbor(&row, 7, Direction::Right), None);
    }

    #[test]
    fn auto_follows_aspect() {
        let mut l = Layout::Pane(1);
        split(&mut l, 1, 2, SplitDirection::Auto, 0.5, 0.5);
        assert!(matches!(l, Layout::Split { axis: Axis::Vertical, .. }));
    }

    #[test]
    fn auto_alternates_against_parent() {
        let at = |l: &Layout, id: PaneId| rects(l, Rect::UNIT).into_iter().find(|(p, _)| *p == id).unwrap().1;
        // [1 | 2]: the right pane is in a side-by-side split, so Auto
        // stacks it, half and half, however wide it is.
        let mut l = Layout::Pane(1);
        split(&mut l, 1, 2, SplitDirection::Right, 0.5, 1.0);
        split(&mut l, 2, 3, SplitDirection::Auto, 0.5, 2.0);
        assert_eq!((at(&l, 2).w, at(&l, 2).h), (0.5, 0.5));
        assert_eq!((at(&l, 3).w, at(&l, 3).h), (0.5, 0.5));
        // The bottom right pane is in a stack: Auto goes side by side,
        // however tall it is.
        split(&mut l, 3, 4, SplitDirection::Auto, 0.5, 0.3);
        assert_eq!((at(&l, 3).w, at(&l, 3).h), (0.25, 0.5));
        assert_eq!((at(&l, 4).w, at(&l, 4).h), (0.25, 0.5));
        // Pressing again keeps alternating: stacked, then side by side.
        split(&mut l, 4, 5, SplitDirection::Auto, 0.5, 2.0);
        assert_eq!((at(&l, 5).w, at(&l, 5).h), (0.25, 0.25));
        split(&mut l, 5, 6, SplitDirection::Auto, 0.5, 0.3);
        assert_eq!((at(&l, 6).w, at(&l, 6).h), (0.125, 0.25));
    }
}
