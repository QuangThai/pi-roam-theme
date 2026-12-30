// Lab fixtures can start folded in a fresh browser context. Expand only as needed.
export async function labRow(page, title) {
	const rows = page.locator("[data-coding-places] [data-coding-row]");
	await rows.first().waitFor({ state: "attached" });
	const row = rows.filter({ hasText: title }).first();
	for (const project of ["Design notes", "School app"]) {
		if (await row.isVisible()) break;
		const expand = page.getByRole("button", { name: `Show what is in ${project}` }).first();
		if (await expand.isVisible()) await expand.click();
	}
	await row.waitFor();
	return row;
}
