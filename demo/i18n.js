/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Texts of the demo page itself. The viewer uses the app translations in l10n/.

const MESSAGES = {
	ko: {
		tagline: '브라우저에서 바로 여는 한글 문서',
		headline: '한글 문서를 설치 없이 바로 열어 보세요',
		lead: 'HWP·HWPX 파일을 끌어다 놓으면 이 브라우저 안에서 바로 열립니다. 글자를 복사하고, 낱말을 찾고, 인쇄도 해 보세요. Nextcloud에 설치하면 같은 뷰어가 파일 앱에서 동작합니다.',
		drop: '여기에 HWP·HWPX 파일을 끌어다 놓으세요',
		or: '또는',
		choose: '파일 선택',
		sample: '샘플 문서 열기',
		privacy: '파일은 업로드되지 않고 이 브라우저 안에서만 열립니다.',
		openOther: '다른 파일 열기',
		install: 'Nextcloud에 설치하기',
		source: '소스 코드',
		dropHere: '놓으면 문서가 열립니다',
		notHwp: '한글 문서(.hwp, .hwpx, .hwt, .hml)만 열 수 있습니다.',
		footer: 'HWP Viewer는 AGPL-3.0, 렌더링 엔진 rhwp는 MIT 라이선스로 공개된 오픈소스입니다.',
		licenses: '사용한 오픈소스',
		trademark: '“한글”, “한컴”, “HWP”, “HWPX”는 주식회사 한글과컴퓨터의 등록 상표입니다. 이 프로젝트는 한글과컴퓨터와 관련이 없습니다.',
		language: 'English',
	},
	en: {
		tagline: 'Hangul documents, right in your browser',
		headline: 'Open Hangul documents without installing anything',
		lead: 'Drop an HWP or HWPX file and it opens right here, in your browser. Copy text, search and print. Installed in Nextcloud, the same viewer works inside the Files app.',
		drop: 'Drop an HWP or HWPX file here',
		or: 'or',
		choose: 'Choose a file',
		sample: 'Open the sample',
		privacy: 'Nothing is uploaded: the file only opens inside this browser.',
		openOther: 'Open another file',
		install: 'Install in Nextcloud',
		source: 'Source code',
		dropHere: 'Drop to open the document',
		notHwp: 'Only Hangul documents (.hwp, .hwpx, .hwt, .hml) can be opened.',
		footer: 'HWP Viewer is open source under the AGPL-3.0; its rendering engine rhwp is MIT licensed.',
		licenses: 'Open source licenses',
		trademark: '"한글", "한컴", "HWP" and "HWPX" are registered trademarks of Hancom Inc. This project is not affiliated with Hancom Inc.',
		language: '한국어',
	},
}

/**
 * @return {'ko'|'en'} language from ?lang= or the browser
 */
export function detectLanguage() {
	const requested = new URLSearchParams(window.location.search).get('lang')
	if (requested === 'ko' || requested === 'en') {
		return requested
	}
	return (navigator.language || 'en').toLowerCase().startsWith('ko') ? 'ko' : 'en'
}

/**
 * @param {'ko'|'en'} language the page language
 * @return {object} the texts for that language
 */
export function messages(language) {
	return MESSAGES[language]
}
