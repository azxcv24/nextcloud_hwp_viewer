# SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
# SPDX-License-Identifier: AGPL-3.0-or-later

# The directory inside nextcloud/apps (or custom_apps) must be named like the
# app id, whatever this repository is called.
app_name = hwpviewerapp
build_dir = $(CURDIR)/build
package_dir = $(build_dir)/$(app_name)
archive = $(build_dir)/artifacts/$(app_name).tar.gz

# Files that end up in the installable app
app_files = appinfo img js l10n lib third_party CHANGELOG.md LICENSE LICENSES README.md README.en.md THIRD_PARTY_NOTICES.md

.PHONY: all
all: build

# Install JS dependencies and build js/
.PHONY: build
build:
	npm ci
	npm run build

# Install PHP development tools (tests, linters)
.PHONY: composer
composer:
	composer install --prefer-dist

# Regenerate THIRD_PARTY_NOTICES.md from the bundled packages
.PHONY: notices
notices: build
	npm run notices

.PHONY: lint
lint: composer
	npm run lint
	npm run stylelint
	composer run lint
	composer run cs:check

.PHONY: test
test: composer
	composer run test:unit

# Build build/artifacts/hwpviewerapp.tar.gz, ready to be extracted into
# nextcloud/apps or nextcloud/custom_apps
.PHONY: package
package: build
	rm -rf $(package_dir) $(archive)
	mkdir -p $(package_dir) $(dir $(archive))
	cp -r $(app_files) $(package_dir)/
	rm -f $(package_dir)/js/*.map
	tar -czf $(archive) -C $(build_dir) $(app_name)
	@echo "Created $(archive)"

.PHONY: clean
clean:
	rm -rf $(build_dir) js

.PHONY: distclean
distclean: clean
	rm -rf node_modules vendor
