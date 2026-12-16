import filedownSvg from "../../icons/ui/filedown.svg" with { type: "text" };
import bugSvg from "../../icons/ui/bug.svg" with { type: "text" };
import chevronUpSvg from "../../icons/ui/chevron-up.svg" with { type: "text" };
import checkSvg from "../../icons/ui/check.svg" with { type: "text" };
import chartPieSvg from "../../icons/ui/chart-pie.svg" with { type: "text" };
import circleExclamationSvg from "../../icons/ui/circle-exclamation.svg" with { type: "text" };
import clipboardClockSvg from "../../icons/ui/clipboard-clock.svg" with { type: "text" };
import refreshSvg from "../../icons/ui/refresh.svg" with { type: "text" };
import { HONORS, NON_ACADEMIC_PREFIXES } from "./constants.js";

export function isNonAcademic(code) {
	const c = code.trim().toUpperCase();
	return NON_ACADEMIC_PREFIXES.some((p) => c.startsWith(p));
}

export function parseGrade(raw) {
	const t = (raw ?? "").trim();
	if (!t) return null;
	const n = parseFloat(t);
	return Number.isNaN(n) ? null : n;
}

export function honorFor(gwa) {
	if (gwa === null) return null;
	for (const h of HONORS) if (gwa >= h.min && gwa <= h.max) return h.label;
	return null;
}

export function honorColor(label) {
	if (!label) return "var(--pup-honor-none)";
	const h = HONORS.find((h) => h.label === label);
	return h ? h.color : "var(--pup-honor-none)";
}

export function defaultUnitsFor(code, units) {
	if (!isNonAcademic(code) && (units === null || units === 0)) return 3.0;
	return units;
}

// Inlined so icons render on SIS pages without web-accessible URLs or CSP concerns.
const ICONS = {
	filedown: filedownSvg,
	bug: bugSvg,
	"chevron-up": chevronUpSvg,
	check: checkSvg,
	"chart-pie": chartPieSvg,
	"circle-exclamation": circleExclamationSvg,
	"clipboard-clock": clipboardClockSvg,
	refresh: refreshSvg,
};

export function iconHTML(name) {
	return `<span class="pup-icon" aria-hidden="true">${ICONS[name]}</span>`;
}

export function escapeHTML(str) {
	if (str === null || str === undefined) return "";
	return String(str)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
}
