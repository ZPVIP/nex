//! Rex's ids are text (`"block_id": "7"`); Nex's are numbers. Programs and
//! plugins written for Rex compare and decode them as text, so what Nex
//! hands them goes through [`ids_as_text`].

use serde_json::Value as Json;

/// Numbers under `*_id` / `*_ids` keys become text, at any depth.
pub fn ids_as_text(v: Json) -> Json {
    fn text(v: Json) -> Json {
        match v {
            Json::Number(n) => Json::String(n.to_string()),
            Json::Array(a) => Json::Array(a.into_iter().map(text).collect()),
            v => v,
        }
    }
    match v {
        Json::Object(m) => Json::Object(
            m.into_iter()
                .map(|(k, v)| {
                    let v = if k.ends_with("_id") || k.ends_with("_ids") {
                        text(v)
                    } else {
                        ids_as_text(v)
                    };
                    (k, v)
                })
                .collect(),
        ),
        Json::Array(a) => Json::Array(a.into_iter().map(ids_as_text).collect()),
        v => v,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn ids_become_text_at_any_depth() {
        assert_eq!(
            ids_as_text(json!({ "block_ids": [3, 4], "block": { "block_id": 3, "rows": 24 }, "sessions": [{ "session_id": 1, "label": "a" }], "n": 2 })),
            json!({ "block_ids": ["3", "4"], "block": { "block_id": "3", "rows": 24 }, "sessions": [{ "session_id": "1", "label": "a" }], "n": 2 })
        );
    }
}
