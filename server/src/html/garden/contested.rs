//! Front-page pager over the public garden's most contested pairs.
//!
//! "Contested" means votes landed on both sides of the same canonical pair.
//! Those are rare, so the list is topped up with "close calls": pairs whose
//! votes all sit near even. The two are labelled differently on the page.

use std::cmp::Reverse;
use std::collections::HashMap;

use maud::{html, Markup};

use crate::{
    html::{format_ratio, forum::ThreadNav},
    path_types::ItemId,
    reducer::{ContentState, VoteData},
};

use super::{
    item::item_display_path,
    vote::{canonical_edge_items, ratios_for_compare_page, vote_compare_href},
};

const MAX_PAIRS: usize = 10;
/// A close call sits within this distance of an even split (0.1 = up to 60:40).
const CLOSE: f64 = 0.1;

pub(crate) struct ContestedPair<'a> {
    pub left: ItemId,
    pub right: ItemId,
    pub votes: Vec<&'a VoteData>,
    pub for_left: usize,
    pub for_right: usize,
    /// Mean share of the vote going to `left`, each vote counted equally.
    pub left_share: f64,
}

impl ContestedPair<'_> {
    pub fn is_split(&self) -> bool {
        self.for_left > 0 && self.for_right > 0
    }
}

/// Share of one vote going to `left`; `None` for an empty 0:0 vote.
fn left_share(v: &VoteData, left: &ItemId, right: &ItemId) -> Option<f64> {
    let (l, r) = ratios_for_compare_page(v, left, right);
    let (l, r) = (f64::from(l.max(0)), f64::from(r.max(0)));
    (l + r > 0.0).then(|| l / (l + r))
}

/// Contested pairs first (most evenly divided, then most votes), then close calls.
pub(crate) fn contested_pairs(content: &ContentState) -> Vec<ContestedPair<'_>> {
    let mut edges: HashMap<(ItemId, ItemId), Vec<&VoteData>> = HashMap::new();
    for (item, votes) in &content.item_votes {
        for v in votes.iter().filter(|v| !v.principal.starts_with("system:")) {
            let (lo, hi) = canonical_edge_items(&v.a, &v.b);
            // Each vote is stored under both of its items; count it once.
            if lo != hi && *item == lo {
                edges.entry((lo, hi)).or_default().push(v);
            }
        }
    }
    let has_body = |i: &ItemId| content.item_bodies.get(i).is_some_and(|b| !b.trim().is_empty());
    let mut out: Vec<ContestedPair<'_>> = edges
        .into_iter()
        .filter_map(|((left, right), votes)| {
            let shares: Vec<f64> = votes
                .iter()
                .filter_map(|v| left_share(v, &left, &right))
                .collect();
            if shares.is_empty() {
                return None;
            }
            let pair = ContestedPair {
                for_left: shares.iter().filter(|s| **s > 0.5).count(),
                for_right: shares.iter().filter(|s| **s < 0.5).count(),
                left_share: shares.iter().sum::<f64>() / shares.len() as f64,
                left,
                right,
                votes,
            };
            let close = (pair.left_share - 0.5).abs() <= CLOSE + 1e-9
                && has_body(&pair.left)
                && has_body(&pair.right);
            (pair.is_split() || close).then_some(pair)
        })
        .collect();
    out.sort_by_cached_key(|p| {
        (
            Reverse(p.for_left.min(p.for_right)),
            ((p.left_share - 0.5).abs() * 1000.0).round() as i64,
            Reverse(p.votes.len()),
            Reverse(p.votes.iter().map(|v| v.ts).max()),
            p.left.as_str().to_string(),
            p.right.as_str().to_string(),
        )
    });
    out.truncate(MAX_PAIRS);
    out
}

/// Who cast a vote: the model for a delegate, otherwise the person.
fn voter_label(v: &VoteData) -> String {
    v.delegate
        .as_deref()
        .and_then(|d| d.splitn(3, ':').nth(2))
        .map(|m| m.rsplit('/').next().unwrap_or(m).to_string())
        .unwrap_or_else(|| format!("@{}", v.principal))
}

/// The strongest vote with a written reason among those `keep` accepts.
fn best_argument<'a>(
    p: &ContestedPair<'a>,
    keep: impl Fn(f64) -> bool,
) -> Option<(&'a VoteData, f64)> {
    p.votes
        .iter()
        .filter(|v| !v.body.trim().is_empty())
        .filter_map(|v| Some((*v, left_share(v, &p.left, &p.right)?)))
        .filter(|(_, s)| keep(*s))
        .max_by(|(a, x), (b, y)| {
            (x - 0.5)
                .abs()
                .total_cmp(&(y - 0.5).abs())
                .then(a.ts.cmp(&b.ts))
        })
}

fn argument_markup(p: &ContestedPair<'_>, arg: Option<(&VoteData, f64)>) -> Markup {
    let Some((v, share)) = arg else {
        return html! {};
    };
    let (l, r) = ratios_for_compare_page(v, &p.left, &p.right);
    let verdict = if share > 0.5 {
        format!("{} for {}", format_ratio(l, r), item_display_path(p.left.as_str()))
    } else if share < 0.5 {
        format!("{} for {}", format_ratio(r, l), item_display_path(p.right.as_str()))
    } else {
        "1:1, even".to_string()
    };
    html! {
        blockquote class="contested-argument" {
            p class="contested-reason" { (v.body.trim()) }
            footer class="muted" { (verdict) " — " (voter_label(v)) }
        }
    }
}

/// `requested` is the 1-based `?pair=` value; out-of-range values clamp.
/// Empty markup when nothing qualifies.
pub(crate) fn contested_pair_markup(content: &ContentState, requested: usize) -> Option<Markup> {
    let pairs = contested_pairs(content);
    let total = pairs.len();
    let n = requested.clamp(1, total.max(1));
    let p = pairs.get(n - 1)?;
    let nav = ThreadNav::public();
    let page = |i: usize| format!("/?pair={i}");
    let left_pct = (p.left_share * 100.0).round() as i64;
    let vote_count = p.votes.len();
    // What the pair is about: `~/139` vs `~/23` needs "in ~/psalms".
    let scope = content
        .shared_scopes(&p.left, &p.right)
        .into_iter()
        .find(|s| s.tilde_tail().is_some_and(|t| !t.is_empty()));
    let side = |item: &ItemId, class: &str| {
        html! {
            div class=(class) {
                a class="contested-item" href=(nav.garden_item_href(item)) { (item_display_path(item.as_str())) }
                @if let Some(body) = content.item_bodies.get(item).filter(|b| !b.trim().is_empty()) {
                    p class="contested-body" { (body.trim().chars().take(400).collect::<String>()) }
                }
            }
        }
    };
    Some(html! {
        section id="contested" class="contested" aria-label="contested pairs" {
            div class="contested-head" {
                h2 { @if p.is_split() { "contested" } @else { "close call" } }
                @if let Some(scope) = &scope {
                    span class="contested-scope muted" {
                        "in " a href=(nav.garden_item_href(scope)) { (item_display_path(scope.as_str())) }
                    }
                }
                @if total > 1 {
                    nav class="contested-pager" aria-label="more pairs" {
                        a href=(page(if n == 1 { total } else { n - 1 })) rel="prev" aria-label="previous pair" { "←" }
                        span class="muted" { (n) " / " (total) }
                        a href=(page(if n == total { 1 } else { n + 1 })) rel="next" aria-label="next pair" { "→" }
                    }
                }
            }
            div class="contested-pair" {
                (side(&p.left, "contested-side"))
                (side(&p.right, "contested-side contested-side-right"))
            }
            div class="contested-bar" aria-hidden="true" {
                span style=(format!("width: {left_pct}%")) {}
            }
            p class="contested-tally muted" {
                span { (left_pct) "%" }
                span {
                    (vote_count) @if vote_count == 1 { " vote" } @else { " votes" }
                    @if p.is_split() { ", split " (p.for_left) "–" (p.for_right) }
                }
                span { (100 - left_pct) "%" }
            }
            @if p.is_split() {
                (argument_markup(p, best_argument(p, |s| s > 0.5)))
                (argument_markup(p, best_argument(p, |s| s < 0.5)))
            } @else {
                (argument_markup(p, best_argument(p, |_| true)))
            }
            p class="contested-actions" {
                a class="contested-judge" href=(vote_compare_href(&nav, &p.left, &p.right, None, None, None)) { "judge this pair" }
            }
        }
    })
}
