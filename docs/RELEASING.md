# 새 버전 올리기

앱은 시작할 때(하루에 한 번)와 설정 > 일반의 **업데이트 확인**을 누를 때 GitHub 릴리스의 최신 버전을 확인해요. 앱 버전보다 높은 태그가 있으면 오른쪽 아래에 알림이 뜨고, **다운로드 페이지 열기**를 누르면 릴리스 페이지가 브라우저로 열려요. 앱이 직접 내려받아 설치하지는 않아요.

## 순서

1. 세 곳의 버전을 같은 값으로 올려요.
   - `package.json`의 `version`
   - `src-tauri/Cargo.toml`의 `version`
   - `src-tauri/tauri.conf.json`의 `version`
2. 설치 파일을 빌드해요. (`npm run build`, Windows는 `npm run build:win`)
3. GitHub에서 **새 릴리스**를 만들어요.
   - 태그는 `v0.2.0`처럼 `v`와 숫자 세 개로 붙여요.
   - 설치 파일(`.dmg`, `.zip`)을 첨부하고, 릴리스 노트에 바뀐 점을 써요. 노트 앞부분 600자가 알림에 함께 보여요.
   - **Pre-release**나 **Draft**로 올리면 알림이 가지 않아요.

## 알아 둘 것

- 확인하는 주소는 `https://api.github.com/repos/aghoc/graphite-paper/releases/latest`예요. 저장소 이름이 바뀌면 `src-tauri/src/update.rs`의 `REPO`를 고치세요.
- 릴리스가 하나도 없으면 "가장 최신 버전이에요"로 보여요.
- 사용자가 **이 버전 건너뛰기**를 누르면 그 버전은 다시 알리지 않고, 더 새 버전이 나오면 다시 알려요.
- 요청에는 사용자 정보가 들어가지 않아요. 오프라인이면 조용히 넘어가요.
