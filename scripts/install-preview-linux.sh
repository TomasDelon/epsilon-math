#!/usr/bin/env bash
set -euo pipefail

if [[ ${EUID} -eq 0 ]]; then
  printf 'Run this preview installer as your normal desktop user, without sudo.\n' >&2
  exit 1
fi
if [[ $# -lt 1 || $# -gt 2 || ! -f $1 || $(basename -- "$1") != epsilon-math-preview-*.AppImage ]]; then
  printf 'Usage: scripts/install-preview-linux.sh /path/to/epsilon-math-preview-VERSION-linux-x64.AppImage [sha256]\n' >&2
  exit 1
fi
if [[ $# -eq 2 ]]; then
  if [[ ! $2 =~ ^[0-9a-f]{64}$ || $(sha256sum -- "$1" | cut -d ' ' -f1) != "$2" ]]; then
    printf 'The preview checksum does not match. Nothing was installed.\n' >&2
    exit 1
  fi
fi

epsilon_preview_script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
epsilon_preview_install_dir="${HOME}/Applications/epsilon-math-preview"
epsilon_preview_launcher_dir="${HOME}/.local/share/applications"
if [[ -L $epsilon_preview_install_dir || -L $epsilon_preview_install_dir/epsilon-math-preview.AppImage ]]; then
  printf 'The preview destination is a symbolic link. Choose a regular preview directory.\n' >&2
  exit 1
fi
mkdir -p "$epsilon_preview_install_dir" "$epsilon_preview_launcher_dir"
epsilon_preview_staging=$(mktemp "$epsilon_preview_install_dir/.incoming-XXXXXX")
trap 'rm -f -- "$epsilon_preview_staging"' EXIT
install -m 755 -- "$1" "$epsilon_preview_staging"
mv -f -- "$epsilon_preview_staging" "$epsilon_preview_install_dir/epsilon-math-preview.AppImage"
install -m 644 -- "$epsilon_preview_script_dir/../resources/icon.png" "$epsilon_preview_install_dir/icon.png"
cat > "$epsilon_preview_launcher_dir/epsilon-math-preview.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=ε-math Preview
Comment=Review upcoming ε-math designs in a separate profile
Exec="$epsilon_preview_install_dir/epsilon-math-preview.AppImage"
Icon=$epsilon_preview_install_dir/icon.png
Terminal=false
Categories=Education;Math;
StartupWMClass=epsilon-math-preview
EOF
chmod 644 "$epsilon_preview_launcher_dir/epsilon-math-preview.desktop"
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$epsilon_preview_launcher_dir"
fi
printf 'Installed ε-math Preview at %s\n' "$epsilon_preview_install_dir/epsilon-math-preview.AppImage"
printf 'Open ε-math Preview from the applications menu.\n'
