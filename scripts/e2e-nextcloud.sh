#!/usr/bin/env bash
# SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Starts a Nextcloud container, installs the built app and runs tests/e2e/nextcloud.mjs.
#
#   npm run build
#   scripts/e2e-nextcloud.sh 35 [port]
#   scripts/e2e-nextcloud.sh master    the development version, built from git
#
# NEXTCLOUD_IMAGE picks another registry (default: nextcloud, from Docker Hub).
# KEEP=1 leaves the container running after the test.
set -euo pipefail

version=${1:?usage: $0 <nextcloud major version or master> [port]}
port=${2:-8080}
image="${NEXTCLOUD_IMAGE:-nextcloud}:${version}-apache"
name="hwpviewer-e2e-${version}"
password="${NC_PASSWORD:-e2e-admin-password}"
root="$(cd "$(dirname "$0")/.." && pwd)"

if [ ! -f "$root/js/hwpviewerapp-main.js" ]; then
	echo "js/ is missing, run npm run build first" >&2
	exit 1
fi

enable_options=()
if [ "$version" = master ]; then
	# There are no images of the development version: put its files into the
	# image of the latest release.
	source="${NEXTCLOUD_SOURCE:-}"
	if [ -z "$source" ]; then
		source="$(mktemp -d)/server"
		git clone --quiet --depth 1 --recurse-submodules --shallow-submodules https://github.com/nextcloud/server "$source"
	fi
	base="${NEXTCLOUD_IMAGE:-nextcloud}:${NEXTCLOUD_BASE:-35}-apache"
	image="hwpviewer-e2e-nextcloud:master"
	docker build --quiet --tag "$image" --file - "$source" <<-DOCKERFILE
		FROM $base
		RUN find /usr/src/nextcloud -mindepth 1 -maxdepth 1 ! -name config ! -name data ! -name custom_apps ! -name themes -exec rm -rf {} +
		COPY . /usr/src/nextcloud/
	DOCKERFILE
	# info.xml only lists released versions
	enable_options=(--force)
fi

docker rm -f "$name" >/dev/null 2>&1 || true
docker run -d --name "$name" -p "127.0.0.1:${port}:80" \
	-e SQLITE_DATABASE=nextcloud \
	-e NEXTCLOUD_ADMIN_USER=admin \
	-e NEXTCLOUD_ADMIN_PASSWORD="$password" \
	-e NEXTCLOUD_TRUSTED_DOMAINS="localhost 127.0.0.1" \
	"$image" >/dev/null

echo "Waiting for Nextcloud ${version} to install..."
for _ in $(seq 1 150); do
	if curl -fs "http://127.0.0.1:${port}/status.php" 2>/dev/null | grep -q '"installed":true'; then
		break
	fi
	sleep 3
done
curl -fs "http://127.0.0.1:${port}/status.php"
echo

app="$(mktemp -d)/hwpviewerapp"
mkdir -p "$app"
cp -r "$root"/appinfo "$root"/lib "$root"/js "$root"/l10n "$root"/img "$app"/
rm -f "$app"/js/*.map
docker cp "$app" "${name}:/var/www/html/custom_apps/"
docker exec "$name" chown -R www-data:www-data /var/www/html/custom_apps/hwpviewerapp
docker exec -u www-data "$name" php occ app:enable "${enable_options[@]}" hwpviewerapp
docker exec -u www-data "$name" php occ app:disable firstrunwizard >/dev/null 2>&1 || true
# The web server remembers the enabled apps for 3 seconds (AppConfig::LOCAL_CACHE_TTL)
sleep 5

status=0
NC_URL="http://127.0.0.1:${port}" NC_USER=admin NC_PASSWORD="$password" \
	E2E_OUT="${E2E_OUT:-e2e-results/nextcloud-${version}}" \
	node "$root/tests/e2e/nextcloud.mjs" || status=$?

if [ "$status" -ne 0 ]; then
	docker logs "$name" > "${E2E_OUT:-e2e-results/nextcloud-${version}}/docker.log" 2>&1 || true
fi
if [ "${KEEP:-}" != 1 ]; then
	docker rm -f "$name" >/dev/null
fi
exit "$status"
