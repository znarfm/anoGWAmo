import extApi from "webextension-polyfill";
import {
	computeManualGwa,
	computePlanner,
	computeSiteGpa,
} from "../src/core/compute.js";
import { CURR_KEY, MODE_KEY, MODES, PROJ_KEY } from "../src/core/constants.js";
import { exportToPDF, renderChartToImage } from "../src/core/export.js";
import {
	getHonorStatus,
	getTargetStatus,
	honorColor,
	honorFor,
	normalizeMode,
} from "../src/core/utils.js";
import GWAChart from "../src/gwa-chart.js";

let renderSeq = 0;
let hasRendered = false;

// DOM is rebuilt each render; place the tab pill without a slide so tab text
// and indicator switch in the same frame.
function placeModeIndicator() {
	const active = document.querySelector(".mode-btn.active");
	const pill = document.querySelector(".mode-indicator");
	if (!active || !pill) return;
	pill.style.width = `${active.offsetWidth}px`;
	pill.style.transform = `translateX(${active.offsetLeft - 3}px)`;
}

async function render() {
	const currentSeq = ++renderSeq;

	try {
		const res = await extApi.storage.local.get([
			"anoGWAmo_data",
			CURR_KEY,
			PROJ_KEY,
			MODE_KEY,
		]);
		if (currentSeq !== renderSeq) return;

		const app = document.getElementById("app");
		if (!app) return;
		// Entrance animation only on popup open; mode/target changes re-render instantly.
		app.classList.toggle("intro", !hasRendered);
		hasRendered = true;

		const data = res.anoGWAmo_data;
		const curriculum = res[CURR_KEY] || [];
		const projections = res[PROJ_KEY] || {};
		const mode = normalizeMode(res[MODE_KEY]);

		if (
			(!data?.semesters || data.semesters.length === 0) &&
			curriculum.length === 0
		) {
			const tpl = document.getElementById("tpl-empty").content.cloneNode(true);
			tpl.querySelector("#btn-login").addEventListener("click", () => {
				extApi.tabs.create({ url: "https://sisstudents.pup.edu.ph" });
			});
			if (currentSeq !== renderSeq) return;
			app.replaceChildren(tpl);
			return;
		}

		const tpl = document
			.getElementById("tpl-dashboard")
			.content.cloneNode(true);

		let gwa, totalUnits, totalAcademicUnits, reqAverages, plannerData;
		if (mode === MODES.PLANNER) {
			plannerData = computePlanner(curriculum, projections);
			gwa = plannerData.projectedGwa;
			totalUnits = plannerData.totalUnits;
			totalAcademicUnits = plannerData.totalAcademicUnits;
			reqAverages = plannerData.requiredAverages;
		} else {
			const res =
				mode === MODES.MANUAL
					? computeManualGwa(data.semesters)
					: computeSiteGpa(data.semesters);
			gwa = res.gwa;
			totalUnits = res.totalUnits;
		}

		const honor = honorFor(gwa);
		const isOngoing =
			mode !== MODES.PLANNER &&
			data &&
			data.disqData &&
			data.disqData.pending &&
			data.disqData.pending.length > 0;

		const modeBtns = tpl.querySelectorAll(".mode-btn");
		modeBtns.forEach((btn) => {
			btn.classList.toggle("active", btn.dataset.mode === mode);
			btn.addEventListener("click", () => {
				if (btn.dataset.mode === mode) return;
				extApi.storage.local
					.set({ [MODE_KEY]: btn.dataset.mode })
					.catch((err) => console.error(err));
			});
		});

		if (mode === MODES.PLANNER) {
			const plTpl = document
				.getElementById("tpl-planner")
				.content.cloneNode(true);
			plTpl.querySelector("#pl-gwa").textContent =
				gwa !== null ? gwa.toFixed(4) : "—";
			plTpl.querySelector("#pl-gwa").style.color = honorColor(honor);
			const plUnitsEl = plTpl.querySelector("#pl-units");
			plUnitsEl.textContent = `${totalUnits} / ${totalAcademicUnits} acad units`;
			if (plannerData?.unprojectedUnits > 0) {
				const noteText = `${plannerData.unprojectedUnits} units missing projections (counted as 0).`;
				plUnitsEl.title = noteText;
				const unprojNote = document.createElement("p");
				unprojNote.className = "muted-note";
				unprojNote.textContent = noteText;
				plUnitsEl.after(unprojNote);
			}

			const globalSel = plTpl.querySelector("#pl-global-select");
			const baseline = projections.GLOBAL || "";
			if (globalSel) {
				globalSel.value = baseline;
				globalSel.addEventListener("change", (e) => {
					const val = e.target.value;
					if (val === "") delete projections.GLOBAL;
					else projections.GLOBAL = val;
					extApi.storage.local
						.set({ [PROJ_KEY]: projections })
						.catch((err) => console.error(err));
				});
			}

			const targetsGrid = plTpl.querySelector("#pl-targets");
			const isDisqualified =
				plannerData?.disqualifiers && plannerData.disqualifiers.length > 0;
			reqAverages.forEach((h) => {
				const card = document.createElement("div");
				card.className = "pl-target-card";
				card.style.setProperty("--target-color", h.color);

				const { msg, cls, hint } = getTargetStatus(
					h.req,
					isDisqualified,
					plannerData?.remainingUnits ?? 0,
				);
				card.classList.add(cls);
				card.title = hint;

				const labelDiv = document.createElement("div");
				labelDiv.className = "pl-t-lab";
				const swatch = document.createElement("span");
				swatch.className = "pl-t-swatch";
				swatch.setAttribute("aria-hidden", "true");
				labelDiv.appendChild(swatch);
				labelDiv.appendChild(document.createTextNode(h.label));

				const valDiv = document.createElement("div");
				valDiv.className = "pl-t-val";
				valDiv.textContent = msg;

				card.appendChild(labelDiv);
				card.appendChild(valDiv);
				targetsGrid.appendChild(card);
			});

			const plList = plTpl.querySelector("#pl-list");
			if (plList && plannerData) {
				const { pending, pendingBySem } = plannerData;
				if (pending && pending.length > 0) {
					Object.entries(pendingBySem).forEach(([semKey, semData]) => {
						const semCard = document.createElement("div");
						semCard.className = "pl-sem-card";

						const semHeader = document.createElement("div");
						semHeader.className = "pl-sem-header";

						const titleSpan = document.createElement("span");
						titleSpan.className = "pl-sem-title";
						titleSpan.textContent = semKey;
						titleSpan.title = semKey;

						const targetDiv = document.createElement("div");
						targetDiv.className = "pl-sem-target";
						targetDiv.textContent = "Target: ";

						const semSelect = document.createElement("select");
						semSelect.className = "pl-select";
						semSelect.dataset.code = semKey;

						const defaultOpt = document.createElement("option");
						defaultOpt.value = "";
						defaultOpt.textContent = baseline
							? `(Global ${parseFloat(baseline).toFixed(2)})`
							: "--";
						semSelect.appendChild(defaultOpt);

						const grades = [1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5, 2.75, 3.0];
						const currentProj = projections[semKey] ?? "";
						grades.forEach((g) => {
							const opt = document.createElement("option");
							const gStr = g.toFixed(2);
							opt.value = gStr;
							opt.textContent = gStr;
							if (parseFloat(currentProj) === g) {
								opt.selected = true;
							}
							semSelect.appendChild(opt);
						});

						semSelect.addEventListener("change", (e) => {
							const val = e.target.value;
							if (val === "") delete projections[semKey];
							else projections[semKey] = val;
							extApi.storage.local
								.set({ [PROJ_KEY]: projections })
								.catch((err) => console.error(err));
						});

						targetDiv.appendChild(semSelect);
						semHeader.appendChild(titleSpan);
						semHeader.appendChild(targetDiv);
						semCard.appendChild(semHeader);

						const subjList = document.createElement("ul");
						subjList.className = "pl-subj-list";
						semData.subjects.forEach((s) => {
							const li = document.createElement("li");
							li.className = "pl-subj-item";

							const codeSpan = document.createElement("span");
							codeSpan.className = "pl-subj-code";
							codeSpan.textContent = s.code;

							const descSpan = document.createElement("span");
							descSpan.className = "pl-subj-desc";
							descSpan.textContent = s.description;
							descSpan.title = s.description;

							const unitsSpan = document.createElement("span");
							unitsSpan.className = "pl-subj-units";
							unitsSpan.textContent = `${s.units}u`;

							li.appendChild(codeSpan);
							li.appendChild(descSpan);
							li.appendChild(unitsSpan);
							subjList.appendChild(li);
						});
						semCard.appendChild(subjList);
						plList.appendChild(semCard);
					});
				} else {
					const emptyNote = document.createElement("p");
					emptyNote.className = "muted-note";
					emptyNote.textContent =
						"All academic units completed! No pending subjects.";
					plList.appendChild(emptyNote);
				}
			}

			tpl.querySelector(".main-card").replaceWith(plTpl);
			tpl.querySelector("#ds-status-card").style.display = "none";
		} else {
			tpl.querySelector("#ds-gwa").textContent =
				gwa !== null ? gwa.toFixed(4) : "N/A";
			let colorKey = honorColor(honor);

			const { state, honor: statusHonor } = getHonorStatus(
				gwa,
				data?.disqData?.disqualifiers || [],
				isOngoing,
			);
			let icon, msg, statusCls;
			if (state === "disqualified") {
				icon = "circle-exclamation";
				msg = "Disqualified";
				colorKey = "var(--pup-status-disq-text)";
				statusCls = "status-disqualified";
			} else if (state === "no_grades") {
				icon = "circle-minus";
				msg = "No Grades";
				statusCls = "status-none";
			} else if (state === "no_honor") {
				icon = "circle-minus";
				msg = gwa > 1.6 ? "No Latin Honors" : "Below Threshold";
				statusCls = "status-none";
			} else {
				icon = "check";
				msg =
					state === "honor_projected"
						? `Projected: ${statusHonor}`
						: statusHonor;
				statusCls = "status-honor";
			}

			tpl.querySelector("#ds-gwa").style.color = colorKey;
			tpl.querySelector("#ds-units").textContent =
				`${totalUnits} academic units computed`;
			const statusCard = tpl.querySelector("#ds-status-card");
			statusCard.classList.add(statusCls);
			const statusIcon = tpl.querySelector("#ds-status-icon");
			statusIcon.className = `status-icon icon icon-${icon}`;
			tpl.querySelector("#ds-status-text").textContent = msg;
		}

		const timestamp = data?.timestamp ?? null;
		const tsEl = tpl.querySelector("#ds-timestamp");
		if (timestamp) {
			const date = new Date(timestamp);
			tsEl.textContent = `Last synced: ${date.toLocaleString()}`;
		} else if (curriculum.length > 0) {
			tsEl.textContent = "Curriculum synced";
		} else {
			tsEl.textContent = "";
		}

		tpl.querySelector("#btn-update").addEventListener("click", () => {
			extApi.tabs.create({
				url: "https://sisstudents.pup.edu.ph",
			});
		});

		const exportBtn = tpl.querySelector("#btn-export");
		if (exportBtn) {
			exportBtn.addEventListener("click", () => {
				exportBtn.classList.add("btn-busy");
				exportBtn.style.pointerEvents = "none";
				const chartImageUrl = data?.semesters
					? renderChartToImage(GWAChart, mode, data.semesters)
					: "";
				exportToPDF({
					currentMode: mode,
					studentInfo: data?.studentInfo,
					semesters: data?.semesters,
					curriculum,
					userProjections: projections,
					chartImageUrl,
					onComplete: () => {
						exportBtn.classList.remove("btn-busy");
						exportBtn.style.pointerEvents = "all";
					},
				});
			});
		}

		if (currentSeq !== renderSeq) return;
		app.replaceChildren(tpl);
		placeModeIndicator();
		if (document.fonts?.ready) {
			document.fonts.ready.then(() => placeModeIndicator());
		}
	} catch (error) {
		console.error(error);
		if (currentSeq === renderSeq) {
			const app = document.getElementById("app");
			if (app) {
				app.innerHTML = `<div class="empty-state"><p>Error loading data.</p></div>`;
			}
		}
	}
}

extApi.storage.onChanged.addListener((changes, areaName) => {
	if (areaName === "local") {
		const relevantKeys = ["anoGWAmo_data", CURR_KEY, PROJ_KEY, MODE_KEY];
		if (relevantKeys.some((k) => k in changes)) {
			render();
		}
	}
});

document.addEventListener("DOMContentLoaded", render);
