// Every time in English on the clock of 24 hours, as the conversation has it: "22:48" there and "9:15 PM" in settings
// were two clocks on one page. Pi's own sentences, with the time in them written the other way; its other languages
// keep theirs, as an override stands for a whole catalog (web.tsx).

import { formatNumber, formatTime } from "@earendil-works/pi-roam/v1";

// One object each: Pi keeps a formatter per object.
const CLOCK: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
const MOMENT: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short", hourCycle: "h23" };
const SECOND: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "medium", hourCycle: "h23" };
const SHORT: Intl.DateTimeFormatOptions = { dateStyle: "short", timeStyle: "short", hourCycle: "h23" };
const DAY: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", ...CLOCK };

const clock = (at: number) => formatTime(at, CLOCK);
const moment = (at: number | string) => formatTime(at, MOMENT);
const day = (at: number) => formatTime(at, DAY);
const until = (end: number | null) => (end === null ? "until taken back" : `until ${clock(end)}`);

/** "9:15 PM" as "21:15", where Pi writes the time before it is put in a sentence. */
export const in24 = (time: string): string =>
	time.replace(/^(\d{1,2}):(\d\d)\s?([AP])M$/i, (_, hour: string, minute: string, half: string) => {
		const hours = (Number(hour) % 12) + (half.toUpperCase() === "P" ? 12 : 0);
		return `${String(hours).padStart(2, "0")}:${minute}`;
	});

/** For the catalogs web.tsx writes other words of too. */
export const codingTimes = {
	inboxTime: (at: number) => moment(at),
	inboxClosedAt: (at: number) => `Closed ${moment(at)}`,
	elevatedByUntil: (by: string, end: number) => `Given by ${by} until ${formatTime(end, SHORT)}`,
	elevatedUntil: (end: number) => `Until ${formatTime(end, SHORT)}`,
};

export const thingsTimes = {
	requestRoleApproved: (role: string, place: string, name: string, at: number) => {
		const grant = place ? `${role} at ${place}` : role;
		return `${name ? `${name} approved ${grant}` : `Approved ${grant}`} · ${clock(at)}`;
	},
	requestElevationApproved: (place: string, name: string, end: number | null) => {
		const grant = place ? `Admin at ${place}` : "Admin";
		return `${name ? `${name} approved ${grant}` : `Approved ${grant}`} ${until(end)}`;
	},
	pickerSessionStarted: (at: number) => `Started ${moment(at)}`,
	elevatedHere: (by: string, end: number | null) => `elevated here by ${by} ${until(end)}`,
	linkExpiresOn: (at: number) => `expires ${moment(at)}`,
	linkExpiresAt: (at: number) => moment(at),
	signInsLastUsed: (at: number) => `Last used ${moment(at)}`,
};

const english = (namespace: string, messages: Readonly<Record<string, (...params: never[]) => string>>) => ({
	namespace,
	locale: "en",
	override: true as const,
	messages,
});

/** The rest, whole catalogs of times. */
export const times = [
	english("pi.chrome", {
		lastApplyValue: (seq: number, at: number) => `#${seq} · ${day(at)}`,
		pageErrorFrom: (name: string, owner: boolean, at: number) =>
			`From ${name === "" ? "someone" : name}${owner ? " (owner)" : ""} · last ${day(at)}`,
		checkedAt: (at: number) => `Checked ${day(at)}`,
		lastUsed: (at: number) => `Last used ${day(at)}`,
		signOutOfWhat: (at: number) => `Last used ${day(at)}. It has to sign in again.`,
	}),
	english("pi.sign-in", {
		deviceLinkOpen: (end: number) =>
			`Open this link on the other device before ${clock(end)}. It works once; a new link replaces it.`,
		deviceLinkOpenHere: (end: number) =>
			`Open this link in another browser on this device before ${clock(end)}. It works once; a new link replaces it.`,
	}),
	english("pi.providers", { refreshedAt: (at: number) => moment(at) }),
	english("pi.terminals", { keptSince: (time: string) => `since ${in24(time)}` }),
	english("pi.debug", { moment: (at: number) => formatTime(at, SECOND) }),
	english("pi.radius", {
		lastSeen: (at: string) => `Last seen ${moment(at)}`,
		expires: (at: string) => `The code works once, until ${moment(at)}.`,
	}),
	english("pi.backup", {
		since: (at: number) => `Since ${moment(at)}`,
		restoreDetails: (at: number | null, days: number, sessions: number) => {
			const count = sessions === 1 ? "1 session" : `${formatNumber(sessions)} sessions`;
			if (at === null) return `Last backup not known · ${count}`;
			if (days <= 0) return `Last backed up today ${clock(at)} · ${count}`;
			return `Last backed up ${days === 1 ? `yesterday ${clock(at)}` : moment(at)} · ${count}`;
		},
	}),
];
