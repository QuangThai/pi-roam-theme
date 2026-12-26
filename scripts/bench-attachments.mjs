// Pass the baseline conversation/attached-files.ts. Each batch lands in reverse order.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { AttachedFiles } from "../conversation/attached-files.ts";

const { AttachedFiles: Base } = await import(pathToFileURL(process.argv[2]).href);
function scenario(size) {
	const files = Array.from({ length: size }, (_, id) => ({ name: "image.png", id }));
	const pending = files.map(({ name, id }) => ({ name, id: `p${id}` }));
	const snapshots = [pending];
	for (let i = size - 1; i >= 0; i--) {
		const chips = snapshots.at(-1).slice();
		chips[i] = { name: "image.png", id: `f${i}` };
		snapshots.push(chips);
	}
	return (Type, verify = false) => {
		const batch = new Type();
		batch.give(files, 0);
		for (const chips of snapshots) {
			const result = batch.of(chips, 1);
			if (verify) assert.deepEqual([...result.values()], files);
		}
	};
}
console.log("images,iterations,pair,build,ms");
for (const [size, iterations] of [
	[4, 1000],
	[50, 30],
	[200, 3],
]) {
	const run = scenario(size);
	run(Base, true);
	run(AttachedFiles, true);
	for (let pair = -3; pair < 12; pair++)
		for (const Type of pair % 2 ? [AttachedFiles, Base] : [Base, AttachedFiles]) {
			const start = performance.now();
			for (let i = 0; i < iterations; i++) run(Type);
			const elapsed = (performance.now() - start) / iterations;
			if (pair >= 0)
				console.log([size, iterations, pair, Type === Base ? "base" : "next", elapsed.toFixed(5)].join(","));
		}
}
