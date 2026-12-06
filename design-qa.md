# Experience Integration QA

## Evidence

- Source visual truth: `design/ui-preview/qa/landscape-welcome.png`, `design/ui-preview/qa/landscape-ending.png`, and the approved portrait/tablet/desktop references in the same directory.
- Implementation evidence: `test-results/experience-qa/landscape-welcome.png`, `test-results/experience-qa/landscape-E4.png`, `test-results/experience-qa/desktop-E4.png`, `test-results/experience-qa/mobile-E4.png`, and `test-results/experience-qa/rotated-ending.png`.
- Viewports: desktop 1440x1000, tablet 1024x768, mobile 390x844, portrait-small 375x667, landscape 844x390, landscape-small 667x375, plus simulated rotation at 375x812.
- Density: Playwright `deviceScaleFactor=1`; source and implementation captures were compared at CSS pixel size without resampling.
- States: welcome/login, home/chapter selection, stage summary, empty result, all six real engine endings, risk chart, regulations, simulated rotation, and review keyboard navigation.

## Comparison

The integrated game keeps the approved split scene/content composition in landscape and the stacked reading flow in portrait. The ending view uses the real scene assets and persisted engine output while moving the dense review sections into tabs and expandable details. Focused checks covered the ending hero/actions, choice review density, risk chart canvas, regulation cards, and compact landscape pager.

The browser pass covers 76 screen states, plus portrait viewport crops and a rotated dialog. All six ending IDs (E1 through E6) were produced from StoryRunner and buildEndingSummary, then loaded through the same FinalResult persistence used by the game. Every capture reported loaded scene assets and no horizontal overflow. Landscape captures kept primary actions within the viewport. Visual fixtures stub achievement sync only; 26 separate e2e cases use a real backend and isolated test database.

Fonts/typography: Songti/SimSun display headings and Microsoft YaHei body text retain the source hierarchy with zero tracking and legible compact variants. Spacing/layout: the landscape column proportions match; removing the prototype navigation reclaims 37px. Colors/tokens: paper #f8f9f6, ink #252e29, sage #657166 and red #982f2d preserve the approved palette. Image fidelity: the same WebP scene assets remain sharp at the tested sizes; E1-E6 use distinct existing scenes. Copy/content: placeholder choices and preview labels are replaced by actual records, judgement and regulations. Actual score and integrity are separately labeled. Portrait result text and actions are grouped with the scene to bring review tabs earlier into view; this is an intentional responsive integration adjustment.

Full-view comparisons placed source landscape welcome/ending and implementation landscape welcome/E4 together at 844x390. Focused inspection used the full-resolution compact captures for readable form labels, pager/icons, actions and tab text. Portrait comparison used mobile-ending.png and mobile-E4-viewport.png; the source is a full-page capture, so first-viewport composition and content regions were assessed separately.

## Iteration History

- P2: the native dialog initially ignored simulated orientation. Fixed with orientation-specific top-layer rotation and viewport constraints. Post-fix evidence: rotated-dialog.png.
- P2: all real choices made the portrait result exceed 5000px. Added one-choice pagination in portrait. Post-fix evidence: mobile-E4-viewport.png and portrait-small-E4-viewport.png.

## Findings

- No actionable P0, P1, or P2 findings remain.
- Physical iOS/WeChat fullscreen and device orientation remain outside this Chromium desktop automation pass.

## Primary interactions tested

- Login, chapter continuation, stage summary navigation, restart, home return, playthrough dialog, assist mode, darkline evidence dialog, all ending tabs, tab arrow/Home/End keyboard navigation, chart pixel rendering, fullscreen, orientation switching, and logout/reset.
- Browser console/page errors: none.

## Final Result

final result: passed
