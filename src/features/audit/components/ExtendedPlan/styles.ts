export const styles = `
.audit-detail {display:grid;grid-template-columns:minmax(0,1fr);gap:14px;line-height:1.55;overflow-wrap:anywhere;min-width:0}
.audit-detail h3 {margin:12px 0 0;font-size:1.12em;font-weight:800}
.audit-detail p,.audit-detail figure {margin:0}
.audit-detail article,.audit-detail figure {display:grid;grid-template-columns:minmax(0,1fr);min-width:0;gap:8px;align-content:start;padding:14px;border:1px solid #939ca766;border-radius:12px;break-inside:avoid}
.audit-detail .screens {display:grid;grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr);gap:10px}
.audit-detail img {display:block;width:100%;height:auto}
.audit-detail details {font-size:.87em;text-decoration:underline;text-underline-offset:3px}
.audit-detail summary {cursor:pointer}
.audit-detail .frame {min-width:0;overflow:auto}
.audit-detail .shot {position:relative;max-width:100%;margin:auto}
@media screen {.audit-detail details[open] + .frame .shot {max-width:none}}
@media print {.audit-detail details {display:none}}
.audit-detail .shot span {position:absolute;outline:3px solid #dc2626;box-shadow:0 0 0 4px white;pointer-events:none}
.audit-detail small {font-size:.87em;opacity:.85}
.audit-detail .rating {display:flex;flex-wrap:wrap;gap:6px 16px;font-weight:600;font-size:.92em}
.audit-detail .pair {background:#14807412;border-left:3px solid #148074;padding:10px 14px}
.audit-detail .comparison {padding:12px 14px;border-left:3px solid #148074;background:#14807412}
.audit-detail .matrix {width:100%;border-collapse:collapse;table-layout:fixed;font-size:.9em}
.audit-detail .matrix caption {text-align:left;margin-bottom:8px}
.audit-detail .matrix th,.audit-detail .matrix td {border:1px solid #939ca766;padding:2px 4px;vertical-align:middle;text-align:center}
.audit-detail .matrix th {background:#939ca716}
.audit-detail .matrix a {display:inline-grid;place-items:center;min-height:44px;min-width:28px;padding:0 6px;font-weight:800;text-decoration:underline;text-underline-offset:3px}
.audit-detail article:target {outline:2px solid #148074;outline-offset:2px;scroll-margin-block:16px}
@media(max-width:620px){.audit-detail .screens {grid-template-columns:minmax(0,1fr)}}
`;
