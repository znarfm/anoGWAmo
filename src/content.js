import extApi from "webextension-polyfill";
import { checkDisqualifiers, prepareChartData } from "./core/compute.js";
import { CURR_KEY, MODE_KEY, MODES, PROJ_KEY } from "./core/constants.js";
import { exportToPDF, renderChartToImage } from "./core/export.js";
import {
	renderManualMode,
	renderPlannerMode,
	renderSiteGpaMode,
} from "./core/renderers.js";
import {
	scrapeAll,
	scrapeStudentInfo,
	triggerCurriculumSync,
} from "./core/scraper.js";
import { syncPanelTheme } from "./core/theme.js";
import { iconHTML, normalizeMode } from "./core/utils.js";
import GWAChart from "./gwa-chart.js";

async function createPanel(semesters, studentInfo) {
	const disqData = checkDisqualifiers(semesters);

	let currentMode = MODES.SITE;
	let curriculum = [];
	let userProjections = {};

	try {
		const data = await extApi.storage.local.get([MODE_KEY, CURR_KEY, PROJ_KEY]);
		if (data[MODE_KEY]) currentMode = normalizeMode(data[MODE_KEY]);
		if (data[CURR_KEY]) curriculum = data[CURR_KEY];
		if (data[PROJ_KEY]) userProjections = data[PROJ_KEY];
	} catch (e) {
		console.error(e);
	}

	try {
		await extApi.storage.local.set({
			anoGWAmo_data: {
				studentInfo,
				semesters,
				disqData,
				timestamp: Date.now(),
			},
		});
	} catch (e) {
		console.error(e);
	}

	const panel = document.createElement("div");
	panel.id = "pup-gwa-panel";

	let chartInstance = null;
	let collapseState = "expanded"; // "expanded" | "collapsing" | "collapsed" | "expanding"

	function renderChartData() {
		const container = panel.querySelector("#pup-gwa-chart-wrapper");
		if (!container) return;

		if (chartInstance) {
			chartInstance.destroy();
			chartInstance = null;
		}

		if (currentMode === MODES.PLANNER) {
			container.hidden = true;
			return;
		}

		const chartData = prepareChartData(currentMode, semesters);

		if (chartData.length < 2) {
			container.hidden = true;
			return;
		}

		container.hidden = false;

		chartData.reverse();

		const dark = panel.classList.contains("pup-dark");
		chartInstance = new GWAChart(container, {
			lineColor: dark ? "#d3a85f" : "#7a1418",
			fillStart: dark ? "rgba(211, 168, 95, 0.24)" : "rgba(122, 20, 24, 0.16)",
			fillEnd: dark ? "rgba(211, 168, 95, 0.0)" : "rgba(122, 20, 24, 0.0)",
			gridColor: dark ? "rgba(240, 232, 220, 0.16)" : "rgba(58, 20, 16, 0.14)",
			textColor: dark ? "#b3a496" : "#6b5f55",
			font: "500 11px Barlow, system-ui, sans-serif",
		});

		chartInstance.renderChart(chartData);
	}

	// Panel DOM is rebuilt on each render; place the tab pill without a slide
	// so tab text and indicator switch in the same frame.
	function placeModePill() {
		const active = panel.querySelector(".mode-btn.active");
		const pill = panel.querySelector(".pup-mode-indicator");
		if (!active || !pill) return;
		// First render happens before the panel is attached; measure once it is.
		if (!panel.isConnected) {
			setTimeout(placeModePill, 0);
			return;
		}
		pill.style.width = `${active.offsetWidth}px`;
		pill.style.transform = `translateX(${active.offsetLeft - 4}px)`;
	}

	function render() {
		currentMode = normalizeMode(currentMode);
		const oldBody = panel.querySelector(".pup-gwa-body");
		const scrollTop = oldBody ? oldBody.scrollTop : 0;
		const chartVisible =
			currentMode !== MODES.PLANNER &&
			prepareChartData(currentMode, semesters).length >= 2;

		const rawHTML = `
      <div class="pup-gwa-header">
        <a href="https://github.com/znarfm/anoGWAmo" target="_blank"><span class="pup-gwa-title"><img class="pup-gwa-logo" src="${extApi.runtime.getURL("icons/icon48.png")}" alt="" width="20" height="20" />anoGWAmo?</span></a>
        <div class="pup-header-controls">
          <div class="pup-mode-switcher">
            <span class="pup-mode-indicator" aria-hidden="true"></span>
            <button type="button" class="mode-btn ${currentMode === MODES.PLANNER ? "active" : ""}" data-mode="${MODES.PLANNER}">Planner</button>
            <button type="button" class="mode-btn ${currentMode === MODES.MANUAL ? "active" : ""}" data-mode="${MODES.MANUAL}">Manual</button>
            <button type="button" class="mode-btn ${currentMode === MODES.SITE ? "active" : ""}" data-mode="${MODES.SITE}">Site GPA</button>
          </div>
          <button type="button" class="pup-export-btn" title="Export to PDF" aria-label="Export to PDF">${iconHTML("filedown")}</button>
          <a href="https://github.com/znarfm/anoGWAmo/issues/new?template=bug_report.yml" target="_blank" class="pup-header-icon-btn" title="Report a Bug / Issue" aria-label="Report a bug or issue">${iconHTML("bug")}</a>
          <button type="button" class="pup-gwa-toggle" title="Collapse/Expand" aria-label="Collapse or expand">${iconHTML("chevron-up")}</button>
        </div>
      </div>
      <div class="pup-gwa-body">
        <div id="pup-gwa-chart-wrapper"${chartVisible ? "" : " hidden"}></div>
        ${currentMode === MODES.PLANNER ? renderPlannerMode(curriculum, userProjections) : currentMode === MODES.SITE ? renderSiteGpaMode(semesters, disqData) : renderManualMode(semesters, disqData)}
      </div>`;

		const parser = new DOMParser();
		const doc = parser.parseFromString(rawHTML, "text/html");
		panel.replaceChildren(...doc.body.childNodes);
		placeModePill();

		panel.querySelectorAll(".mode-btn").forEach((btn) => {
			btn.addEventListener("click", () => {
				const nextMode = normalizeMode(btn.dataset.mode);
				if (nextMode === currentMode) return;
				currentMode = nextMode;
				extApi.storage.local
					.set({ [MODE_KEY]: currentMode })
					.catch((err) => console.error(err));
				render();
			});
		});

		const newBody = panel.querySelector(".pup-gwa-body");
		if (newBody && scrollTop) newBody.scrollTop = scrollTop;

		panel.querySelectorAll(".pup-sync-btn").forEach((btn) => {
			btn.addEventListener("click", async (e) => {
				e.preventDefault();
				const origHTML = btn.innerHTML;
				btn.textContent = "⏳ Syncing...";
				btn.style.pointerEvents = "none";
				await triggerCurriculumSync(async (data) => {
					curriculum = data;
					render();
				});
				if (btn.isConnected) {
					btn.innerHTML = origHTML;
					btn.style.pointerEvents = "all";
				}
			});
		});

		panel.querySelectorAll(".pup-grade-select").forEach((sel) => {
			sel.addEventListener("change", (e) => {
				const cd = e.target.dataset.code;
				const val = e.target.value;
				if (val === "") delete userProjections[cd];
				else userProjections[cd] = val;
				extApi.storage.local
					.set({ [PROJ_KEY]: userProjections })
					.catch((err) => console.error(err));
				render();
			});
		});

		const exportBtn = panel.querySelector(".pup-export-btn");
		exportBtn.addEventListener("click", () => {
			exportBtn.textContent = "⏳";
			exportBtn.style.pointerEvents = "none";
			const chartImageUrl = renderChartToImage(
				GWAChart,
				currentMode,
				semesters,
			);
			exportToPDF({
				currentMode,
				studentInfo,
				semesters,
				curriculum,
				userProjections,
				chartImageUrl,
				onComplete: () => {
					exportBtn.innerHTML = iconHTML("filedown");
					exportBtn.style.pointerEvents = "all";
				},
			});
		});

		const toggleBtn = panel.querySelector(".pup-gwa-toggle");
		const body = panel.querySelector(".pup-gwa-body");
		if (collapseState === "collapsed" || collapseState === "collapsing") {
			collapseState = "collapsed";
			body.style.display = "none";
			toggleBtn.classList.add("collapsed");
		} else {
			collapseState = "expanded";
			body.style.display = "";
			toggleBtn.classList.remove("collapsed");
		}
		toggleBtn.addEventListener("click", () => {
			const expanding =
				collapseState === "collapsed" || collapseState === "collapsing";
			collapseState = expanding ? "expanding" : "collapsing";
			toggleBtn.classList.toggle("collapsed", !expanding);
			const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
			body.getAnimations().forEach((a) => a.cancel());
			if (expanding) body.style.display = "";
			const open = {
				height: getComputedStyle(body).height,
				paddingTop: "24px",
				paddingBottom: "24px",
				opacity: 1,
			};
			const shut = {
				height: "0px",
				paddingTop: "0px",
				paddingBottom: "0px",
				opacity: 0,
			};
			const anim = reduce
				? null
				: body.animate(expanding ? [shut, open] : [open, shut], {
						duration: 200,
						easing: "cubic-bezier(0.23, 1, 0.32, 1)",
					});
			if (anim) {
				body.style.overflow = "hidden";
				anim.onfinish = () => {
					body.style.overflow = "";
					collapseState = expanding ? "expanded" : "collapsed";
					if (!expanding) body.style.display = "none";
				};
			} else {
				collapseState = expanding ? "expanded" : "collapsed";
				if (!expanding) body.style.display = "none";
			}
		});

		syncPanelTheme(panel);

		if (panel.isConnected) renderChartData();
		else setTimeout(renderChartData, 0);
	}

	render();

	if (document.fonts?.ready) {
		document.fonts.ready.then(() => placeModePill());
	}

	let themeTimeout = null;
	const debouncedSyncTheme = () => {
		if (themeTimeout) clearTimeout(themeTimeout);
		themeTimeout = setTimeout(() => {
			const wasDark = panel.classList.contains("pup-dark");
			syncPanelTheme(panel);
			const isDark = panel.classList.contains("pup-dark");
			if (wasDark !== isDark && currentMode !== MODES.PLANNER)
				renderChartData();
		}, 100);
	};

	const observer = new MutationObserver(debouncedSyncTheme);
	observer.observe(document.documentElement, {
		attributes: true,
		attributeFilter: [
			"class",
			"data-theme",
			"style",
			"data-darkreader-scheme",
			"data-darkreader-mode",
		],
	});
	if (document.body) {
		observer.observe(document.body, {
			attributes: true,
			attributeFilter: ["class", "data-theme", "style"],
		});
	}

	return panel;
}

function renderScraperFallback() {
	if (document.getElementById("pup-gwa-fallback")) return;
	const sec =
		document.querySelector("section.content") ||
		document.querySelector(".content-wrapper");
	if (!sec) return;

	const fallback = document.createElement("div");
	fallback.id = "pup-gwa-fallback";
	fallback.className = "pup-gwa-fallback-card";
	fallback.innerHTML = `
		<div class="pup-fallback-header">
			<span class="pup-gwa-title"><img class="pup-gwa-logo" src="${extApi.runtime.getURL("icons/icon48.png")}" alt="" width="20" height="20" />anoGWAmo?</span>
			<span class="pup-fallback-badge">Notice</span>
		</div>
		<div class="pup-fallback-body">
			<h4>${iconHTML("circle-exclamation")} Unable to Detect Grades Table</h4>
			<p>anoGWAmo could not read your grades from this page. This typically happens if:</p>
			<ul>
				<li>The page is still loading your academic history.</li>
				<li>You are on a different student portal page instead of the Grades view.</li>
				<li>PUP SIS updated its page layout or table structure.</li>
			</ul>
			<div class="pup-fallback-actions">
				<button type="button" class="pup-sync-btn secondary" id="pup-fallback-retry">${iconHTML("refresh")} Retry Detection</button>
				<a href="https://github.com/znarfm/anoGWAmo/issues/new?template=bug_report.yml" target="_blank" class="pup-report-btn">${iconHTML("bug")} Report Bug</a>
			</div>
		</div>
	`;

	const retryBtn = fallback.querySelector("#pup-fallback-retry");
	if (retryBtn) {
		retryBtn.addEventListener("click", () => {
			fallback.remove();
			init();
		});
	}

	sec.insertBefore(fallback, sec.firstChild);
}

async function init() {
	if (document.getElementById("pup-gwa-panel")) return;
	const semesters = scrapeAll();
	if (semesters.length === 0) {
		if (
			window.location.href.toLowerCase().includes("grades") ||
			document.querySelector("section.content") ||
			document.querySelector(".content-wrapper")
		) {
			renderScraperFallback();
		}
		return;
	}

	const existingFallback = document.getElementById("pup-gwa-fallback");
	if (existingFallback) existingFallback.remove();

	const studentInfo = scrapeStudentInfo();
	const panel = await createPanel(semesters, studentInfo);
	const sec = document.querySelector("section.content");
	if (sec) sec.insertBefore(panel, sec.firstChild);
	else document.body.appendChild(panel);
}

if (document.readyState === "loading")
	document.addEventListener("DOMContentLoaded", init);
else init();
