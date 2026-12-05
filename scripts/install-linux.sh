#!/usr/bin/env bash
set -euo pipefail

if [[ ${EUID} -eq 0 ]]; then
  printf 'Run this installer as your normal desktop user, without sudo.\n' >&2
  exit 1
fi
if [[ $# -ne 1 || ! -f $1 ]]; then
  printf 'Usage: scripts/install-linux.sh /path/to/epsilon-math.AppImage\n' >&2
  exit 1
fi

epsilon_script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
epsilon_install_dir="${HOME}/Applications/epsilon-math"
epsilon_launcher_dir="${HOME}/.local/share/applications"
mkdir -p "$epsilon_install_dir" "$epsilon_launcher_dir"
# Keep this filename stable: the in-app updater replaces it in place.
install -m 755 -- "$1" "$epsilon_install_dir/epsilon-math.AppImage"
install -m 644 -- "$epsilon_script_dir/../resources/icon.png" "$epsilon_install_dir/icon.png"
cat > "$epsilon_launcher_dir/epsilon-math.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=ε-math
Comment=Offline algebra practice
Exec="$epsilon_install_dir/epsilon-math.AppImage"
Icon=$epsilon_install_dir/icon.png
Terminal=false
Categories=Education;Math;
StartupWMClass=epsilon-math
EOF
chmod 644 "$epsilon_launcher_dir/epsilon-math.desktop"
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$epsilon_launcher_dir"
fi
printf 'Installed ε-math at %s\n' "$epsilon_install_dir/epsilon-math.AppImage"
printf 'Open ε-math from the applications menu.\n'
