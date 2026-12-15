//! 업데이트 알림: GitHub 릴리스의 최신 버전을 확인해 새 버전이 있는지 알려 준다.
//! 앱을 대신 바꿔 설치하지는 않는다. 다운로드는 릴리스 페이지를 브라우저로 열어 사용자가 직접 한다.
//! 보내는 것은 GitHub API 요청 하나뿐이고, 사용자 정보는 담지 않는다.

use serde::Serialize;
use std::time::Duration;

/// 릴리스를 올리는 저장소
const REPO: &str = "aghoc/graphite-paper";

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub current: String,
    pub latest: String,
    pub has_update: bool,
    /// 릴리스 페이지 주소
    pub url: String,
    /// 릴리스 노트 앞부분
    pub notes: String,
}

/// `v1.2.3`, `1.2.3-beta.1` 같은 글자를 숫자 목록으로 바꾼다. 읽을 수 없는 칸은 0으로 본다.
fn parse(v: &str) -> Vec<u64> {
    v.trim()
        .trim_start_matches(['v', 'V'])
        .split(['-', '+'])
        .next()
        .unwrap_or("")
        .split('.')
        .map(|p| p.trim().parse().unwrap_or(0))
        .collect()
}

/// `a`가 `b`보다 새 버전이면 참
fn newer(a: &str, b: &str) -> bool {
    let (mut x, mut y) = (parse(a), parse(b));
    let n = x.len().max(y.len());
    x.resize(n, 0);
    y.resize(n, 0);
    x > y
}

fn fetch_latest(current: &str) -> Result<UpdateInfo, String> {
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(8))
        .user_agent("Graphite-Paper-update-check")
        .build()
        .map_err(|_| "Couldn't start the update check".to_string())?;
    let res = client
        .get(format!("https://api.github.com/repos/{REPO}/releases/latest"))
        .header("Accept", "application/vnd.github+json")
        .send()
        .map_err(|_| "Couldn't reach GitHub".to_string())?;
    // 릴리스가 아직 하나도 없으면 404다. 오류가 아니라 "새 버전 없음"으로 본다.
    if res.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(UpdateInfo {
            current: current.into(),
            latest: current.into(),
            has_update: false,
            url: format!("https://github.com/{REPO}/releases"),
            notes: String::new(),
        });
    }
    if !res.status().is_success() {
        return Err(format!("GitHub answered {}", res.status().as_u16()));
    }
    let body = res.text().map_err(|_| "Unexpected GitHub reply".to_string())?;
    let v: serde_json::Value =
        serde_json::from_str(&body).map_err(|_| "Unexpected GitHub reply".to_string())?;
    let tag = v["tag_name"].as_str().unwrap_or("").trim().to_string();
    if tag.is_empty() {
        return Err("The release has no version".into());
    }
    let url = v["html_url"]
        .as_str()
        .filter(|u| u.starts_with(&format!("https://github.com/{REPO}/")))
        .map(String::from)
        .unwrap_or_else(|| format!("https://github.com/{REPO}/releases/latest"));
    let notes: String = v["body"].as_str().unwrap_or("").trim().chars().take(600).collect();
    Ok(UpdateInfo {
        current: current.into(),
        has_update: newer(&tag, current),
        latest: tag.trim_start_matches(['v', 'V']).to_string(),
        url,
        notes,
    })
}

/// 설치된 앱 버전
#[tauri::command]
pub fn app_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

/// GitHub 릴리스의 최신 버전을 확인한다.
#[tauri::command]
pub async fn check_update(app: tauri::AppHandle) -> Result<UpdateInfo, String> {
    let current = app.package_info().version.to_string();
    tauri::async_runtime::spawn_blocking(move || fetch_latest(&current))
        .await
        .map_err(|_| "The task stopped unexpectedly".to_string())?
}

/// 릴리스 페이지를 브라우저로 연다. 이 저장소의 주소만 허용한다.
#[tauri::command]
pub fn open_release(app: tauri::AppHandle, url: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    if !url.starts_with(&format!("https://github.com/{REPO}/")) {
        return Err("Not a release page of this app".into());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|_| "Couldn't open the browser".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_versions() {
        assert!(newer("v0.2.0", "0.1.9"));
        assert!(newer("0.10.0", "0.9.5"));
        assert!(newer("1.0", "0.9.9"));
        assert!(!newer("0.1.0", "0.1.0"));
        assert!(!newer("v0.1.0", "0.1.1"));
        assert!(!newer("0.1.0-beta.1", "0.1.0"));
    }
}
