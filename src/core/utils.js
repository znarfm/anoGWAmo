import filedownSvg from "../../icons/ui/filedown.svg" with { type: "text" };
import bugSvg from "../../icons/ui/bug.svg" with { type: "text" };
import chevronUpSvg from "../../icons/ui/chevron-up.svg" with { type: "text" };
import checkSvg from "../../icons/ui/check.svg" with { type: "text" };
import chartPieSvg from "../../icons/ui/chart-pie.svg" with { type: "text" };
import circleExclamationSvg from "../../icons/ui/circle-exclamation.svg" with { type: "text" };
import clipboardClockSvg from "../../icons/ui/clipboard-clock.svg" with { type: "text" };
import circleMinusSvg from "../../icons/ui/circle-minus.svg" with { type: "text" };
import circleSlashSvg from "../../icons/ui/circle-slash.svg" with { type: "text" };
import listChecksSvg from "../../icons/ui/list-checks.svg" with { type: "text" };
import calendarDaysSvg from "../../icons/ui/calendar-days.svg" with { type: "text" };
import skipForwardSvg from "../../icons/ui/skip-forward.svg" with { type: "text" };
import refreshSvg from "../../icons/ui/refresh.svg" with { type: "text" };
import { HONORS, MODES, NON_ACADEMIC_PREFIXES } from "./constants.js";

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

export function normalizeMode(mode) {
	if (mode === MODES.MANUAL || mode === "A") return MODES.MANUAL;
	if (mode === MODES.SITE || mode === "B") return MODES.SITE;
	if (mode === MODES.PLANNER || mode === "C") return MODES.PLANNER;
	return MODES.SITE;
}

export function buildSemKey(schoolYear, semester) {
	const year = schoolYear?.trim() || "Unknown Year";
	const sem = semester?.trim() || "Unknown Sem";
	return `${year} - ${sem}`;
}

export function honorFor(gwa) {
	if (gwa === null || gwa < 1.0) return null;
	if (gwa <= 1.15) return "Summa Cum Laude";
	if (gwa <= 1.35) return "Magna Cum Laude";
	if (gwa <= 1.6) return "Cum Laude";
	return null;
}

export function getHonorStatus(gwa, disqualifiers = [], isOngoing = false) {
	if (disqualifiers?.length > 0) return { state: "disqualified", honor: null };
	if (gwa === null) return { state: "no_grades", honor: null };
	const honor = honorFor(gwa);
	if (!honor) return { state: "no_honor", honor: null };
	return { state: isOngoing ? "honor_projected" : "honor_final", honor };
}

export function getTargetStatus(req, isDisqualified, remainingUnits = 0) {
	if (isDisqualified) {
		return {
			state: "disqualified",
			msg: "Disqualified",
			cls: "target-impossible",
			hint: "Disqualified from Latin Honors (PUP criteria)",
		};
	}
	if (req < 1.0) {
		return {
			state: "impossible",
			msg: "Impossible",
			cls: "target-impossible",
			hint: "Target GWA exceeds 1.0000 limit",
		};
	}
	if (req > 3.0) {
		return {
			state: "guaranteed",
			msg: "Guaranteed",
			cls: "target-guaranteed",
			hint: "Already secured with passing grades",
		};
	}
	return {
		state: "achievable",
		msg: `≤ ${req.toFixed(4)}`,
		cls: "target-possible",
		hint: `Requires ~${req.toFixed(2)} across remaining ${remainingUnits} units`,
	};
}

export function honorColor(label) {
	if (!label) return "var(--pup-honor-none)";
	const h = HONORS.find((h) => h.label === label);
	return h ? h.color : "var(--pup-honor-none)";
}

// Default missing or zero-unit academic SIS rows to 3.0 units so they remain weighted.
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
	"circle-minus": circleMinusSvg,
	"circle-slash": circleSlashSvg,
	"list-checks": listChecksSvg,
	"calendar-days": calendarDaysSvg,
	"skip-forward": skipForwardSvg,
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
