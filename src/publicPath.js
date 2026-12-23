/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { generateFilePath } from '@nextcloud/router'

// Lazy loaded chunks and the WebAssembly file live next to the scripts,
// which may be in apps/ or custom_apps/.
// eslint-disable-next-line camelcase, no-undef
__webpack_public_path__ = generateFilePath(appName, '', 'js/')
