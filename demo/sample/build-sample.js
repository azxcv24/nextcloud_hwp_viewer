/**
 * SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
 * SPDX-License-Identifier: CC0-1.0
 */

// How demo/sample/sample.hwp was made: with the rhwp editing API, so the
// sample contains only our own text. Load rhwp in a page (see src/services/rhwp.js),
// expose HwpDocument and a toB64(Uint8Array) helper on window, include this file and
// call window.buildSample(). Save the returned base64 bytes as sample.hwp.

/* global HwpDocument, toB64 */

window.buildSample = () => {
	const log = []
	const J = (s) => { const r = JSON.parse(s); if (r && r.ok === false) throw new Error(s); return r }
	const doc = HwpDocument.createEmpty()
	doc.createBlankDocument()
	let p = 0
	const BODY = { bold: false, italic: false, fontSize: 1100, textColor: '#000000' }
	const HEADING = { bold: true, fontSize: 1400, textColor: '#1f4e79' }
	const next = (offset) => { p = J(doc.splitParagraph(0, p, offset)).paraIdx }
	const para = (text, char = BODY, fmt = { alignment: 'justify' }) => {
		let len = 0
		if (text) {
			len = J(doc.insertText(0, p, 0, text)).charOffset
			J(doc.applyCharFormat(0, p, 0, len, JSON.stringify(char)))
		}
		J(doc.applyParaFormat(0, p, JSON.stringify(fmt)))
		next(len)
	}
	// Turns part of the previous paragraph into a link. Done at the end,
	// because the bookmarks have to exist.
	const links = []
	const link = (text, part, target) => {
		const start = text.indexOf(part)
		links.push({ target: { section: 0, para: p - 1, cellPath: [] }, start, end: start + part.length, ...target })
	}
	const blank = () => para('', BODY, { alignment: 'left' })
	const equation = (script) => {
		J(doc.applyParaFormat(0, p, JSON.stringify({ alignment: 'center' })))
		const r = J(doc.insertEquation(0, p, 0, script, 1300, 0))
		p = r.paraIdx
		next(1)
	}
	const table = (rows) => {
		J(doc.applyParaFormat(0, p, JSON.stringify({ alignment: 'left' })))
		const r = J(doc.createTable(0, p, 0, rows.length, rows[0].length))
		const tp = r.paraIdx; const ci = r.controlIdx
		rows.forEach((row, ri) => row.forEach((text, cj) => {
			const cell = ri * row.length + cj
			const len = J(doc.insertTextInCell(0, tp, ci, cell, 0, 0, text)).charOffset
			const header = ri === 0
			J(doc.applyCharFormatInCell(0, tp, ci, cell, 0, 0, len, JSON.stringify(header ? { bold: true, fontSize: 1050, textColor: '#ffffff' } : { bold: cj === 0, fontSize: 1050, textColor: '#000000' })))
			J(doc.applyParaFormatInCell(0, tp, ci, cell, 0, JSON.stringify({ alignment: cj === 0 || header ? 'center' : 'left' })))
			if (header) {
				try { J(doc.setCellProperties(0, tp, ci, cell, JSON.stringify({ fillType: 'solid', fillColor: '#1f4e79', patternType: -1, isHeader: true }))) } catch (e) { log.push('fill header: ' + e.message) }
			} else if (ri % 2 === 0) {
				try { J(doc.setCellProperties(0, tp, ci, cell, JSON.stringify({ fillType: 'solid', fillColor: '#eef4fb', patternType: -1 }))) } catch (e) { log.push('fill row: ' + e.message) }
			}
		}))
		p = tp
		next(1)
	}
	const pageBreak = () => { const r = J(doc.insertPageBreak(0, p, 0)); log.push('pagebreak ' + JSON.stringify(r)); if (r.paraIdx !== undefined) p = r.paraIdx }

	// Page 1
	para('HWP Viewer 데모 문서', { bold: true, fontSize: 2200, textColor: '#0b3d66' }, { alignment: 'center' })
	para('Nextcloud에서 한글 문서를 바로 여는 뷰어', { bold: false, fontSize: 1200, textColor: '#555555' }, { alignment: 'center' })
	blank()
	para('1. 이 문서에 대해', HEADING, { alignment: 'left' })
	para('이 문서는 HWP Viewer의 온라인 데모를 위해 rhwp의 편집 기능으로 만든 예제입니다. 지금 보고 있는 화면은 서버가 아니라 이 브라우저 안에서 WebAssembly로 그려지며, 파일은 어디에도 업로드되지 않습니다.')
	blank()
	para('2. 표', HEADING, { alignment: 'left' })
	para('한글 문서에서 자주 쓰는 표도 셀과 테두리, 배경색까지 그대로 표시합니다.')
	table([
		['기능', '설명', '상태'],
		['표', '셀, 테두리, 배경색', '지원'],
		['수식', '분수, 근호, 첨자, 합 기호', '지원'],
		['암호 문서', '암호를 입력해서 열기', '지원'],
		['텍스트', '선택, 복사, 검색, 인쇄', '지원'],
		['공유 링크', '공개 링크로 받아도 열람', '지원'],
	])
	blank()
	para('3. 수식', HEADING, { alignment: 'left' })
	para('한글 수식 편집기로 만든 수식도 표시합니다. 근의 공식은 다음과 같습니다.')
	equation('x = {-b +- sqrt {b^2 - 4ac}} over {2a}')
	para('1부터 n까지의 합:')
	equation('sum _{k=1} ^{n} k = {n(n+1)} over 2')
	pageBreak()

	// Page 2
	para('4. 여러 쪽 문서', HEADING, { alignment: 'left' })
	para('위쪽 도구 막대의 화살표로 쪽을 넘기거나, 쪽 번호를 직접 입력해서 원하는 쪽으로 바로 이동할 수 있습니다. 화면에 보이는 쪽만 그리기 때문에 수백 쪽짜리 문서도 가볍게 열립니다.')
	blank()
	para('확대와 축소 버튼, 너비에 맞춤 버튼을 눌러 보세요. Ctrl 키를 누른 채 마우스 휠을 굴려도 문서 크기가 바뀝니다.')
	blank()
	para('글자를 마우스로 끌어서 선택하고 복사할 수 있습니다. 표를 복사하면 스프레드시트에 칸 그대로 붙여넣을 수 있습니다. Ctrl+F로 문서에서 낱말을 찾고, 프린터 버튼으로 문서 전체를 인쇄해 보세요.')
	blank()
	const more = '문서 속 링크도 누를 수 있습니다. 사용한 오픈소스는 6번 항목에서 확인하세요.'
	para(more)
	link(more, '6번 항목', { bookmark: '오픈소스' })
	blank()
	para('5. 개인정보 보호', HEADING, { alignment: 'left' })
	para('이 데모 페이지는 서버로 아무것도 보내지 않습니다. 가지고 있는 HWP 또는 HWPX 파일을 이 페이지에 끌어다 놓으면, 파일은 내 컴퓨터의 브라우저 안에서만 열립니다. Nextcloud에 설치하면 같은 뷰어가 파일 앱 안에서 동작합니다.')
	pageBreak()

	// Page 3
	para('6. 오픈소스', HEADING, { alignment: 'left' })
	J(doc.addBookmark(0, p - 1, 0, '오픈소스'))
	para('HWP Viewer는 GNU AGPL v3.0 이상 라이선스로 공개된 오픈소스입니다. 문서를 해석하고 그리는 핵심 엔진은 MIT 라이선스로 공개된 rhwp 프로젝트입니다.')
	blank()
	const source = '소스 코드와 설치 방법: github.com/azxcv24/nextcloud_hwp_viewer'
	para(source, { bold: false, fontSize: 1100, textColor: '#1f4e79' }, { alignment: 'left' })
	link(source, 'github.com/azxcv24/nextcloud_hwp_viewer', { uri: 'https://github.com/azxcv24/nextcloud_hwp_viewer' })
	blank()
	para('“한글”, “한컴”, “HWP”, “HWPX”는 주식회사 한글과컴퓨터의 등록 상표입니다. 이 프로젝트는 한글과컴퓨터와 관련이 없는 독립적인 오픈소스 프로젝트입니다.', { bold: false, fontSize: 900, textColor: '#777777' })

	links.forEach((options) => doc.insertHyperlinkEx(JSON.stringify(options)))

	const bytes = doc.exportHwp()
	const reopened = new HwpDocument(bytes)
	return { log, pages: reopened.pageCount(), bytes: toB64(bytes), size: bytes.length }
}
