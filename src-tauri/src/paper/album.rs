//! Figure 앨범 (Graphite Paper에서 추가): PDF에서 고른 그림·표·수식을 프로젝트별로 모아 둔다.
//!
//! 메타데이터와 프로젝트 목록은 `<앱 데이터>/papers/figures.json`에,
//! 이미지 파일은 `<앱 데이터>/papers/figures/<id>.png`에 저장한다.

use serde::{Deserialize, Serialize};
use std::collections::HashSet;

pub const MAX_PROJECTS: usize = 200;
pub const MAX_FIGURES: usize = 2000;
pub const MAX_IMAGE_BYTES: usize = 20 * 1024 * 1024;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FigureProject {
    pub id: String,
    pub name: String,
    pub created_at: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FigureRect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SavedFigure {
    pub id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub project_id: Option<String>,
    #[serde(default)]
    pub paper_id: String,
    #[serde(default)]
    pub paper_title: String,
    pub page: u32,
    /// figure | table | equation | region
    #[serde(default = "default_kind")]
    pub kind: String,
    pub title: String,
    #[serde(default)]
    pub caption: String,
    #[serde(default)]
    pub note: String,
    #[serde(default)]
    pub explanation: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rect: Option<FigureRect>,
    #[serde(default)]
    pub width: u32,
    #[serde(default)]
    pub height: u32,
    pub created_at: u64,
    pub updated_at: u64,
}

fn default_kind() -> String {
    "figure".to_string()
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FigureAlbum {
    #[serde(default)]
    pub projects: Vec<FigureProject>,
    #[serde(default)]
    pub items: Vec<SavedFigure>,
}

/// 화면에 내려줄 항목 (로컬 PNG의 asset:// URL 포함)
#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SavedFigureView {
    #[serde(flatten)]
    pub figure: SavedFigure,
    pub image_url: String,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct FigureAlbumView {
    pub projects: Vec<FigureProject>,
    pub items: Vec<SavedFigureView>,
}

pub fn valid_album_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 64
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'))
}

pub fn clean_project_name(name: &str) -> Result<String, String> {
    let trimmed: String = name.trim().chars().take(60).collect();
    if trimmed.is_empty() {
        return Err("프로젝트 이름을 입력해 주세요.".into());
    }
    Ok(trimmed)
}

pub fn clean_title(title: &str, fallback: &str) -> String {
    let trimmed: String = title.trim().chars().take(120).collect();
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed
    }
}

pub fn clean_text(text: &str, max_chars: usize) -> String {
    text.trim().chars().take(max_chars).collect()
}

pub fn clean_kind(kind: &str) -> String {
    match kind.trim().to_ascii_lowercase().as_str() {
        "figure" | "table" | "equation" | "region" => kind.trim().to_ascii_lowercase(),
        _ => "figure".to_string(),
    }
}

/// 깨진 ID나 없는 프로젝트 참조를 정리한다.
pub fn normalize_album(album: &mut FigureAlbum) {
    let mut seen_proj = HashSet::new();
    album
        .projects
        .retain(|p| valid_album_id(&p.id) && !p.name.trim().is_empty() && seen_proj.insert(p.id.clone()));
    album.projects.truncate(MAX_PROJECTS);

    let mut seen_item = HashSet::new();
    album
        .items
        .retain(|it| valid_album_id(&it.id) && seen_item.insert(it.id.clone()));
    for it in &mut album.items {
        if let Some(pid) = &it.project_id {
            if !seen_proj.contains(pid) {
                it.project_id = None;
            }
        }
    }
    album.items.sort_by_key(|it| std::cmp::Reverse(it.created_at));
    album.items.truncate(MAX_FIGURES);
}

/// base64 PNG 문자열을 바이트로 풀고 PNG 헤더·크기를 확인한다.
pub fn decode_png_b64(b64: &str) -> Result<Vec<u8>, String> {
    use base64::Engine;
    let raw = b64
        .trim()
        .strip_prefix("data:image/png;base64,")
        .unwrap_or(b64.trim());
    if raw.is_empty() {
        return Err("The selected region image is empty or too large".into());
    }
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(raw)
        .map_err(|_| "Unsupported image format".to_string())?;
    validate_png_bytes(&bytes)?;
    Ok(bytes)
}

pub fn validate_png_bytes(bytes: &[u8]) -> Result<(), String> {
    const PNG_SIG: &[u8; 8] = b"\x89PNG\r\n\x1a\n";
    if bytes.len() < PNG_SIG.len() || bytes.len() > MAX_IMAGE_BYTES {
        return Err("The selected region image is empty or too large".into());
    }
    if &bytes[..8] != PNG_SIG {
        return Err("Unsupported image format".into());
    }
    Ok(())
}

/// PNG IHDR 청크에서 가로·세로 픽셀 크기를 읽는다.
pub fn png_dimensions(bytes: &[u8]) -> (u32, u32) {
    if bytes.len() >= 24 && &bytes[12..16] == b"IHDR" {
        let w = u32::from_be_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]);
        let h = u32::from_be_bytes([bytes[20], bytes[21], bytes[22], bytes[23]]);
        return (w, h);
    }
    (0, 0)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_png() -> Vec<u8> {
        let mut out = Vec::new();
        out.extend_from_slice(b"\x89PNG\r\n\x1a\n");
        out.extend_from_slice(&13u32.to_be_bytes());
        out.extend_from_slice(b"IHDR");
        out.extend_from_slice(&320u32.to_be_bytes());
        out.extend_from_slice(&180u32.to_be_bytes());
        out.extend_from_slice(&[8, 6, 0, 0, 0]);
        out
    }

    #[test]
    fn validates_png_and_reads_dimensions() {
        use base64::Engine;
        let png = sample_png();
        let b64 = base64::engine::general_purpose::STANDARD.encode(&png);
        let decoded = decode_png_b64(&format!("data:image/png;base64,{b64}")).unwrap();
        assert_eq!(png_dimensions(&decoded), (320, 180));
        assert!(decode_png_b64("not-a-png").is_err());
    }

    #[test]
    fn normalizes_dangling_project_refs() {
        let mut album = FigureAlbum {
            projects: vec![FigureProject {
                id: "proj_1".into(),
                name: "졸업논문".into(),
                created_at: 1,
            }],
            items: vec![
                SavedFigure {
                    id: "fig_1".into(),
                    project_id: Some("missing".into()),
                    paper_id: "p1".into(),
                    paper_title: "Paper".into(),
                    page: 2,
                    kind: "figure".into(),
                    title: "Fig. 1".into(),
                    caption: String::new(),
                    note: String::new(),
                    explanation: String::new(),
                    rect: None,
                    width: 100,
                    height: 80,
                    created_at: 10,
                    updated_at: 10,
                },
                SavedFigure {
                    id: "../bad".into(),
                    project_id: None,
                    paper_id: "p1".into(),
                    paper_title: "Paper".into(),
                    page: 1,
                    kind: "figure".into(),
                    title: "Bad".into(),
                    caption: String::new(),
                    note: String::new(),
                    explanation: String::new(),
                    rect: None,
                    width: 10,
                    height: 10,
                    created_at: 20,
                    updated_at: 20,
                },
            ],
        };
        normalize_album(&mut album);
        assert_eq!(album.items.len(), 1);
        assert_eq!(album.items[0].project_id, None);
    }
}
