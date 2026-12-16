#!/usr/bin/env bash
# 코드를 고친 뒤 이 명령 하나로 설치된 Graphite Paper를 최신으로 바꾼다.
#   npm run update
#
# 1) 릴리스 .app만 빌드한다 (.dmg는 만들지 않아 빠르다)
#    - APPLE_SIGNING_IDENTITY가 있으면(정식 Developer ID) Hardened Runtime 포함 정식 서명
#    - 없으면 Hardened Runtime을 끈 깔끔한 ad-hoc 번들 서명(flags=adhoc)으로 마무리한다
# 2) 임시 폴더(/Applications 바깥)에 먼저 복사한 뒤 교체해 LaunchServices 등록 꼬임을 막는다
# 3) 빌드 산출물(target/) 등록을 빼고, /Applications/Graphite Paper.app만 최종 등록 + Spotlight 색인한다
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_NAME="Graphite Paper.app"
DEST="${GRAPHITE_APP_DIR:-/Applications}/$APP_NAME"
BUILT="$ROOT/src-tauri/target/release/bundle/macos/$APP_NAME"
LSREGISTER=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister

cd "$ROOT"
echo "▸ 빌드 중…"
if [ -n "${APPLE_SIGNING_IDENTITY:-}" ]; then
  npx tauri build --bundles app
else
  npx tauri build --bundles app --config '{"bundle":{"macOS":{"signingIdentity":"-","hardenedRuntime":false}}}'
fi

[ -d "$BUILT" ] || { echo "✗ 빌드 결과를 찾지 못했어요: $BUILT"; exit 1; }

echo "▸ $DEST 교체 중…"
STAGE="$(mktemp -d "${TMPDIR:-/tmp}/graphite-paper-install.XXXXXX")"
cleanup_stage() { rm -rf "$STAGE"; }
trap cleanup_stage EXIT

ditto "$BUILT" "$STAGE/$APP_NAME"
[ -d "$DEST" ] && mv "$DEST" "$STAGE/old.app"
mv "$STAGE/$APP_NAME" "$DEST"
rm -rf "$STAGE"
trap - EXIT

codesign --verify --deep --strict "$DEST"

# target/ 빌드 사본이 같은 번들 ID로 LaunchServices를 가로채지 않도록 등록을 정리하고,
# 설치된 /Applications 앱을 마지막에 강제 등록 + Spotlight 색인해 응용 프로그램 목록에 바로 뜨게 한다.
"$LSREGISTER" -u "$BUILT" >/dev/null 2>&1 || true
touch "$DEST"
"$LSREGISTER" -f -R "$DEST" >/dev/null 2>&1 || true
mdimport "$DEST" >/dev/null 2>&1 || true

VERSION=$(plutil -extract CFBundleShortVersionString raw -o - "$DEST/Contents/Info.plist")
echo "✓ Graphite Paper $VERSION 설치를 마쳤어요 ($(date '+%H:%M:%S'))"
if pgrep -x graphite-paper >/dev/null; then
  echo "  지금 켜져 있는 Graphite Paper는 이전 버전이에요. 창을 닫고 다시 열면 새 버전이 떠요."
fi
