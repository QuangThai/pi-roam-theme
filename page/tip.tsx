// What an icon alone is for, said on pointing at it or reaching it by the keyboard, as Pi says it of its own icons. The
// button has its name in `aria-label`: this is for the eye.

import { Tooltip } from "@earendil-works/elanor-react";
import type { ReactElement } from "react";

export function Tip({
	says,
	side = "bottom",
	children,
}: {
	readonly says: string;
	readonly side?: "top" | "bottom";
	readonly children: ReactElement;
}) {
	return (
		<Tooltip.Root>
			<Tooltip.Trigger render={children} />
			<Tooltip.Portal>
				<Tooltip.Positioner side={side}>
					<Tooltip.Popup>{says}</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}
