/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// rhwp reports problems as (Korean) error messages, recognise the ones we
// handle. Kept apart from rhwp.js so the renderer stays in its own chunk.

/**
 * @param {Error|string} error error thrown while opening a document
 * @return {boolean} true if the document needs a password
 */
export function isPasswordRequired(error) {
	const message = String(error?.message ?? error)
	return message.includes('비밀번호가 필요') || /password\s+(is\s+)?required/i.test(message)
}

/**
 * @param {Error|string} error error thrown while opening a document with a password
 * @return {boolean} true if the password was wrong
 */
export function isWrongPassword(error) {
	const message = String(error?.message ?? error)
	return message.includes('비밀번호가 일치하지 않') || /(wrong|incorrect|invalid)\s+password/i.test(message)
}
