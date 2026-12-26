// Even unused ::highlight rules add work to style resolution in a long transcript.
// Share the rules between concurrent users and remove only our sheet on teardown.
export function highlightSheet(css: string) {
	let sheet: CSSStyleSheet | undefined;
	let users = 0;
	return () => {
		if (!sheet) {
			sheet = new CSSStyleSheet();
			sheet.replaceSync(css);
			document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
		}
		users++;
		return () => {
			if (--users) return;
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((other) => other !== sheet);
			sheet = undefined;
		};
	};
}
