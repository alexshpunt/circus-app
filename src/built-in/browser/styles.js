// The bar of the browser and the look of its pages.
module.exports = `
.browser .address-box {position:relative;display:flex;flex:1;min-width:60px;margin:0 4px}
.browser .address {height:26px;margin:0;font-size:13.2px}
.browser .address-box:has(.bookmark:not([hidden])) .address {padding-right:28px}
.browser .address-box .bookmark {position:absolute;inset:2px 2px 2px auto;zoom:1;width:22px;min-width:0;height:22px;padding:0;color:var(--icon)}
.browser .address-box .bookmark:hover {color:var(--icon-hover)}
/* The typed text is not the open page. */
.browser .address[aria-expanded=true]+.bookmark {visibility:hidden}
.browser [data-go=back] svg {rotate:-90deg}
.browser [data-go=forward] svg {rotate:90deg}
.browser .review-bar button:disabled {color:var(--muted);opacity:.55}
.browser .review-stage[aria-busy=true] .review-page {opacity:.5}
/* The Windows app paints a page above the window, also above the line that resizes the panel. So the page starts beside it. */
.site-stage {margin-left:var(--grip-room)}
.site-place {position:absolute;inset:0;background:0 0 / 100% auto no-repeat}
/* It is opaque: a picture of the empty page can lie under it. */
.browser-start:not([hidden]) {position:relative;background:var(--bg);display:flex;flex-direction:column;align-items:center;height:100%;padding:16px 12px;overflow:auto}
.browser-start::before {content:'';flex:2}
.browser-start::after {content:'';flex:3}
.browser-start .view-rows:empty {display:none}
.browser-start .view-rows+.view-rows {margin-top:6px}
.browser-start .view-row span:not(.ico) {flex:1 0 auto}
.browser-start .view-row small {flex:0 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.browser-start .bookmark-rows span:not(.ico) {flex-shrink:1}
.browser-start .bookmark-rows small {flex-shrink:0;max-width:45%}
/* Without comments the second bar has no buttons. */
.note-bar:empty {display:none}
@container (max-width:570px) {
  .browser .inspect-name {display:none}
}

.site {--brand:#a4541f;--on-brand:#fff;--soft:#f8efe6;max-width:86ch;margin:auto;padding:20px clamp(16px,5cqi,36px) 32px;font:14px/1.5 'Segoe UI',sans-serif}
[data-theme=ink] .site {--brand:#f0b183;--on-brand:#3a2010;--soft:#3a2f28}
.site.narrow {max-width:60ch}
.site-head {display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--hairline);color:var(--muted)}
.site a {color:var(--brand);text-decoration:none}
.site a:hover {text-decoration:underline;text-underline-offset:3px}
.site .brand {font-size:17px;font-weight:650;letter-spacing:-.3px;color:var(--brand)}
#documents .site h1 {margin:24px 0 6px;font-size:26px;line-height:1.2;font-weight:600}
#documents .site h2 {margin:22px 0 4px;font-size:16px;font-weight:600}
.site p {margin:0 0 8px}
#documents .site pre {margin:10px 0;padding:10px 12px;border-radius:8px;background:var(--soft)}
.site ul {margin:6px 0;padding-left:20px}
.site-links {margin-top:16px}
.site small {color:var(--muted)}
.goods {display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:20px}
.goods section {display:flex;flex-direction:column;padding:12px;border:1px solid var(--hairline);border-radius:12px}
.goods figure {margin:0;border-radius:8px;background:var(--soft);color:var(--muted)}
.goods svg {display:block;width:100%;max-height:130px}
#documents .goods h2 {margin-top:10px}
.goods p {color:var(--muted)}
.goods .price {flex:1;color:var(--text);font-weight:600}
.site button {padding:8px 12px;border-radius:8px;box-shadow:inset 0 0 0 1px var(--brand);color:var(--brand);font-weight:600}
.site .main {background:var(--brand);color:var(--on-brand)}
.site button:hover {filter:brightness(1.08)}
.site .order {margin:12px 0 20px;padding:4px 14px;border-radius:12px;background:var(--soft);list-style:none}
.order li {display:flex;justify-content:space-between;padding:7px 0;font-variant-numeric:tabular-nums}
.order .total {border-top:1px solid var(--hairline);font-weight:600}
.site form {display:flex;flex-direction:column;gap:12px}
.site label {display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--muted)}
.site input {height:36px;padding:0 10px;border:1px solid var(--hairline);border-radius:8px;background:none;color:var(--text);font:14px 'Segoe UI',sans-serif}
.site .answer {min-height:21px;color:var(--ok)}
.site .answer.wrong {color:var(--err)}
`;
