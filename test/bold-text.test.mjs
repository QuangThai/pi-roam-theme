// Pi's parser took bold from marked-cjk-friendly 0.1.4 as plain text, signs and all: package.json keeps 0.1.3.

import assert from "node:assert/strict";
import { test } from "node:test";
import { githubTags, parse } from "@earendil-works/elanor-markdown/core";

const drawn = (nodes) =>
	nodes
		.map((node) => {
			const inside = node.value ?? drawn(node.children ?? []);
			return node.type === "strong" ? `<b>${inside}</b>` : node.type === "emphasis" ? `<i>${inside}</i>` : inside;
		})
		.join("");

test("bold and italic words are drawn, not their signs, in Vietnamese, English and Chinese", () => {
	for (const [text, wanted] of [
		["**Đúng. Giữ nguyên Slack Plugin hiện tại.**", "<b>Đúng. Giữ nguyên Slack Plugin hiện tại.</b>"],
		["- **Slack Plugin:** Nhận mention", "<b>Slack Plugin:</b> Nhận mention"],
		["Cài ở cấp **workspace cá nhân**, để dùng", "Cài ở cấp <b>workspace cá nhân</b>, để dùng"],
		["**one** and *two*", "<b>one</b> and <i>two</i>"],
		["**重要。**然后", "<b>重要。</b>然后"],
	])
		assert.equal(drawn(parse(text, { breaks: true, allowedTags: githubTags })), wanted);
});
