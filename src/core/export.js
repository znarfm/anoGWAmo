import extApi from "webextension-polyfill";
import {
	checkDisqualifiers,
	computeModeA,
	computeModeB,
	computeModeC,
	prepareChartData,
} from "./compute.js";
import { escapeHTML, honorFor, isNonAcademic } from "./utils.js";

export function renderChartToImage(GWAChartClass, currentMode, semesters) {
	if (currentMode === "C" || !semesters || semesters.length === 0) return "";

	const container = document.createElement("div");
	container.style.cssText =
		"width:700px;height:275px;position:absolute;left:-9999px";
	document.body.appendChild(container);

	const chart = new GWAChartClass(container, {
		lineColor: "#3d0b0d",
		fillStart: "rgba(61, 11, 13, 0.10)",
		fillEnd: "rgba(61, 11, 13, 0.0)",
		gridColor: "#d8d3ca",
		textColor: "#5f5750",
		font: "500 11px Barlow, system-ui, sans-serif",
	});
	const chartData = prepareChartData(currentMode, semesters);

	if (chartData.length === 0) {
		chart.destroy();
		document.body.removeChild(container);
		return "";
	}

	chart.renderChart(chartData);
	const url = chart.canvas.toDataURL("image/png");
	chart.destroy();
	document.body.removeChild(container);
	return url;
}

export function getReportStyles() {
	return `
		* {
			box-sizing: border-box;
		}
		.report-document {
			font-family: "Barlow", -apple-system, sans-serif;
			font-variant-numeric: tabular-nums;
			color: #1f1a17;
			font-size: 13px;
			line-height: 1.45;
		}
		.report-header {
			border-bottom: 3px double #3d0b0d;
			padding-bottom: 14px;
			margin-bottom: 18px;
		}
		.report-title-row {
			display: flex;
			justify-content: space-between;
			align-items: baseline;
			gap: 12px 20px;
			flex-wrap: wrap;
		}
		.report-title-row .title {
			margin: 0;
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 26px;
			font-weight: 600;
			line-height: 1.1;
			letter-spacing: 0.02em;
			text-transform: uppercase;
			color: #3d0b0d;
		}
		.report-brand {
			display: inline-flex;
			align-items: center;
			gap: 7px;
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 16px;
			font-weight: 600;
			letter-spacing: 0.02em;
			color: #3d0b0d;
		}
		.report-brand img {
			display: block;
			width: 18px;
			height: 18px;
			border-radius: 3px;
		}
		.report-meta {
			display: flex;
			justify-content: space-between;
			align-items: baseline;
			gap: 6px 24px;
			flex-wrap: wrap;
			margin-top: 8px;
			color: #5f5750;
		}
		.student-info {
			margin: 0;
			font-size: 13.5px;
			font-weight: 600;
			color: #1f1a17;
		}
		.mode-line {
			margin: 0;
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 11.5px;
			font-weight: 600;
			letter-spacing: 0.08em;
			text-transform: uppercase;
			color: #5f5750;
		}
		.summary {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 12px;
			margin-bottom: 16px;
		}
		.summary-card {
			display: flex;
			flex-direction: column;
			align-items: flex-start;
			justify-content: center;
			padding: 14px 16px;
			background: transparent;
			border: 1px solid #c9c2b8;
			border-radius: 4px;
			text-align: left;
		}
		.summary-label {
			margin: 0 0 4px;
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 11px;
			font-weight: 600;
			letter-spacing: 0.12em;
			text-transform: uppercase;
			color: #7f5a1d;
		}
		.summary-value {
			margin: 0 0 8px;
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 40px;
			font-weight: 600;
			line-height: 0.95;
			letter-spacing: -0.01em;
			color: #3d0b0d;
		}
		.summary-value.units {
			font-size: 32px;
		}
		.summary-sub {
			font-size: 11.5px;
			font-weight: 500;
			line-height: 1.4;
			color: #5f5750;
		}
		.status-badge {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			gap: 6px;
			padding: 5px 9px;
			background: transparent;
			border: 3px double currentColor;
			border-radius: 2px;
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 11.5px;
			font-weight: 600;
			line-height: 1.15;
			letter-spacing: 0.06em;
			text-transform: uppercase;
		}
		.status-honor {
			color: #1d5a36;
		}
		.status-disq {
			color: #9b1c22;
		}
		.status-none {
			color: #5f5750;
		}
		.disq-alert {
			padding: 10px 12px;
			margin-bottom: 16px;
			background: transparent;
			border: 1px solid #9b1c22;
			border-radius: 4px;
			font-size: 12px;
			color: #1f1a17;
		}
		.disq-alert strong {
			display: block;
			margin-bottom: 5px;
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 12.5px;
			font-weight: 600;
			letter-spacing: 0.06em;
			text-transform: uppercase;
			color: #9b1c22;
		}
		.disq-alert ul {
			margin: 0;
			padding-left: 18px;
		}
		.disq-alert li {
			margin-bottom: 3px;
		}
		.planner-targets {
			display: grid;
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 8px;
			margin-bottom: 16px;
		}
		.target-box {
			padding: 10px;
			background: transparent;
			border: 1px solid #c9c2b8;
			border-radius: 4px;
			text-align: left;
		}
		.target-label {
			display: flex;
			align-items: center;
			gap: 5px;
			margin-bottom: 4px;
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 10px;
			font-weight: 600;
			letter-spacing: 0.07em;
			text-transform: uppercase;
			color: #5f5750;
		}
		.target-swatch {
			display: inline-block;
			width: 7px;
			height: 7px;
			border-radius: 2px;
			background: var(--target-color, #3d0b0d);
			flex-shrink: 0;
		}
		.target-val {
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 18px;
			font-weight: 600;
			line-height: 1.1;
			color: #1f1a17;
		}
		.chart-block {
			margin: 0 0 18px;
			padding: 12px 12px 6px;
			background: #fff;
			border: 1px solid #d5cfc5;
			border-radius: 4px;
		}
		.chart-title {
			margin: 0 0 8px;
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 11px;
			font-weight: 600;
			letter-spacing: 0.1em;
			text-transform: uppercase;
			color: #5f5750;
		}
		.chart-block img {
			display: block;
			width: 100%;
			height: auto;
		}
		.report-table {
			width: 100%;
			margin-top: 8px;
			border-collapse: collapse;
			font-size: 12.5px;
		}
		.report-table th {
			padding: 6px 8px;
			text-align: left;
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 10.5px;
			font-weight: 600;
			letter-spacing: 0.07em;
			text-transform: uppercase;
			color: #5f5750;
			border-bottom: 1px solid #9f978c;
			white-space: nowrap;
		}
		.report-table td {
			padding: 6px 8px;
			vertical-align: top;
			color: #1f1a17;
			border-bottom: 1px solid #e1dcd3;
		}
		.report-table .col-code {
			width: 15%;
		}
		.report-table .col-desc {
			width: 55%;
		}
		.report-table .col-units {
			width: 15%;
		}
		.report-table .col-grade {
			width: 15%;
		}
		.report-table td.code-cell {
			font-weight: 600;
			white-space: nowrap;
		}
		.report-table td.grade-cell {
			font-weight: 700;
		}
		.semester-row td {
			padding-top: 16px;
			padding-bottom: 4px;
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 12.5px;
			font-weight: 600;
			letter-spacing: 0.05em;
			text-transform: uppercase;
			color: #3d0b0d;
			border-bottom: 1px solid #b9b1a5;
		}
		.semester-group + .semester-group .semester-row td {
			padding-top: 18px;
		}
		.non-academic-row td {
			color: #7a7168;
		}
		.proj-row td {
			color: #5f5750;
			font-style: italic;
		}
		.proj-tag {
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 10px;
			font-style: normal;
			font-weight: 600;
			letter-spacing: 0.05em;
			text-transform: uppercase;
			color: #7a7168;
		}
		.footer {
			margin-top: 28px;
			padding-top: 10px;
			border-top: 1px solid #d5cfc5;
			text-align: left;
			font-size: 10.5px;
			letter-spacing: 0.02em;
			color: #5f5750;
		}
		.footer a {
			color: #3d0b0d;
			text-decoration: none;
			font-weight: 600;
		}
		.footer-logo {
			font-family: "Barlow Condensed", "Barlow", sans-serif;
			font-size: 12px;
			font-weight: 600;
		}
		@page {
			size: A4;
			margin: 14mm;
		}
		@media print {
			body {
				margin: 0;
				padding: 0;
				background: #fff;
				-webkit-print-color-adjust: economy;
				print-color-adjust: economy;
			}
			.no-print {
				display: none !important;
			}
			.summary,
			.summary-card,
			.disq-alert,
			.planner-targets,
			.target-box,
			.chart-block,
			.semester-group,
			.semester-row,
			.report-table tr {
				break-inside: avoid;
				page-break-inside: avoid;
			}
			.semester-row {
				break-after: avoid;
				page-break-after: avoid;
			}
			.report-table thead {
				display: table-header-group;
			}
			.report-table th {
				border-bottom-color: #3f3a35;
			}
		}
	`;
}

export function generateReportHTML({
	currentMode,
	studentInfo,
	semesters = [],
	curriculum = [],
	userProjections = {},
	chartImageUrl = "",
}) {
	let gwaVal = null;
	let unitsVal = 0;
	let completedUnits = 0;
	let remainingUnits = 0;
	let modeCData = null;

	if (currentMode === "A") {
		const res = computeModeA(semesters);
		gwaVal = res.gwa;
		unitsVal = res.totalUnits;
	} else if (currentMode === "B") {
		const res = computeModeB(semesters);
		gwaVal = res.gwa;
		unitsVal = res.totalUnits;
	} else if (currentMode === "C") {
		modeCData = computeModeC(curriculum, userProjections);
		gwaVal = modeCData.projectedGwa;
		completedUnits = modeCData.totalUnits;
		remainingUnits = modeCData.remainingUnits;
		unitsVal = modeCData.totalAcademicUnits;
	}

	let disqualifiers = [];
	if (semesters && semesters.length > 0) {
		const res = checkDisqualifiers(semesters);
		disqualifiers = res.disqualifiers;
	} else if (curriculum && curriculum.length > 0) {
		curriculum.forEach((subj) => {
			const gs = (subj.gradeRaw ?? "").trim().toLowerCase();
			if (subj.grade === 5.0)
				disqualifiers.push(
					`Failing grade (5.0) in ${subj.code} – ${subj.description}`,
				);
			if (gs === "inc." || gs === "inc")
				disqualifiers.push(
					`Incomplete (Inc.) in ${subj.code} – ${subj.description}`,
				);
			if (gs === "w" || gs === "w.")
				disqualifiers.push(
					`Withdrawn (W) in ${subj.code} – ${subj.description}`,
				);
			if (subj.grade !== null && subj.grade !== 5.0 && subj.grade > 2.5)
				disqualifiers.push(
					`Grade below 2.5 in ${subj.code} – ${subj.description}: ${subj.grade}`,
				);
		});
	}

	const hasDisqualifiers = disqualifiers.length > 0;
	const rawHonor = honorFor(gwaVal);
	let badgeMsg = "";
	let badgeClass = "";

	if (hasDisqualifiers) {
		badgeMsg = "Disqualified from Latin Honors";
		badgeClass = "status-disq";
	} else if (rawHonor) {
		badgeMsg = currentMode === "C" ? `Projected: ${rawHonor}` : rawHonor;
		badgeClass = "status-honor";
	} else if (gwaVal !== null) {
		badgeMsg =
			gwaVal > 1.6
				? "No Latin Honors (GWA > 1.6000)"
				: "Below Cum Laude Threshold";
		badgeClass = "status-none";
	} else {
		badgeMsg = "No Grades Recorded";
		badgeClass = "status-none";
	}

	const title =
		currentMode === "C" ? "Projected Academic Plan" : "Academic Record";
	const nameStr = studentInfo?.name
		? `${studentInfo.name} ${studentInfo.id ? `(${studentInfo.id})` : ""}`
		: "Anonymous Student";
	const gwaFormatted = gwaVal !== null ? gwaVal.toFixed(4) : "N/A";

	let disqAlertHTML = "";
	if (hasDisqualifiers) {
		disqAlertHTML = `
            <div class="disq-alert">
                <strong>Latin Honors Disqualification Detected (PUP Criteria)</strong>
                <ul>
                    ${disqualifiers.map((d) => `<li>${escapeHTML(d)}</li>`).join("")}
                </ul>
            </div>
        `;
	}

	let targetsHTML = "";
	if (currentMode === "C" && modeCData && remainingUnits > 0) {
		targetsHTML = `
            <div class="planner-targets">
                ${modeCData.requiredAverages
									.map((h) => {
										const reqMsg =
											h.req < 1.0
												? "N/A"
												: h.req > 3.0
													? "Guaranteed"
													: `≤ ${h.req.toFixed(4)}`;
										const targetColor =
											h.label === "Summa Cum Laude"
												? "#9a6d1e"
												: h.label === "Magna Cum Laude"
													? "#3d0b0d"
													: "#7a5f3a";
										return `
                    <div class="target-box" style="--target-color: ${targetColor};">
                        <div class="target-label"><span class="target-swatch"></span>${escapeHTML(h.label)}</div>
                        <div class="target-val">${reqMsg}</div>
                    </div>`;
									})
									.join("")}
            </div>
        `;
	}

	let chartHTML = "";
	if (chartImageUrl) {
		chartHTML = `
        <div class="chart-block">
           <h4 class="chart-title">GWA Progression Performance</h4>
           <img src="${chartImageUrl}" alt="GWA Chart" />
        </div>
      `;
	}

	let tableHTML = "";
	if (currentMode === "C") {
		tableHTML = `
            <table class="report-table planner-table">
                <thead>
                    <tr>
                        <th class="col-code">Code</th>
                        <th class="col-desc">Description</th>
                        <th class="col-units">Units</th>
                        <th class="col-grade">Grade/Target</th>
                    </tr>
                </thead>
                <tbody>
                    ${curriculum
											.filter((s) => !isNonAcademic(s.code) && s.units !== null)
											.map((s) => {
												let gradeStr =
													s.grade !== null ? s.grade.toFixed(2) : "";
												let isProj = false;
												if (s.grade === null) {
													const yearPart = (s.schoolYear || "UNKNOWN").replace(
														/(FOURTH|THIRD|SECOND|FIRST) YEAR/,
														"$1 YEAR",
													);
													const semKey = `${yearPart} - ${s.semester || "UKNOWN SEM"}`;
													const p = parseFloat(
														userProjections[semKey] ||
															userProjections.GLOBAL ||
															null,
													);
													if (!Number.isNaN(p)) {
														gradeStr = p.toFixed(2);
														isProj = true;
													} else gradeStr = "—";
												}
												return `
                        <tr class="${isProj ? "proj-row" : ""}">
                            <td class="code-cell">${escapeHTML(s.code)}</td>
                            <td>${escapeHTML(s.description)} ${isProj ? '<span class="proj-tag">(Proj)</span>' : ""}</td>
                            <td>${s.units}</td>
                            <td class="grade-cell">${gradeStr}</td>
                        </tr>`;
											})
											.join("")}
                </tbody>
            </table>
        `;
	} else {
		const chronologicalSemesters = [...semesters].reverse();
		tableHTML = `
            <table class="report-table transcript-table">
                <thead>
                    <tr>
                        <th class="col-code">Code</th>
                        <th class="col-desc">Description</th>
                        <th class="col-units">Units</th>
                        <th class="col-grade">Grade</th>
                    </tr>
                </thead>
                ${chronologicalSemesters
									.map(
										(sem) => `
                <tbody class="semester-group">
                    <tr class="semester-row">
                        <td colspan="4">${escapeHTML(sem.label)}</td>
                    </tr>
                    ${sem.subjects
											.map(
												(s) => `
                        <tr class="${isNonAcademic(s.code) ? "non-academic-row" : ""}">
                            <td class="code-cell">${escapeHTML(s.code)}</td>
                            <td>${escapeHTML(s.description)}</td>
                            <td>${s.units !== null ? s.units : "—"}</td>
                            <td class="grade-cell">${escapeHTML(s.gradeRaw || "—")}</td>
                        </tr>
                    `,
											)
											.join("")}
                </tbody>
                `,
									)
									.join("")}
            </table>
        `;
	}

	return `
        <!DOCTYPE html>
        <html>
        <head>
            <title>anoGWAmo? Report</title>
            <style>
                ${getReportStyles()}
            </style>
        </head>
        <body>
          <article class="report-document">
            <header class="report-header">
                <div class="report-title-row">
                    <h1 class="title">${title}</h1>
                    <span class="report-brand"><img src="../icons/icon48.png" alt="" width="18" height="18" />anoGWAmo?</span>
                </div>
                <div class="report-meta">
                    <p class="student-info">${escapeHTML(nameStr)}</p>
                    <p class="mode-line">Calculation Mode: ${currentMode === "C" ? "Planner" : currentMode === "A" ? "Manual" : "Site GPA"}</p>
                </div>
            </header>
            <div class="summary">
                <div class="summary-card">
                    <div class="summary-label">${currentMode === "C" ? "Projected Final GWA" : "Cumulative GWA"}</div>
                    <div class="summary-value">${gwaFormatted}</div>
                    <div class="status-badge ${badgeClass}">${escapeHTML(badgeMsg)}</div>
                </div>
                <div class="summary-card">
                    <div class="summary-label">Academic Units</div>
                    <div class="summary-value units">${unitsVal}</div>
                    <div class="summary-sub">${currentMode === "C" ? `${completedUnits} completed · ${remainingUnits} remaining` : "Total computed"}</div>
                </div>
            </div>
            ${disqAlertHTML}
            ${targetsHTML}
            ${chartHTML}
            ${tableHTML}

            <footer class="footer">
                <a href="https://github.com/znarfm/anoGWAmo" target="_blank">github.com / znarfm / <span class="footer-logo">anoGWAmo?</span></a>
            </footer>
          </article>
        </body>
        </html>
    `;
}

export async function exportToPDF({
	currentMode,
	studentInfo,
	semesters,
	curriculum,
	userProjections,
	chartImageUrl,
	onComplete = () => {},
}) {
	try {
		const reportId =
			typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
				? crypto.randomUUID()
				: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
		const storageKey = `anoGWAmo_report_${reportId}`;

		await extApi.storage.local.set({
			[storageKey]: {
				currentMode,
				studentInfo,
				semesters,
				curriculum,
				userProjections,
				chartImageUrl,
			},
		});

		const reportUrl = extApi.runtime.getURL(
			`report/report.html?id=${encodeURIComponent(reportId)}`,
		);
		if (extApi.tabs?.create) {
			await extApi.tabs.create({ url: reportUrl });
		} else {
			window.open(reportUrl, "_blank");
		}
	} catch (err) {
		console.error("Failed to open report tab:", err);
	} finally {
		onComplete();
	}
}
