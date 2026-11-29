#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(uname -s)" != Darwin ]]; then
  echo "iOS builds require macOS with Xcode." >&2
  exit 1
fi
flutter pub get --enforce-lockfile
flutter analyze --no-fatal-infos
flutter test
case "${1:-simulator}" in
  simulator) flutter build ios --simulator --debug --no-codesign ;;
  unsigned) flutter build ios --release --no-codesign ;;
  archive)
    echo "Requires an Apple team and signing profiles configured in ios/Runner.xcworkspace."
    flutter build ipa --release
    ;;
  *) echo "Usage: bash scripts/build-ios.sh [simulator|unsigned|archive]" >&2; exit 2 ;;
esac
