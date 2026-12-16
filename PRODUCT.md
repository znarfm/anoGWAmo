# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

PUP (Polytechnic University of the Philippines) students checking their grades in PUP SIS and planning their remaining academic semesters.

## Product Purpose

anoGWAmo? is a browser extension that injects an intelligent Grade Weighted Average (GWA) dashboard directly into the PUP SIS Grades page. It computes cumulative GWA and Latin Honors eligibility, and helps students plan future semesters.

## Positioning

Automatic, local-only computation from the official PUP SIS page: dual Manual and Site GPA calculation modes, Latin Honors eligibility/disqualification checks, curriculum planning, GWA charting, and PDF report export with no tracking or external servers.

## Operating Context

Used on the PUP SIS Grades page (sis1, sis2, sis8) and via the extension popup while a student reviews grades, projects remaining units, and checks honors standing. Supports light and dark browser themes and Dark Reader.

## Capabilities and Constraints

- Scrapes PUP SIS grades table; excludes PATHFIT/NSTP/CWTS/ROTC prefixes
- Manual mode uses per-row grades and units; Site GPA mode re-weights SIS semester GPA values
- Curriculum planner with per-semester/global target projections, sync, and remaining units
- Latin Honors tracker: Summa Cum Laude 1.0000-1.1500, Magna Cum Laude 1.1501-1.3500, Cum Laude 1.3501-1.6000
- Disqualification monitoring for grades below 2.5, 5.0, Inc., W
- Interactive GWA chart with hover insights, high-DPI rendering
- PDF export with chart and breakdowns; bug report link; popup dashboard
- Browser extension: Chrome Manifest V3, Firefox manifest, local bundling, storage.local persistence
- Reference only; official GWA is determined by the PUP Registrar

## Brand Commitments

Existing name "anoGWAmo?", university identity colors (Oxford maroon, metallic gold, ivory) and mortarboard/laurel emblem from icons/icon.svg. Voice is student-made, practical, and candid.

## Evidence on Hand

README.md, manifest.json, icons/, media/ screenshots, src/ and popup/ implementation. No testimonials, benchmarks, or external claims.

## Product Principles

- Accuracy and transparency in every grade calculation
- Keep features and existing workflows intact
- Clear, scannable academic data under real usage conditions
- Local, private, lightweight operation
- Reference-only framing without overstating official status

## Accessibility & Inclusion

Keyboard focus states, reduced-motion support, light/dark theme adaptation.
