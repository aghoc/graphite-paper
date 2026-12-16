// OpenPaper src-tauri/src/library.rs (sionic-ai/openpaper bb870a7, MIT, Copyright (c) 2026 Sionic AI)
// 가져온 뒤 고친 점은 licenses/openpaper/NOTICE.md에 적는다.

//! Papers and their translations as JSON files under the app data directory.

use crate::paper::lang::Lang;
use crate::paper::model::{Doc, Unit};
use crate::paper::translate::Mode;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Meta {
    pub id: String,
    pub title: String,
    pub source: String,
    pub added_at: u64,
    pub units: usize,
    /// Marked as read in the sidebar.
    #[serde(default)]
    pub read: bool,
}

/// A sidebar folder. Its first paper is the one still shown when the folder is folded.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Folder {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub papers: Vec<String>,
    #[serde(default)]
    pub open: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ChatMessage {
    pub role: String,
    pub text: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub quote: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub summary_of: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ChatThread {
    pub id: String,
    pub title: String,
    pub updated_at: u64,
    #[serde(default)]
    pub messages: Vec<ChatMessage>,
}

const MAX_FOLDERS: usize = 200;
const MAX_CHAT_THREADS: usize = 100;
const MAX_CHAT_MESSAGES: usize = 200;

fn clean_chats(threads: Vec<ChatThread>) -> Vec<ChatThread> {
    let mut seen = std::collections::HashSet::new();
    let mut out: Vec<ChatThread> = threads
        .into_iter()
        .filter(|t| valid_id(&t.id) && seen.insert(t.id.clone()))
        .map(|t| {
            let messages: Vec<ChatMessage> = t
                .messages
                .into_iter()
                .filter(|m| {
                    matches!(m.role.as_str(), "user" | "assistant") && !m.text.trim().is_empty()
                })
                .take(MAX_CHAT_MESSAGES)
                .collect();
            let title: String = t.title.trim().chars().take(80).collect();
            ChatThread {
                id: t.id,
                title: if title.is_empty() {
                    "새 대화".into()
                } else {
                    title
                },
                updated_at: t.updated_at,
                messages,
            }
        })
        .filter(|t| !t.messages.is_empty())
        .collect();
    out.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
    out.truncate(MAX_CHAT_THREADS);
    out
}

/// Drops bad ids and repeats, so each paper sits in at most one folder.
fn clean_folders(folders: Vec<Folder>) -> Vec<Folder> {
    let mut seen_folder = std::collections::HashSet::new();
    let mut seen_paper = std::collections::HashSet::new();
    folders
        .into_iter()
        .filter(|f| valid_id(&f.id) && seen_folder.insert(f.id.clone()))
        .take(MAX_FOLDERS)
        .map(|f| {
            let name: String = f.name.trim().chars().take(60).collect();
            Folder {
                name: if name.is_empty() {
                    "New folder".into()
                } else {
                    name
                },
                papers: f
                    .papers
                    .into_iter()
                    .filter(|p| valid_id(p) && seen_paper.insert(p.clone()))
                    .collect(),
                ..f
            }
        })
        .collect()
}

/// Bundle identifier the app had before it was renamed to OpenPaper.
const LEGACY_APP_ID: &str = "dev.rlaope.nanran";

/// Moves `<app data>/../dev.rlaope.nanran/papers` to `<app data>/papers` when the new library
/// holds no papers or folders yet (a dir created empty by an earlier start, a dev run or the
/// probe counts as absent and is replaced). Returns whether anything moved.
pub fn migrate_legacy(app_data: &Path) -> std::io::Result<bool> {
    let new = app_data.join("papers");
    let Some(old) = app_data
        .parent()
        .map(|p| p.join(LEGACY_APP_ID).join("papers"))
    else {
        return Ok(false);
    };
    if !old.is_dir() || has_library_data(&new) {
        return Ok(false);
    }
    if new.exists() {
        std::fs::remove_dir_all(&new)?;
    }
    std::fs::create_dir_all(app_data)?;
    std::fs::rename(&old, &new)?;
    Ok(true)
}

/// True when `dir` holds a paper (`*.meta.json`) or the folder list. Unreadable counts as true,
/// so nothing is ever deleted on doubt.
fn has_library_data(dir: &Path) -> bool {
    if !dir.exists() {
        return false;
    }
    let Ok(entries) = std::fs::read_dir(dir) else {
        return true;
    };
    entries.into_iter().any(|e| {
        e.map(|e| {
            let name = e.file_name().to_string_lossy().into_owned();
            name == "folders.json" || name.ends_with(".meta.json")
        })
        .unwrap_or(true)
    })
}

pub struct Library {
    root: PathBuf,
    /// Serializes translation-file read-modify-write across worker threads.
    write: Mutex<()>,
}

/// File suffix of saved translations: `<id>.<suffix>.json`. Korean keeps the names it had
/// before other languages existed (`ko`, `easy`), so older libraries stay valid.
pub fn translation_suffix(mode: Mode, lang: Lang) -> String {
    match (lang, mode) {
        (Lang::Ko, Mode::Plain) => "ko".into(),
        (Lang::Ko, Mode::Easy) => "easy".into(),
        (l, Mode::Plain) => l.code().into(),
        (l, Mode::Easy) => format!("{}.easy", l.code()),
    }
}

/// File suffix of the saved summary post: `summary` for Korean, `<lang>.summary` otherwise.
pub fn summary_suffix(lang: Lang) -> String {
    match lang {
        Lang::Ko => "summary".into(),
        l => format!("{}.summary", l.code()),
    }
}

/// File suffix of the saved reading roadmap: `<lang>.roadmap`.
pub fn roadmap_suffix(lang: Lang) -> String {
    format!("{}.roadmap", lang.code())
}

/// File suffix of the saved paper anatomy (기출분석): `<lang>.anatomy`.
pub fn anatomy_suffix(lang: Lang) -> String {
    format!("{}.anatomy", lang.code())
}

/// Every suffix a paper can have on disk, for every language.
fn all_suffixes() -> Vec<String> {
    let mut out: Vec<String> = ["doc", "meta", "style", "chats"].map(String::from).to_vec();
    for lang in Lang::ALL {
        out.push(translation_suffix(Mode::Plain, lang));
        out.push(translation_suffix(Mode::Easy, lang));
        out.push(summary_suffix(lang));
        out.push(roadmap_suffix(lang));
        out.push(anatomy_suffix(lang));
    }
    out
}

/// Last dot-segments a paper id may not end with, besides language codes: they are file
/// suffixes, so `X.ja` with suffix `easy` would name the same file as `X` with `ja.easy`.
const RESERVED_SEGMENTS: [&str; 8] = [
    "doc", "meta", "style", "easy", "summary", "roadmap", "chats", "anatomy",
];

fn valid_id(id: &str) -> bool {
    let last = id
        .rsplit('.')
        .next()
        .unwrap_or_default()
        .to_ascii_lowercase();
    !id.is_empty()
        && id.len() <= 80
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
        && !id.contains("..")
        && !id.ends_with('.')
        // Compared without case: the macOS file system usually ignores it.
        && !RESERVED_SEGMENTS.contains(&last.as_str())
        && Lang::from_code(&last).is_none()
}

fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let tmp = path.with_extension("tmp");
    std::fs::write(&tmp, bytes)
        .and_then(|_| std::fs::rename(&tmp, path))
        .map_err(|_| "Couldn't save".to_string())
}

impl Library {
    pub fn open(root: PathBuf) -> std::io::Result<Self> {
        std::fs::create_dir_all(&root)?;
        Ok(Self {
            root,
            write: Mutex::new(()),
        })
    }

    fn path(&self, id: &str, suffix: &str) -> Result<PathBuf, String> {
        if !valid_id(id) {
            return Err("Invalid paper ID".into());
        }
        Ok(self.root.join(format!("{id}.{suffix}.json")))
    }

    pub fn save(&self, doc: &Doc) -> Result<Meta, String> {
        let meta_path = self.path(&doc.id, "meta")?;
        // Read and write the meta under the lock so a read check set meanwhile isn't lost.
        let _guard = self.write.lock().unwrap();
        let old = std::fs::read(&meta_path)
            .ok()
            .and_then(|b| serde_json::from_slice::<Meta>(&b).ok());
        let read = old.as_ref().is_some_and(|m| m.read);
        let added_at = old.map(|m| m.added_at).unwrap_or_else(|| {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or_default()
        });
        let meta = Meta {
            id: doc.id.clone(),
            title: doc.title.clone(),
            source: doc.source.clone(),
            added_at,
            units: doc.units().len(),
            read,
        };
        write_atomic(
            &self.path(&doc.id, "doc")?,
            &serde_json::to_vec(doc).unwrap(),
        )?;
        write_atomic(&meta_path, &serde_json::to_vec(&meta).unwrap())?;
        Ok(meta)
    }

    pub fn list(&self) -> Vec<Meta> {
        let mut out: Vec<Meta> = std::fs::read_dir(&self.root)
            .into_iter()
            .flatten()
            .flatten()
            .filter(|e| e.file_name().to_string_lossy().ends_with(".meta.json"))
            .filter_map(|e| std::fs::read(e.path()).ok())
            .filter_map(|b| serde_json::from_slice(&b).ok())
            .collect();
        out.sort_by_key(|m: &Meta| std::cmp::Reverse(m.added_at));
        out
    }

    pub fn doc(&self, id: &str) -> Result<Doc, String> {
        let bytes = std::fs::read(self.path(id, "doc")?)
            .map_err(|_| "Couldn't find the paper".to_string())?;
        serde_json::from_slice(&bytes).map_err(|_| "The saved paper is damaged".to_string())
    }

    /// Saved text for one mode and language, e.g. `<id>.ko.json` (Korean translation),
    /// `<id>.easy.json` (Korean easy explanation) or `<id>.ja.easy.json`. See [`translation_suffix`].
    pub fn translations(&self, id: &str, mode: Mode, lang: Lang) -> HashMap<u32, Vec<String>> {
        self.path(id, &translation_suffix(mode, lang))
            .ok()
            .and_then(|p| std::fs::read(p).ok())
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_default()
    }

    pub fn add_translations(
        &self,
        id: &str,
        mode: Mode,
        lang: Lang,
        units: &[Unit],
    ) -> Result<(), String> {
        let _guard = self.write.lock().unwrap();
        // A batch that finishes after the paper was removed must not leave a file behind.
        if !self.path(id, "doc")?.exists() {
            return Ok(());
        }
        let mut all = self.translations(id, mode, lang);
        for u in units {
            all.insert(u.id, u.sentences.clone());
        }
        write_atomic(
            &self.path(id, &translation_suffix(mode, lang))?,
            &serde_json::to_vec(&all).unwrap(),
        )
    }

    /// Writing-style version of the saved Korean translation (see `translate::STYLE`); 1 when
    /// unrecorded. Other languages have no older styles.
    pub fn style(&self, id: &str) -> u32 {
        self.path(id, "style")
            .ok()
            .and_then(|p| std::fs::read(p).ok())
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or(1)
    }

    pub fn set_style(&self, id: &str, style: u32) -> Result<(), String> {
        write_atomic(&self.path(id, "style")?, style.to_string().as_bytes())
    }

    /// The saved summary post in `lang` (see [`summary_suffix`]), if one was made.
    pub fn summary(&self, id: &str, lang: Lang) -> Option<String> {
        let bytes = std::fs::read(self.path(id, &summary_suffix(lang)).ok()?).ok()?;
        serde_json::from_slice::<String>(&bytes)
            .ok()
            .filter(|s| !s.trim().is_empty())
    }

    pub fn set_summary(&self, id: &str, lang: Lang, text: &str) -> Result<(), String> {
        write_atomic(
            &self.path(id, &summary_suffix(lang))?,
            &serde_json::to_vec(text).unwrap(),
        )
    }

    /// Marks a paper read or not. Returns its updated info.
    pub fn set_read(&self, id: &str, read: bool) -> Result<Meta, String> {
        let _guard = self.write.lock().unwrap();
        let path = self.path(id, "meta")?;
        let mut meta: Meta = std::fs::read(&path)
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .ok_or_else(|| "Couldn't find the paper".to_string())?;
        meta.read = read;
        write_atomic(&path, &serde_json::to_vec(&meta).unwrap())?;
        Ok(meta)
    }

    /// The saved roadmap of a paper in `lang`, if any. An unreadable file counts as none.
    pub fn roadmap(&self, id: &str, lang: Lang) -> Option<crate::paper::roadmap::Roadmap> {
        let bytes = std::fs::read(self.path(id, &roadmap_suffix(lang)).ok()?).ok()?;
        serde_json::from_slice(&bytes).ok()
    }

    pub fn set_roadmap(
        &self,
        id: &str,
        lang: Lang,
        roadmap: &crate::paper::roadmap::Roadmap,
    ) -> Result<(), String> {
        let _guard = self.write.lock().unwrap();
        // A roadmap that finishes after the paper was removed must not leave a file behind.
        if !self.path(id, "doc")?.exists() {
            return Ok(());
        }
        write_atomic(
            &self.path(id, &roadmap_suffix(lang))?,
            &serde_json::to_vec(roadmap).unwrap(),
        )
    }

    pub fn remove(&self, id: &str) -> Result<(), String> {
        let _guard = self.write.lock().unwrap();
        for suffix in all_suffixes() {
            let _ = std::fs::remove_file(self.path(id, &suffix)?);
        }
        let _ = std::fs::remove_file(self.pdf_path(id)?);
        let mut folders = self.folders();
        if folders.iter().any(|f| f.papers.iter().any(|p| p == id)) {
            for f in &mut folders {
                f.papers.retain(|p| p != id);
            }
            self.write_folders(&folders)?;
        }
        Ok(())
    }

    /// 원문을 바꿨을 때(Graphite Paper에서 추가): 문단 번호가 달라져 쓸 수 없게 된 번역·쉬운 설명·문체 기록을 지운다.
    /// 요약·로드맵은 논문 전체에 대한 글이라 그대로 둔다.
    pub fn clear_translations(&self, id: &str) -> Result<(), String> {
        let _guard = self.write.lock().unwrap();
        for lang in Lang::ALL {
            for mode in [Mode::Plain, Mode::Easy] {
                let _ = std::fs::remove_file(self.path(id, &translation_suffix(mode, lang))?);
            }
        }
        let _ = std::fs::remove_file(self.path(id, "style")?);
        // 문단과 문장이 바뀌면 기출분석의 문장 번호도 어긋난다
        for lang in Lang::ALL {
            let _ = std::fs::remove_file(self.path(id, &anatomy_suffix(lang))?);
        }
        Ok(())
    }

    /// 저장된 기출분석: 섹션 key → 분석. 읽을 수 없으면 빈 것.
    pub fn anatomy(
        &self,
        id: &str,
        lang: Lang,
    ) -> HashMap<String, crate::paper::anatomy::SectionAnatomy> {
        self.path(id, &anatomy_suffix(lang))
            .ok()
            .and_then(|p| std::fs::read(p).ok())
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_default()
    }

    /// 섹션 하나의 분석을 더하거나 바꾼다.
    pub fn set_anatomy_section(
        &self,
        id: &str,
        lang: Lang,
        section: &crate::paper::anatomy::SectionAnatomy,
    ) -> Result<(), String> {
        let _guard = self.write.lock().unwrap();
        // 분석이 끝나기 전에 논문을 지웠으면 파일을 남기지 않는다
        if !self.path(id, "doc")?.exists() {
            return Ok(());
        }
        let mut all = self.anatomy(id, lang);
        all.insert(section.key.clone(), section.clone());
        write_atomic(
            &self.path(id, &anatomy_suffix(lang))?,
            &serde_json::to_vec(&all).unwrap(),
        )
    }

    /// 원본 PDF: `<id>.pdf` (Graphite Paper에서 추가. PDF 보기 화면이 쓴다)
    pub fn pdf_path(&self, id: &str) -> Result<PathBuf, String> {
        if !valid_id(id) {
            return Err("Invalid paper ID".into());
        }
        Ok(self.root.join(format!("{id}.pdf")))
    }

    pub fn save_pdf(&self, id: &str, bytes: &[u8]) -> Result<(), String> {
        let path = self.pdf_path(id)?;
        let tmp = path.with_extension("pdf.tmp");
        std::fs::write(&tmp, bytes)
            .and_then(|()| std::fs::rename(&tmp, &path))
            .map_err(|_| "Couldn't save the paper".to_string())
    }

    fn notebook_path(&self) -> PathBuf {
        self.root.join("notebook.json")
    }

    /// 기출 노트 (`notebook.json`): 직접 담은 문장과 공통점 분석
    pub fn notebook(&self) -> crate::paper::notebook::Notebook {
        std::fs::read(self.notebook_path())
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_default()
    }

    pub fn set_notebook(&self, nb: &crate::paper::notebook::Notebook) -> Result<(), String> {
        let _guard = self.write.lock().unwrap();
        write_atomic(&self.notebook_path(), &serde_json::to_vec(nb).unwrap())
    }

    /// 노트를 읽고 고쳐 쓴다 (다른 쓰기와 겹치지 않게 잠근 채로)
    pub fn update_notebook(
        &self,
        f: impl FnOnce(&mut crate::paper::notebook::Notebook),
    ) -> Result<crate::paper::notebook::Notebook, String> {
        let _guard = self.write.lock().unwrap();
        let mut nb = self.notebook();
        f(&mut nb);
        write_atomic(&self.notebook_path(), &serde_json::to_vec(&nb).unwrap())?;
        Ok(nb)
    }

    /// Figure 앨범 이미지 폴더 (`<papers>/figures`)
    pub fn figures_dir(&self) -> PathBuf {
        self.root.join("figures")
    }

    fn figures_path(&self) -> PathBuf {
        self.root.join("figures.json")
    }

    pub fn figure_image_path(&self, id: &str) -> Result<PathBuf, String> {
        if !crate::paper::album::valid_album_id(id) {
            return Err("Invalid figure ID".into());
        }
        Ok(self.figures_dir().join(format!("{id}.png")))
    }

    pub fn save_figure_png(&self, id: &str, bytes: &[u8]) -> Result<PathBuf, String> {
        let dir = self.figures_dir();
        std::fs::create_dir_all(&dir).map_err(|_| "Couldn't save".to_string())?;
        let path = self.figure_image_path(id)?;
        write_atomic(&path, bytes)?;
        Ok(path)
    }

    pub fn remove_figure_png(&self, id: &str) {
        if let Ok(path) = self.figure_image_path(id) {
            let _ = std::fs::remove_file(path);
        }
    }

    /// Figure 앨범 (`figures.json`): 프로젝트 목록과 저장된 Figure 메타데이터
    pub fn album(&self) -> crate::paper::album::FigureAlbum {
        let mut a: crate::paper::album::FigureAlbum = std::fs::read(self.figures_path())
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_default();
        crate::paper::album::normalize_album(&mut a);
        a
    }

    /// 앨범을 잠근 채로 읽고 수정해 저장한다.
    pub fn update_album<R>(
        &self,
        f: impl FnOnce(&mut crate::paper::album::FigureAlbum) -> Result<R, String>,
    ) -> Result<R, String> {
        let _guard = self.write.lock().unwrap();
        let mut a = self.album();
        let out = f(&mut a)?;
        crate::paper::album::normalize_album(&mut a);
        write_atomic(&self.figures_path(), &serde_json::to_vec(&a).unwrap())?;
        Ok(out)
    }

    fn folders_path(&self) -> PathBuf {
        self.root.join("folders.json")
    }

    /// Sidebar folders in display order (`folders.json`); empty when there are none yet.
    pub fn folders(&self) -> Vec<Folder> {
        std::fs::read(self.folders_path())
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_default()
    }

    /// Replaces every folder at once and returns what was kept.
    pub fn set_folders(&self, folders: Vec<Folder>) -> Result<Vec<Folder>, String> {
        let _guard = self.write.lock().unwrap();
        let folders = clean_folders(folders);
        self.write_folders(&folders)?;
        Ok(folders)
    }

    fn write_folders(&self, folders: &[Folder]) -> Result<(), String> {
        write_atomic(&self.folders_path(), &serde_json::to_vec(folders).unwrap())
    }

    /// Saved Q&A conversation threads for a paper (`<id>.chats.json`), newest first.
    pub fn chats(&self, id: &str) -> Vec<ChatThread> {
        let Ok(path) = self.path(id, "chats") else {
            return Vec::new();
        };
        std::fs::read(path)
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_default()
    }

    /// Replaces the saved Q&A threads for a paper and returns what was kept.
    pub fn set_chats(&self, id: &str, threads: Vec<ChatThread>) -> Result<Vec<ChatThread>, String> {
        let _guard = self.write.lock().unwrap();
        let path = self.path(id, "chats")?;
        if !self.path(id, "doc")?.exists() {
            return Ok(Vec::new());
        }
        let kept = clean_chats(threads);
        if kept.is_empty() {
            let _ = std::fs::remove_file(&path);
        } else {
            write_atomic(&path, &serde_json::to_vec(&kept).unwrap())?;
        }
        Ok(kept)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::paper::model::Builder;

    #[test]
    fn rejects_path_like_ids() {
        for id in ["../x", "a/b", "", "a..b"] {
            assert!(!valid_id(id), "{id}");
        }
        assert!(valid_id("arxiv-1706.03762v7"));
        assert!(valid_id("arxiv-hep-th_9901001"));
        assert!(valid_id("arxiv-1706.03762"));
        assert!(valid_id(&format!("pdf-{}", "0123456789abcdef".repeat(2))));
        assert!(valid_id("arxiv-2101.00001.v2x"));
    }

    #[test]
    fn rejects_ids_that_collide_with_file_suffixes() {
        for id in [
            "x.ja",
            "x.KO",
            "x.De",
            "x.easy",
            "x.summary",
            "x.doc",
            "x.meta",
            "x.style",
            "x.",
            "x.ja.EASY",
            "pt",
        ] {
            assert!(!valid_id(id), "{id}");
        }
        // Every on-disk name belongs to exactly one (valid id, suffix) pair.
        let ids = ["x", "x.y", "arxiv-1706.03762v7"];
        let mut seen = std::collections::HashSet::new();
        for id in ids {
            for suffix in all_suffixes() {
                assert!(seen.insert(format!("{id}.{suffix}").to_lowercase()));
            }
        }
    }

    fn temp_dir(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("openpaper-lib-test-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        dir
    }

    fn unit0() -> Unit {
        Unit {
            id: 0,
            sentences: vec!["하나.".into(), "둘.".into()],
        }
    }

    #[test]
    fn round_trips_docs_and_translations() {
        let dir = temp_dir("roundtrip");
        let lib = Library::open(dir.clone()).unwrap();
        let mut b = Builder::default();
        b.title = "T".into();
        b.para("One. Two.");
        let doc = b.finish("pdf-abc".into(), "a.pdf");
        lib.save(&doc).unwrap();
        assert_eq!(lib.list()[0].units, 1);
        lib.add_translations("pdf-abc", Mode::Plain, Lang::Ko, &[unit0()])
            .unwrap();
        assert_eq!(
            lib.translations("pdf-abc", Mode::Plain, Lang::Ko)[&0].len(),
            2
        );
        assert!(lib.translations("pdf-abc", Mode::Easy, Lang::Ko).is_empty());
        assert!(
            lib.translations("pdf-abc", Mode::Plain, Lang::Ja)
                .is_empty()
        );
        assert_eq!(lib.style("pdf-abc"), 1);
        lib.set_style("pdf-abc", 2).unwrap();
        assert_eq!(lib.style("pdf-abc"), 2);
        let f = |id: &str, papers: &[&str]| Folder {
            id: id.into(),
            name: format!("  {id}  "),
            papers: papers.iter().map(|p| p.to_string()).collect(),
            open: false,
        };
        let kept = lib
            .set_folders(vec![
                f("a", &["pdf-abc", "x"]),
                f("b", &["pdf-abc", "../y"]),
                f("a", &[]),
            ])
            .unwrap();
        assert_eq!(kept.len(), 2);
        assert_eq!(kept[0].name, "a");
        assert_eq!(kept[1].papers, Vec::<String>::new());
        assert_eq!(lib.folders(), kept);
        lib.remove("pdf-abc").unwrap();
        assert!(lib.list().is_empty());
        assert_eq!(lib.folders()[0].papers, vec!["x".to_string()]);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn empty_folder_name_gets_default() {
        let kept = clean_folders(vec![Folder {
            id: "a".into(),
            name: "   ".into(),
            papers: vec![],
            open: false,
        }]);
        assert_eq!(kept[0].name, "New folder");
    }

    #[test]
    fn file_names_per_language() {
        let dir = temp_dir("names");
        let lib = Library::open(dir.clone()).unwrap();
        let name = |mode, lang| format!("x.{}.json", translation_suffix(mode, lang));
        // Korean keeps the names it had before other languages existed.
        assert_eq!(name(Mode::Plain, Lang::Ko), "x.ko.json");
        assert_eq!(name(Mode::Easy, Lang::Ko), "x.easy.json");
        assert_eq!(summary_suffix(Lang::Ko), "summary");
        assert_eq!(name(Mode::Plain, Lang::Ja), "x.ja.json");
        assert_eq!(name(Mode::Easy, Lang::De), "x.de.easy.json");
        assert_eq!(summary_suffix(Lang::Zh), "zh.summary");
        // Every suffix is distinct, so no language can read another's file.
        let all = all_suffixes();
        let unique: std::collections::HashSet<_> = all.iter().collect();
        assert_eq!(unique.len(), all.len());

        let mut b = Builder::default();
        b.para("One. Two.");
        lib.save(&b.finish("x".into(), "a.pdf")).unwrap();
        lib.add_translations("x", Mode::Plain, Lang::Ja, &[unit0()])
            .unwrap();
        lib.set_summary("x", Lang::Es, "post").unwrap();
        assert!(dir.join("x.ja.json").is_file());
        assert!(dir.join("x.es.summary.json").is_file());
        assert_eq!(lib.summary("x", Lang::Es).as_deref(), Some("post"));
        assert_eq!(lib.summary("x", Lang::Ko), None);
        assert!(lib.translations("x", Mode::Plain, Lang::Ko).is_empty());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn no_translation_file_after_remove() {
        let dir = temp_dir("late");
        let lib = Library::open(dir.clone()).unwrap();
        let mut b = Builder::default();
        b.para("One. Two.");
        let doc = b.finish("p2".into(), "a.pdf");
        lib.save(&doc).unwrap();
        lib.remove("p2").unwrap();
        // A batch still in flight finishes after the removal.
        lib.add_translations("p2", Mode::Plain, Lang::Ja, &[unit0()])
            .unwrap();
        assert!(!dir.join("p2.ja.json").exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn remove_deletes_every_language() {
        let dir = temp_dir("remove");
        let lib = Library::open(dir.clone()).unwrap();
        for suffix in all_suffixes() {
            std::fs::write(dir.join(format!("p1.{suffix}.json")), "{}").unwrap();
        }
        // Another paper whose id starts with the same text must survive.
        std::fs::write(dir.join("p1x.ja.json"), "{}").unwrap();
        lib.remove("p1").unwrap();
        let left: Vec<String> = std::fs::read_dir(&dir)
            .unwrap()
            .flatten()
            .map(|e| e.file_name().to_string_lossy().into_owned())
            .collect();
        assert_eq!(left, ["p1x.ja.json"]);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn clear_translations_drops_translations_and_keeps_summary() {
        let dir = temp_dir("clear-tr");
        let lib = Library::open(dir.clone()).unwrap();
        let mut b = Builder::default();
        b.title = "T".into();
        b.para("One. Two.");
        let mut doc = b.finish("pdf-clr".into(), "a.pdf");
        doc.extract = Some("pdfjs-2".into());
        lib.save(&doc).unwrap();
        lib.add_translations("pdf-clr", Mode::Plain, Lang::Ko, &[unit0()])
            .unwrap();
        lib.add_translations("pdf-clr", Mode::Easy, Lang::Ko, &[unit0()])
            .unwrap();
        lib.set_style("pdf-clr", 2).unwrap();
        lib.set_summary("pdf-clr", Lang::Ko, "summary").unwrap();

        lib.clear_translations("pdf-clr").unwrap();

        assert!(lib.translations("pdf-clr", Mode::Plain, Lang::Ko).is_empty());
        assert!(lib.translations("pdf-clr", Mode::Easy, Lang::Ko).is_empty());
        assert_eq!(lib.style("pdf-clr"), 1);
        assert_eq!(lib.summary("pdf-clr", Lang::Ko).as_deref(), Some("summary"));
        assert_eq!(lib.doc("pdf-clr").unwrap().extract.as_deref(), Some("pdfjs-2"));
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn migrates_the_legacy_library_once() {
        let root = temp_dir("migrate");
        let old = root.join("dev.rlaope.nanran/papers");
        std::fs::create_dir_all(&old).unwrap();
        std::fs::write(old.join("a.meta.json"), "{}").unwrap();
        let app_data = root.join("dev.rlaope.openpaper");
        assert!(migrate_legacy(&app_data).unwrap());
        assert!(app_data.join("papers/a.meta.json").is_file());
        assert!(!old.exists());
        std::fs::remove_dir_all(root.join("dev.rlaope.openpaper")).unwrap();
        // An empty new library, e.g. made by a dev run, does not block the move.
        let old = root.join("dev.rlaope.nanran/papers");
        std::fs::create_dir_all(&old).unwrap();
        std::fs::write(old.join("folders.json"), "[]").unwrap();
        std::fs::create_dir_all(app_data.join("papers")).unwrap();
        std::fs::write(app_data.join("papers/stray.tmp"), "").unwrap();
        assert!(migrate_legacy(&app_data).unwrap());
        assert!(app_data.join("papers/folders.json").is_file());
        assert!(!app_data.join("papers/stray.tmp").exists());
        assert!(!old.exists());
        // An existing new library is never replaced.
        std::fs::create_dir_all(&old).unwrap();
        assert!(!migrate_legacy(&app_data).unwrap());
        assert!(old.exists());
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn chats_persist_and_remove_with_paper() {
        let dir = temp_dir("chats");
        let lib = Library::open(dir.clone()).unwrap();
        let mut b = Builder::default();
        b.title = "T".into();
        b.para("One.");
        lib.save(&b.finish("pdf-chat".into(), "a.pdf")).unwrap();
        let kept = lib
            .set_chats(
                "pdf-chat",
                vec![
                    ChatThread {
                        id: "c-old".into(),
                        title: "Older".into(),
                        updated_at: 100,
                        messages: vec![ChatMessage {
                            role: "user".into(),
                            text: "Hi".into(),
                            quote: None,
                            summary_of: None,
                        }],
                    },
                    ChatThread {
                        id: "c-new".into(),
                        title: "  Newer  ".into(),
                        updated_at: 200,
                        messages: vec![
                            ChatMessage {
                                role: "user".into(),
                                text: "Explain Eq 1".into(),
                                quote: Some("F(x)".into()),
                                summary_of: None,
                            },
                            ChatMessage {
                                role: "assistant".into(),
                                text: "It is KAN.".into(),
                                quote: None,
                                summary_of: None,
                            },
                        ],
                    },
                    ChatThread {
                        id: "c-empty".into(),
                        title: "Dropped".into(),
                        updated_at: 300,
                        messages: vec![],
                    },
                ],
            )
            .unwrap();
        assert_eq!(kept.len(), 2);
        assert_eq!(kept[0].id, "c-new");
        assert_eq!(kept[0].title, "Newer");
        assert_eq!(lib.chats("pdf-chat"), kept);
        lib.remove("pdf-chat").unwrap();
        assert!(lib.chats("pdf-chat").is_empty());
        assert!(!dir.join("pdf-chat.chats.json").exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn round_trips_figure_album_and_png() {
        use crate::paper::album::{FigureProject, SavedFigure};
        let dir = temp_dir("figure-album");
        let lib = Library::open(dir.clone()).unwrap();
        let png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x10\x00\x00\x00\x10\x08\x06\x00\x00\x00";
        let path = lib.save_figure_png("fig_1", png).unwrap();
        assert!(path.is_file());
        assert!(lib.figure_image_path("../escape").is_err());

        lib.update_album(|al| {
            al.projects.push(FigureProject {
                id: "proj_1".into(),
                name: "졸업논문".into(),
                created_at: 10,
            });
            al.items.push(SavedFigure {
                id: "fig_1".into(),
                project_id: Some("proj_1".into()),
                paper_id: "pdf-1".into(),
                paper_title: "Paper A".into(),
                page: 3,
                kind: "figure".into(),
                title: "Fig. 1".into(),
                caption: "Overview".into(),
                note: "메모".into(),
                explanation: "AI 설명".into(),
                rect: None,
                width: 16,
                height: 16,
                created_at: 20,
                updated_at: 20,
            });
            Ok(())
        })
        .unwrap();

        let loaded = lib.album();
        assert_eq!(loaded.projects.len(), 1);
        assert_eq!(loaded.items.len(), 1);
        assert_eq!(loaded.items[0].project_id.as_deref(), Some("proj_1"));

        lib.remove_figure_png("fig_1");
        assert!(!path.exists());
        std::fs::remove_dir_all(dir).unwrap();
    }
}
