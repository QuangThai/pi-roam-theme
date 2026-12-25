// How wide a scrollbar stands beside what it scrolls. styles/touches.css draws it 0.625rem wide where it can; Firefox
// draws its own, over the content or a few pixels wide as the system has it, which only a measure tells.

import { useLayoutEffect } from "react";

const WIDTH = "--quangthai-bar";

export function BarWidth() {
	useLayoutEffect(() => {
		if (CSS.supports("selector(::-webkit-scrollbar)")) return;
		const { style } = document.documentElement;
		const measure = () => {
			const box = document.createElement("div");
			box.style.cssText = "position:fixed;visibility:hidden;inline-size:4rem;block-size:4rem;overflow-y:scroll";
			document.body.append(box);
			style.setProperty(WIDTH, `${box.offsetWidth - box.clientWidth}px`);
			box.remove();
		};
		measure();
		window.addEventListener("resize", measure);
		return () => {
			window.removeEventListener("resize", measure);
			style.removeProperty(WIDTH);
		};
	}, []);
	return null;
}
