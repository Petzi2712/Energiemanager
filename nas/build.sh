#!/usr/bin/env bash
# Run only on a build workstation with .NET 10 SDK and Node 24.
set -euo pipefail
cd "$(dirname "$0")/.."
dest=$(realpath -m "${1:?Neues Ausgabeverzeichnis angeben}")
mkdir "$dest"
if [[ ${OFFLINE:-0} != 1 ]]; then
  dotnet restore --locked-mode backend/Energy.Api.csproj
  (cd frontend && npm ci)
fi
(cd frontend && npm run build)
dotnet publish backend/Energy.Api.csproj -c Release --no-restore --no-self-contained -p:UseAppHost=false -o "$dest/api"
# The NAS image processor uses system Pillow. Exclude native Magick files only in the newly built package.
find "$dest/api/runtimes" -type f -name "Magick.Native-*" -delete
cp -R frontend/dist "$dest/web"
cp nas/{inbox.py,sysdatiq.service,sysdatiq-inbox.service,sysdatiq-inbox.timer,nginx.conf} "$dest/"
test -f "$dest/api/image.py"
(cd "$dest" && find api web ./*.service ./*.timer ./*.conf inbox.py -type f -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS)
