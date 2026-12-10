window.__ModuleLoader__.load({
  id: 'dsh-sound-picture-desk',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const API = '/sound-picture-desk'
    const MAIN_KEY = 'sound-picture-desk'
    const PANEL_ID = 'sound-picture-desk'

    const STYLE = `
.sd-root{position:relative;display:flex;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px}
.sd-rail{width:228px;flex:0 0 228px;display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--dsw-alias-border-l1);background:var(--dsw-specific-sidebar-fill,var(--dsw-alias-bg-layer-1))}
.sd-rail-head{display:flex;align-items:center;gap:8px;padding:14px 12px 10px}
.sd-rail-title{flex:1;font-weight:600;font-size:13px;letter-spacing:.01em}
.sd-rail-list{flex:1;overflow:auto;padding:0 8px 12px;display:flex;flex-direction:column;gap:4px}
.sd-item{display:block;width:100%;text-align:left;border:1px solid transparent;background:transparent;color:inherit;border-radius:8px;padding:8px 9px;cursor:pointer;font:inherit}
.sd-item:hover{background:var(--dsw-alias-interactive-bg-hover)}
.sd-item[data-on="1"]{background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l2)}
.sd-item-title{font-weight:550;line-height:1.35;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-item-meta{display:flex;gap:6px;align-items:center;margin-top:3px;color:var(--dsw-alias-label-tertiary);font-size:11px}
.sd-pane{flex:1;min-width:0;display:flex;flex-direction:column;min-height:0}
.sd-head{padding:16px 22px 0;display:flex;flex-direction:column;gap:12px}
.sd-head-row{display:flex;align-items:flex-start;gap:12px}
.sd-head-title{flex:1;min-width:0}
.sd-h1{font-size:17px;font-weight:650;margin:0;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-sub{color:var(--dsw-alias-label-tertiary);font-size:12px;margin-top:4px;line-height:1.5}
.sd-stages{display:flex;gap:4px;align-items:center;flex-wrap:wrap}
.sd-stage{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:11px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-tertiary);background:transparent}
.sd-stage[data-state="done"]{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent)}
.sd-stage[data-state="now"]{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent)}
.sd-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.sd-btn{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;flex:0 0 auto;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:7px;padding:6px 11px;font:inherit;font-size:12px;cursor:pointer;line-height:1.4}
.sd-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.sd-btn:disabled{opacity:.45;cursor:not-allowed}
.sd-btn[data-kind="primary"]{background:var(--dsw-alias-button-primary-fill,var(--dsw-alias-brand-primary));border-color:transparent;color:#fff}
.sd-btn[data-kind="primary"]:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover,var(--dsw-alias-brand-primary))}
.sd-btn[data-kind="ghost"]{border-color:transparent;background:transparent;color:var(--dsw-alias-label-secondary)}
.sd-btn[data-kind="ghost"]:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.sd-body{flex:1;min-height:0;overflow:auto;padding:16px 22px 28px}
.sd-progress{height:3px;border-radius:2px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}
.sd-progress-bar{height:100%;background:var(--dsw-alias-brand-primary);transition:width .3s ease}
.sd-stop{flex:0 0 auto;margin-left:auto;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;padding:2px 10px;border-radius:5px;cursor:pointer;line-height:1.7}
.sd-stop:hover:not(:disabled){border-color:var(--dsw-alias-state-error-base, #c0392b);color:var(--dsw-alias-state-error-primary, #c0392b)}
.sd-stop:disabled{opacity:.55;cursor:default}
.sd-taskline{display:flex;align-items:center;gap:10px;margin-top:8px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.sd-card{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:11px;display:flex;gap:12px;margin-bottom:9px}
.sd-thumb{width:84px;height:147px;flex:0 0 84px;border-radius:7px;background:var(--dsw-alias-bg-layer-2);object-fit:cover;display:block}
.sd-thumb-empty{width:84px;height:147px;flex:0 0 84px;border-radius:7px;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary);font-size:11px}
.sd-card[data-mode="image"]{flex-wrap:wrap}
.sd-shotstrip{flex:1 1 100%;display:flex;gap:8px;overflow-x:auto;padding:2px 2px 6px}
.sd-shotcard{flex:0 0 100px;display:flex;flex-direction:column;gap:4px;min-width:0}
.sd-shotimg{width:100px;height:178px;border-radius:6px;object-fit:cover;background:var(--dsw-alias-bg-layer-2);display:block;cursor:zoom-in}
.sd-shotempty{width:100px;height:178px;border-radius:6px;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary);font-size:10.5px;border:1px dashed var(--dsw-alias-border-l1)}
.sd-shottext{font-size:10.5px;line-height:1.45;color:var(--dsw-alias-label-tertiary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.sd-shotbtn{font-size:10px;padding:1px 5px;align-self:flex-start}
.sd-shotbtns{display:flex;gap:4px;flex-wrap:wrap}
.sd-shotwarn{font-size:9.5px;line-height:1.3;color:#a15c00;background:#fff3dd;border-radius:4px;padding:1px 4px;align-self:flex-start}
.sd-shotprompt{flex:1 1 100%;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);padding:9px 10px;margin-top:2px}
.sd-shotmeta{display:flex;gap:4px;align-items:center;font-size:10px;color:var(--dsw-alias-label-tertiary)}
.sd-card-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.sd-card-top{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--dsw-alias-label-tertiary)}
.sd-idx{font-variant-numeric:tabular-nums;font-weight:600;color:var(--dsw-alias-label-secondary)}
.sd-text{width:100%;box-sizing:border-box;resize:vertical;min-height:56px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-radius:6px;padding:7px 8px;font:inherit;font-size:12.5px;line-height:1.65}
.sd-text:focus{outline:none;border-color:var(--dsw-alias-brand-primary)}
.sd-prompt{width:100%;box-sizing:border-box;resize:vertical;min-height:34px;border:1px dashed var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);border-radius:6px;padding:6px 8px;font:inherit;font-size:11.5px;line-height:1.55}
.sd-prompt:focus{outline:none;border-color:var(--dsw-alias-border-l2)}
.sd-card-foot{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.sd-audio{height:28px;flex:1;min-width:150px;max-width:320px}
.sd-tag{font-size:10.5px;padding:1px 6px;border-radius:4px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-tertiary)}
.sd-tag[data-tone="ok"]{color:var(--dsw-alias-state-success-primary)}
.sd-tag[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary)}
.sd-empty{border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;padding:28px 20px;text-align:center;color:var(--dsw-alias-label-tertiary);line-height:1.7}
.sd-video{width:100%;max-width:290px;border-radius:10px;display:block;background:#000}
.sd-cover-preview{width:150px;border-radius:8px;display:block;background:var(--dsw-alias-bg-layer-2)}
.sd-render{display:flex;gap:16px;align-items:flex-start;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:13px;margin-bottom:14px}
.sd-render-side{flex:1;min-width:0;display:flex;flex-direction:column;gap:7px}
.sd-kicker{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary)}
.sd-mask{position:fixed;inset:0;background:rgba(0,0,0,.42);display:flex;align-items:center;justify-content:center;z-index:60}
.sd-dialog{width:min(560px,92vw);max-height:86vh;overflow:auto;background:var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-layer-1));border:1px solid var(--dsw-alias-border-l2);border-radius:12px;padding:18px;box-shadow:0 18px 48px rgba(0,0,0,.28)}
.sd-dialog h3{margin:0 0 4px;font-size:14px;font-weight:650}
/* 体检：错误/提醒/建议三档只靠小圆点区分，正文不上色，避免整屏报警 */
.sd-audit-list{display:flex;flex-direction:column;margin-top:10px;max-height:56vh;overflow:auto}
.sd-audit-row{display:flex;gap:9px;align-items:flex-start;padding:9px 2px;border-top:1px solid var(--dsw-alias-border-l1)}
.sd-audit-row:first-child{border-top:none}
.sd-audit-dot{width:7px;height:7px;border-radius:50%;margin-top:6px;flex:none;background:var(--dsw-alias-label-tertiary)}
.sd-audit-dot[data-level="error"]{background:var(--dsw-alias-state-error-primary,#c0392b)}
.sd-audit-dot[data-level="warn"]{background:var(--dsw-alias-state-warning-primary,#d29a2b)}
.sd-audit-main{flex:1;min-width:0}
.sd-audit-title{font-size:12.5px;font-weight:600}
.sd-audit-detail{font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin-top:2px}
.sd-audit-hint{font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-tertiary);margin-top:3px}
/* 从体检跳过去时闪一下，几十段里也能一眼找到 */
.sd-card[data-flash="1"]{outline:2px solid var(--dsw-alias-state-warning-primary,#d29a2b);outline-offset:2px}
.sd-field{display:flex;flex-direction:column;gap:5px;margin-top:12px}
.sd-field label{font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.sd-input,.sd-select{width:100%;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-radius:6px;padding:7px 8px;font:inherit;font-size:12.5px}
.sd-input:focus,.sd-select:focus{outline:none;border-color:var(--dsw-alias-brand-primary)}
/* 原生下拉的弹层不继承 select 的背景，只继承文字色：不显式给 option 上色就是白底白字 */
.sd-select option{background-color:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px}
/* 自绘下拉：原生弹层在深色主题下常是浅底，分组标题（模型提供商）亮得刺眼，各平台还不一致 */
.sd-picker{position:relative}
.sd-picker-trigger{display:flex;align-items:center;gap:8px;text-align:left;cursor:pointer}
.sd-picker-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-picker-caret{flex:0 0 auto;font-size:10px;line-height:1;color:var(--dsw-alias-label-tertiary)}
.sd-picker-menu{position:fixed;z-index:75;box-sizing:border-box;overflow:auto;padding:4px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-2));backdrop-filter:var(--dsw-menu-backdrop-filter,blur(24px) saturate(150%));box-shadow:0 12px 32px rgba(0,0,0,.38);color:var(--dsw-alias-label-primary)}
.sd-picker-group{padding:8px 8px 3px;font-size:10.5px;font-weight:600;letter-spacing:.05em;color:var(--dsw-alias-label-tertiary)}
.sd-picker-opt{display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:6px;font-size:12.5px;line-height:1.45;color:var(--dsw-alias-label-secondary);cursor:pointer;white-space:nowrap}
.sd-picker-opt-label{min-width:0;overflow:hidden;text-overflow:ellipsis}
.sd-picker-opt[data-active="1"]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.sd-picker-opt[data-selected="1"]{color:var(--dsw-alias-label-primary)}
.sd-picker-check{flex:0 0 12px;font-size:11px;color:var(--dsw-alias-brand-primary)}

.sd-textarea{min-height:96px;resize:vertical;line-height:1.6}
.sd-row{display:flex;gap:10px;align-items:flex-start}
.sd-row>.sd-field{align-self:flex-start;width:100%}
.sd-row>*{min-width:0}
.sd-hint{font-size:11px;color:var(--dsw-alias-label-tertiary);line-height:1.6}
.sd-section{margin-top:16px;padding-top:14px;border-top:1px solid var(--dsw-alias-border-l1)}
.sd-section:first-of-type{margin-top:12px;padding-top:0;border-top:none}
.sd-section-title{font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary);margin-bottom:8px;font-weight:600}
.sd-imgzoom{cursor:zoom-in;transition:opacity .15s}
.sd-imgzoom:hover{opacity:.88}
.sd-lightbox{position:fixed;inset:0;z-index:80;background:rgba(8,10,14,.965);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:none}
.sd-lightbox img{max-width:none;max-height:none;width:auto;height:auto;max-width:92vw;max-height:88vh;user-select:none;-webkit-user-drag:none;will-change:transform;box-shadow:0 16px 48px rgba(0,0,0,.55);background:#0d1017;border-radius:4px}
.sd-lb-bar{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:12px;padding:11px 16px;color:#fff;font-size:12px;background:rgba(8,10,14,.92);border-bottom:1px solid rgba(255,255,255,.08)}
.sd-lb-title{font-weight:600}
.sd-lb-meta{color:rgba(255,255,255,.55);font-size:11px}
.sd-lb-close{margin-left:auto;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.08);color:#fff;border-radius:6px;padding:4px 10px;font:inherit;font-size:12px;cursor:pointer}
.sd-lb-close:hover{background:rgba(255,255,255,.18)}
.sd-lb-hint{position:absolute;bottom:14px;left:0;right:0;text-align:center;color:rgba(255,255,255,.5);font-size:11px;pointer-events:none}
.sd-tabnav{display:flex;flex-wrap:wrap;gap:2px;row-gap:0;border-bottom:1px solid var(--dsw-alias-border-l1);margin-top:2px}
.sd-tabnav-btn{display:inline-flex;align-items:center;gap:6px;border:none;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:12.5px;padding:8px 13px;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;line-height:1.4;white-space:nowrap}
.sd-tabnav-btn:hover{color:var(--dsw-alias-label-primary)}
.sd-tabnav-btn:disabled{opacity:.45;cursor:not-allowed}
.sd-tabnav-btn[data-on="1"]{color:var(--dsw-alias-brand-primary);border-bottom-color:var(--dsw-alias-brand-primary);font-weight:600}
.sd-tabnav-btn[data-done="1"]{color:var(--dsw-alias-state-success-primary)}
.sd-tabnav-btn[data-on="1"][data-done="1"]{color:var(--dsw-alias-brand-primary)}
.sd-tabnav-mark{font-size:11px;opacity:.9}
.sd-card-block{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:13px 14px;margin-bottom:14px}
.sd-block-title{font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary);font-weight:600;margin-bottom:10px}
.sd-voices{display:flex;flex-direction:column;gap:6px;margin-top:10px}
.sd-voice-row{display:flex;align-items:center;gap:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:7px 10px;background:var(--dsw-alias-bg-layer-1)}
.sd-voice-row[data-on="1"]{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,transparent)}
.sd-voice-row{cursor:pointer}
.sd-voice-row[data-blocked="1"]{cursor:default;opacity:.65}
.sd-voice-row:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,transparent)}
.sd-voice-pick{display:flex;align-items:center;gap:8px;flex:1;min-width:0}
.sd-voice-name{font-size:13px;font-weight:600;flex:0 0 auto}
.sd-voice-note{font-size:11px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* ---- 试切镜头 ---- */

/* ---- 切镜预览 ---- */
.sd-shot-preview{margin-top:12px;display:flex;flex-direction:column;gap:10px;max-height:520px;overflow:auto;padding-right:4px}
.sd-shot-row{display:flex;gap:12px;border-top:1px solid var(--dsw-alias-border-l2);padding-top:9px}
.sd-shot-src{flex:0 0 210px;font-size:11px;line-height:1.55;color:var(--dsw-alias-label-tertiary);display:flex;gap:6px}
.sd-shot-idx{flex:0 0 auto;color:var(--dsw-alias-brand-primary);font-variant-numeric:tabular-nums}
.sd-shot-list{flex:1;display:flex;flex-direction:column;gap:5px;min-width:0}
.sd-shot-item{display:flex;gap:6px;align-items:flex-start;font-size:11.5px;line-height:1.55}
.sd-shot-desc{color:var(--dsw-alias-label-secondary)}
.sd-tag[data-shot="wide"]{color:#8fb08a}
.sd-tag[data-shot="medium"]{color:#c9a978}
.sd-tag[data-shot="close"]{color:#8fa8c8}
.sd-tag[data-shot="detail"]{color:#c78f8f}
.sd-trial-row{display:flex;gap:12px;overflow-x:auto;padding-bottom:4px}
.sd-trial-card{flex:0 0 210px;display:flex;flex-direction:column;gap:6px}
.sd-trial-shot{width:210px;height:368px;border-radius:7px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1)}
.sd-trial-shot img{width:100%;height:100%;object-fit:cover;display:block}
.sd-trial-reuse{width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary);font-size:11.5px;border:1px dashed var(--dsw-alias-border-l1);border-radius:7px}
.sd-trial-meta{display:flex;gap:5px;align-items:center}
.sd-trial-desc{font-size:11px;line-height:1.55;color:var(--dsw-alias-label-secondary);max-height:96px;overflow:hidden}
.sd-voice-audio{width:220px;height:30px;flex:0 0 220px}
.sd-anchor{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:12px 13px;margin-bottom:12px}
.sd-anchor[data-approved="1"]{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 42%,transparent)}
.sd-anchor-add{margin-top:10px;padding:10px;border:1px dashed var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base)}
.sd-anchor-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.sd-anchor-name{font-weight:600;font-size:13px}
.sd-anchor-body{display:flex;gap:14px;align-items:flex-start}
.sd-anchor-figure{width:132px;flex:0 0 132px}
.sd-anchor-img{width:132px;height:232px;object-fit:cover;border-radius:8px;display:block;background:var(--dsw-alias-bg-layer-2)}
.sd-anchor-empty{width:132px;height:232px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--dsw-alias-label-tertiary);text-align:center}
.sd-anchor-thumbs{display:flex;gap:5px;margin-top:6px;flex-wrap:wrap}
.sd-anchor-thumb{width:38px;height:66px;border:2px solid transparent;border-radius:5px;overflow:hidden;padding:0;background:none;cursor:pointer;flex:0 0 38px;line-height:0}
.sd-anchor-thumb[data-on="1"]{border-color:var(--dsw-alias-brand-primary)}
.sd-anchor-thumb img{width:100%;height:100%;object-fit:cover;display:block}
.sd-anchor-main{flex:1;min-width:0}
.sd-refs{margin-top:8px;display:flex;flex-direction:column;gap:5px}
.sd-ref{display:flex;gap:8px;align-items:baseline;font-size:11.5px;border-left:2px solid var(--dsw-alias-border-l2);padding-left:8px;line-height:1.5}
.sd-ref-title{color:var(--dsw-alias-label-primary);flex:0 1 auto;max-width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-ref-url{color:var(--dsw-alias-label-tertiary);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-ref-err{color:var(--dsw-alias-state-warn-primary);font-size:10.5px;white-space:nowrap}
.sd-readtext{font-size:12.5px;line-height:1.75;color:var(--dsw-alias-label-primary);white-space:pre-wrap}
.sd-readprompt.sd-editable{width:100%;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);padding:7px 9px;font:inherit;font-size:11.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);resize:vertical;margin-top:4px}
.sd-readprompt.sd-editable:focus{outline:none;border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}
.sd-lastprompt{margin-top:6px;font-size:11px;color:var(--dsw-alias-label-tertiary)}
.sd-lastprompt summary{cursor:pointer;user-select:none}
.sd-lastprompt>div{margin-top:4px;padding:6px 8px;background:var(--dsw-alias-bg-layer-2);border-radius:6px;line-height:1.6;word-break:break-word;white-space:pre-wrap;max-height:120px;overflow:auto}
.sd-fixrow{display:flex;gap:6px;align-items:center;margin-top:7px}
.sd-fixrow .sd-input{flex:1;min-width:0}
.sd-fixrow .sd-btn{flex:0 0 auto}
.sd-readprompt{font-size:11.5px;line-height:1.65;color:var(--dsw-alias-label-tertiary);border-left:2px solid var(--dsw-alias-border-l2);padding-left:8px;margin-top:2px}
.sd-config{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:12px 13px}
.sd-config-title{font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary);font-weight:600;margin-bottom:10px}
.sd-config-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(168px,1fr));gap:10px 14px;align-items:start}
.sd-config .sd-field{margin-top:0}
.sd-config .sd-hint{margin-top:2px}
.sd-samples{margin-top:10px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1)}
.sd-style-row{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px}
.sd-style{flex:0 0 82px;width:82px;border:2px solid var(--dsw-alias-border-l1);border-radius:8px;overflow:hidden;cursor:pointer;background:transparent;padding:0;line-height:0}
.sd-style[data-on="1"]{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.sd-style img{width:100%;aspect-ratio:9/16;object-fit:cover;display:block}
.sd-style-name{font-size:10.5px;text-align:center;padding:4px 2px;line-height:1.3;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1)}
.sd-style[data-on="1"] .sd-style-name{color:var(--dsw-alias-brand-primary)}
.sd-voice-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:7px}
.sd-voice{display:flex;align-items:center;gap:7px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:5px 8px;background:transparent;color:inherit;font:inherit;font-size:11.5px;cursor:pointer;text-align:left}
.sd-voice:hover{border-color:var(--dsw-alias-border-l2)}
.sd-voice[data-on="1"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.sd-voice audio{height:24px;flex:1;min-width:0}
.sd-item{position:relative}
.sd-item-del{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:20px;height:20px;padding:0;border:none;border-radius:4px;background:transparent;color:var(--dsw-alias-label-tertiary);font-size:15px;line-height:1;cursor:pointer;opacity:0;transition:opacity .12s}
.sd-item:hover .sd-item-del,.sd-item-del:focus-visible{opacity:1}
.sd-item-del:hover{background:var(--dsw-alias-state-error-base, #c0392b);color:#fff}
.sd-item:hover .sd-item-meta{padding-right:22px}
.sd-rail-foot{margin-top:auto;padding:8px 10px;border-top:1px solid var(--dsw-alias-border-l1)}
.sd-trash-link{width:100%;display:flex;align-items:center;gap:6px;border:none;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;padding:5px 2px;cursor:pointer;border-radius:5px}
.sd-trash-link:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.sd-trash-count{margin-left:auto;min-width:17px;height:17px;line-height:17px;text-align:center;border-radius:9px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-tertiary);font-size:10px;padding:0 5px}
.sd-trash-row{display:flex;align-items:center;gap:10px;padding:9px 2px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.sd-trash-row:last-child{border-bottom:none}
.sd-trash-main{flex:1;min-width:0}
.sd-trash-name{font-size:12.5px;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-trash-meta{font-size:11px;color:var(--dsw-alias-label-tertiary);margin-top:3px}
.sd-chat{width:300px;flex:0 0 300px;display:flex;flex-direction:column;min-height:0;border-left:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.sd-chat[data-open="0"]{width:40px;flex:0 0 40px}
.sd-chat-railbtn{width:100%;height:100%;border:none;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:8px;padding-top:14px;font:inherit;font-size:11px;writing-mode:vertical-rl}
.sd-chat-railbtn:hover{color:var(--dsw-alias-label-primary)}
.sd-chat-head{display:flex;align-items:center;gap:8px;padding:11px 12px 9px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.sd-chat-title{flex:1;font-weight:600;font-size:12.5px}
.sd-chat-model{font-size:10.5px;color:var(--dsw-alias-label-tertiary);max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-chat-log{flex:1;min-height:0;overflow:auto;padding:12px}
.sd-msg{padding:7px 9px;border-radius:8px;font-size:12px;line-height:1.7;white-space:pre-wrap;word-break:break-word;margin-bottom:8px;max-width:94%}
.sd-msg[data-role="user"]{margin-left:auto;background:var(--dsw-alias-interactive-bg-hover)}
.sd-msg[data-role="assistant"]{background:var(--dsw-alias-bg-layer-2)}
.sd-chat-empty{color:var(--dsw-alias-label-tertiary);font-size:11.5px;line-height:1.8}
.sd-chat-foot{border-top:1px solid var(--dsw-alias-border-l1);padding:9px 10px;display:flex;flex-direction:column;gap:7px}
.sd-chat-input{width:100%;box-sizing:border-box;resize:none;min-height:58px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-radius:7px;padding:7px 8px;font:inherit;font-size:12px;line-height:1.6}
.sd-chat-input:focus{outline:none;border-color:var(--dsw-alias-brand-primary)}
.sd-chat-actions{display:flex;align-items:center;gap:8px}
.sd-tabs{display:flex;gap:2px;border-bottom:1px solid var(--dsw-alias-border-l1);margin:14px 0 12px}
.sd-tab{border:none;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:12.5px;padding:7px 13px;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;line-height:1.5}
.sd-tab:hover{color:var(--dsw-alias-label-primary)}
.sd-tab[data-on="1"]{color:var(--dsw-alias-brand-primary);border-bottom-color:var(--dsw-alias-brand-primary);font-weight:600}
.sd-tabpanel{min-height:320px}
.sd-dialog-foot{display:flex;gap:8px;justify-content:flex-end;margin-top:18px}
.sd-error{color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.6;margin-top:8px;word-break:break-word}
.sd-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:0 0 auto}
.sd-dot[data-on="1"]{background:var(--dsw-alias-state-success-primary)}
/* ---------------- 发布页 ---------------- */
.sd-pub-head{display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap}
.sd-pub-kicker{font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary)}
.sd-pub-title{font-size:15px;font-weight:650;margin-top:3px}
.sd-pub-sub{font-size:11.5px;color:var(--dsw-alias-label-tertiary);margin-top:3px}
.sd-pub-chip{font-size:10.5px;padding:2px 8px;border-radius:5px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-tertiary);white-space:nowrap}
.sd-pub-chip[data-tone="ok"]{color:var(--dsw-alias-state-success-primary)}
.sd-pub-chip[data-tone="warn"]{color:var(--dsw-alias-state-warn-primary)}
.sd-pub-chip[data-tone="error"]{color:var(--dsw-alias-state-error-primary)}
.sd-pub-tabs{display:flex;gap:8px;margin-top:12px}
.sd-pub-tab{flex:1;display:flex;align-items:center;gap:9px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:9px 12px;cursor:pointer;text-align:left;font:inherit;color:inherit;min-width:0}
.sd-pub-tab[data-on="1"]{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-1))}
.sd-pub-taberr{margin-left:auto;min-width:18px;height:18px;border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 18%,transparent);color:var(--dsw-alias-state-error-primary);font-size:10.5px;display:flex;align-items:center;justify-content:center;padding:0 5px}
.sd-pub-tabwarn{margin-left:auto;color:var(--dsw-alias-state-warn-primary);font-size:11px}
.sd-pub-picon{width:28px;height:28px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:7px;font-weight:700;color:#fff;flex:0 0 auto;letter-spacing:.02em;text-align:center;line-height:1.1}
.sd-pub-picon[data-platform="xiaohongshu"]{background:#ff2442}
.sd-pub-picon[data-platform="x"]{background:#000;font-size:14px}
.sd-pub-picon[data-platform="bilibili"]{background:#00aeec}
.sd-pub-pname{font-size:12px;font-weight:600;display:block}
.sd-pub-pmeta{font-size:10.5px;color:var(--dsw-alias-label-tertiary);margin-top:1px;display:block}
.sd-pub-grid{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:12px;margin-top:12px;align-items:start}
.sd-pub-col{display:flex;flex-direction:column;gap:10px;min-width:0}
.sd-pub-card{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:11px;display:flex;flex-direction:column;gap:8px;min-width:0}
.sd-pub-card-head{display:flex;align-items:center;gap:8px;min-height:20px}
.sd-pub-card-title{font-size:12.5px;font-weight:600}
.sd-pub-counter{margin-left:auto;font-size:10.5px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;white-space:nowrap}
.sd-pub-tags{display:flex;flex-wrap:wrap;gap:5px;align-items:center;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);border-radius:6px;padding:5px 7px;min-height:32px}
.sd-pub-tags input{border:none;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:11px;min-width:120px;flex:1;padding:2px 0}
.sd-pub-tagx{border:none;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;font:inherit;font-size:11px;padding:0 0 0 2px;line-height:1}
.sd-pub-coverrow{display:flex;gap:10px;align-items:flex-start}
.sd-pub-coverbox{width:132px;height:176px;flex:0 0 132px;border-radius:7px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);position:relative}
.sd-pub-coverbox[data-ratio="4/3"]{width:132px;height:99px;flex:0 0 132px}
.sd-pub-coverbox[data-ratio="9/16"]{width:99px;height:176px;flex:0 0 99px}
.sd-pub-coverbox img,.sd-pub-coverbox video{width:100%;height:100%;object-fit:cover;display:block}
.sd-pub-cover-empty{width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary);font-size:10.5px;text-align:center;padding:8px;line-height:1.5}
.sd-pub-checkrow{display:flex;align-items:center;gap:8px;min-height:22px;font-size:11px;border-top:1px solid var(--dsw-alias-border-l1)}
.sd-pub-checkrow:first-of-type{border-top:none}
.sd-pub-checkmark{width:12px;flex:0 0 12px;text-align:center}
.sd-pub-checkname{color:var(--dsw-alias-label-secondary);white-space:nowrap}
.sd-pub-checkval{margin-left:auto;color:var(--dsw-alias-label-tertiary);font-size:10.5px;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:62%}
.sd-pub-checkval[data-state="warn"]{color:var(--dsw-alias-state-warn-primary)}
.sd-pub-checkval[data-state="error"]{color:var(--dsw-alias-state-error-primary)}
.sd-pub-tree{background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;padding:7px 8px;display:flex;flex-direction:column;gap:1px;max-height:180px;overflow:auto}
.sd-pub-treerow{display:flex;align-items:center;gap:8px;min-height:19px;font-size:10.5px}
.sd-pub-treepath{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-pub-treelink{margin-left:auto;color:var(--dsw-alias-link);text-decoration:none;font-size:10px;white-space:nowrap}
.sd-pub-records{display:flex;flex-wrap:wrap;gap:12px;margin-top:2px}
.sd-pub-record{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.sd-pub-record .sd-btn{padding:2px 7px;font-size:10px}
.sd-pub-foot{margin-top:12px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1);display:flex;justify-content:space-between;gap:12px;font-size:10.5px;color:var(--dsw-alias-label-tertiary);flex-wrap:wrap}
.sd-pub-switch{display:inline-flex;gap:2px;padding:2px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);align-self:flex-start;margin-top:10px}
.sd-pub-switch button{font:inherit;font-size:11.5px;padding:4px 12px;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.sd-pub-switch button[data-on="1"]{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgba(0,0,0,.06)}
.sd-pub-fcount{margin-left:6px;font-size:10.5px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;white-space:nowrap}
.sd-pub-fcount[data-over="1"]{color:var(--dsw-alias-state-error-primary);font-weight:600}
.sd-pub-pv-shell{max-width:300px;width:100%;margin:0 auto;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-base);padding:10px;display:flex;flex-direction:column;gap:8px;min-width:0}
.sd-pub-pv-cover{width:100%;aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary);font-size:10.5px;text-align:center;padding:10px;line-height:1.5}
.sd-pub-pv-cover[data-ratio="16/9"]{aspect-ratio:16/9}
.sd-pub-pv-cover[data-ratio="4/3"]{aspect-ratio:4/3}
.sd-pub-pv-cover img{width:100%;height:100%;object-fit:cover;display:block}
.sd-pub-pv-title{font-size:12.5px;font-weight:600;line-height:1.45;word-break:break-word}
.sd-pub-pv-text{font-size:11px;line-height:1.7;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;word-break:break-word;max-height:150px;overflow:hidden}
.sd-pub-pv-text[data-clip="1"]{mask-image:linear-gradient(#000 84%,transparent)}
.sd-pub-pv-tags{display:flex;flex-wrap:wrap;gap:5px}
.sd-pub-pv-tag{font-size:10.5px;color:var(--dsw-alias-link)}
.sd-pub-pv-foot{display:flex;justify-content:space-between;gap:8px;font-size:10.5px;color:var(--dsw-alias-label-tertiary);border-top:1px solid var(--dsw-alias-border-l1);padding-top:7px}
.sd-pub-xpost{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:7px 8px;display:flex;flex-direction:column;gap:5px;min-width:0}
.sd-pub-xpost-head{display:flex;align-items:center;gap:6px;font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.sd-pub-lrow{display:grid;grid-template-columns:104px 84px minmax(0,1fr) auto;gap:8px;align-items:center;font-size:11.5px}
.sd-pub-lrow + .sd-pub-lrow{border-top:1px solid var(--dsw-alias-border-l1);padding-top:9px;margin-top:9px}
.sd-pub-lpath{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-tabnav-sep{width:1px;height:14px;background:var(--dsw-alias-border-l2);margin:0 8px;flex:0 0 auto;align-self:center}
.sd-pub-error{color:var(--dsw-alias-state-error-primary);font-size:11.5px;line-height:1.6}
.sd-pub-ok{color:var(--dsw-alias-state-success-primary);font-size:11.5px;line-height:1.6;word-break:break-all}
.sd-pub-note{font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.sd-pub-head-actions{margin-left:auto;padding-bottom:2px}
.sd-pub-labelrow{display:flex;align-items:center;gap:8px}
.sd-pub-ask{margin-left:auto;border:none;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:10.5px;cursor:pointer;padding:0;line-height:1.6}
.sd-pub-ask:hover{text-decoration:underline}
.sd-pub-ask:disabled{opacity:.45;cursor:not-allowed;text-decoration:none}
.sd-rev-scopes{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 2px}
.sd-rev-scope{font-size:10.5px;padding:3px 9px;border-radius:99px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;cursor:pointer}
.sd-rev-scope[data-on="1"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.sd-rev-quick{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
.sd-rev-quick button{font-size:10.5px;padding:3px 8px;border-radius:6px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;cursor:pointer}
.sd-rev-quick button:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.sd-rev-quick button[data-on="1"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.sd-rev-old{font-size:11.5px;line-height:1.7;color:var(--dsw-alias-label-tertiary);text-decoration:line-through;white-space:pre-wrap;max-height:120px;overflow:auto}
.sd-rev-new{font-size:11.5px;line-height:1.7;color:var(--dsw-alias-label-primary);white-space:pre-wrap;max-height:180px;overflow:auto;border-left:2px solid var(--dsw-alias-state-success-primary);padding-left:8px;margin-top:4px}
.sd-rev-proposal{display:flex;flex-direction:column;gap:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:10px 12px;background:var(--dsw-alias-bg-base)}
.sd-rev-proposal-head{display:flex;align-items:center;gap:8px;font-size:11.5px}
.sd-rev-proposal-head span{margin-left:auto;font-size:10px;color:var(--dsw-alias-state-warn-primary)}
.sd-rev-row{display:flex;gap:8px;align-items:flex-start;font-size:11px;line-height:1.7;color:var(--dsw-alias-label-secondary)}
.sd-rev-row b{flex:0 0 38px;font-weight:400;color:var(--dsw-alias-label-tertiary)}
.sd-rev-choice{display:flex;gap:7px;align-items:center;border:1px solid var(--dsw-alias-border-l1);border-radius:7px;padding:6px 8px;margin-top:5px;cursor:pointer;font-size:11.5px}
.sd-rev-choice[data-on="1"]{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,transparent)}
.sd-rev-choice input{margin:0}
.sd-rev-actions{display:flex;gap:7px;margin-top:4px}
.sd-rev-actions .sd-btn{flex:1}
.sd-rev-sources{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
.sd-rev-source{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);border-radius:7px;padding:3px;cursor:pointer;display:flex;flex-direction:column;gap:3px;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:9.5px;text-align:left}
.sd-rev-source[data-on="1"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.sd-rev-source img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:4px;display:block;background:var(--dsw-alias-bg-layer-2)}
.sd-rev-history{border-top:1px solid var(--dsw-alias-border-l1);padding-top:8px;margin-top:8px;display:flex;flex-direction:column;gap:6px;max-height:260px;overflow:auto}
.sd-rev-history-row{display:flex;align-items:center;gap:8px;font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.sd-rev-history-row b{font-weight:400;color:var(--dsw-alias-label-secondary);max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-rev-history-row .sd-btn{margin-left:auto;padding:2px 7px;font-size:10px}
.sd-rev-tabs{display:flex;gap:4px;border-bottom:1px solid var(--dsw-alias-border-l1);margin:2px 0 1px}
.sd-rev-tab{border:none;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:11px;padding:4px 9px;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}
.sd-rev-tab[data-on="1"]{color:var(--dsw-alias-brand-primary);border-bottom-color:var(--dsw-alias-brand-primary);font-weight:600}

.sd-pub-picon[data-platform="youtube"]{background:#ff0033}

/* ---- 题目级发布（A 卡片 + B 矩阵） ---- */
.sd-hub-list{display:flex;flex-direction:column;gap:9px;margin-top:10px}
.sd-hub-row{display:flex;align-items:center;gap:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:11px;background:var(--dsw-alias-bg-layer-1);padding:12px 14px;min-width:0}
.sd-hub-rowmain{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.sd-hub-title{font-size:13.5px;font-weight:650;line-height:1.45;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-hub-meta{font-size:10.5px;color:var(--dsw-alias-label-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-hub-grid{display:grid;grid-template-columns:1fr;gap:12px;margin-top:12px;align-items:start}
.sd-hub-card{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);padding:12px;display:flex;flex-direction:column;gap:10px;min-width:0}
.sd-hub-cardhead{display:flex;align-items:center;gap:9px;min-height:30px}
.sd-hub-cardtitle{font-size:12.5px;font-weight:650;line-height:1.4}
.sd-hub-cardsub{font-size:10px;color:var(--dsw-alias-label-tertiary);margin-top:1px;line-height:1.4}
.sd-hub-eds{display:flex;flex-direction:column;gap:12px}
.sd-hub-ed{display:flex;gap:12px;align-items:flex-start;min-width:0;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1)}
.sd-hub-ed:first-child{padding-top:0;border-top:0}
.sd-hub-edmain{min-width:0;flex:1 1 auto;display:flex;flex-direction:column;gap:5px}
.sd-hub-video{flex:0 0 auto;border-radius:8px;overflow:hidden;background:#000;display:flex;align-items:center;justify-content:center}
.sd-hub-video[data-shape="portrait"]{width:150px;height:267px}
.sd-hub-video[data-shape="landscape"]{width:300px;height:169px;max-width:100%}
.sd-hub-video video{width:100%;height:100%;object-fit:contain;display:block;background:#000}
.sd-hub-edhead{display:flex;align-items:center;justify-content:space-between;gap:6px}
.sd-hub-edname{font-size:11.5px;font-weight:650}
.sd-hub-edmeta{font-size:10px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.sd-hub-copytitle{font-size:11.5px;font-weight:600;line-height:1.5;max-height:36px;overflow:hidden}
.sd-hub-copytext{font-size:10.5px;line-height:1.65;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;word-break:break-word;max-width:820px;max-height:180px;overflow:auto;border-top:1px solid var(--dsw-alias-border-l1);padding-top:6px}
.sd-hub-actions{display:flex;gap:5px;flex-wrap:wrap;margin-top:2px}
.sd-hub-actions .sd-btn{padding:4px 7px;font-size:10px}
@media (max-width:720px){
  .sd-hub-ed{flex-direction:column}
  .sd-hub-edmain{width:100%}
  .sd-hub-video[data-shape="landscape"]{width:100%;height:auto;aspect-ratio:16/9}
}
.sd-hub-matrix{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;overflow:auto;margin-top:12px;background:var(--dsw-alias-bg-layer-1)}
.sd-hub-mhead,.sd-hub-mrow{display:grid;grid-template-columns:96px 78px 168px minmax(0,1fr) 148px;gap:10px;align-items:start;padding:10px 12px;min-width:780px}
.sd-hub-mhead{font-size:10px;letter-spacing:.04em;color:var(--dsw-alias-label-tertiary);border-bottom:1px solid var(--dsw-alias-border-l1);position:sticky;top:0;background:var(--dsw-alias-bg-layer-1);z-index:1}
.sd-hub-mrow + .sd-hub-mrow{border-top:1px solid var(--dsw-alias-border-l1)}
.sd-hub-mplatform{display:flex;align-items:center;gap:6px;font-size:11.5px}
.sd-hub-mmeta{font-size:10px;color:var(--dsw-alias-label-tertiary)}
.sd-hub-mvideo{width:100%;max-height:190px;aspect-ratio:9/16;border-radius:7px;overflow:hidden;background:#000;display:flex;align-items:center;justify-content:center}
.sd-hub-mvideo video{width:100%;height:100%;object-fit:contain;display:block;background:#000}
.sd-hub-mcopy{font-size:10.5px;line-height:1.6;color:var(--dsw-alias-label-secondary);max-height:190px;overflow:auto;white-space:pre-wrap;word-break:break-word}
.sd-hub-mcopy b{display:block;font-size:11.5px;color:var(--dsw-alias-label-primary);margin-bottom:4px;font-weight:600}
.sd-hub-mactions{display:flex;flex-direction:column;gap:5px;align-items:flex-start}
.sd-hub-mactions .sd-btn{font-size:10px;padding:3px 7px}

/* ---- 工作台导航（左栏） ---- */
.sd-rail{width:258px;flex:0 0 258px;border-right:1px solid var(--dsw-alias-border-l1);background:var(--dsw-specific-sidebar-fill,var(--dsw-alias-bg-layer-1));display:flex;flex-direction:column;min-height:0;padding:0 12px 10px}
.sd-brand{display:flex;align-items:center;gap:10px;padding:16px 6px 12px}
.sd-brand-t{display:flex;flex-direction:column;gap:3px}
.sd-brand-t b{font-size:14px;font-weight:600;letter-spacing:.02em}
.sd-brand-t s{font-size:10px;color:var(--dsw-alias-label-tertiary);text-decoration:none;letter-spacing:.16em}
.sd-group{font-size:10px;color:var(--dsw-alias-label-tertiary);letter-spacing:.16em;padding:10px 8px 6px}
.sd-navrow{display:flex;align-items:center;gap:8px;height:32px;padding:0 8px;border-radius:7px;font-size:12.5px;color:var(--dsw-alias-label-secondary)}
.sd-navrow[data-on="1"]{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.sd-navrow em{font-style:normal;font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.sd-nav-add{margin-left:auto;border:none;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:13px;cursor:pointer;padding:0 2px;line-height:1}
.sd-nav-add:hover{color:var(--dsw-alias-brand-primary)}
.sd-projlist{overflow:auto;padding:2px 0 4px;display:flex;flex-direction:column;gap:1px;min-height:0}
.sd-proj{display:flex;gap:9px;padding:6px 8px;border-radius:8px;cursor:pointer;position:relative;align-items:flex-start}
.sd-proj:hover{background:var(--dsw-alias-bg-layer-2)}
.sd-proj[data-on="1"]{background:var(--dsw-alias-bg-layer-2)}
.sd-proj[data-on="1"]::before{content:'';position:absolute;left:-12px;top:9px;bottom:9px;width:2px;border-radius:0 2px 2px 0;background:var(--dsw-alias-brand-primary)}
.sd-proj-thumb{width:30px;height:52px;flex:0 0 30px;border-radius:3px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary)}
.sd-proj-thumb img{width:100%;height:100%;object-fit:cover;display:block}
.sd-proj-x{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.sd-proj-x b{font-size:12px;font-weight:400;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-proj[data-on="1"] .sd-proj-x b{color:var(--dsw-alias-label-primary);font-weight:600}
.sd-proj-x s{font-size:9.5px;color:var(--dsw-alias-label-tertiary);text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-proj-x em{font-style:normal;font-size:9.5px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-proj-x em[data-kind="run"]{color:var(--dsw-alias-brand-primary)}
.sd-proj-del{position:absolute;right:3px;top:3px;border:none;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;font-size:12px;line-height:1;padding:2px 5px;opacity:0;border-radius:4px}
.sd-proj:hover .sd-proj-del{opacity:1}
.sd-proj-del:hover{color:var(--dsw-alias-state-error-primary);background:var(--dsw-alias-bg-layer-3)}
.sd-side-foot{margin-top:auto;border-top:1px solid var(--dsw-alias-border-l1);padding-top:8px;display:flex;flex-direction:column;gap:1px}

/* ---- 左栏：品牌 + 分组 + 图标行 ---- */
.sd-brand{display:flex;align-items:center;gap:10px;padding:16px 14px 14px}
.sd-blogo{width:34px;height:34px;flex:0 0 34px;border-radius:9px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-brand-primary)}
.sd-brandtext b{display:block;font-size:14px;letter-spacing:.04em}
.sd-brandtext s{display:block;font-size:9.5px;color:var(--dsw-alias-label-tertiary);text-decoration:none;letter-spacing:.18em;margin-top:3px}
.sd-group{font-size:10px;color:var(--dsw-alias-label-tertiary);letter-spacing:.16em;padding:14px 14px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-nav{display:flex;align-items:center;gap:10px;height:34px;margin:0 8px;padding:0 9px;border-radius:7px;color:var(--dsw-alias-label-secondary);cursor:pointer}
.sd-nav i{display:flex;color:var(--dsw-alias-label-tertiary)}
.sd-nav[data-on="1"]{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.sd-nav[data-on="1"] i{color:var(--dsw-alias-brand-primary)}
.sd-nav em{font-style:normal;margin-left:auto;font-size:10px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:92px}
.sd-nav b{font-weight:400;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-nav .sd-step{width:16px;height:16px;flex:0 0 16px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:8.5px;line-height:1;border:1.2px dashed var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary);margin-left:1px}
.sd-nav .sd-step[data-state="done"]{background:var(--dsw-alias-brand-primary);border:1.2px solid var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:700}
.sd-nav .sd-step[data-state="now"]{border:1.2px solid var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary);background:transparent}
.sd-nav[data-state="now"] b{font-weight:600;color:var(--dsw-alias-label-primary)}


/* ---- 选题池 ---- */
.sd-ideaform{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.sd-ideaform .sd-input{flex:1;min-width:180px}
.sd-ideas{display:flex;flex-direction:column;gap:8px;margin-top:12px}
.sd-idea{display:flex;align-items:center;gap:14px;padding:11px 13px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1)}
.sd-idea-x{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.sd-idea-x b{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-idea-x s{font-size:11px;color:var(--dsw-alias-label-secondary);text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-idea-x em{font-size:10px;color:var(--dsw-alias-label-tertiary);font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-idea-ops{display:flex;gap:6px;flex:0 0 auto}


/* ---- 选题池：矩阵 + 抽屉 ---- */
.sd-idea-pane{position:relative}
.sd-idea-pane:has(.sd-drawer) .sd-body{padding-right:446px}
.sd-quick{display:flex;gap:8px;align-items:center;margin-bottom:12px}
.sd-quick .sd-input{flex:1}
.sd-mx{display:grid;grid-template-columns:64px repeat(6,1fr);gap:6px}
.sd-mx-colf{text-align:center;font-size:10px;color:var(--dsw-alias-label-tertiary);padding-bottom:2px}
.sd-mx-row{display:flex;align-items:center;font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.sd-mx-cell{height:46px;border-radius:6px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:14px;font-variant-numeric:tabular-nums;cursor:pointer}
.sd-mx-cell:hover{border-color:var(--dsw-alias-brand-primary)}
.sd-mx-cell[data-empty="1"]{background:transparent;border:1px dashed var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary);font-size:12px}
.sd-mx-cell[data-hot="1"]{color:var(--dsw-alias-brand-primary)}
.sd-mx-cell[data-on="1"]{border:1.5px solid var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary)}
.sd-thin{display:flex;gap:8px;flex-wrap:wrap}
.sd-thin-item{display:flex;align-items:center;gap:7px;border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-1);padding:7px 11px;font:inherit;font-size:11px;color:var(--dsw-alias-label-primary);cursor:pointer}
.sd-thin-item span{color:var(--dsw-alias-label-tertiary)}
.sd-thin-item em{font-style:normal;color:var(--dsw-alias-label-tertiary);font-size:10px}
.sd-thin-item b{color:var(--dsw-alias-brand-primary);font-weight:400;font-size:10.5px}
.sd-drawer{position:absolute;top:0;right:0;bottom:0;width:430px;background:var(--dsw-alias-bg-layer-1);border-left:1px solid var(--dsw-alias-border-l1);display:flex;flex-direction:column;z-index:5;box-shadow:-16px 0 32px rgba(0,0,0,.28)}
.sd-dw-head{display:flex;align-items:flex-start;gap:10px;padding:14px 16px 10px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.sd-dw-head b{font-size:14px}
.sd-dw-head p{font-size:10.5px;color:var(--dsw-alias-label-tertiary);margin-top:4px;line-height:1.6}
.sd-dw-head .sd-btn{margin-left:auto}
.sd-dw-body{padding:12px 16px;overflow:auto;flex:1}
.sd-dw-label{font-size:10.5px;color:var(--dsw-alias-label-tertiary);margin-bottom:8px}
.sd-hooks{display:flex;flex-wrap:wrap;gap:6px}
.sd-hook{height:27px;padding:0 11px;border-radius:6px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:11px;cursor:pointer}
.sd-hook[data-on="1"]{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent);color:var(--dsw-alias-brand-primary)}
.sd-modecards{display:flex;gap:8px;margin:0 0 12px;flex-wrap:wrap}
.sd-modecard{flex:1 1 180px;min-width:170px;display:flex;flex-direction:column;gap:2px;text-align:left;padding:10px 12px;border-radius:9px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;cursor:pointer;transition:border-color .15s,background .15s}
.sd-modecard:hover{border-color:var(--dsw-alias-border-l2)}
.sd-modecard[data-on="1"]{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent)}
.sd-modecard b{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}
.sd-modecard[data-on="1"] b{color:var(--dsw-alias-brand-primary)}
.sd-modecard s{font-size:11px;text-decoration:none;color:var(--dsw-alias-label-secondary)}
.sd-modecard em{font-size:10.5px;font-style:normal;color:var(--dsw-alias-label-tertiary)}
.sd-cands{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
.sd-cand{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);padding:10px 12px;display:flex;flex-direction:column;gap:4px}
.sd-cand b{font-size:12.5px;font-weight:600;line-height:1.5}
.sd-cand s{font-size:10.5px;color:var(--dsw-alias-label-tertiary);text-decoration:none;line-height:1.6}
.sd-cand-row{display:flex;gap:5px;align-items:center;margin-top:3px;flex-wrap:wrap}
.sd-cand-row .sd-tag[data-src="1"]{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent);max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-cand-row .sd-tag[data-warn="1"]{color:var(--dsw-alias-state-warning-primary)}
.sd-dw-tip{font-size:10px;color:var(--dsw-alias-label-tertiary);line-height:1.7;margin-top:10px}




.sd-stage-i[data-optional="1"] .sd-stage-dot{border-style:dotted;color:var(--dsw-alias-label-tertiary);opacity:.72}
.sd-stage-i[data-optional="1"] .sd-stage-x s{opacity:.72}

/* ---- 新建弹窗：时长档位 ---- */
.sd-dur{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.sd-dur-chip{height:30px;padding:0 11px;border-radius:7px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
.sd-dur-chip[data-on="1"]{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent);color:var(--dsw-alias-brand-primary)}
.sd-dur-input{width:74px;height:30px}
.sd-dur-tip{font-size:10.5px;color:var(--dsw-alias-label-tertiary);margin-top:7px;line-height:1.7}
.sd-dur-redo{margin-left:8px;border:none;background:none;color:var(--dsw-alias-brand-primary);font:inherit;font-size:10.5px;cursor:pointer;padding:0;text-decoration:underline}

/* ---- 选题池：下拉找题 ---- */
.sd-find{border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;padding:12px 14px;margin-bottom:4px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 3%,transparent)}
.sd-find-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.sd-find-lb{font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.sd-find-hint{font-size:10px;color:var(--dsw-alias-label-tertiary);margin-left:auto}
.sd-select{height:30px;padding:0 8px;border-radius:7px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;flex:0 0 auto;width:138px}
.sd-pick-chips{display:flex;gap:6px;flex-wrap:wrap}
.sd-pick-chip{height:27px;padding:0 10px;border-radius:6px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:11px;cursor:pointer}
.sd-pick-chip[data-on="1"]{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent);color:var(--dsw-alias-brand-primary)}
.sd-sec-title{font-size:10.5px;color:var(--dsw-alias-label-tertiary);margin:16px 0 9px}
.sd-idea-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.sd-icard{border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1);padding:11px 12px;display:flex;flex-direction:column;gap:5px}
.sd-icard[data-used="1"]{opacity:.62}
.sd-icard b{font-size:12.5px;font-weight:600;line-height:1.5}
.sd-icard s{font-size:10.5px;color:var(--dsw-alias-label-tertiary);text-decoration:none;line-height:1.6}
.sd-icard-ops{display:flex;gap:6px;margin-top:3px}


/* ---- 主页卡片：删除 ---- */
.sd-pcard-wrap{position:relative;display:flex}
.sd-pcard-wrap .sd-pcard{flex:1}
.sd-pcard-del{position:absolute;right:9px;top:9px;z-index:3;width:26px;height:26px;border-radius:6px;border:1px solid rgba(255,255,255,.16);background:rgba(12,9,7,.62);color:rgba(241,230,211,.72);font:inherit;font-size:15px;line-height:1;cursor:pointer;opacity:0;transition:opacity .15s}
.sd-pcard-wrap:hover .sd-pcard-del{opacity:1}
.sd-pcard-del:hover{background:rgba(201,68,45,.82);color:#fff;border-color:transparent}

/* ---- 主页项目墙 ---- */
.sd-wall{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:18px}
.sd-pcard{display:flex;flex-direction:column;padding:0;border-radius:10px;overflow:hidden;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);font:inherit;color:inherit;text-align:left;cursor:pointer}
.sd-pcard:hover{border-color:var(--dsw-alias-brand-primary)}
.sd-ph{position:relative;display:block;aspect-ratio:9/16;overflow:hidden;background:var(--dsw-alias-bg-layer-2)}
.sd-ph img{width:100%;height:100%;object-fit:cover;display:block}
.sd-ph::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,5,3,0) 45%,rgba(8,5,3,.92) 100%)}
.sd-tag{position:absolute;left:9px;top:9px;z-index:2;font-size:9.5px;padding:2px 7px;border-radius:5px;background:rgba(12,9,7,.72);color:var(--dsw-alias-label-secondary)}
.sd-tag[data-k="done"]{color:var(--dsw-alias-brand-primary);background:rgba(12,9,7,.66)}
.sd-tag[data-k="run"]{color:#e9c98d}
.sd-pt{position:absolute;left:13px;right:13px;bottom:12px;z-index:2}
.sd-pt b{display:block;font-size:15px;font-weight:600;color:#f4ead9}
.sd-pt s{display:block;font-size:10.5px;color:rgba(241,230,211,.72);text-decoration:none;margin-top:4px}
.sd-bar{display:block;height:3px;background:rgba(255,255,255,.14);margin-top:9px;border-radius:2px;overflow:hidden}
.sd-bar i{display:block;height:100%;background:var(--dsw-alias-brand-primary)}
.sd-pn{padding:9px 13px 11px;font-size:10.5px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* ---- 首页：系列与单条项目分层 ---- */
.sd-home-section{margin-bottom:24px}
.sd-section-head{display:flex;align-items:baseline;gap:10px;margin-bottom:10px}
.sd-section-head h2{font-size:13px;font-weight:650;margin:0}
.sd-section-head span{font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.sd-series-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(360px,100%),1fr));gap:14px}
.sd-series-card{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.sd-series-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 65%,var(--dsw-alias-border-l1))}
.sd-series-main{display:flex;width:100%;gap:14px;padding:13px;border:none;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.sd-series-cover{width:122px;aspect-ratio:16/9;flex:0 0 122px;border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center}
.sd-series-cover img{width:100%;height:100%;object-fit:cover;display:block}
.sd-series-glyph{font-size:28px;color:var(--dsw-alias-brand-primary);opacity:.75}
.sd-series-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
.sd-series-info b{font-size:16px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-series-info s{font-size:11px;line-height:1.5;color:var(--dsw-alias-label-tertiary);text-decoration:none;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sd-series-meta,.sd-series-counts{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.sd-series-meta em,.sd-series-counts em{font-style:normal;font-size:9.5px;padding:1px 6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-tertiary)}
.sd-series-counts em{background:transparent;padding:0 2px}
.sd-series-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;padding:0 13px 13px}
.sd-series-progress{display:flex;gap:12px;flex-wrap:wrap;align-items:center;padding:8px 0 0;color:var(--dsw-alias-label-tertiary);font-size:10.5px}
.sd-home-empty{border:1px dashed var(--dsw-alias-border-l2);border-radius:9px;padding:18px;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:1.7}
.sd-ep-tag{display:inline-block;margin-right:6px;font-size:9px;padding:1px 5px;border-radius:4px;background:rgba(255,255,255,.12);color:rgba(241,230,211,.78);vertical-align:1px}
.sd-attach-list{display:flex;flex-direction:column;gap:7px;max-height:48vh;overflow:auto;margin-top:12px}

/* ---- 系列 → 通道 → 分集（2026-12 三层版式） ---- */
.sd-group-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(330px,100%),1fr));gap:16px}
.sd-gcard{display:flex;flex-direction:column;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:13px;background:var(--dsw-alias-bg-layer-1);overflow:hidden;font:inherit;color:inherit;text-align:left;cursor:pointer}
.sd-gcard:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 62%,var(--dsw-alias-border-l1))}
.sd-gcover{position:relative;display:block;aspect-ratio:16/9;overflow:hidden;background:var(--dsw-alias-bg-layer-2)}
.sd-gcover img{width:100%;height:100%;object-fit:cover;display:block}
.sd-gcover::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,5,3,.52) 0%,rgba(8,5,3,0) 40%,rgba(8,5,3,.9) 100%)}
.sd-gcover .sd-series-glyph{display:flex;width:100%;height:100%;align-items:center;justify-content:center}
.sd-gdone{position:absolute;left:11px;top:11px;z-index:2;font-size:10px;padding:2px 8px;border-radius:999px;background:rgba(12,9,7,.66);color:var(--dsw-alias-label-secondary)}
.sd-gdone i{display:inline-block;width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-brand-primary);margin-right:5px;vertical-align:1px}
.sd-grecent{position:absolute;right:12px;bottom:10px;z-index:2;font-size:9.5px;color:rgba(241,230,211,.7)}
.sd-gbody{display:flex;flex-direction:column;gap:6px;padding:13px 14px 0}
.sd-gname{display:flex;align-items:center;gap:8px;font-size:16px;font-weight:650;color:var(--dsw-alias-label-primary)}
.sd-gname em{margin-left:auto;font-style:normal;font-size:13px;color:var(--dsw-alias-label-tertiary)}
.sd-gbrief{font-size:11px;line-height:1.55;color:var(--dsw-alias-label-tertiary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:34px}
.sd-gchips{display:flex;flex-wrap:wrap;gap:7px;padding:2px 14px 12px}
.sd-gchip{display:inline-flex;align-items:center;gap:6px;font-size:10px;padding:3px 9px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.sd-gchip i{width:6px;height:6px;border-radius:50%;display:block}
.sd-gchip s{text-decoration:none;color:var(--dsw-alias-label-tertiary)}
.sd-gchip[data-empty="1"]{background:transparent;border:1px dashed var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary)}
.sd-gfoot,.sd-sfoot{display:flex;align-items:center;gap:10px;padding:9px 14px 11px;border-top:1px solid var(--dsw-alias-border-l1);font-size:10px;color:var(--dsw-alias-label-tertiary)}
.sd-gfoot .line,.sd-sfoot .line{flex:1;height:1px;background:var(--dsw-alias-border-l1)}

.sd-loose{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:2px 22px}
.sd-lrow{display:flex;align-items:center;gap:11px;padding:7px 6px;border:none;border-radius:8px;background:transparent;font:inherit;color:inherit;text-align:left;cursor:pointer}
.sd-lrow:hover{background:var(--dsw-alias-bg-layer-2)}
.sd-lthumb{width:64px;height:36px;flex:0 0 64px;border-radius:5px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary);font-size:9px}
.sd-lthumb img{width:100%;height:100%;object-fit:cover;display:block}
.sd-ltext{min-width:0;flex:1}
.sd-ltext b{display:block;font-size:12px;font-weight:560;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-ltext s{display:block;font-size:10px;color:var(--dsw-alias-label-tertiary);text-decoration:none;margin-top:2px}
.sd-lgo{color:var(--dsw-alias-label-tertiary);font-size:12px}

.sd-chsec{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);margin-bottom:12px;overflow:hidden}
.sd-chhead{display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.sd-chdot{width:7px;height:7px;border-radius:50%;flex:0 0 7px}
.sd-chname{font-size:13px;font-weight:620}
.sd-chspec{display:flex;gap:9px;flex-wrap:wrap;font-size:10px;color:var(--dsw-alias-label-tertiary);min-width:0}
.sd-chacts{margin-left:auto;display:flex;gap:7px}
.sd-ep{display:flex;align-items:center;gap:13px;padding:11px 14px;border-top:1px solid color-mix(in srgb,var(--dsw-alias-border-l1) 70%,transparent);cursor:pointer}
.sd-chhead + .sd-ep{border-top:none}
.sd-ep:hover{background:var(--dsw-alias-bg-layer-2)}
.sd-epthumb{width:108px;height:61px;flex:0 0 108px;border-radius:7px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary);font-size:10px}
.sd-epthumb[data-tall="1"]{width:54px;height:61px;flex-basis:54px}
.sd-epthumb img{width:100%;height:100%;object-fit:cover;display:block}
.sd-epmain{min-width:0;flex:1}
.sd-epno{display:block;font-size:9.5px;color:var(--dsw-alias-label-tertiary);letter-spacing:.06em;margin-bottom:3px}
.sd-eptitle{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-epmeta{display:flex;gap:9px;flex-wrap:wrap;margin-top:5px}
.sd-epmeta em{font-style:normal;font-size:10px;color:var(--dsw-alias-label-tertiary)}
.sd-epacts{display:flex;gap:7px;flex-shrink:0}
.sd-epempty{padding:14px;font-size:11px;color:var(--dsw-alias-label-tertiary)}
.sd-addch{border:1px dashed var(--dsw-alias-border-l2);background:transparent;border-radius:10px;padding:11px;margin-bottom:2px;font:inherit;font-size:11px;color:var(--dsw-alias-label-tertiary);cursor:pointer}
.sd-addch:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}
.sd-gset{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);margin-top:14px}
/* 系列页：外面这层壳就是「系列」，通道是壳里的分区，滚的时候系列名钉在顶上 */
.sd-series-page{padding-top:14px}
.sd-shell{border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1)}
.sd-shell-head{position:sticky;top:0;z-index:5;padding:12px 18px 13px;border-bottom:1px solid var(--dsw-alias-border-l1);border-radius:14px 14px 0 0;background:var(--dsw-alias-bg-layer-1);box-shadow:0 12px 18px -18px rgba(0,0,0,.9)}
.sd-crumb{border:0;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:12px;padding:0 0 7px;cursor:pointer}
.sd-crumb:hover{color:var(--dsw-alias-label-primary)}
.sd-shell-titlerow{display:flex;align-items:center;gap:12px}
.sd-shell-titlerow .sd-h1{margin-right:auto}
.sd-shell-body{padding:4px 18px 16px}
.sd-shell .sd-section-head{margin:12px 0 2px}
.sd-shell .sd-chsec{border:0;border-top:1px solid var(--dsw-alias-border-l1);border-radius:0;background:transparent;margin:0;padding:12px 0 12px}
.sd-shell .sd-addch{margin-top:12px}
.sd-shell .sd-gset{border:0;border-top:1px solid var(--dsw-alias-border-l1);border-radius:0;background:transparent;margin-top:4px;padding-top:14px}
.sd-series-page>.sd-foot{margin-top:10px}
.sd-gset-head{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.sd-gset-head b{font-size:12px;font-weight:620;color:var(--dsw-alias-label-primary)}
.sd-gset-grid{display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr;gap:16px;padding:12px 14px 14px}
.sd-gset-f{font-size:9.5px;color:var(--dsw-alias-label-tertiary);min-width:0}
.sd-gset-v{margin-top:4px;font-size:11.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis}
.sd-foot{display:flex;align-items:center;gap:14px;margin-top:auto;padding:14px 2px 0;font-size:10px;color:var(--dsw-alias-label-tertiary);flex-wrap:wrap}

/* ---- 全局页：人物库 / 发布 / 数据 ---- */
.sd-facegrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:12px}
.sd-facecard{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1);font:inherit;color:inherit;cursor:pointer;text-align:left}
.sd-facecard:hover{border-color:var(--dsw-alias-brand-primary)}
.sd-faceimg{width:100%;aspect-ratio:1;border-radius:7px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);display:flex;align-items:center;justify-content:center;margin-bottom:5px;color:var(--dsw-alias-label-tertiary)}
.sd-faceimg img{width:100%;height:100%;object-fit:cover;display:block}
.sd-facecard b{font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.sd-facecard s{font-size:10.5px;color:var(--dsw-alias-label-tertiary);text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.sd-facecard em{font-style:normal;font-size:10px;color:var(--dsw-alias-label-tertiary)}
.sd-rows{display:flex;flex-direction:column;gap:6px}
.sd-rowitem{display:flex;align-items:center;gap:12px;padding:9px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}
.sd-rowitem-t{flex:1;font-size:12.5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-rowitem-m{font-size:11px;color:var(--dsw-alias-label-tertiary);white-space:nowrap}
.sd-statgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:16px}
.sd-stat{padding:11px 13px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1)}
.sd-stat b{display:block;font-size:10px;font-weight:400;color:var(--dsw-alias-label-tertiary);letter-spacing:.1em;margin-bottom:6px}
.sd-stat s{font-size:18px;text-decoration:none;font-variant-numeric:tabular-nums}

/* ---- 阶段轨道 ---- */
.sd-stage{display:flex;align-items:flex-start;padding:2px 0 0;border-bottom:1px solid var(--dsw-alias-border-l1);margin-top:2px}
.sd-stage-i{display:flex;align-items:flex-start;gap:9px;border:none;background:transparent;font:inherit;cursor:pointer;padding:6px 0 10px;width:126px;flex:0 0 auto;text-align:left}
.sd-stage-i:disabled{cursor:not-allowed;opacity:.5}
.sd-stage-i:hover .sd-stage-x b{color:var(--dsw-alias-label-secondary)}
.sd-stage-dot{width:22px;height:22px;border-radius:50%;flex:0 0 22px;display:flex;align-items:center;justify-content:center;font-size:11px;border:1.5px dashed var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary);line-height:1}
.sd-stage-i[data-done="1"] .sd-stage-dot{background:var(--dsw-alias-brand-primary);border:1.5px solid var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:700}
.sd-stage-i[data-on="1"] .sd-stage-dot{border-style:solid;border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.sd-stage-i[data-on="1"][data-done="1"] .sd-stage-dot{color:var(--dsw-alias-bg-base)}
.sd-stage-x{display:flex;flex-direction:column;gap:2px;padding-top:1px;min-width:0}
.sd-stage-x b{font-size:12.5px;font-weight:400;color:var(--dsw-alias-label-tertiary);white-space:nowrap}
.sd-stage-i[data-done="1"] .sd-stage-x b{color:var(--dsw-alias-label-secondary)}
.sd-stage-i[data-on="1"] .sd-stage-x b{color:var(--dsw-alias-label-primary);font-weight:600}
.sd-stage-x s{font-size:10px;color:var(--dsw-alias-label-tertiary);text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:96px}
.sd-stage-l{flex:1;height:1px;background:var(--dsw-alias-border-l2);margin:17px 4px 0 0;min-width:10px}

/* ---- 悬浮任务卡：浮在右下角，切页、滚动都不丢 ---- */
.sd-job{position:absolute;right:18px;bottom:16px;z-index:40;width:300px;max-width:calc(100vw - 24px);box-sizing:border-box;display:flex;flex-direction:column;gap:8px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 92%,transparent);box-shadow:0 14px 36px rgba(0,0,0,.36);backdrop-filter:blur(10px);font-size:12px;animation:sd-job-in .18s ease-out}
@keyframes sd-job-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.sd-job[data-kind="error"]{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 55%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,var(--dsw-alias-bg-layer-2))}
.sd-job-head{display:flex;align-items:center;gap:8px;min-width:0}
.sd-job-spin{width:14px;height:14px;flex:0 0 14px;border-radius:50%;border:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 26%,transparent);border-top-color:var(--dsw-alias-brand-primary);animation:sd-spin .8s linear infinite}
.sd-job-spin[data-kind="error"]{display:flex;align-items:center;justify-content:center;border:none;animation:none;color:var(--dsw-alias-state-error-primary);font-weight:700;font-size:13px;line-height:1}
.sd-job-spin[data-kind="error"]::before{content:'!'}
@keyframes sd-spin{to{transform:rotate(360deg)}}
.sd-job-t{flex:1;min-width:0;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12.5px}
.sd-job-bar{position:relative;height:6px;border-radius:3px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.sd-job-bar i{display:block;height:100%;border-radius:3px;background:var(--dsw-alias-brand-primary);transition:width .3s ease}
.sd-job-bar[data-run="1"]::after{content:'';position:absolute;inset:0;background:linear-gradient(100deg,transparent 20%,rgba(255,255,255,.35) 50%,transparent 80%);transform:translateX(-100%);animation:sd-shimmer 1.6s ease-in-out infinite}
@keyframes sd-shimmer{to{transform:translateX(100%)}}
.sd-job-err{color:var(--dsw-alias-state-error-primary);white-space:normal;line-height:1.4;font-size:11.5px;word-break:break-word}
.sd-job-foot{display:flex;align-items:center;gap:8px;min-width:0;color:var(--dsw-alias-label-tertiary);font-size:11.5px;white-space:nowrap}
.sd-job-m{color:var(--dsw-alias-label-tertiary);white-space:nowrap}
.sd-job-pct{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary);font-weight:600}
.sd-job .sd-stop{margin-left:0}
/* 单件任务的往返进度条：没有分母，只表示「还在跑」 */
.sd-job-bar[data-indet="1"] i{width:32%;animation:sd-indet 1.15s ease-in-out infinite}
@keyframes sd-indet{0%{transform:translateX(-110%)}100%{transform:translateX(330%)}}


/* ---- 界面配色：工作台暖调（墨褐 + 暖金） ---- */
.sd-root[data-theme="warm"]{
  --dsw-alias-bg-base:#16110d;
  --dsw-alias-bg-layer-1:#1c1611;
  --dsw-alias-bg-layer-2:#261e16;
  --dsw-alias-bg-layer-3:#31271c;
  --dsw-alias-bg-overlay:#1f1813;
  --dsw-alias-label-primary:#f1e6d3;
  --dsw-alias-label-secondary:#b6a48c;
  --dsw-alias-label-tertiary:#82725f;
  --dsw-alias-border-l1:#3a2d22;
  --dsw-alias-border-l2:#2b2219;
  --dsw-alias-brand-primary:#d9a441;
  --dsw-alias-link:#d9a441;
  --dsw-alias-button-primary-fill:#d9a441;
  --dsw-alias-button-primary-hover:#e3b357;
  --dsw-alias-interactive-bg-hover:#2d241a;
  --dsw-alias-state-success-primary:#7fa46f;
  --dsw-alias-state-error-primary:#d4614a;
  --dsw-alias-state-error-base:#c9442d;
  --dsw-alias-state-warn-primary:#d9a441;
  --dsw-alias-state-idle-primary:#82725f;
  --dsw-specific-sidebar-fill:#1c1611;
  --dsw-specific-menu:#251e17
}
.sd-root[data-theme="warm"] .sd-btn[data-kind="primary"]{color:#1a130c}
.sd-root[data-theme="warm"] .sd-danger,
.sd-root[data-theme="warm"] .sd-error{color:#e0836b}

/* ---- 界面配色：跟随 DSH（宿主变量没传进插件，这里按 DSH 深色中性配色给一套） ---- */
.sd-root[data-theme="dsh"]{
  --dsw-alias-bg-base:#1b1c20;
  --dsw-alias-bg-layer-1:#202227;
  --dsw-alias-bg-layer-2:#262a31;
  --dsw-alias-bg-layer-3:#2e333b;
  --dsw-alias-bg-overlay:#202227;
  --dsw-alias-label-primary:#e9eaee;
  --dsw-alias-label-secondary:#a9aeb7;
  --dsw-alias-label-tertiary:#7b818b;
  --dsw-alias-border-l1:#343941;
  --dsw-alias-border-l2:#2a2f36;
  --dsw-alias-brand-primary:#6c9dff;
  --dsw-alias-link:#6c9dff;
  --dsw-alias-button-primary-fill:#4f8bf5;
  --dsw-alias-button-primary-hover:#6299f7;
  --dsw-alias-interactive-bg-hover:#2b3038;
  --dsw-alias-state-success-primary:#63bf85;
  --dsw-alias-state-error-primary:#e0725f;
  --dsw-alias-state-error-base:#d4553f;
  --dsw-alias-state-warn-primary:#d9a441;
  --dsw-alias-state-idle-primary:#7b818b;
  --dsw-specific-sidebar-fill:#202227;
  --dsw-specific-menu:#262a31
}
.sd-root[data-theme="dsh"] .sd-btn[data-kind="primary"]{color:#fff}
.sd-root[data-theme="dsh"] .sd-danger,
.sd-root[data-theme="dsh"] .sd-error{color:#ef8a76}

/* ---- 故事层 v3（移植 docs/design-story-v3/mockup.html）：主页故事行 / 系列页故事行 / 故事页平台矩阵 ----
   mockup 的 --bg/--line/--label/--brand/--ok/--warn 一律换成宿主 --dsw-alias-* 别名，跟着主题走；
   平台圆点颜色不写死在 CSS 里 —— JS 取 CHANNEL_META（bili/yt/xhs/x 各有各的色），这里只给「未点亮」的底色。 */
.sd-stories{display:flex;flex-direction:column;gap:5px;margin-top:2px}
.sd-storyline{display:flex;align-items:center;gap:8px;min-width:0;padding:5px 7px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);border:1px solid transparent;cursor:pointer}
.sd-storyline:hover{border-color:var(--dsw-alias-border-l1)}
.sd-storyline:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.sd-sthumb{width:30px;height:30px;flex:0 0 30px;border-radius:5px;object-fit:cover;background:var(--dsw-alias-bg-layer-3);display:block}
.sd-stitle{flex:1;min-width:0;font-size:11.5px;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-plats{display:flex;gap:4px;align-items:center;flex:0 0 auto}
.sd-pd{width:7px;height:7px;flex:0 0 7px;border-radius:50%;background:var(--dsw-alias-bg-layer-3);border:1px solid var(--dsw-alias-border-l1);box-sizing:border-box}
.sd-stmeta{flex:0 0 auto;font-size:10px;color:var(--dsw-alias-label-tertiary);white-space:nowrap}

/* 系列页：一个故事一行，左双封面、中母版状态、右平台状态列 */
.sd-storyrow{display:flex;align-items:center;gap:13px;margin-bottom:8px;padding:10px;border-radius:10px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l2);cursor:pointer}
.sd-storyrow:hover{border-color:var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-3)}
.sd-cover16{width:112px;height:63px;flex:0 0 112px;border-radius:7px;object-fit:cover;background:var(--dsw-alias-bg-layer-3);display:block}
.sd-cover9{width:44px;height:78px;flex:0 0 44px;border-radius:6px;object-fit:cover;background:var(--dsw-alias-bg-layer-3);display:block}
.sd-stmain{flex:1;min-width:0}
.sd-stitle2{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-primary)}
/* 副标题（母版 topic）压在故事名后面，字重和字号都退一档，别和标题抢 */
.sd-stitle2 .sd-sub2{font-size:11px;font-weight:400;color:var(--dsw-alias-label-tertiary)}
.sd-sdesc{font-size:11px;color:var(--dsw-alias-label-secondary);margin-top:5px;line-height:1.5}
.sd-masterline{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-top:7px;font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
/* pill 四档：默认绿（过审/已发布），wait 琥珀，idle/gray 是没开工的灰 */
.sd-pill{height:18px;padding:0 7px;border-radius:5px;font-size:10px;display:inline-flex;align-items:center;gap:4px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 14%,transparent);color:var(--dsw-alias-state-success-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-state-success-primary) 22%,transparent)}
.sd-pill[data-tone="wait"]{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 13%,transparent);color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 24%,transparent)}
.sd-pill[data-tone="idle"]{background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--dsw-alias-label-secondary);border-color:var(--dsw-alias-border-l2)}
.sd-pill[data-tone="gray"]{background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);color:var(--dsw-alias-label-tertiary);border-color:var(--dsw-alias-border-l2)}
.sd-platcol{display:flex;flex-direction:column;gap:5px;flex:0 0 152px}
.sd-platrow{display:flex;align-items:center;gap:6px;font-size:10.5px;color:var(--dsw-alias-label-secondary)}
.sd-platrow .nm{width:52px;color:var(--dsw-alias-label-tertiary)}
.sd-platrow .sd-st{margin-left:auto;font-size:9.5px;color:var(--dsw-alias-label-tertiary)}
.sd-platrow .sd-st[data-tone="ok"]{color:var(--dsw-alias-state-success-primary)}
.sd-platrow .sd-st[data-tone="wait"]{color:var(--dsw-alias-state-warn-primary)}
.sd-platrow .sd-st[data-tone="idle"]{color:var(--dsw-alias-label-tertiary)}
.sd-go{flex:0 0 auto;font-size:13px;color:var(--dsw-alias-label-tertiary)}

/* 故事页：顶部母版卡 + 下面四格平台矩阵（下一阶段的 StoryView 直接用） */
.sd-master{display:flex;align-items:center;gap:16px;margin-bottom:14px;padding:14px 15px;border:1px solid var(--dsw-alias-border-l2);border-radius:13px;background:var(--dsw-alias-bg-layer-1)}
.sd-m16{width:196px;height:110px;flex:0 0 196px;border-radius:8px;object-fit:cover;background:var(--dsw-alias-bg-layer-3);display:block}
.sd-m9{width:62px;height:110px;flex:0 0 62px;border-radius:7px;object-fit:cover;background:var(--dsw-alias-bg-layer-3);display:block}
.sd-m9wrap{display:flex;flex-direction:column;gap:6px;align-items:center}
.sd-m9wrap span{font-size:9.5px;color:var(--dsw-alias-label-tertiary)}
.sd-mtitle{display:flex;align-items:center;gap:9px;flex-wrap:wrap;font-size:15px;font-weight:650;color:var(--dsw-alias-label-primary)}
.sd-mdesc{font-size:11.5px;color:var(--dsw-alias-label-secondary);margin-top:6px;line-height:1.55}
.sd-mrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:9px;font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.sd-macts{margin-left:auto;display:flex;flex-direction:column;gap:8px;align-items:flex-end;flex:0 0 auto}
.sd-mgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr));gap:13px}
/* .sd-pcard 已经是主页项目墙那张卡：故事页平台卡必须挂在 .sd-mgrid 里才拿到这套样式 */
.sd-mgrid>.sd-pcard{display:flex;flex-direction:column;padding:0;cursor:default;border-color:var(--dsw-alias-border-l2);border-radius:12px}
.sd-mgrid>.sd-pcard[data-locked="1"]{opacity:.62}
.sd-phead{display:flex;align-items:center;gap:7px;padding:10px 12px;border-bottom:1px solid var(--dsw-alias-border-l2)}
.sd-phead b{font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-primary)}
.sd-phead .mode{margin-left:auto;font-size:9.5px;color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l2);border-radius:4px;padding:1px 6px}
.sd-pbody{padding:11px 12px 12px;display:flex;flex-direction:column;gap:9px;flex:1}
.sd-pthumbs{display:flex;gap:7px}
.sd-pthumb{width:100%;border-radius:6px;object-fit:cover;background:var(--dsw-alias-bg-layer-3);display:block}
.sd-pthumb[data-ratio="16"]{aspect-ratio:16/9}
.sd-pthumb[data-ratio="9"]{aspect-ratio:9/16;width:62px}
.sd-pname{font-size:12px;color:var(--dsw-alias-label-primary);line-height:1.45}
.sd-pspec{display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:10px;color:var(--dsw-alias-label-tertiary)}
.sd-pspec .kb{background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l2);border-radius:4px;padding:0 5px}
.sd-pcopy{font-size:10.5px;color:var(--dsw-alias-label-secondary);line-height:1.5;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l2);border-radius:7px;padding:7px 8px}
.sd-pcopy .h{font-size:9.5px;color:var(--dsw-alias-label-tertiary);letter-spacing:.04em}
.sd-pfoot{margin-top:auto;display:flex;align-items:center;gap:7px;padding-top:8px;border-top:1px solid var(--dsw-alias-border-l2);font-size:10px;color:var(--dsw-alias-label-tertiary)}
.sd-pfoot .sd-btn{margin-left:auto}
.sd-lockmsg{border:1px dashed var(--dsw-alias-border-l1);border-radius:8px;padding:10px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:10.5px;line-height:1.6}
.sd-noteline{margin-top:12px;font-size:10.5px;color:var(--dsw-alias-label-tertiary);line-height:1.7}
/* 母版卡中间那栏要能被两侧挤窄（封面宽、按钮固定），不给 flex:1 会塌成一条 */
.sd-minfo{flex:1;min-width:0}
/* 文案摘录压成三行：平台卡等高排，长文案把格子撑得参差不齐就不好看了 */
.sd-pcopy .txt{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
/* 页脚状态条：过审状态 + 成片数 + 待派生数，一排小圆点跟 mockup 对齐 */
.sd-statusline{margin-top:14px;padding-top:11px;border-top:1px solid var(--dsw-alias-border-l1);display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:10.5px;color:var(--dsw-alias-label-tertiary)}
.sd-statusline .sd-review-dot{margin-top:0}
.sd-statusline .sp{flex:1}

/* 派生选择弹窗的三行（YouTube / 小红书 / X）：一行一个平台，状态和按钮都在行里 */
.sd-derow{display:flex;align-items:center;gap:9px;padding:10px 0;border-top:1px solid var(--dsw-alias-border-l1)}
.sd-derow:first-of-type{border-top:none}
.sd-derow .nm{font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-primary)}
.sd-derow .sd-pill{margin-left:auto}
.sd-derow .sd-btn{flex:0 0 auto}

/* 审一遍弹窗：外壳复用 sd-dialog，行样式单独一套，别和稿子体检的 sd-audit-* 混了 */
.sd-review-list{display:flex;flex-direction:column;margin-top:10px;max-height:56vh;overflow:auto}
.sd-review-row{display:flex;gap:9px;align-items:flex-start;padding:9px 2px;border-top:1px solid var(--dsw-alias-border-l1)}
.sd-review-row:first-child{border-top:none}
.sd-review-dot{width:7px;height:7px;border-radius:50%;margin-top:6px;flex:none;background:var(--dsw-alias-label-tertiary)}
.sd-review-dot[data-level="error"]{background:var(--dsw-alias-state-error-primary)}
.sd-review-dot[data-level="warn"]{background:var(--dsw-alias-state-warn-primary)}
.sd-review-dot[data-level="ok"]{background:var(--dsw-alias-state-success-primary)}
.sd-review-main{flex:1;min-width:0}
.sd-review-title{font-size:12.5px;font-weight:600}
.sd-review-detail{font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary);margin-top:2px}
.sd-review-acts{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}

`

    // ------------------------------------------------------------------ 工具

    async function api(path, options) {
      // 必须有超时：服务重启或网络挂起时 fetch 会永远 pending，
      // 而 saveInfo 里 await 一个永不返回的 promise，界面就彻底没反应了。
      // 默认 60 秒；少数确实要等模型跑完的同步接口（助手对话、通道检测）单独放宽。
      const { timeoutMs = 60_000, ...init } = options ?? {}
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      let response
      try {
        response = await fetch(`${API}/${path}`, {
          headers: { 'content-type': 'application/json' },
          signal: controller.signal,
          ...init,
        })
      } catch (err) {
        clearTimeout(timer)
        if (err?.name === 'AbortError') {
          throw new Error(`请求超时（${Math.round(timeoutMs / 1000)} 秒）：服务可能正在忙，稍后再试`)
        }
        throw err
      }
      clearTimeout(timer)
      let body = null
      try {
        body = await response.json()
      } catch {
        body = null
      }
      if (!response.ok) {
        const error = new Error(body?.error || `请求失败（HTTP ${response.status}）`)
        // 状态码和响应体挂在错误上：故事页靠 404 认「故事没了」，
        // 过审 409 要拿 body.review 把弹窗里的体检条刷成服务端那份最新的
        error.status = response.status
        error.body = body
        throw error
      }
      // 200 却不是 JSON（代理错误页、SPA 回退）：当成功返回会让调用方拿到 null 直接崩
      if (body === null || typeof body !== 'object') throw new Error('服务返回的不是 JSON：插件服务可能没就绪')
      return body
    }

    const post = (path, payload, options) => api(path, { method: 'POST', body: JSON.stringify(payload ?? {}), ...options })

    /** version 用来破缓存：同名图片重出后 URL 跟着变，浏览器才会真去重新取。 */
    function mediaUrl(itemId, rel, version) {
      const url = `${API}/media/${itemId}/${String(rel).split('/').map(encodeURIComponent).join('/')}`
      return version ? `${url}?v=${version}` : url
    }

    /** 背景音乐试听地址：文件名在 assets/bgm/ 里，单独走 /bgm/ 路由。 */
    function bgmUrl(name) {
      return `${API}/bgm/${encodeURIComponent(name)}`
    }

    /** 成片版本号：重合成后 URL 要变，否则 <video> 会继续放旧片。 */
    function renderStamp(item) {
      return item.render?.at ? Date.parse(item.render.at) : undefined
    }

    function formatTimestamp(value) {
      const total = Math.max(0, Math.round(Number(value) || 0))
      const h = Math.floor(total / 3600)
      const m = Math.floor((total % 3600) / 60)
      const s = total % 60
      return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
    }

    function formatSecs(value) {
      const total = Math.max(0, Math.round(Number(value) || 0))
      const minutes = Math.floor(total / 60)
      const secs = total % 60
      return minutes ? `${minutes} 分 ${secs} 秒` : `${secs} 秒`
    }

    function stageIndex(stageId, stages) {
      const index = stages.findIndex(row => row.id === stageId)
      return index < 0 ? 0 : index
    }

    // ------------------------------------------------------------------ 图标

    function DeskIcon({ size = 18 }) {
      // 场记板线稿：侧栏 16px / 页头 17px 共用；实心 currentColor，小尺寸不靠细描边
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'currentColor',
        'aria-hidden': true, style: { display: 'block' },
      },
      h('rect', { x: 2.5, y: 4.2, width: 17.6, height: 2.9, rx: 1.3, transform: 'rotate(-15 11.3 5.7)' }),
      h('path', {
        fillRule: 'evenodd',
        d: 'M5.5 9.6 H18.5 C19.66 9.6 20.6 10.54 20.6 11.7 V18.3 C20.6 19.46 19.66 20.4 18.5 20.4 H5.5 C4.34 20.4 3.4 19.46 3.4 18.3 V11.7 C3.4 10.54 4.34 9.6 5.5 9.6 Z M9.3 12.3 H10.7 V16.6 H9.3 Z M11.7 11.3 H13.1 V17.6 H11.7 Z M14.1 12.3 H15.5 V16.6 H14.1 Z',
      }))
    }

    /** 底部两个入口的图标：回收站复用 NAV_ICONS，齿轮复用设置页那个。 */
    function DeskIcon2({ name }) {
      return h('span', { className: 'sd-foot-ico' }, name === 'gear' ? h(GearIcon) : h(NavIcon, { name }))
    }

    function GearIcon() {
      return h('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true, style: { display: 'block' } },
        h('circle', { cx: 12, cy: 12, r: 3 }),
        h('path', { d: 'M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.7 9a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z' }))
    }

    // ------------------------------------------------------------------ 主组件

    function StoryDesk() {
      const [data, setData] = useState(null)
      const [error, setError] = useState(null)
      const [currentId, setCurrentId] = useState(null)
      const [creating, setCreating] = useState(false)
      const [settingsOpen, setSettingsOpen] = useState(false)
      const [busy, setBusy] = useState(false)
      const [notice, setNotice] = useState(null)
      const [pendingDelete, setPendingDelete] = useState(null)
      const [deletingBusy, setDeletingBusy] = useState(false)
      const [trashOpen, setTrashOpen] = useState(false)
      const [view, setView] = useState('home')
      const [topicAnchor, setTopicAnchor] = useState(null)
      const [projectTab, setProjectTab] = useState(null)
      // 现在是「系列 id」，也可能是未归组通道的 `solo:<seriesId>`
      const [currentSeriesId, setCurrentSeriesId] = useState(null)
      // 故事页当前打开的故事；storyDialog 是「新建故事」弹窗（null = 关着，
      // 开着时带 group —— 系列页打开就把当前系列预选进弹窗，主页打开则由用户自己选）
      const [currentStoryId, setCurrentStoryId] = useState(null)
      const [storyDialog, setStoryDialog] = useState(null)
      // 「＋ 新建系列…」两步不原子（先建系列再建故事）：故事那步失败时系列已经落盘，
      // 弹窗还开着，重试要复用刚建的那个，别每次失败都多一个空系列
      const newGroupRef = useRef(null)
      // 系列弹窗（改名/简介/母题）；通道弹窗（加通道、改通道规格）分开
      const [groupDialog, setGroupDialog] = useState(null)
      const [channelDialog, setChannelDialog] = useState(null)
      const [attachingSeries, setAttachingSeries] = useState(null)
      const [creatingForSeries, setCreatingForSeries] = useState(null)
      // 从选题池点「用它开项目」时，把标题带进新建弹窗
      const [newTopic, setNewTopic] = useState('')
      const [newIdea, setNewIdea] = useState(null)
      const [chatOpen, setChatOpen] = useState(true)
      const [chatInput, setChatInput] = useState('')
      const [sending, setSending] = useState(false)
      const timer = useRef(null)
      // 轮询和手动刷新会同时存在：只让最后一次请求的响应落到页面上，旧响应晚回来不能盖新数据
      const loadSeq = useRef(0)
      // 同一时刻只让一个 /state 在路上：服务端忙时响应可能超过轮询间隔，叠加请求只会越等越慢
      const loadInFlight = useRef(false)
      // 故事平台状态（/story list 的 states）：系列页右列的「已发布 / 2 集 / 待派生」都从这里来。
      // 只有系列页在场时才拉 —— 别的视图（含轮询期间）不该为它多发请求。
      const [storyStates, setStoryStates] = useState({})
      const storyStatesSeq = useRef(0)
      const wantStoryStates = useRef(false)
      const refreshStoryStates = useCallback(async () => {
        if (!wantStoryStates.current) return
        const seq = ++storyStatesSeq.current
        try {
          const result = await post('story', { op: 'list' })
          // 旧响应晚回来不能盖掉新响应：和 /state 一样按序号放行
          if (seq !== storyStatesSeq.current || !result?.states) return
          setStoryStates(result.states)
        } catch {
          // 状态拉不到就先用 items 兜底估算（见 storyPlatformStateOf），不打断页面
        }
      }, [])

      const load = useCallback(async () => {
        const seq = ++loadSeq.current
        loadInFlight.current = true
        try {
          const next = await api('state')
          if (seq !== loadSeq.current) return null
          setData(next)
          setError(null)
          setCurrentId(prev => {
            if (prev && next.items.some(row => row.id === prev)) return prev
            return next.items[0]?.id ?? null
          })
          // /state 回来顺手刷一次平台状态：run()（过审 / 派生）走的也是这条路，
          // 不刷的话右列会停在操作前的旧文案上
          refreshStoryStates()
          return next
        } catch (err) {
          if (seq !== loadSeq.current) return null
          setError(err.message)
          return null
        } finally {
          loadInFlight.current = false
        }
      }, [])

      useEffect(() => { load() }, [load])

      // 进系列页（或换了一个系列）就拉一次平台状态；离开系列页就不再发这个请求
      useEffect(() => {
        wantStoryStates.current = view === 'series'
        if (view !== 'series') return
        refreshStoryStates()
      }, [view, currentSeriesId, refreshStoryStates])

      const anyRunning = Boolean(data?.items?.some(row => row.task?.running))
      useEffect(() => {
        if (!anyRunning) {
          if (timer.current) { clearInterval(timer.current); timer.current = null }
          return undefined
        }
        if (timer.current) return undefined
        timer.current = setInterval(() => {
          if (loadInFlight.current) return
          load()
        }, 1500)
        return () => {
          if (timer.current) { clearInterval(timer.current); timer.current = null }
        }
      }, [anyRunning, load])

      // 界面配色：点一下立即生效。localStorage 优先——host 没重启时不认这个键，写进 state 也被过滤
      const [theme, setTheme] = useState('warm')
      const chooseTheme = useCallback(value => {
        const next = value === 'dsh' ? 'dsh' : 'warm'
        setTheme(next)
        try { window.localStorage.setItem('spd-theme', next) } catch { /* 存不进也不影响本次 */ }
      }, [])
      useEffect(() => {
        let stored = null
        try { stored = window.localStorage.getItem('spd-theme') } catch { stored = null }
        if (stored === 'warm' || stored === 'dsh') { setTheme(stored); return }
        const fromSettings = data?.settings?.theme
        if (fromSettings === 'warm' || fromSettings === 'dsh') setTheme(fromSettings)
      }, [data?.settings?.theme])

      const current = useMemo(
        () => data?.items?.find(row => row.id === currentId) ?? null,
        [data, currentId],
      )
      const groupViews = useMemo(
        () => seriesGroupsView(data?.groups ?? [], data?.series ?? [], data?.items ?? [], data?.stories ?? []),
        [data, data?.stories],
      )
      const currentSeries = useMemo(
        () => groupViews.find(row => row.id === currentSeriesId) ?? null,
        [groupViews, currentSeriesId],
      )

      const run = useCallback(async (path, payload, label) => {
        setBusy(true)
        setNotice(null)
        try {
          const result = await post(path, payload)
          if (result?.skipped) setNotice(result.message || '本次没有需要执行的项目')
          else if (label) setNotice(label)
          await load()
        } catch (err) {
          setNotice({ tone: 'error', text: err.message })
        } finally {
          setBusy(false)
        }
      }, [load])

      const sendChat = useCallback(async () => {
        const text = chatInput.trim()
        if (!text || sending) return
        setChatInput('')
        setSending(true)
        setNotice(null)
        // 先把用户这句显示出来，别让它等请求回来才出现
        setData(prev => (prev
          ? { ...prev, chat: [...(prev.chat ?? []), { id: `local-${Date.now()}`, role: 'user', text, at: new Date().toISOString() }] }
          : prev))
        try {
          // 助手对话要调模型，慢通道常常超过默认的 60 秒：客户端多等一会儿，
          // 让服务端 180 秒的上限先说话，别把「还在生成」误报成「服务重启」。
          const result = await post('chat', { itemId: currentId, message: text }, { timeoutMs: 200_000 })
          await load()
          if (result.applied) setNotice(`助手改了 ${result.applied} 段，改过文字的段需要重新配音`)
        } catch (err) {
          setNotice({ tone: 'error', text: err.message })
          await load()
        } finally {
          setSending(false)
        }
      }, [chatInput, sending, currentId, load])

      // 从主页/人物库/发布/数据点回某个项目：切到它并回到项目视图
      const openItem = useCallback(id => {
        setNotice(null)
        setProjectTab(null)
        setCurrentId(id)
        setView('project')
      }, [])

      const openPublish = useCallback(id => {
        setNotice(null)
        setProjectTab('publish')
        setCurrentId(id)
        setView('project')
      }, [])

      const openSeries = useCallback(id => {
        setNotice(null)
        setCurrentSeriesId(id)
        setView('series')
      }, [])

      // 点故事行进故事页（本阶段是占位，下一阶段换成完整 StoryView）
      const openStory = useCallback(id => {
        setNotice(null)
        setCurrentStoryId(id)
        setView('story')
      }, [])

      const clearChat = useCallback(async () => {
        try {
          await post('chat/clear', {})
          await load()
        } catch {
          // 清空失败不影响使用
        }
      }, [load])

      // 只在还没有任何数据时才整页替错：后台轮询偶发失败不该把整棵界面（含本地草稿）卸载掉
      if (error && !data) {
        return h('div', { className: 'sd-root', 'data-theme': theme },
          h('div', { className: 'sd-pane' },
            h('div', { className: 'sd-head' }, h('div', { className: 'sd-h1' }, '声画工作台')),
            h('div', { className: 'sd-body' },
              h('div', { className: 'sd-empty' },
                h('div', null, `工作台加载失败：${error}`),
                h('div', { style: { marginTop: 12 } },
                  h('button', { className: 'sd-btn', onClick: () => load() }, '重试'))))))
      }

      if (!data) {
        return h('div', { className: 'sd-root', 'data-theme': theme },
          h('div', { className: 'sd-pane' },
            h('div', { className: 'sd-body', style: { paddingTop: 48, color: 'var(--dsw-alias-label-tertiary)' } }, '正在打开工作台…')))
      }

      return h(React.Fragment, null,
        h('style', null, STYLE),
        h('div', { className: 'sd-root', 'data-theme': theme },
          h(Rail, {
            items: data.items, view, onView: id => {
              setTopicAnchor(null)
              setProjectTab(null)
              setView(id)
            },
            onCreate: () => { setNotice(null); setNewIdea(null); setCreatingForSeries(null); setCreating(true) },
            trashCount: data.trashCount ?? 0,
            onOpenTrash: () => setTrashOpen(true),
            onSettings: () => setSettingsOpen(true),
          }),
          h('div', { className: 'sd-pane' },
            // 主页 / 系列页 / 故事页没有 Project 头部那个提示位，notice 得在这里落一下 ——
            // 否则「故事建好了」「派生失败：先生成大纲再派生」这类提示一个字都看不见。
            // 项目页自己在阶段条下面渲染 notice，这里跳过，别重复显示
            notice && (view === 'home' || view === 'series' || view === 'story')
              ? h('div', {
                className: 'sd-error',
                style: {
                  margin: '10px 16px 0',
                  ...(notice.tone === 'error' ? null : { color: 'var(--dsw-alias-state-success-primary)' }),
                },
              }, typeof notice === 'string' ? notice : notice.text)
              : null,
            view === 'home'
              ? h(HomeView, {
                groups: data.groups ?? [],
                series: data.series ?? [],
                items: data.items,
                stories: data.stories ?? [],
                onOpen: openItem,
                onPublish: openPublish,
                onOpenStory: openStory,
                onCreateStory: () => { setNotice(null); setStoryDialog({ group: null }) },
                onOpenGroup: id => {
                  setNotice(null)
                  setCurrentSeriesId(id)
                  setView('series')
                },
                onCreate: () => { setNotice(null); setNewIdea(null); setCreatingForSeries(null); setCreating(true) },
                onCreateGroup: () => { setNotice(null); setGroupDialog({ mode: 'create' }) },
              })
              : view === 'series'
                ? currentSeries
                  ? h(GroupView, {
                    view: currentSeries,
                    storyStates,
                    onOpen: openItem,
                    onPublish: openPublish,
                    onOpenStory: openStory,
                    // 建故事时把当前系列预选进弹窗；散件（solo）视图没有系列，弹窗里自己选
                    onCreateStory: () => {
                      setNotice(null)
                      setStoryDialog({ group: currentSeries.group ?? null })
                    },
                    onBack: () => setView('home'),
                    onAddEpisode: seriesId => {
                      const row = (data.series ?? []).find(item => item.id === seriesId)
                      if (!row) return
                      setNotice(null)
                      setNewIdea(null)
                      setNewTopic('')
                      setCreatingForSeries(row)
                      setCreating(true)
                    },
                    onAddChannel: () => { setNotice(null); setChannelDialog({ group: currentSeries.group }) },
                    onEdit: () => { setNotice(null); setGroupDialog({ mode: 'edit', group: currentSeries.group }) },
                    onEditChannel: channel => {
                      setNotice(null)
                      setChannelDialog({ group: currentSeries.group, initial: channel })
                    },
                    onAttach: channel => { setNotice(null); setAttachingSeries(channel.series) },
                  })
                  : h(EmptyState, {
                    onCreate: () => { setNotice(null); setCreatingForSeries(null); setCreating(true) },
                    model: data.model,
                  })
                // 故事页：StoryView 拉数据、StoryPage 纯展示；面包屑带着 group 回系列页，没有系列就回主页
                : view === 'story'
                  ? h(StoryView, {
                    storyId: currentStoryId,
                    data,
                    setNotice,
                    onOpenItem: openItem,
                    onOpenPublish: openPublish,
                    onReload: load,
                    onBack: group => {
                      setNotice(null)
                      if (group) {
                        setCurrentSeriesId(group.id)
                        setView('series')
                      } else {
                        setView('home')
                      }
                    },
                  })
                  : view === 'ideas' ? h(IdeasView, {
                data,
                onUse: idea => { setNotice(null); setNewIdea(idea); setNewTopic(idea?.title ?? ''); setCreating(true) },
              })
              : view === 'anchors' ? h(AnchorLibrary, { items: data.items, onOpen: openItem })
                : view === 'assets' ? h(AssetLibrary, { data, onReload: load })
                  : view === 'publish'
                    ? topicAnchor
                      ? h(PublishTopic, {
                        anchorId: topicAnchor,
                        items: data.items,
                        onBack: () => setTopicAnchor(null),
                        onOpenItem: openItem,
                        onOpenPublish: openPublish,
                      })
                      : h(PublishOverview, { items: data.items, onOpenTopic: id => setTopicAnchor(id) })
                    : view === 'data' ? h(DataOverview, { items: data.items, onOpen: openItem })
                      : current
                        ? h(Project, {
                          // key 用项目 id：切项目时整棵子树重挂，各页本地状态（草稿/封面大字/大图）不残留
                          key: current.id, item: current, data, busy, notice,
                          onAction: run, onReload: load, onSettings: () => setSettingsOpen(true),
                          onOpenItem: openItem,
                          initialPicked: projectTab,
                        })
                        : h(EmptyState, { onCreate: () => { setNewIdea(null); setCreating(true) }, model: data.model })),
          // 助手栏已按需求移除：chat 相关逻辑保留，界面不再渲染
          pendingDelete ? h(ConfirmDelete, {
            item: pendingDelete,
            days: data.trashDays ?? 7,
            busy: deletingBusy,
            // 失败提示就地显示：Project 头部的 notice 会被遮罩盖住
            error: notice?.tone === 'error' ? notice.text : null,
            onCancel: () => setPendingDelete(null),
            onConfirm: async () => {
              setDeletingBusy(true)
              try {
                await post('remove', { id: pendingDelete.id })
                setPendingDelete(null)
                // 删的正好是当前打开的项目，就回到空状态
                if (pendingDelete.id === currentId) setCurrentId(null)
                await load()
                setNotice(`已移入回收站，${data.trashDays ?? 7} 天内可还原`)
              } catch (err) {
                setNotice({ tone: 'error', text: err.message })
              } finally {
                setDeletingBusy(false)
              }
            },
          }) : null,
          trashOpen ? h(TrashDialog, {
            onClose: () => setTrashOpen(false),
            onChanged: load,
          }) : null,
          settingsOpen ? h(SettingsDialog, {
            data, theme, onTheme: chooseTheme,
            onClose: () => setSettingsOpen(false),
            onSaved: async () => { await load(); setSettingsOpen(false) },
          }) : null,
          groupDialog ? h(GroupDialog, {
            initial: groupDialog.mode === 'edit' ? groupDialog.group : null,
            onClose: () => setGroupDialog(null),
            onSave: async payload => {
              const editing = groupDialog.mode === 'edit'
              try {
                const result = await post('series', {
                  op: editing ? 'group-update' : 'group-create',
                  ...(editing ? { id: groupDialog.group.id } : {}),
                  group: payload,
                })
                await load()
                setGroupDialog(null)
                if (editing) {
                  setNotice('系列设置已保存')
                } else {
                  // 新系列还没有通道：直接接着加第一条通道，不然主页上会出现一张空壳卡
                  setChannelDialog({ group: result.group })
                  setNotice('系列建好了，给它加第一条通道')
                }
              } catch (err) {
                setNotice({ tone: 'error', text: err.message })
                throw err
              }
            },
          }) : null,
          channelDialog ? h(SeriesDialog, {
            initial: channelDialog.initial ?? null,
            groupContext: channelDialog.group ?? null,
            styles: data.styles ?? [],
            structures: data.structures ?? [],
            onClose: () => setChannelDialog(null),
            onSave: async payload => {
              const editing = Boolean(channelDialog.initial)
              try {
                const result = await post('series', editing
                  ? { op: 'update', id: channelDialog.initial.id, series: payload }
                  : { op: 'create', ...(channelDialog.group ? { groupId: channelDialog.group.id } : {}), series: payload })
                await load()
                setChannelDialog(null)
                if (editing) {
                  setNotice('通道设置已保存')
                } else {
                  setCurrentSeriesId(result.group?.id ?? `solo:${result.series.id}`)
                  setView('series')
                  setNotice('通道建好了，可以加第一集')
                }
              } catch (err) {
                setNotice({ tone: 'error', text: err.message })
                throw err
              }
            },
          }) : null,
          storyDialog ? h(StoryDialog, {
            groups: data.groups ?? [],
            items: data.items,
            stories: data.stories ?? [],
            groupContext: storyDialog.group ?? null,
            onClose: () => { setStoryDialog(null); newGroupRef.current = null },
            onSave: async payload => {
              // 出错直接往外抛：StoryDialog 接住后把服务端的中文错误（重名 409 / 缺 groupId 400）显示出来
              // 顺手建系列：先 group-create 拿到 id，再拿它去建故事，一步都不用用户重填
              let groupId = payload.groupId
              if (payload.newGroupName) {
                const cached = newGroupRef.current
                if (cached && cached.name === payload.newGroupName) {
                  // 上一轮已经建过这个系列（故事那步失败了）：直接复用，别再开一个空系列
                  groupId = cached.id
                } else {
                  const created = await post('series', {
                    op: 'group-create',
                    group: { name: payload.newGroupName, brief: '', motif: '' },
                  })
                  groupId = created?.group?.id
                  if (!groupId) throw new Error('系列没建成，再试一次')
                  newGroupRef.current = { name: payload.newGroupName, id: groupId }
                }
              }
              await post('story', {
                op: 'create',
                story: {
                  title: payload.title,
                  groupId,
                  ...(payload.masterId ? { masterId: payload.masterId } : {}),
                },
              })
              await load()
              setStoryDialog(null)
              newGroupRef.current = null
              setNotice('故事建好了')
            },
          }) : null,
          attachingSeries ? h(AttachProjectDialog, {
            series: attachingSeries,
            items: data.items.filter(item => !item.seriesId),
            onClose: () => setAttachingSeries(null),
            onAttach: async itemId => {
              await post('series', { op: 'attach', id: attachingSeries.id, itemId })
              setAttachingSeries(null)
              await load()
              setNotice('项目已归入系列')
            },
          }) : null,
          creating ? h(NewDialog, {
            // 创建失败时就地提示，不用去头部找被遮罩盖住的 notice
            error: notice?.tone === 'error' ? notice.text : null,
            initialTopic: newTopic,
            initialIdea: newIdea,
            initialSeries: creatingForSeries,
            styles: data.styles ?? [],
            structures: data.structures ?? [],
            onClose: () => { setCreating(false); setNewTopic(''); setNewIdea(null); setCreatingForSeries(null) },
            onCreate: async payload => {
              try {
                const result = await post('create', payload)
                setCreating(false)
                setNewTopic('')
                setNewIdea(null)
                const seriesId = creatingForSeries?.id ?? null
                setCreatingForSeries(null)
                await load()
                if (result?.id) {
                  // 建完直接进去，别让人在主页上再找一遍
                  setCurrentId(result.id)
                  if (seriesId) {
                    setCurrentSeriesId(seriesId)
                    setView('series')
                    setNotice('分集建好了，点进去开始写稿')
                  } else {
                    setView('project')
                    setNotice('项目建好了，点「写稿」开始')
                  }
                }
              } catch (err) {
                setNotice({ tone: 'error', text: err.message })
              }
            },
          }) : null))
    }

    // ------------------------------------------------------------------ 右侧助手

    function ChatPanel({ data, itemId, open, onToggle, input, setInput, sending, onSend, onClear }) {
      const logRef = useRef(null)
      const messages = data.chat ?? []

      useEffect(() => {
        const node = logRef.current
        if (node) node.scrollTop = node.scrollHeight
      }, [messages.length, sending])

      if (!open) {
        return h('div', { className: 'sd-chat', 'data-open': '0' },
          h('button', { className: 'sd-chat-railbtn', type: 'button', onClick: onToggle, title: '打开助手' },
            h(DeskIcon, { size: 15 }), '助手'))
      }

      const submit = () => { if (!sending && input.trim()) onSend() }

      return h('div', { className: 'sd-chat', 'data-open': '1' },
        h('div', { className: 'sd-chat-head' },
          h('span', { className: 'sd-chat-title' }, '助手'),
          h('span', { className: 'sd-chat-model', title: data.model ? `${data.model.provider} · ${data.model.model}` : '没有可用模型' },
            data.model ? data.model.model : '无模型'),
          messages.length ? h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', style: { padding: '2px 6px', fontSize: 11 },
            title: '清空对话', onClick: onClear,
          }, '清空') : null,
          h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', style: { padding: '2px 6px', fontSize: 11 },
            title: '收起', onClick: onToggle,
          }, '›')),
        h('div', { className: 'sd-chat-log', ref: logRef },
          messages.length
            ? messages.map(row => h('div', {
                key: row.id, className: 'sd-msg', 'data-role': row.role === 'user' ? 'user' : 'assistant',
              }, row.text))
            : h('div', { className: 'sd-chat-empty' },
                itemId
                  ? '问它改稿就行，比如：第三段太长，砍到一百字以内；第二段画面换成夜里的玄武门。改完那几段会自动标成需要重配音。'
                  : '先选一个项目，再让它改稿。'),
          sending ? h('div', { className: 'sd-msg', 'data-role': 'assistant', style: { opacity: 0.7 } }, '正在想…') : null),
        h('div', { className: 'sd-chat-foot' },
          h('textarea', {
            className: 'sd-chat-input', value: input, rows: 2,
            placeholder: itemId ? '说说要改哪一段…（Enter 发送，Shift+Enter 换行）' : '先选一个项目',
            onChange: event => setInput(event.target.value),
            onKeyDown: event => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                submit()
              }
            },
          }),
          h('div', { className: 'sd-chat-actions' },
            h('span', { style: { flex: 1 } }),
            h('button', {
              className: 'sd-btn', 'data-kind': 'primary', type: 'button',
              disabled: sending || !input.trim() || !itemId, onClick: submit,
            }, sending ? '发送中…' : '发送'))))
    }

    // ------------------------------------------------------------------ 左栏

    const NAV_ICONS = {
      home: ['M3 3.5h5.5v5.5H3z', 'M11.5 3.5H17v5.5h-5.5z', 'M3 13h5.5v5.5H3z', 'M11.5 13H17v5.5h-5.5z'],
      people: ['M7.5 4.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 1 0 0-5.6', 'M2.5 16.6c0-2.8 2.2-4.8 5-4.8s5 2 5 4.8', 'M14.6 6.1a2 2 0 1 0 0 4 2 2 0 1 0 0-4', 'M13.3 12.4c2.1.3 3.8 2 3.8 4.2'],
      audio: ['M6 11.9a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 1 0 0-4.4', 'M8.2 16.3V6.3l8.4-1.6v8', 'M14.6 10.3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 1 0 0-4.4'],
      send: ['M10 16.5V4', 'M5.2 8.8 10 4l4.8 4.8'],
      chart: ['M3 16.5V9', 'M8 16.5V4', 'M13 16.5v-6', 'M18 16.5H2'],
      trash: ['M3.5 5.5h13', 'M8 5.5V3.8h4v1.7', 'M5.5 5.5l.8 11h7.4l.8-11'],
      idea: ['M4.5 3.5h11v13l-5.5-3.6-5.5 3.6z'],
    }

    function NavIcon({ name }) {
      const paths = NAV_ICONS[name]
      if (!paths) return null
      return h('svg', {
        width: 17, height: 17, viewBox: '0 0 20 20', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.5, 'aria-hidden': true,
        style: { display: 'block' },
      }, paths.map(d => h('path', { key: d, d })))
    }

    // ------------------------------------------------------------------ 左栏

    function Rail({ items, view, onView, onCreate, trashCount, onOpenTrash, onSettings }) {
      const navRow = (key, label, count, icon) => h('div', {
        key, className: 'sd-nav', 'data-on': view === key ? '1' : '0',
        role: 'button', tabIndex: 0,
        onClick: () => onView(key),
        onKeyDown: event => { if (event.key === 'Enter' || event.key === ' ') onView(key) },
      },
      icon ? h('i', null, h(NavIcon, { name: icon })) : null,
      h('b', null, label),
      count === null || count === undefined ? null : h('em', null, String(count)))

      const anchors = items.reduce((n, item) => n + ((item.anchors ?? []).length), 0)

      return h('div', { className: 'sd-rail' },
        h('div', { className: 'sd-brand' },
          h('span', { className: 'sd-blogo' }, h(DeskIcon, { size: 18 })),
          h('div', { className: 'sd-brandtext' },
            h('b', null, '声画工作台'),
            h('s', null, '发现 · 讲述 · 成片'))),

        h('div', { className: 'sd-group' }, '管理工作台'),
        navRow('home', '主页', null, 'home'),
        navRow('ideas', '选题池', null, 'idea'),
        navRow('anchors', '人物库', anchors, 'people'),
        navRow('assets', '素材库', null, 'audio'),

        h('div', { className: 'sd-group' }, '产出'),
        navRow('publish', '发布', null, 'send'),
        navRow('data', '数据', null, 'chart'),

        // 底部固定区：回收站是「我的东西」，设置是「系统」，中间拉一条线分开
        h('div', { className: 'sd-side-foot' },
          h('button', { className: 'sd-trash-link', type: 'button', onClick: onOpenTrash },
            h(NavIcon, { name: 'trash' }),
            '回收站',
            trashCount ? h('span', { className: 'sd-trash-count' }, String(trashCount)) : null),
          h('div', { className: 'sd-foot-sep' }),
          h('button', { className: 'sd-trash-link', type: 'button', onClick: onSettings },
            h(DeskIcon2, { name: 'gear' }),
            '设置')))
    }

    // ------------------------------------------------------------------ 选题池

    // ------------------------------------------------------------------ 选题池（下拉找题 + 生成）

    const IDEA_REGIONS = {
      中国: ['先秦', '秦汉', '魏晋', '隋唐', '宋', '元', '明', '清', '近代'],
      日本: ['绳文·弥生', '古坟·飞鸟', '奈良·平安', '镰仓·室町', '战国·江户', '明治·昭和'],
      欧洲: ['古希腊', '古罗马', '中世纪', '文艺复兴', '大航海', '近代'],
      中东: ['古埃及', '两河', '波斯', '阿拉伯', '奥斯曼'],
      美洲: ['玛雅', '阿兹特克', '印加', '殖民期'],
      全球: ['古代', '中世纪', '近代', '现代'],
    }
    const IDEA_FIELDS = ['军事', '政治', '经济', '制度', '人物', '科技']
    const IDEA_HOOKS = ['反常', '因果', '数字', '消失', '对照', '逆袭']

    /** 选题池：选地域/时代/领域，让模型按范围补题；候选带出处才收。 */
    /** 参考链接最多存 12 条；多出来的行（含非链接/重复）保存不上，界面上要提醒。 */
    function parseRefs(text) {
      return [...new Set(
        String(text ?? '').split(/\n+/).map(line => line.trim()).filter(line => /^https?:\/\//i.test(line)),
      )].slice(0, 12)
    }

    function unsavedRefLineCount(text) {
      const lines = String(text ?? '').split(/\n+/).map(line => line.trim()).filter(Boolean)
      return lines.length - parseRefs(text).length
    }

    function IdeasView({ onUse, data }) {
      const [ideas, setIdeas] = useState(null)
      const [error, setError] = useState(null)
      const [notice, setNotice] = useState(null)
      const [busy, setBusy] = useState(false)
      const [region, setRegion] = useState('中国')
      const [era, setEra] = useState('')
      const [field, setField] = useState('')
      // 体裁：短视频 / 长解说 / 系列，顶部三张卡
      const [mode, setMode] = useState('short')
      const longMode = mode === 'long'
      const seriesMode = mode === 'series'
      const longForm = mode !== 'short'
      const [series, setSeries] = useState(null)
      // 结构：通史 / 第二人称 / 日常史 / 论点 / POV 阶梯
      const [structure, setStructure] = useState('')
      // 对标视频：学格式，不照搬内容
      const [references, setReferences] = useState('')
      // 长解说的输出语言：英文频道就整条题都用英文，别中英混排
      const [ideaLang, setIdeaLang] = useState('zh')
      // 钩子可多选：选了几个就让模型按这几个角度分着出
      const [hooks, setHooks] = useState([])
      const hookStr = hooks.join('/')
      const toggleHook = name => setHooks(prev => (prev.includes(name) ? prev.filter(x => x !== name) : [...prev, name]))
      const [cands, setCands] = useState(null)
      const structures = data?.structures?.length ? data.structures : DEFAULT_STRUCTURES
      const structureLabel = id => structures.find(row => row.id === id)?.label ?? id
      const [quick, setQuick] = useState('')
      const [quickOpen, setQuickOpen] = useState(false)
      // 一次要几条：记住上次选的，省得每次重设
      const [count, setCount] = useState(() => {
        try {
          const saved = Number(localStorage.getItem('spd-idea-count'))
          return [3, 5, 8, 10].includes(saved) ? saved : 5
        } catch {
          return 5
        }
      })
      const pickCount = next => {
        setCount(next)
        try { localStorage.setItem('spd-idea-count', String(next)) } catch { /* 隐私模式下存不了，算了 */ }
      }

      const load = useCallback(async () => {
        try {
          const out = await post('ideas', { op: 'list' })
          setIdeas(out.ideas ?? [])
          setError(null)
        } catch (err) {
          setIdeas([])
          setError(/接口不存在|404/.test(err.message)
            ? '选题池要重启 dsh-web 之后才启用：systemctl --user restart dsh-web.service'
            : err.message)
        }
      }, [])
      useEffect(() => { load() }, [load])

      const act = async (op, payload) => {
        setBusy(true)
        try {
          const out = await post('ideas', { op, ...payload })
          if (Array.isArray(out.ideas)) setIdeas(out.ideas)
          setError(null)
          return out
        } catch (err) {
          setError(err.message)
          return null
        } finally {
          setBusy(false)
        }
      }

      const eras = IDEA_REGIONS[region] ?? []
      const all = ideas ?? []
      const used = all.filter(row => row.status === 'used').length
      const pending = all.filter(row => row.status !== 'used').length

      const generate = async () => {
        if (busy) return
        setBusy(true)
        setCands(null)
        setSeries(null)
        try {
          const refs = references.split('\n').map(text => text.trim()).filter(Boolean).slice(0, 3)
          const out = await post('ideas', {
            op: 'generate', region, era, field, hook: hookStr,
            count: seriesMode ? 1 : longMode ? Math.min(count, 4) : count,
            mode: seriesMode ? 'series' : longMode ? 'long' : 'short',
            structure: longMode || seriesMode ? structure : '',
            references: refs,
            language: ideaLang,
          }, { timeoutMs: 320_000 })
          if (out.series) setSeries(out.series)
          else setCands(out.candidates ?? [])
          setError(null)
        } catch (err) {
          setError(err.message)
        } finally {
          setBusy(false)
        }
      }

      const take = async cand => {
        const out = await act('add', {
          title: cand.title, angle: cand.angle, source: cand.source,
          chapters: cand.chapters, minutes: cand.minutes, thumbnail: cand.thumbnail,
          format: cand.format ?? (cand.chapters?.length ? 'long' : 'short'),
          structure: cand.structure,
          language: ideaLang,
          region, era, field, hook: hookStr,
        })
        if (out) setNotice(`收进池子：${cand.title}`)
      }

      const takeSeries = async () => {
        if (!series || busy) return
        const out = await act('add-series', { series, region, era, field, language: ideaLang })
        if (out) setNotice(`收进池子：${series.name}（${out.added ?? series.episodes.length} 集）`)
      }

      const quickAdd = async () => {
        const title = quick.trim()
        if (!title || busy) return
        const out = await act('add', { title, region, era, field, hook: hookStr })
        if (out) { setQuick(''); setQuickOpen(false); setNotice('记下了') }
      }

      const chip = (list, value, onPick) => list.map(name => {
        const on = Array.isArray(value) ? value.includes(name) : value === name
        return h('button', {
          key: name, className: 'sd-pick-chip', type: 'button',
          'data-on': on ? '1' : '0',
          onClick: () => (Array.isArray(value) ? onPick(name) : onPick(on ? '' : name)),
        }, name)
      })

      // 存的是 "反常/因果" 这种，展示时拆成多个标签
      const tags = (value, extra = {}) => (Array.isArray(value) ? value : String(value ?? '').split('/'))
        .map(name => String(name).trim())
        .filter(Boolean)
        .map(name => h('span', Object.assign({ key: name, className: 'sd-tag' }, extra), name))

      return h('div', { className: 'sd-pane' },
        h('div', { className: 'sd-head' },
          h('div', { className: 'sd-head-row' },
            h('div', { className: 'sd-head-title' },
              h('h1', { className: 'sd-h1' }, '选题池'),
              h('div', { className: 'sd-sub' }, `${all.length} 条 · 待用 ${pending} · 已用 ${used}`)),
            h('button', {
              className: 'sd-btn', 'data-kind': 'primary', type: 'button',
              onClick: () => setQuickOpen(v => !v),
            }, quickOpen ? '收起' : '＋ 记一条'))),

        h('div', { className: 'sd-body' },
          quickOpen ? h('div', { className: 'sd-quick' },
            h('input', {
              className: 'sd-input', autoFocus: true,
              placeholder: '想到什么就写一句，回车进池子',
              value: quick,
              onChange: event => setQuick(event.target.value),
              onKeyDown: event => { if (event.key === 'Enter') quickAdd() },
            }),
            h('button', {
              className: 'sd-btn', 'data-kind': 'primary', type: 'button',
              disabled: busy || !quick.trim(), onClick: quickAdd,
            }, '加进池子')) : null,

          error ? h('div', { className: 'sd-error', style: { marginBottom: 10 } }, error) : null,
          notice ? h('div', { className: 'sd-sub', style: { marginBottom: 8 } }, notice) : null,

          // 体裁先选清楚：三张卡，不再混在筛选 chip 里
          h('div', { className: 'sd-modecards', role: 'radiogroup', 'aria-label': '体裁' },
            [
              { id: 'short', title: '短视频', line1: '1–10 分钟 · 竖屏单条', line2: '一次写完，适合小红书 / X' },
              { id: 'long', title: '长解说', line1: '12–22 分钟 · 带章节骨架', line2: '先搭大纲再逐章扩写' },
              { id: 'series', title: '系列', line1: '8–10 集 · 同一格式', line2: '一个可重复的系列选题' },
            ].map(card => h('button', {
              key: card.id, type: 'button', role: 'radio', className: 'sd-modecard',
              'aria-checked': mode === card.id ? 'true' : 'false',
              'aria-label': card.title,
              'data-on': mode === card.id ? '1' : '0',
              onClick: () => setMode(card.id),
            },
              h('b', null, card.title),
              h('s', null, card.line1),
              h('em', null, card.line2)))),

          h('div', { className: 'sd-find' },
            h('div', { className: 'sd-find-row' },
              h('span', { className: 'sd-find-lb' }, '地域'),
              h('select', {
                className: 'sd-select', value: region,
                onChange: event => { setRegion(event.target.value); setEra('') },
              }, Object.keys(IDEA_REGIONS).map(name => h('option', { key: name, value: name }, name))),
              h('span', { className: 'sd-find-lb' }, '时代'),
              h('select', {
                className: 'sd-select', value: era,
                onChange: event => setEra(event.target.value),
              },
              h('option', { value: '' }, '不限'),
              eras.map(name => h('option', { key: name, value: name }, name))),
              h('span', { className: 'sd-find-lb' }, '领域'),
              h('div', { className: 'sd-pick-chips' }, chip(IDEA_FIELDS, field, setField)),
              h('span', { key: 'lang-label', className: 'sd-find-lb' }, '语言'),
              h('select', {
                key: 'lang-select', className: 'sd-select', value: ideaLang,
                title: '选题、稿子、配音用哪种语言写',
                onChange: event => setIdeaLang(event.target.value),
              },
                h('option', { value: 'zh' }, '中文'),
                h('option', { value: 'en' }, 'English')),
              h('button', {
                className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                style: { marginLeft: 'auto' },
                disabled: busy, onClick: generate,
              }, busy ? '生成中…' : seriesMode ? '生成系列' : longMode ? `给我 ${Math.min(count, 4)} 条长解说` : `给我 ${count} 个`)),
            longForm ? h('div', { className: 'sd-find-row', style: { marginTop: 10 } },
              h('span', { className: 'sd-find-lb' }, '结构'),
              h('div', { className: 'sd-pick-chips' },
                [{ id: '', label: '不限' }, ...structures].map(row => h('button', {
                  key: row.id || 'auto', className: 'sd-pick-chip', type: 'button',
                  'data-on': structure === row.id ? '1' : '0',
                  title: row.note ?? '',
                  onClick: () => setStructure(row.id),
                }, row.label))),
              h('span', { className: 'sd-find-hint' }, seriesMode ? '系列用同一个结构' : '长解说按这个结构出章节')) : null,
            longForm ? h('div', { className: 'sd-field', style: { marginTop: 10 } },
              h('label', null, '对标视频（可选，一行一条）'),
              h('textarea', {
                className: 'sd-input sd-textarea', rows: 2, value: references,
                placeholder: '粘贴你点赞过的同类视频标题或链接；学格式，不照搬内容',
                onChange: event => setReferences(event.target.value),
              })) : null,
            seriesMode ? null : h('div', { className: 'sd-find-row', style: { marginTop: 10 } },
              h('span', { className: 'sd-find-lb' }, '钩子'),
              h('div', { className: 'sd-pick-chips' }, chip(IDEA_HOOKS, hooks, toggleHook)),
              h('span', { className: 'sd-find-hint' },
                hooks.length > 1 ? `已选 ${hooks.length} 种角度，平分这 ${count} 条` : '可多选'),
              h('span', { className: 'sd-find-lb', style: { marginLeft: 'auto' } }, '数量'),
              h('div', { className: 'sd-pick-chips' },
                [3, 5, 8, 10].map(n => h('button', {
                  key: n, className: 'sd-pick-chip', type: 'button',
                  'data-on': count === n ? '1' : '0',
                  onClick: () => pickCount(n),
                }, String(n)))))),

          series
            ? h('div', { className: 'sd-cand', style: { marginTop: 12 } },
              h('b', null, series.name),
              series.format ? h('s', null, series.format) : null,
              series.motif ? h('s', { style: { opacity: .8 } }, `贯穿意象：${series.motif}`) : null,
              h('div', { style: { marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 } },
                series.episodes.map((ep, index) => h('div', { key: `${ep.title}-${index}`, className: 'sd-cand-row' },
                  h('span', { className: 'sd-idx' }, String(index + 1).padStart(2, '0')),
                  h('b', { style: { fontSize: 12, flex: 1 } }, ep.title),
                  h('span', { className: 'sd-tag' }, structureLabel(ep.structure)),
                  h('span', { className: 'sd-hint' }, `${ep.minutes} 分钟`),
                  h('button', {
                    className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                    style: { height: 22, padding: '0 8px' },
                    onClick: () => onUse({ ...ep, format: 'long', language: ideaLang }),
                  }, '开工')))),
              h('div', { className: 'sd-cand-row', style: { marginTop: 8 } },
                h('span', { className: 'sd-hint', style: { flex: 1 } }, `${series.episodes.length} 集 · 同一系列`),
                h('button', {
                  className: 'sd-btn', 'data-kind': 'primary', type: 'button', disabled: busy, onClick: takeSeries,
                }, `收进池子（${series.episodes.length} 集）`)))
            : null,

          cands && cands.length
            ? [
              h('div', { className: 'sd-sec-title', key: 't' },
                `${seriesMode ? '系列' : longMode ? '长解说' : '短视频'}推荐 · 已避开池子里已有的题`),
              h('div', { className: 'sd-cands', key: 'c' },
                cands.map((cand, index) => h('div', { className: 'sd-cand', key: `${cand.title}-${index}` },
                  h('b', null, cand.title),
                  cand.angle ? h('s', null, cand.angle) : null,
                  cand.chapters?.length
                    ? h('s', { style: { opacity: 0.8 } },
                      `${cand.minutes} 分钟 · ${cand.chapters.length} 章：${cand.chapters.slice(0, 3).join(' / ')}${cand.chapters.length > 3 ? ' …' : ''}`)
                    : null,
                  h('div', { className: 'sd-cand-row' },
                    h('span', { className: 'sd-tag' }, cand.format === 'long' || cand.structure ? '长解说' : '短视频'),
                    h('span', { className: 'sd-tag' }, ideaLang === 'en' ? 'EN' : '中文'),
                    region ? h('span', { className: 'sd-tag' }, region) : null,
                    era ? h('span', { className: 'sd-tag' }, era) : null,
                    field ? h('span', { className: 'sd-tag' }, field) : null,
                    cand.structure ? h('span', { className: 'sd-tag' }, structureLabel(cand.structure)) : null,
                    ...tags(hookStr),
                    cand.source
                      ? h('span', { className: 'sd-tag', 'data-src': '1' }, cand.source)
                      : h('span', { className: 'sd-tag', 'data-warn': '1' }, '无出处'),
                    h('button', {
                      className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                      style: { marginLeft: 'auto', height: 24, padding: '0 9px' },
                      disabled: busy, onClick: () => take(cand),
                    }, '收进池子'),
                    h('button', {
                      className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                      style: { height: 24, padding: '0 9px' },
                      onClick: () => onUse({ ...cand, language: ideaLang }),
                    }, '直接开工'))))),
            ]
            : null,

          h('div', { className: 'sd-sec-title' }, `池子里 · ${all.length} 条`),
          all.length
            ? h('div', { className: 'sd-idea-grid' },
              all.map(row => h('div', { className: 'sd-icard', key: row.id, 'data-used': row.status === 'used' ? '1' : '0' },
                h('b', null, row.title),
                row.angle ? h('s', null, row.angle) : null,
                h('div', { className: 'sd-cand-row' },
                  h('span', { className: 'sd-tag', 'data-tone': 'ok' },
                    row.seriesName ? '系列' : (row.format === 'long' || row.chapters?.length ? '长解说' : '短视频')),
                  row.region ? h('span', { className: 'sd-tag' }, row.region) : null,
                  row.era ? h('span', { className: 'sd-tag' }, row.era) : null,
                  row.field ? h('span', { className: 'sd-tag' }, row.field) : null,
                  row.structure ? h('span', { className: 'sd-tag' }, structureLabel(row.structure)) : null,
                  row.seriesName ? h('span', { className: 'sd-tag' }, row.seriesName) : null,
                  row.language === 'en' ? h('span', { className: 'sd-tag' }, 'EN')
                    : row.language === 'zh' ? h('span', { className: 'sd-tag' }, '中文') : null,
                  ...tags(row.hook),
                  row.source ? h('span', { className: 'sd-tag', 'data-src': '1' }, row.source) : null),
                h('div', { className: 'sd-icard-ops' },
                  row.status !== 'used'
                    ? h('button', {
                      className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                      style: { height: 24, padding: '0 9px' },
                      onClick: () => onUse(row),
                    }, '用它开项目')
                    : null,
                  h('button', {
                    className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                    style: { height: 24, padding: '0 9px' },
                    disabled: busy,
                    onClick: () => act('update', { id: row.id, patch: { status: row.status === 'used' ? 'new' : 'used' } }),
                  }, row.status === 'used' ? '放回待用' : '标为已用'),
                  h('button', {
                    className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                    style: { height: 24, padding: '0 9px' },
                    disabled: busy, onClick: () => act('remove', { id: row.id }),
                  }, '删')))))
            : h('div', { className: 'sd-empty' }, '池子是空的。上面选个范围，让模型出几条；或者点「＋ 记一条」自己写。'))
      )
    }

    /**
     * 项目卡缩略图：取第一张真实存在的分镜图。
     * 不能写死 images/s001.png——一句一镜的图叫 s001-1.png / s001-2.png，
     * 写死会 404，卡片就成空白。没有分镜图才退回成片封面。
     */
    /**
     * 哪些段需要补切提示词：还没切、还停在旁白兜底、缺硬字段。
     * 硬项与 src/shots.js 的 sentencePromptRepairIssues 同源：
     * 不是五段式、缺 Frame/Subject/Environment/Light、Subject 为空或直接抄旁白。
     * Foreground 可空；动作几何、景别、模糊数量只算软提示，不作为补切触发条件。
     */
    function segmentsNeedingPromptRepair(item) {
      const required = ['Frame', 'Subject', 'Environment', 'Light']
      const out = []
      for (const seg of item?.segments ?? []) {
        if (!String(seg.text ?? '').trim()) continue
        const shots = Array.isArray(seg.shots) ? seg.shots : []
        if (!shots.length) { out.push(seg.id); continue }
        const bad = shots.some(shot => {
          if (shot?.needsRepair === true) return true
          const prompt = String(shot.prompt ?? '').trim()
          if (!prompt) return true
          if (required.some(label => !new RegExp(`(^|\\n)${label}:`, 'i').test(prompt))) return true
          const subject = (prompt.match(/(?:^|\n)Subject:\s*([^\n]*)/i) || [])[1]?.trim() ?? ''
          const line = String(shot.text ?? '').trim()
          // 兜底会把长旁白截到 300 字，Subject 可能只是原句的前缀
          return Boolean(line && (subject === line || (subject.length >= 20 && line.startsWith(subject))))
        })
        if (bad) out.push(seg.id)
      }
      return out
    }

    function projectThumb(item) {
      for (const seg of item.segments ?? []) {
        for (const shot of seg.shots ?? []) {
          if (shot.imagePath) return { src: shot.imagePath, at: shot.imageAt }
        }
        if (seg.imagePath) return { src: seg.imagePath, at: seg.imageAt }
      }
      return item.cover?.path ? { src: item.cover.path, at: item.cover.at } : null
    }

    function ProjectCard({ item, onOpen, onDelete }) {
      // 用第一张分镜图做封面：成片封面自带标题大字，压到卡片上会和卡片标题打架
      const cover = projectThumb(item)
      const done = Boolean(item.render)
      const pct = done
        ? 100
        : item.counts.segments
          ? Math.round(((item.counts.voiced + item.counts.imaged) / (item.counts.segments * 2)) * 100)
          : 0
      const tag = item.task?.running ? '进行中' : done ? '已成片' : item.counts.segments ? item.stageLabel : '草稿'
      const note = item.task?.running
        ? (item.task.message || '处理中…')
        : done
          ? `成片 ${formatSecs(item.render.secs || item.totalSecs || 0)}`
          : item.counts.segments
            ? `${item.counts.imaged}/${item.counts.segments} 张图`
            : '还没写稿'
      return h('div', { className: 'sd-pcard-wrap' },
        h('button', { className: 'sd-pcard', type: 'button', onClick: () => onOpen(item.id) },
        h('span', { className: 'sd-ph' },
          cover
            ? h('img', {
              // 分镜图的 imageAt 是毫秒数，成片封面是 ISO 字符串，两种都要能当版本号
              src: mediaUrl(item.id, cover.src,
                typeof cover.at === 'number' ? cover.at : (cover.at ? Date.parse(cover.at) : undefined)),
              alt: '', loading: 'lazy',
            })
            : null,
          h('span', { className: 'sd-tag', 'data-k': item.task?.running ? 'run' : done ? 'done' : '' }, tag),
          h('span', { className: 'sd-pt' },
            h('b', null,
              item.episodeNo ? h('span', { className: 'sd-ep-tag' }, `EP ${String(item.episodeNo).padStart(2, '0')}`) : null,
              item.title || '未命名',
              item.language === 'en' ? h('span', { className: 'sd-tag', style: { marginLeft: 6 } }, 'EN')
                : item.language === 'zh' ? h('span', { className: 'sd-tag', style: { marginLeft: 6 } }, '中') : null),
            h('s', null, item.counts.segments ? `${item.counts.segments} 段 · ${formatSecs(item.totalSecs || 0)}` : '草稿'),
            h('span', { className: 'sd-bar' }, h('i', { style: { width: `${pct}%` } })))),
        h('span', { className: 'sd-pn' }, note)),
        onDelete
          ? h('button', {
            className: 'sd-pcard-del', type: 'button', title: '删除这个项目',
            onClick: event => { event.stopPropagation(); onDelete(item) },
          }, '⋯')
          : null)
    }

    // ---------------------------------------------------------------- 系列 → 通道 → 分集

    /** 通道平台口径；颜色跟发布页的平台圆点一致。 */
    const CHANNEL_META = {
      bilibili: { label: 'B站', color: '#fb7299' },
      youtube: { label: 'YouTube', color: '#ff4d4d' },
      xiaohongshu: { label: '小红书', color: '#ff2e4d' },
      x: { label: 'X', color: '#e9e2d6' },
      other: { label: '其他通道', color: '#b6a48c' },
    }
    const CHANNEL_ORDER = ['bilibili', 'youtube', 'xiaohongshu', 'x', 'other']
    const channelMeta = platform => CHANNEL_META[platform] ?? CHANNEL_META.other

    /** 「案发之后｜B站完整版」→「B站完整版」；没有尾缀就用平台名。 */
    function channelLabelOf(series, groupName = '') {
      const name = String(series?.name ?? '')
      const cut = name.search(/[｜|]/u)
      let label = ''
      if (cut >= 0) label = name.slice(cut + 1)
      else if (groupName && name.startsWith(groupName)) label = name.slice(groupName.length)
      else label = name
      label = label.trim()
      return label || channelMeta(series?.platform).label
    }

    /**
     * 主页与系列页共用的分组视图：系列（分组）→ 通道（原来那条 series）→ 分集（items）。
     * 没挂系列的通道各自成一个「单通道系列」，和当年一题一平台的观感保持一致。
     * 第 4 参 stories 把该组的故事挂到 view.stories 上：master 按 masterId 从 items 找，
     * variants 是挂在同一故事下、但不是母版的项目（派生变体没有 seriesId，只能从这里认）。
     */
    function seriesGroupsView(groups = [], series = [], items = [], stories = []) {
      const episodesOf = seriesId => [...items]
        .filter(item => item.seriesId === seriesId)
        .sort((a, b) => (a.episodeNo || 0) - (b.episodeNo || 0))
      const channelsOf = groupId => series
        .filter(row => row.groupId === groupId)
        .sort((a, b) => CHANNEL_ORDER.indexOf(a.platform) - CHANNEL_ORDER.indexOf(b.platform))
        .map(row => ({ series: row, episodes: episodesOf(row.id), label: '' }))
      const resolveStory = story => ({
        ...story,
        master: items.find(item => item.id === story.masterId) ?? null,
        variants: items.filter(item => item.storyId === story.id && item.id !== story.masterId),
      })
      const storiesOf = groupId => stories.filter(row => row.groupId === groupId).map(resolveStory)
      const list = []
      for (const group of groups) {
        const channels = channelsOf(group.id)
        channels.forEach(channel => { channel.label = channelLabelOf(channel.series, group.name) })
        list.push({
          id: group.id, group, name: group.name, brief: group.brief, motif: group.motif,
          channels, stories: storiesOf(group.id),
        })
      }
      for (const row of series) {
        if (row.groupId && groups.some(group => group.id === row.groupId)) continue
        list.push({
          id: `solo:${row.id}`,
          group: null,
          name: row.name,
          brief: row.brief,
          motif: row.motif,
          channels: [{ series: row, episodes: episodesOf(row.id), label: channelLabelOf(row, '') }],
          // 散件通道没有「系列」这层，故事不会归到它头上
          stories: [],
        })
      }
      return list
    }

    function groupCoverOf(view) {
      // 有故事就优先用第一个故事的母版：母版是这个题的主视觉，通道封面只是备胎
      const master = view.stories?.[0]?.master
      if (master) {
        const thumb = projectThumb(master)
        if (thumb) return { item: master, thumb }
      }
      for (const channel of view.channels) {
        for (const item of channel.episodes) {
          const thumb = projectThumb(item)
          if (thumb) return { item, thumb }
        }
      }
      return null
    }

    function groupStatsOf(view) {
      // 分集 ∪ 故事成员（母版 + 变体）按 id 去重：母版往往不在通道里，
      // 只数通道分集会让「已成片 / 最近更新」漏掉故事那一半
      const episodes = []
      const seen = new Set()
      const push = item => {
        if (item && !seen.has(item.id)) { seen.add(item.id); episodes.push(item) }
      }
      view.channels.forEach(channel => channel.episodes.forEach(push))
      ;(view.stories ?? []).forEach(story => {
        push(story.master)
        ;(story.variants ?? []).forEach(push)
      })
      return {
        episodes,
        total: episodes.length,
        done: episodes.filter(item => item.render).length,
        running: episodes.filter(item => item.task?.running).length,
        latest: episodes.map(item => item.updatedAt || '').sort().pop() || '',
      }
    }

    /**
     * 故事行右侧三枚圆点谁点亮：bili 看母版有没有成片，yt/xhs 看对应平台的变体。
     * 圆点颜色由调用方从 CHANNEL_META 取，这里只管亮灭。
     */
    function storyPlatLights(story) {
      const variants = story?.variants ?? []
      return {
        bili: Boolean(story?.master?.render),
        yt: variants.some(item => item.variantPlatform === 'youtube' && item.render),
        xhs: variants.some(item => item.variantPlatform === 'xiaohongshu' && item.render),
      }
    }

    /** 卡内故事行的那格状态：过审优先；没过审但 B站出过片就是「仅 B站」，否则「母版待审」。 */
    function storyRowMeta(story) {
      if (story?.approvedAt) return '母版已过审'
      const lit = storyPlatLights(story)
      if (lit.bili && !lit.yt && !lit.xhs) return '仅 B站'
      return '母版待审'
    }

    const monthDayOf = value => {
      const text = String(value ?? '')
      return /^\d{4}-\d{2}-\d{2}/.test(text) ? `${text.slice(5, 7)}-${text.slice(8, 10)}` : ''
    }

    /** 系列卡：一个题一张，通道压成徽章，未归组的杂项不进主视觉。 */
    function GroupCard({ view, onOpen, onOpenStory = () => {} }) {
      const cover = groupCoverOf(view)
      const stats = groupStatsOf(view)
      const recent = monthDayOf(stats.latest)
      const stories = view.stories ?? []
      // 卡脚「N 个故事 · M 个平台」的 M：全卡故事点亮过的平台去重后数一遍
      const litPlatforms = new Set()
      for (const story of stories) {
        const lit = storyPlatLights(story)
        for (const key of ['bili', 'yt', 'xhs']) if (lit[key]) litPlatforms.add(key)
      }
      // 整张卡是 <button>，故事行不能再嵌 <button>（HTML 不允许），
      // 所以用 span[role=button]：点它 stopPropagation 阻止冒泡到系列页，键盘 Enter/Space 自己处理
      const openStory = (event, storyId) => {
        event.stopPropagation()
        onOpenStory(storyId)
      }
      return h('button', { className: 'sd-gcard', type: 'button', onClick: () => onOpen(view.id) },
        h('span', { className: 'sd-gcover' },
          cover
            ? h('img', {
              src: mediaUrl(cover.item.id, cover.thumb.src,
                typeof cover.thumb.at === 'number' ? cover.thumb.at : (cover.thumb.at ? Date.parse(cover.thumb.at) : undefined)),
              alt: '', loading: 'lazy',
            })
            : h('span', { className: 'sd-series-glyph' }, '系'),
          h('span', { className: 'sd-gdone' }, h('i', null), `${stats.done} / ${stats.total} 已成片`),
          recent ? h('span', { className: 'sd-grecent' }, `最近 ${recent}`) : null),
        h('span', { className: 'sd-gbody' },
          h('span', { className: 'sd-gname' }, view.name || '未命名系列', h('em', null, '›')),
          h('span', { className: 'sd-gbrief' }, view.brief || '还没有写系列简介'),
          stories.length
            ? h('span', { className: 'sd-stories' }, stories.map(story => {
              const lit = storyPlatLights(story)
              const thumb = story.master ? projectThumb(story.master) : null
              return h('span', {
                className: 'sd-storyline', key: story.id,
                role: 'button', tabIndex: 0,
                onClick: event => openStory(event, story.id),
                onKeyDown: event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    openStory(event, story.id)
                  }
                },
              },
              thumb
                ? h('img', {
                  className: 'sd-sthumb',
                  src: mediaUrl(story.master.id, thumb.src,
                    typeof thumb.at === 'number' ? thumb.at : (thumb.at ? Date.parse(thumb.at) : undefined)),
                  alt: '', loading: 'lazy',
                })
                : h('span', { className: 'sd-sthumb' }),
              h('span', { className: 'sd-stitle' }, story.title || '未命名故事'),
              h('span', { className: 'sd-plats' },
                [['bili', 'bilibili'], ['yt', 'youtube'], ['xhs', 'xiaohongshu']].map(([key, platform]) => h('i', {
                  key,
                  className: 'sd-pd', 'data-p': key,
                  // 点亮的圆点用 CHANNEL_META 的平台色，没点亮留 CSS 的灰底
                  style: lit[key]
                    ? { background: channelMeta(platform).color, borderColor: 'transparent' }
                    : null,
                }))),
              h('span', { className: 'sd-stmeta' }, storyRowMeta(story)))
            }))
            : null),
        h('span', { className: 'sd-gchips' }, view.channels.length
          ? view.channels.map(channel => h('span', {
            className: 'sd-gchip', key: channel.series.id,
          },
          h('i', { style: { background: channelMeta(channel.series.platform).color } }),
          channel.label,
          h('s', null, String(channel.episodes.length))))
          : h('span', { className: 'sd-gchip', 'data-empty': '1' }, '还没有通道')),
        h('span', { className: 'sd-gfoot' },
          h('span', null, view.motif || '还没写母题'),
          h('span', { className: 'line' }),
          // 卡脚统一是「几个故事 · 几个平台」；还没有故事的卡也照说，别再回落成旧的「N 集」
          h('span', null, `${stories.length} 个故事 · ${litPlatforms.size} 个平台`)))
    }

    /** 分集行：一个通道里的一集，点开进项目，右端直通发布页。 */
    function EpisodeRow({ item, tall, onOpen, onPublish }) {
      const thumb = projectThumb(item)
      const done = Boolean(item.render)
      const status = item.task?.running ? '制作中' : done ? '已成片' : (item.stageLabel || '未开工')
      const open = () => onOpen(item.id)
      return h('div', {
        className: 'sd-ep', role: 'button', tabIndex: 0,
        onClick: open,
        onKeyDown: event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open() } },
      },
      h('span', { className: 'sd-epthumb', 'data-tall': tall ? '1' : '0' },
        thumb
          ? h('img', {
            src: mediaUrl(item.id, thumb.src,
              typeof thumb.at === 'number' ? thumb.at : (thumb.at ? Date.parse(thumb.at) : undefined)),
            alt: '', loading: 'lazy',
          })
          : '无封面'),
      h('span', { className: 'sd-epmain' },
        h('span', { className: 'sd-epno' }, `EP ${String(item.episodeNo || 1).padStart(2, '0')}`),
        h('span', { className: 'sd-eptitle' }, item.title || '未命名'),
        h('span', { className: 'sd-epmeta' },
          h('em', null, `${item.counts?.segments || 0} 段 · ${formatSecs(item.totalSecs || 0)}`),
          h('em', null, status))),
      h('span', { className: 'sd-epacts' },
        h('button', {
          className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
          onClick: event => { event.stopPropagation(); open() },
        }, '打开'),
        h('button', {
          className: 'sd-btn', type: 'button',
          onClick: event => { event.stopPropagation(); onPublish(item.id) },
        }, '发布')))
    }

    /** 一条通道：规格印在头部，分集排在下面。 */
    function ChannelSection({ channel, onAddEpisode, onOpen, onPublish, onEditChannel = () => {}, onAttach = () => {} }) {
      const row = channel.series
      const meta = channelMeta(row.platform)
      const aspect = row.height >= row.width ? '9:16' : '16:9'
      const spec = [
        aspect,
        row.language === 'en' ? '英文' : '中文',
        `${row.targetMinutes || 0} 分钟`,
        row.format === 'long' ? '长解说' : '短视频',
        `${channel.episodes.length} 集`,
      ]
      return h('section', { className: 'sd-chsec' },
        h('div', { className: 'sd-chhead' },
          h('span', { className: 'sd-chdot', style: { background: meta.color } }),
          h('span', { className: 'sd-chname' }, channel.label),
          h('span', { className: 'sd-chspec' }, spec.map((text, index) => h('span', { key: index }, text))),
          h('div', { className: 'sd-chacts' },
            h('button', {
              className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
              onClick: () => onAttach(row),
            }, '导入已有'),
            h('button', {
              className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
              onClick: () => onEditChannel(row),
            }, '设置'),
            h('button', {
              className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
              onClick: () => onAddEpisode(row.id),
            }, '＋ 新建分集'))),
        channel.episodes.length
          ? channel.episodes.map(item => h(EpisodeRow, {
            key: item.id, item, tall: row.height >= row.width, onOpen, onPublish,
          }))
          : h('div', { className: 'sd-epempty' }, '这个通道还没有分集'))
    }

    /**
     * 一个平台的状态：服务端 /story list 的 states 优先（label 是算好的中文，直接显示），
     * 还没拉回来（或这个故事缺条目）就按 items 估算，保证首屏右列不是空的。
     * 估算照抄服务端的优先级（src/host.js 的 storyPlatformStates）：没过审一律「待派生」
     * 排第一 —— 先判空变体的话，未过审故事的 YouTube / 小红书会在首屏先闪一下「未做」。
     * 其余同理：B站是母版直出（项目 = 母版 + B站变体），其他平台只看自己的变体。
     */
    function storyPlatformStateOf(story, platform, storyStates = {}) {
      const served = storyStates?.[story?.id]?.[platform]
      if (served?.label) return served
      const variants = (story?.variants ?? []).filter(item => item.variantPlatform === platform)
      const projects = platform === 'bilibili'
        ? [story?.master, ...variants].filter(Boolean)
        : variants
      if (!story?.approvedAt) return { status: 'gated', label: '待派生', count: 0 }
      if (!projects.length) return { status: 'idle', label: platform === 'bilibili' ? '未开工' : '未做', count: 0 }
      if (projects.every(item => item.render)) {
        // 多集的说「N 集」、单集的说「待导出」，和服务端一个口径，别来回跳
        return projects.length > 1 && platform !== 'bilibili'
          ? { status: 'ready', label: `${projects.length} 集`, count: projects.length }
          : { status: 'exported', label: '待导出', count: projects.length }
      }
      return { status: 'working', label: '制作中', count: 0 }
    }

    /**
     * 平台状态 → 右列着色档：已发布、已成片（ready 的「2 集 / 待切片」）绿、没开工灰，
     * 其余（待导出 / 制作中 / 待派生）琥珀。设计稿里 2 集是 st ok 绿的。
     */
    const platformToneOf = status => (status === 'published' || status === 'ready'
      ? 'ok'
      : status === 'idle' ? 'idle' : 'wait')

    /** 母版第一张竖版图：sd-cover9 用它，没出图就退灰底占位块。没切句的段按段级找。 */
    function masterVerticalCoverOf(master) {
      const shots = (master?.segments ?? []).flatMap(seg => (Array.isArray(seg?.shots) && seg.shots.length ? seg.shots : [seg]))
      return shots.find(shot => shot?.verticalImagePath)?.verticalImagePath ?? null
    }

    /**
     * 故事行中间那行母版体检：画幅 · 时长 · 章段 · 竖版图进度 · 定稿状态。
     * 数字全部从 master item 现算 —— 列表接口只给故事和状态，行里的细节要自己拼。
     */
    function masterLinePartsOf(story) {
      const master = story?.master ?? null
      const segments = master?.segments ?? []
      // 没切句的老项目按段算，和出竖版图按钮、服务端过审判据同一个口径；
      // 只数 shots 的话段级项目会显示「已出 0/0 张」，跟体检条的「还缺 N 张」对不上
      const shots = segments.flatMap(seg => (Array.isArray(seg?.shots) && seg.shots.length ? seg.shots : [seg]))
      const done = shots.filter(shot => shot?.verticalImagePath).length
      const total = shots.length
      const missing = Math.max(0, total - done)
      // 和通道规格同一个口径：高 ≥ 宽就是竖屏（settings 缺字段时算不出竖屏，落回 16:9）
      const cfg = master?.settings ?? {}
      const aspect = Number(cfg.height) > 0 && Number(cfg.height) >= Number(cfg.width) ? '9:16' : '16:9'
      const chapters = master?.outline?.chapters?.length ?? 0
      const segCount = Number(master?.counts?.segments) || segments.length
      const head = `中文母版 ${aspect} · ${formatTimestamp(master?.totalSecs || 0)} · ${chapters} 章 ${segCount} 段`
      // 照设计稿两种写法：定稿了说「已出 N 张」，还在补图说「出到 d / t」
      const vertical = total === 0
        ? '竖版图 9:16 还没出'
        : story?.approvedAt
          ? `竖版图 9:16 已出 ${done} 张`
          : `竖版图 9:16 出到 ${done} / ${total}`
      const tail = story?.approvedAt
        ? `${monthDayOf(story.approvedAt)} 定稿`
        : total > 0 && missing === 0
          ? '图已出齐，等定稿'
          : missing > 0
            ? `竖版图还缺 ${missing} 张`
            : '竖版图还没出'
      return [head, vertical, tail]
    }

    /**
     * 系列页的一个故事行：左双封面、中母版状态、右三平台状态。
     * 整行是 div[role=button]（和 sd-ep 同一套）：行里没有嵌套按钮，点哪都算点开这个故事。
     */
    function StoryRow({ story, storyStates = {}, onOpenStory = () => {} }) {
      const master = story?.master ?? null
      const thumb = master ? projectThumb(master) : null
      const vertical = masterVerticalCoverOf(master)
      const approved = Boolean(story?.approvedAt)
      const open = () => onOpenStory(story?.id)
      const [head, verticalLine, tail] = masterLinePartsOf(story)
      const platforms = [['bilibili', 'B站'], ['youtube', 'YouTube'], ['xiaohongshu', '小红书']]
      return h('div', {
        className: 'sd-storyrow', role: 'button', tabIndex: 0,
        onClick: open,
        onKeyDown: event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open() }
        },
      },
      thumb
        ? h('img', {
          className: 'sd-cover16',
          src: mediaUrl(master.id, thumb.src,
            typeof thumb.at === 'number' ? thumb.at : (thumb.at ? Date.parse(thumb.at) : undefined)),
          alt: '', loading: 'lazy',
        })
        : h('span', { className: 'sd-cover16' }),
      vertical
        ? h('img', { className: 'sd-cover9', src: mediaUrl(master.id, vertical), alt: '', loading: 'lazy' })
        : h('span', { className: 'sd-cover9' }),
      h('div', { className: 'sd-stmain' },
        h('div', { className: 'sd-stitle2' },
          story?.title || '未命名故事',
          master?.topic ? h('span', { className: 'sd-sub2' }, master.topic) : null,
          h('span', { className: 'sd-pill', ...(approved ? null : { 'data-tone': 'wait' }) },
            approved ? '母版已过审' : '母版待审')),
        story?.brief ? h('div', { className: 'sd-sdesc' }, story.brief) : null,
        h('div', { className: 'sd-masterline' },
          h('span', {
            className: 'sd-chdot',
            style: { background: approved ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-warn-primary)' },
          }),
          head,
          h('span', { style: { color: 'var(--dsw-alias-border-l1)' } }, '|'),
          verticalLine,
          h('span', { style: { color: 'var(--dsw-alias-border-l1)' } }, '|'),
          tail)),
      h('div', { className: 'sd-platcol' },
        platforms.map(([platform, name]) => {
          const info = storyPlatformStateOf(story, platform, storyStates)
          return h('div', { className: 'sd-platrow', key: platform },
            h('span', { className: 'sd-chdot', style: { background: channelMeta(platform).color } }),
            h('span', { className: 'nm' }, name),
            h('span', { className: 'sd-st', 'data-tone': platformToneOf(info.status) }, info.label))
        })),
      h('span', { className: 'sd-go' }, '›'))
    }

    /** 系列页：故事在前（在通道分区之上插的一层），通道分组在后，规格不进题目层。 */
    function GroupView({
      view, storyStates = {}, onOpen, onAddEpisode, onAddChannel, onEdit, onBack, onPublish,
      onEditChannel, onAttach, onOpenStory = () => {}, onCreateStory = () => {},
    }) {
      const stats = groupStatsOf(view)
      const group = view.group
      const stories = view.stories ?? []
      // 页脚两档：过审的看 approvedAt，剩下的都算待审
      const approvedCount = stories.filter(row => row.approvedAt).length
      const pendingCount = stories.length - approvedCount
      const fields = [
        ['母题', view.motif || '还没写'],
        ['一句话', view.brief || '还没写'],
        ['通道', `${view.channels.length} 条`],
        ['分集', `${stats.total} 集`],
      ]
      return h('div', { className: 'sd-pane' },
        h('div', { className: 'sd-body sd-series-page' },
          h('section', { className: 'sd-shell' },
            h('div', { className: 'sd-shell-head' },
              h('button', { className: 'sd-crumb', type: 'button', onClick: onBack }, '‹ 我的作品'),
              h('div', { className: 'sd-shell-titlerow' },
                h('h1', { className: 'sd-h1' }, view.name || '未命名系列'),
                h('div', { className: 'sd-actions' },
                  group
                    ? h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: onEdit }, '系列设置')
                    : null,
                  h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: onAddChannel }, '＋ 加通道'),
                  // 主按钮是建故事：这一层的产出单位是故事，分集只是通道里的一行
                  h('button', {
                    className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                    onClick: onCreateStory,
                  }, '＋ 新建故事'),
                  h('button', {
                    className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                    onClick: () => onAddEpisode(view.channels[0]?.series.id),
                  }, '新建分集'))),
              // 壳头副标题照设计稿：一句话 · 母题 · 故事数（通道数 / 集数挪进壳里的分区）
              h('div', { className: 'sd-sub' },
                [
                  view.brief || '还没有写系列简介',
                  view.motif ? `母题：${view.motif}` : null,
                  `${stories.length} 个故事`,
                ].filter(Boolean).join(' · '))),
            h('div', { className: 'sd-shell-body' },
              h('div', { className: 'sd-section-head' },
                h('h2', null, `故事 · ${stories.length}`),
                h('span', null, '每个故事先做中文母版，内容和图过审后派生各平台版本')),
              stories.length
                ? stories.map(story => h(StoryRow, { key: story.id, story, storyStates, onOpenStory }))
                // 一个故事都没有也要给一句能照做的话，别让这一段空着
                : h('div', { className: 'sd-home-empty' }, '这个题还没有故事 —— 右上角「＋ 新建故事」开一支'),
              h('div', { className: 'sd-section-head' },
                h('h2', null, '通道'),
                h('span', null, '尺寸、语言、时长、结构都挂在通道上 —— 所以一个题只有一个系列')),
              view.channels.map(channel => h(ChannelSection, {
                key: channel.series.id, channel, onAddEpisode, onOpen, onPublish, onEditChannel, onAttach,
              })),
              h('button', { className: 'sd-addch', type: 'button', onClick: onAddChannel },
                '＋ 添加通道　YouTube Shorts · 抖音 · 视频号'),
              group
                ? h('section', { className: 'sd-gset' },
                  h('div', { className: 'sd-gset-head' },
                    h('b', null, '系列设定'),
                    h('span', null, '题级：语言 / 尺寸 / 时长 / 结构不在这里 —— 它们属于通道'),
                    h('span', { style: { marginLeft: 'auto' } },
                      h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: onEdit }, '编辑'))),
                  h('div', { className: 'sd-gset-grid' }, fields.map(([label, value]) => h('div', { className: 'sd-gset-f', key: label },
                    label,
                    h('div', { className: 'sd-gset-v' }, value)))))
                : null)),
          // 页脚按故事统计过审进度，顺带把派生门禁说清楚（设计稿的 statusline）
          h('div', { className: 'sd-statusline' },
            h('span', { className: 'sd-review-dot', 'data-level': approvedCount ? 'ok' : undefined }),
            `${approvedCount} 个故事已过审`,
            h('span', { className: 'sd-review-dot', 'data-level': pendingCount ? 'warn' : undefined }),
            `${pendingCount} 个故事待审`,
            h('span', { className: 'sp' }),
            h('span', null, '母版未过审时，派生按钮是灰的'))))
    }

    /** 未归组行：不进系列也不影响发布，主页给一条能点开的窄行。 */
    function LooseRow({ item, onOpen }) {
      const thumb = projectThumb(item)
      const status = item.task?.running ? '制作中' : item.render ? '已成片' : (item.stageLabel || '未开工')
      const note = item.counts?.segments ? `${status} · ${item.counts.segments} 段` : `${status} · 还没写稿`
      return h('button', { className: 'sd-lrow', type: 'button', onClick: () => onOpen(item.id) },
        h('span', { className: 'sd-lthumb' },
          thumb
            ? h('img', {
              src: mediaUrl(item.id, thumb.src,
                typeof thumb.at === 'number' ? thumb.at : (thumb.at ? Date.parse(thumb.at) : undefined)),
              alt: '', loading: 'lazy',
            })
            : '无封面'),
        h('span', { className: 'sd-ltext' },
          h('b', null, item.title || '未命名'),
          h('s', null, note)),
        h('span', { className: 'sd-lgo' }, '›'))
    }

    function HomeView({
      groups = [], series = [], items = [], stories = [],
      onOpen, onOpenGroup, onCreate, onCreateGroup, onPublish,
      onOpenStory = () => {}, onCreateStory = () => {},
    }) {
      const views = seriesGroupsView(groups, series, items, stories)
      const masterIds = new Set(stories.map(row => row.masterId).filter(Boolean))
      // 未归组 = 没挂通道、也不是任何故事的成员：派生变体没有 seriesId，
      // 不按 storyId / masterId 过滤的话，故事的母版和变体全会掉进散件堆里；
      // 反过来不看 seriesId 的话，散件通道（solo，归不到题）里的分集会同时
      // 出现在通道卡和「未归组」两处，N 虚增、一行两份
      const loose = items.filter(item => !item.seriesId && !item.storyId && !masterIds.has(item.id))
      const done = items.filter(item => item.render).length
      // 待审按故事数（母版没过审的），未开工按还没写稿的项目数 —— 和设计稿三档口径一致
      const waiting = stories.filter(row => !row.approvedAt).length
      const idle = items.filter(item => !item.render && !item.counts?.segments).length
      const latest = items.map(item => item.updatedAt || '').sort().pop() || ''
      const head = h('div', { className: 'sd-head' },
        h('div', { className: 'sd-head-row' },
          h('div', { className: 'sd-head-title' },
            h('h1', { className: 'sd-h1' }, '我的作品'),
            h('div', { className: 'sd-sub' },
              `${groups.length} 个系列 · ${stories.length} 个故事 · ${done} 条成片 · ${loose.length} 条未归组`)),
          h('div', { className: 'sd-actions' },
            h('button', { className: 'sd-btn', type: 'button', onClick: onCreate }, '新建单条'),
            // 主按钮换成建故事；建系列的入口收进故事弹窗的「＋ 新建系列…」里
            h('button', { className: 'sd-btn', 'data-kind': 'primary', type: 'button', onClick: onCreateStory }, '＋ 新建故事'))))
      const groupSection = views.length
        ? h('section', { className: 'sd-home-section' },
          h('div', { className: 'sd-group-grid' }, views.map(view => h(GroupCard, {
            key: view.id, view, onOpen: onOpenGroup, onOpenStory,
          }))))
        : null
      const looseSection = h('section', { className: 'sd-home-section' },
        h('div', { className: 'sd-section-head' },
          h('h2', null, `未归组 · ${loose.length}`),
          h('span', null, '还没放进系列的项目，不影响发布，也不占主页主视觉')),
        loose.length
          ? h('div', { className: 'sd-loose' }, loose.map(item => h(LooseRow, { key: item.id, item, onOpen })))
          : h('div', { className: 'sd-home-empty' }, '新建单条，或从系列里添加一集。'))
      // 底部状态条照设计稿三档：已成片 / 待审（母版没过审的故事）/ 未开工（还没写稿的项目）
      const foot = h('div', { className: 'sd-foot' },
        h('span', null, `● ${done} 条已成片`),
        h('span', null, `● ${waiting} 条待审`),
        h('span', null, `● ${idle} 条未开工`),
        h('span', { style: { marginLeft: 'auto' } },
          latest ? `最后更新 ${monthDayOf(latest)} ${String(latest).slice(11, 16)}` : ''))
      const empty = h('div', { className: 'sd-empty' },
        h('div', null, '还没有作品。'),
        h('div', null, '建一个系列，或者先从一条单集开始。'))
      return h('div', { className: 'sd-pane' },
        head,
        h('div', { className: 'sd-body' },
          items.length ? h(React.Fragment, null, groupSection, looseSection, foot) : empty))
    }

    /**
     * 新建故事弹窗：故事名 + 所属系列（可顺手「＋ 新建系列…」）+ 母版项目。
     * 纯 props 驱动：请求由外层 onSave 发，这里只收集字段、把服务端的中文错误显示出来，
     * 方便测试直接渲染。选「＋ 新建系列…」时不丢掉建系列的能力 —— 新系列名随 payload 交给外层先建系列再建故事。
     */
    function StoryDialog({ groups = [], items = [], stories = [], groupContext = null, error = null, onClose, onSave }) {
      const [title, setTitle] = useState('')
      // 从系列页进来就预选那个系列（groupContext），否则落第一个系列；
      // 一个系列都没有时直接落在「＋ 新建系列…」上，不然 groupId 是空的发出去必被 400 打回
      const [groupId, setGroupId] = useState(groupContext?.id ?? groups[0]?.id ?? '__new__')
      const [newGroupName, setNewGroupName] = useState('')
      // 空字符串 = 「新建空白项目」，只有选了已有项目才带 masterId
      const [masterId, setMasterId] = useState('')
      const [busy, setBusy] = useState(false)
      const [formError, setFormError] = useState(null)
      const boxRef = useRef(null)
      useDialog(onClose, boxRef)
      // 母版候选：还没被故事认领的项目。已被认领的再选会撞服务端 409，干脆不给选
      const claimed = new Set(stories.map(row => row.masterId).filter(Boolean))
      const candidates = items.filter(item => !item.storyId && !claimed.has(item.id))
      const pickingNewGroup = groupId === '__new__'
      const submit = async () => {
        if (!title.trim()) { setFormError('先写故事名'); return }
        if (pickingNewGroup && !newGroupName.trim()) { setFormError('先写新系列名'); return }
        setBusy(true)
        setFormError(null)
        try {
          await onSave({
            title: title.trim(),
            ...(pickingNewGroup ? { newGroupName: newGroupName.trim() } : { groupId }),
            ...(masterId ? { masterId } : {}),
          })
        } catch (err) {
          setFormError(err.message)
        } finally {
          setBusy(false)
        }
      }
      return h('div', { className: 'sd-mask', ...maskHandlers(onClose) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': '新建故事', 'aria-modal': 'true', ref: boxRef },
          h('h3', null, '新建故事'),
          h('div', { className: 'sd-hint' }, '故事 = 一个母版 + 它的各平台版本；母版没过审前，各平台的派生按钮是灰的。'),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-story-title' }, '故事名'),
            h('input', {
              id: 'sd-story-title', className: 'sd-input', value: title, autoFocus: true,
              placeholder: '例：十一号尸体',
              onChange: event => setTitle(event.target.value),
            })),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-story-group' }, '所属系列'),
            h('select', {
              id: 'sd-story-group', className: 'sd-select', value: groupId,
              onChange: event => setGroupId(event.target.value),
            },
            groups.map(group => h('option', { key: group.id, value: group.id }, group.name || '未命名系列')),
            h('option', { value: '__new__' }, '＋ 新建系列…')),
            pickingNewGroup
              ? h('input', {
                className: 'sd-input', value: newGroupName,
                placeholder: '新系列名，例：案发之后',
                'aria-label': '新系列名',
                onChange: event => setNewGroupName(event.target.value),
              })
              : null),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-story-master' }, '母版项目'),
            h('select', {
              id: 'sd-story-master', className: 'sd-select', value: masterId,
              onChange: event => setMasterId(event.target.value),
            },
            h('option', { value: '' }, '新建空白项目（默认）'),
            candidates.map(item => h('option', { key: item.id, value: item.id },
              `${item.title || '未命名'}${item.seriesId ? '（已在通道里）' : ''}`))),
            h('div', { className: 'sd-hint' }, candidates.length
              ? '选已有项目就把它认领成这个故事的母版；新建空白项目会当场造一个最小项目当母版。'
              : '现在没有可认领的项目，先建空白母版，回头再往里写。')),
          (error || formError) ? h('div', { className: 'sd-error' }, error || formError) : null,
          h('div', { className: 'sd-dialog-foot' },
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: onClose, disabled: busy }, '取消'),
            h('button', { className: 'sd-btn', 'data-kind': 'primary', type: 'button', onClick: submit, disabled: busy },
              busy ? '正在创建…' : '建故事'))))
    }

    // ------------------------------------------------------------------ 故事页（母版卡 + 平台矩阵）

    /**
     * 竖版图还差几张：有 shots 的段逐句算，没切句的段按段级算。
     * 口径和服务端过审判据（masterReviewState 的 images 那条）一致 ——
     * 两处算法一旦分叉，按钮说「出齐了」而体检条说「还缺」，用户不知道信谁。
     */
    function verticalMissingCount(item) {
      const shots = (item?.segments ?? []).flatMap(seg => (Array.isArray(seg?.shots) && seg.shots.length ? seg.shots : [seg]))
      return shots.filter(row => !row?.verticalImagePath).length
    }

    /** 出竖版图按钮的文案：缺 0 张时不是「出竖版图 0 张」，而是告诉你已经出齐。 */
    function verticalButtonLabelOf(count) {
      return count > 0 ? `出竖版图 ${count} 张` : '竖版图已出齐'
    }

    /**
     * 平台格脚上的按钮怎么排：
     *  · 有 episode → 「打开」+「导出发布包」；
     *  · 没有 → 「派生」，母版没过审时灰的；
     *  · X 特殊：它自己从来不派生，等小红书竖版成片切片 —— 没得切就一直灰着。
     */
    function platformFootOf(story, platform) {
      const episodes = story?.platforms?.[platform]?.episodes ?? []
      const approved = Boolean(story?.approvedAt)
      if (platform === 'x') {
        const rendered = episodes.find(row => row.hasRender)
        if (rendered) return { kind: 'slice', episode: rendered }
        return {
          kind: 'derive', label: '派生', disabled: true,
          hint: '先派生小红书竖版，再从成片切 60 秒',
        }
      }
      if (episodes.length) return { kind: 'episodes', episode: episodes[0] }
      return {
        kind: 'derive', label: '派生', disabled: !approved,
        hint: '还没做。母版过审后可直接派生。',
      }
    }

    /**
     * 规格标签，四格各按设计稿的排法来（不套同一个模板）：
     * B站 = 画幅 + 分辨率 + 时长 + 封面比例；YouTube = 画幅 + 语言 + 时长 + 章数（不印分辨率）；
     * 小红书 = 画幅 + 分辨率 + 各集时长 + 封面比例；X = 9:16 + ≤ 60s（没有变体也照印）。
     * 还没派生的平台 specs 是空的，画幅退回母版的 —— 派生版本的规格跟着母版走。
     */
    function platformSpecTagsOf(platform, info = {}, master = null) {
      if (platform === 'x') return ['9:16', '≤ 60s']
      const specs = info.specs ?? []
      const first = specs[0] ?? {}
      const cfg = master?.settings ?? {}
      const width = Number(first.width) || Number(cfg.width) || 0
      const height = Number(first.height) || Number(cfg.height) || 0
      const tags = []
      if (width && height) {
        tags.push(width > height ? '16:9' : '9:16')
        if (platform !== 'youtube') tags.push(`${width}×${height}`)
      }
      if (platform === 'youtube') tags.push(specs.some(row => row.language === 'en') || !specs.length ? 'EN' : '中文')
      const secs = (info.episodes ?? []).map(row => Number(row.secs) || 0).filter(Boolean)
      if (secs.length) tags.push(secs.map(formatTimestamp).join(' / '))
      const chapters = Number(master?.outline?.chapters?.length) || 0
      if (platform === 'youtube' && chapters) tags.push(`${chapters} 章`)
      tags.push(platform === 'bilibili' ? '4:3 封面'
        : platform === 'xiaohongshu' ? '3:4 封面' : '')
      return tags.filter(Boolean)
    }

    /** 文案摘录的小标题：各平台发布页要填的字段不一样，照 mockup 分开写。 */
    const COPY_HEAD_OF = {
      bilibili: '标题 · 简介 · 标签',
      youtube: 'Title · Description · Tags',
      xiaohongshu: '标题 · 正文 · 话题 · 置顶评论',
      x: '标题 · 正文 · 话题',
    }

    /**
     * 页脚状态条的两个数字：
     *  · 成片 = 四格里去重后的「有 render 的 episode」（X 复用小红书的成片，不去重会翻倍）；
     *  · 待派生 = 一集都还没有的平台数。
     */
    function storyStatuslineOf(story) {
      const platforms = story?.platforms ?? {}
      const seen = new Set()
      let finished = 0
      for (const info of Object.values(platforms)) {
        for (const episode of info?.episodes ?? []) {
          if (episode.hasRender && !seen.has(episode.id)) {
            seen.add(episode.id)
            finished += 1
          }
        }
      }
      const pending = Object.values(platforms).filter(info => !(info?.episodes ?? []).length).length
      return { finished, pending }
    }

    /**
     * 母版卡那句说明：画幅 · 时长 · 章段镜 · 出图方式 · 旁白进度，再补一句竖版同批出图的交代。
     * 数字全从母版 item 现算；竖版图的张数放在下面体检条里说，这里不重复。
     */
    function masterDescOf(story) {
      const master = story?.master
      if (!master) return '还没有母版项目'
      const cfg = master.settings ?? {}
      const width = Number(cfg.width) || 0
      const height = Number(cfg.height) || 0
      const segments = Array.isArray(master.segments) ? master.segments : []
      const shots = segments.flatMap(seg => (Array.isArray(seg?.shots) && seg.shots.length ? seg.shots : [seg]))
      const chapters = master.outline?.chapters?.length ?? 0
      const segCount = Number(master.counts?.segments) || segments.length
      const parts = []
      if (width && height) parts.push(`横屏 ${width}×${height}`)
      parts.push(formatTimestamp(master.totalSecs || 0))
      parts.push(`${chapters} 章 ${segCount} 段 ${shots.length} 镜`)
      // 一句一镜：切过句（有 shots）或设置里就是 sentence 模式
      if (cfg.shotMode === 'sentence' || segments.some(seg => Array.isArray(seg?.shots) && seg.shots.length)) {
        parts.push('一句一镜')
      }
      const voiced = segments.filter(seg => seg?.audioPath).length
      if (voiced) parts.push(`旁白 ${voiced} 段已配音`)
      const head = parts.join(' · ')
      if (!shots.length) return head
      return `${head}。竖版同批出图 ${shots.length} 张，构图规则按竖屏重写，人物锚点一致。`
    }

    /**
     * 母版卡那条体检条：照设计稿只放四条短句 —— 稿子体检 / 分镜图 / 竖版图 / 人物锚点。
     * 服务端 review.rows 的 label+detail 是给「审一遍」弹窗看的整句，直接拼到这条上会变成
     * 「稿子体检没有 error 没有错误」这种车轱辘话，所以这里按 id 重新措辞、图的张数自己数。
     */
    function masterChipsOf(story, review) {
      const master = story?.master ?? {}
      const segments = Array.isArray(master.segments) ? master.segments : []
      const shots = segments.flatMap(seg => (Array.isArray(seg?.shots) && seg.shots.length ? seg.shots : [seg]))
      const imgDone = shots.filter(row => row?.imagePath).length
      const vertDone = shots.filter(row => row?.verticalImagePath).length
      const rows = review?.rows ?? []
      const rowOf = id => rows.find(row => row.id === id)
      const script = rowOf('script')
      const anchors = rowOf('anchors')
      // 还没体检是灰点（既不是绿也不是黄），体检过才按结果着色
      const scriptUnknown = !script || script.detail === '还没体检'
      const anchorMissing = !anchors || anchors.detail === '没有锚点'
      const scriptText = scriptUnknown
        ? '稿子体检还没做'
        : script.detail === '没有错误'
          ? '稿子体检无错'
          : `稿子体检 ${script.detail}`
      const anchorText = anchorMissing ? '人物锚点未设' : `人物锚点 ${anchors.detail}`
      return [
        { id: 'script', level: scriptUnknown ? '' : script.ok ? 'ok' : 'warn', text: scriptText },
        { id: 'shots', level: shots.length && imgDone === shots.length ? 'ok' : 'warn', text: `分镜图 ${imgDone} / ${shots.length}` },
        { id: 'vertical', level: shots.length && vertDone === shots.length ? 'ok' : 'warn', text: `竖版图 ${vertDone} / ${shots.length}` },
        // 一个锚点都没有是「未设」不是「没过」：照设计稿给灰点
        { id: 'anchors', level: anchorMissing ? '' : anchors.ok ? 'ok' : 'warn', text: anchorText },
      ]
    }

    /**
     * 审一遍弹窗：四条判据列出来，全绿才放行过审。
     * 纯展示 + 回调：过审请求由 StoryView 发，409 带回来的最新 review 和 error 从外面塞进来。
     */
    function ReviewDialog({
      review = { ok: false, rows: [] }, approved = false, error = null,
      onApprove = () => {}, onUnapprove = () => {}, onClose = () => {},
    }) {
      const boxRef = useRef(null)
      useDialog(onClose, boxRef)
      const rows = review?.rows ?? []
      const canApprove = Boolean(review?.ok)
      const missing = rows.filter(row => !row.ok).map(row => row.label)
      return h('div', { className: 'sd-mask', ...maskHandlers(onClose) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': '审一遍', 'aria-modal': 'true', ref: boxRef },
          h('h3', null, '审一遍'),
          h('div', { className: 'sd-hint' }, approved
            ? '母版已过审。取消过审后，四个平台的派生会一起变灰。'
            : '四条判据全绿才放行派生 —— 按服务端跑出来的结果点，别凭感觉。'),
          rows.length
            ? h('div', { className: 'sd-review-list' }, rows.map(row => h('div', { className: 'sd-review-row', key: row.id },
              h('span', { className: 'sd-review-dot', 'data-level': row.ok ? 'ok' : 'warn' }),
              h('div', { className: 'sd-review-main' },
                h('div', { className: 'sd-review-title' }, `${row.ok ? '✓ ' : '✗ '}${row.label}`),
                h('div', { className: 'sd-review-detail' }, row.detail)))))
            : h('div', { className: 'sd-hint' }, '还没有体检结果'),
          error ? h('div', { className: 'sd-error' }, error) : null,
          h('div', { className: 'sd-review-acts' },
            approved
              ? h('button', { className: 'sd-btn', type: 'button', onClick: onUnapprove }, '取消过审')
              : h('button', {
                className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                disabled: !canApprove,
                // 置灰时说清楚还差哪几条，别让人对着灰按钮猜
                title: canApprove ? undefined : `还差：${missing.join('、')}`,
                onClick: onApprove,
              }, '过审并放行派生'))))
    }

    /** 派生选择弹窗：YouTube / 小红书 / X 三行，各带当前状态；母版没过审时整组灰掉。 */
    function DeriveDialog({
      story = {}, onDerive = async () => true, onOpenPublish = () => {}, onClose = () => {},
    }) {
      const boxRef = useRef(null)
      useDialog(onClose, boxRef)
      const approved = Boolean(story.approvedAt)
      const rows = [['youtube', 'YouTube'], ['xiaohongshu', '小红书'], ['x', 'X']]
      return h('div', { className: 'sd-mask', ...maskHandlers(onClose) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': '派生版本', 'aria-modal': 'true', ref: boxRef },
          h('h3', null, '派生版本'),
          h('div', { className: 'sd-hint' }, approved
            ? '母版已过审，选一个平台开始派生；派生出来的版本挂在同一个故事下。'
            : '母版还没过审 —— 先「审一遍」把四条判据过完，派生才会放行。'),
          rows.map(([platform, name]) => {
            const info = story.platforms?.[platform] ?? {}
            const foot = platformFootOf(story, platform)
            const tone = platformToneOf(info.status ?? 'idle')
            // 已经有版本的平台不再给派生：服务端也会 409 拦一道，重复点只会白弹一次错
            const hasVersion = (info.episodes ?? []).length > 0
            const disabled = !approved || (platform === 'x' ? Boolean(foot.disabled) : hasVersion)
            // 提示语要说当前这个按钮真正卡在哪：X 卡的是「没有可切的竖版成片」，不是有没有版本
            const hint = !approved
              ? '母版还没过审'
              : platform === 'x'
                ? foot.hint
                : hasVersion
                  ? '这个平台已经有版本了，从平台卡打开'
                  : (foot.disabled ? foot.hint : undefined)
            return h('div', { className: 'sd-derow', key: platform },
              h('span', { className: 'sd-chdot', style: { background: channelMeta(platform).color } }),
              h('span', { className: 'nm' }, name),
              h('span', { className: 'sd-pill', 'data-tone': tone }, info.label ?? '未做'),
              foot.kind === 'slice'
                ? h('button', {
                  className: 'sd-btn', type: 'button',
                  onClick: () => { onOpenPublish(foot.episode.id); onClose() },
                }, '去切片')
                : h('button', {
                  className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                  // X 没有可切的竖版成片时永远灰；另外两个平台看母版过审 + 有没有版本
                  disabled,
                  title: hint,
                  onClick: async () => {
                    const ok = await onDerive(platform)
                    if (ok !== false) onClose()
                  },
                }, '派生'))
          }),
          h('div', { className: 'sd-dialog-foot' },
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: onClose }, '关闭'))))
    }

    /**
     * 故事页（纯展示）：母版卡 + 四格平台矩阵 + 派生关系说明 + 状态条。
     * 数据全从 props 来（story = /story view 返回体，data = /state 全量），
     * 请求都在 StoryView 里发 —— 这样测试可以直接喂夹具渲染，不用起服务。
     */
    function StoryPage({
      story = {}, data = {}, onBack = () => {}, onOpenItem = () => {}, onOpenPublish = () => {},
      onReload = async () => {}, onApprove = async () => {}, onUnapprove = async () => {}, onDerive = async () => true,
    }) {
      const [reviewOpen, setReviewOpen] = useState(false)
      const [deriveOpen, setDeriveOpen] = useState(false)
      // 409 时服务端会把最新 review 一起回来：盖在 story.review 上，弹窗当场刷新
      const [reviewOverride, setReviewOverride] = useState(null)
      const [reviewError, setReviewError] = useState(null)
      const items = data.items ?? []
      const group = (data.groups ?? []).find(row => row.id === story.groupId) ?? null
      const master = story.master ?? null
      const approved = Boolean(story.approvedAt)
      const review = reviewOverride ?? story.review ?? { ok: false, rows: [] }
      const statusline = storyStatuslineOf(story)

      const itemOf = id => (id === master?.id ? master : items.find(row => row.id === id) ?? null)

      const approve = async () => {
        setReviewError(null)
        try {
          await onApprove()
          // 成功后服务端那份 review 已经随 view 回来了，别让旧的盖住它
          setReviewOverride(null)
        } catch (err) {
          setReviewError(err.message)
          if (err.body?.review) setReviewOverride(err.body.review)
        }
      }

      const unapprove = async () => {
        setReviewError(null)
        try {
          await onUnapprove()
          setReviewOverride(null)
        } catch (err) {
          setReviewError(err.message)
        }
      }

      const platformKeys = ['bilibili', 'youtube', 'xiaohongshu', 'x']

      const thumbNode = (episode, platform) => {
        const item = itemOf(episode.id)
        const thumb = item ? projectThumb(item) : null
        const cfg = item?.settings ?? {}
        const vertical = Number(cfg.width) > 0 && Number(cfg.height) > 0
          ? Number(cfg.height) > Number(cfg.width)
          : platform === 'xiaohongshu' || platform === 'x'
        // 母版的封面走 view 给的 horizontalCover（第一张分镜图），比现翻 segments 更准
        const rel = episode.id === master?.id && master.horizontalCover
          ? master.horizontalCover
          : thumb?.src ?? null
        const ratio = vertical ? '9' : '16'
        if (!rel) return h('span', { className: 'sd-pthumb', 'data-ratio': ratio })
        const at = thumb?.at
        return h('img', {
          className: 'sd-pthumb', 'data-ratio': ratio, alt: '', loading: 'lazy',
          src: mediaUrl(episode.id, rel, typeof at === 'number' ? at : (at ? Date.parse(at) : undefined)),
        })
      }

      const platformCard = platform => {
        const info = story.platforms?.[platform] ?? {}
        const episodes = info.episodes ?? []
        const foot = platformFootOf(story, platform)
        const meta = channelMeta(platform)
        const thumbs = episodes.map(episode => thumbNode(episode, platform))
        const specTags = platformSpecTagsOf(platform, info, story.master ?? null)
        return h('article', {
          className: 'sd-pcard', key: platform,
          ...(foot.kind === 'derive' && foot.disabled ? { 'data-locked': '1' } : null),
        },
        h('div', { className: 'sd-phead' },
          h('span', { className: 'sd-chdot', style: { background: meta.color } }),
          h('b', null, meta.label),
          h('span', { className: 'mode' }, info.mode ?? '')),
        h('div', { className: 'sd-pbody' },
          thumbs.length > 1
            ? h('div', { className: 'sd-pthumbs' }, thumbs)
            : thumbs[0] ?? null,
          episodes.length
            ? h('div', { className: 'sd-pname' },
              episodes.map(row => row.title || '未命名').join(' · ')
              // 小红书多集时补一句切断说明，不然两行标题看着像重复的两条
              + (platform === 'xiaohongshu' && episodes.length > 1 ? '（母版按章切断，每集独立冷开场）' : ''))
            : null,
          specTags.length
            ? h('div', { className: 'sd-pspec' }, specTags.map(tag => h('span', { className: 'kb', key: tag }, tag)))
            : null,
          info.copy
            ? h('div', { className: 'sd-pcopy' },
              h('span', { className: 'h' }, COPY_HEAD_OF[platform] ?? '标题 · 简介 · 文案'),
              h('br'),
              h('span', { className: 'txt' }, info.copy))
            : null,
          foot.kind !== 'episodes' && foot.kind !== 'slice'
            ? h('div', { className: 'sd-lockmsg' }, foot.hint)
            : null,
          h('div', { className: 'sd-pfoot' },
            h('span', { className: 'sd-pill', 'data-tone': platformToneOf(info.status ?? 'idle') },
              info.date ? `${info.label ?? ''} ${info.date}` : info.label ?? '未做'),
            foot.kind === 'episodes'
              ? h(React.Fragment, null,
                h('button', {
                  className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                  onClick: () => onOpenItem(foot.episode.id),
                }, '打开'),
                h('button', {
                  className: 'sd-btn', type: 'button',
                  onClick: () => onOpenPublish(foot.episode.id),
                }, '导出发布包'))
              : foot.kind === 'slice'
                ? h('button', {
                  className: 'sd-btn', type: 'button',
                  onClick: () => onOpenPublish(foot.episode.id),
                }, '去切片')
                : h('button', {
                  className: 'sd-btn', type: 'button',
                  disabled: Boolean(foot.disabled),
                  title: foot.disabled ? foot.hint : undefined,
                  onClick: () => onDerive(platform),
                }, foot.label ?? '派生'))))
      }

      return h(React.Fragment, null,
        h('div', { className: 'sd-head' },
          h('button', {
            className: 'sd-crumb', type: 'button',
            onClick: () => onBack(group),
          }, group ? `‹ ${group.name} › 故事` : '‹ 我的作品 › 故事'),
          h('div', { className: 'sd-head-row' },
            h('div', { className: 'sd-head-title' },
              h('h1', { className: 'sd-h1' }, story.title || '未命名故事'),
              h('div', { className: 'sd-sub' },
                master?.topic
                  ? `${master.topic}${story.motif ? ` · 母题：${story.motif}` : ''}`
                  : story.motif ? `母题：${story.motif}` : (story.brief || '还没有母版'))),
            h('div', { className: 'sd-actions' },
              h('button', {
                className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                disabled: !master,
                onClick: () => master && onOpenItem(master.id),
              }, '看母版'),
              h('button', {
                className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                onClick: () => setDeriveOpen(true),
              }, '＋ 派生版本')))),
        h('div', { className: 'sd-body sd-series-page' },
          h('section', { className: 'sd-master' },
            master?.horizontalCover
              ? h('img', {
                className: 'sd-m16', alt: '',
                // 带 updatedAt 当版本号：重出图后 URL 变，浏览器才不会拿旧封面
                src: mediaUrl(master.id, master.horizontalCover, master.updatedAt ? Date.parse(master.updatedAt) : undefined),
              })
              : h('span', { className: 'sd-m16' }),
            h('div', { className: 'sd-m9wrap' },
              master?.verticalCover
                ? h('img', {
                  className: 'sd-m9', alt: '',
                  src: mediaUrl(master.id, master.verticalCover, master.updatedAt ? Date.parse(master.updatedAt) : undefined),
                })
                // 竖版图没出齐时给灰占位，不留一个裂图图标
                : h('span', { className: 'sd-m9' }),
              h('span', null, '9:16 竖版图')),
            h('div', { className: 'sd-minfo' },
              h('div', { className: 'sd-mtitle' },
                '中文母版',
                h('span', { className: 'sd-pill', ...(approved ? null : { 'data-tone': 'wait' }) },
                  approved ? `已过审 · ${monthDayOf(story.approvedAt)} 定稿` : '母版待审')),
              h('div', { className: 'sd-mdesc' }, masterDescOf(story)),
              h('div', { className: 'sd-mrow' },
                masterChipsOf(story, review).flatMap((chip, index, list) => [
                  h('span', {
                    key: `d-${chip.id}`, className: 'sd-review-dot',
                    ...(chip.level ? { 'data-level': chip.level } : null),
                    style: { marginTop: 0 },
                  }),
                  h('span', { key: `t-${chip.id}` }, chip.text),
                  index < list.length - 1
                    ? h('span', { key: `s-${chip.id}`, style: { color: 'var(--dsw-alias-border-l1)' } }, '|')
                    : null,
                ]))),
            h('div', { className: 'sd-macts' },
              h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: () => setReviewOpen(true) }, '审一遍'),
              h('button', {
                className: 'sd-btn', type: 'button',
                disabled: !master,
                onClick: () => master && onOpenPublish(master.id),
              }, '导出母版'))),
          h('div', { className: 'sd-mgrid' }, platformKeys.map(platformCard)),
          h('div', { className: 'sd-noteline' },
            '派生关系：',
            h('b', { style: { color: 'var(--dsw-alias-brand-primary)' } }, '英文版'),
            '复制母版分镜图并本地化重写旁白 · ',
            h('b', { style: { color: 'var(--dsw-alias-brand-primary)' } }, '小红书'),
            '复用母版事实与人物锚点，竖版图另出、稿子按章切断 · ',
            h('b', { style: { color: 'var(--dsw-alias-brand-primary)' } }, 'X'),
            '从任一竖版成片切片。母版改稿后，已派生版本会标「过期」并提示重出。'),
          h('div', { className: 'sd-statusline' },
            h('span', { className: 'sd-review-dot', 'data-level': approved ? 'ok' : 'warn' }),
            approved ? '母版已过审' : '母版待审',
            h('span', { className: 'sd-review-dot', 'data-level': statusline.finished ? 'ok' : undefined }),
            `${statusline.finished} 条成片`,
            h('span', { className: 'sd-review-dot' }),
            `${statusline.pending} 条待派生`,
            h('span', { className: 'sp' }),
            h('span', null, '英文版暂不人工审稿'))),
        reviewOpen
          ? h(ReviewDialog, {
            review, approved, error: reviewError,
            onApprove: approve, onUnapprove: unapprove,
            onClose: () => { setReviewOpen(false); setReviewError(null) },
          })
          : null,
        deriveOpen
          ? h(DeriveDialog, {
            story, onDerive, onOpenPublish,
            onClose: () => setDeriveOpen(false),
          })
          : null)
    }

    /**
     * 故事页容器：负责拉 /story view、发过审 / 取消过审 / 派生，
     * 页面长什么样全交给 StoryPage（纯 props）。404 时提示一句就停，不渲染空页面。
     */
    function StoryView({
      storyId, data = {}, onBack = () => {}, onOpenItem = () => {}, onOpenPublish = () => {},
      onReload = async () => {}, setNotice = () => {},
    }) {
      const [story, setStory] = useState(null)
      const [error, setError] = useState(null)
      const seqRef = useRef(0)
      // setNotice 每轮渲染都可能是新引用：收进 ref，不能因为它变了就重发 view 请求
      const noticeRef = useRef(setNotice)
      noticeRef.current = setNotice
      const reloadView = useCallback(async () => {
        if (!storyId) { setError('没有选中故事'); return }
        const mine = ++seqRef.current
        try {
          const result = await post('story', { op: 'view', id: storyId })
          // 旧响应晚回来不能盖掉新响应
          if (mine !== seqRef.current) return
          setStory(result?.story ?? null)
          setError(null)
        } catch (err) {
          if (mine !== seqRef.current) return
          setError(err.message)
          // 404：故事刚被删了 —— 提示一句就停在这，别渲染一张空故事页
          if (err?.status === 404) {
            setStory(null)
            noticeRef.current?.({ tone: 'error', text: err.message })
          }
        }
      }, [storyId])

      // 换了一个故事先把上一个的页面收起来：加载态里点不了旧故事的按钮，
      // 声明在拉取 effect 前面，保证「清空 → 拉新的」这个顺序
      useEffect(() => { setStory(null); setError(null) }, [storyId])
      useEffect(() => { reloadView() }, [reloadView])

      const approve = useCallback(async () => {
        await post('story', { op: 'approve', id: storyId })
        noticeRef.current?.('母版已过审，四个平台可以派生了')
        await onReload()
        await reloadView()
      }, [storyId, onReload, reloadView])

      const unapprove = useCallback(async () => {
        await post('story', { op: 'unapprove', id: storyId })
        noticeRef.current?.('已取消过审，各平台派生重新变灰')
        await onReload()
        await reloadView()
      }, [storyId, onReload, reloadView])

      /** 派生：成功回 true（弹窗好关掉），失败在服务端中文错误上停住并回 false。 */
      const derive = useCallback(async platform => {
        try {
          const result = await post('story', { op: 'derive', id: storyId, platform })
          if (platform === 'youtube') noticeRef.current?.('英文派生任务已开始')
          else if (platform === 'xiaohongshu') noticeRef.current?.(`已派生 ${result?.ids?.length ?? 0} 集竖版`)
          else noticeRef.current?.('派生任务已开始')
          await onReload()
          await reloadView()
          return true
        } catch (err) {
          noticeRef.current?.({ tone: 'error', text: err.message })
          return false
        }
      }, [storyId, onReload, reloadView])

      if (error && !story) {
        return h(React.Fragment, null,
          h('div', { className: 'sd-head' },
            h('button', { className: 'sd-crumb', type: 'button', onClick: () => onBack(null) }, '‹ 返回'),
            h('div', { className: 'sd-head-row' },
              h('div', { className: 'sd-head-title' },
                h('h1', { className: 'sd-h1' }, '故事'),
                h('div', { className: 'sd-sub' }, '故事没能打开')))),
          h('div', { className: 'sd-body' }, h('div', { className: 'sd-error' }, error)))
      }
      if (!story) {
        return h(React.Fragment, null,
          h('div', { className: 'sd-head' },
            h('button', { className: 'sd-crumb', type: 'button', onClick: () => onBack(null) }, '‹ 返回'),
            h('div', { className: 'sd-head-row' },
              h('div', { className: 'sd-head-title' },
                h('h1', { className: 'sd-h1' }, '故事'),
                h('div', { className: 'sd-sub' }, '正在读故事…')))),
          h('div', { className: 'sd-body' }, h('div', { className: 'sd-hint' }, '正在拉故事页数据…')))
      }
      return h(StoryPage, {
        story, data, onBack, onOpenItem, onOpenPublish, onReload,
        onApprove: approve, onUnapprove: unapprove, onDerive: derive,
      })
    }

    // ------------------------------------------------------------------ 全局页（人物 / 素材 / 发布 / 数据）

    /** 人物库：跨项目聚合定稿锚点。锚点本身属于项目，点一个回到那个项目去改。 */
    function AnchorLibrary({ items, onOpen }) {
      const rows = []
      for (const item of items) {
        for (const row of (item.anchors ?? [])) rows.push({ ...row, itemId: item.id, itemTitle: item.title })
      }
      return h('div', { className: 'sd-pane' },
        h('div', { className: 'sd-head' },
          h('h1', { className: 'sd-h1' }, '人物库'),
          h('div', { className: 'sd-sub' },
            rows.length
              ? `${items.length} 个项目共 ${rows.length} 条锚点 · 点一个回到它所在的项目去改`
              : '还没有人物锚点')),
        h('div', { className: 'sd-body' },
          rows.length
            ? h('div', { className: 'sd-facegrid' }, rows.map(row => {
              // 锚点的图在候选列表里，定稿的优先；没有候选就是还没画过
              const pic = row.approved || (row.candidates ?? []).slice(-1)[0] || ''
              return h('button', {
                key: `${row.itemId}-${row.id ?? row.name}`,
                className: 'sd-facecard', type: 'button',
                title: row.desc || '',
                onClick: () => onOpen(row.itemId),
              },
              h('span', { className: 'sd-faceimg' },
                pic
                  ? h('img', { src: mediaUrl(row.itemId, pic), alt: '', loading: 'lazy' })
                  : h(DeskIcon, { size: 18 })),
              h('b', null, row.name || '未命名'),
              h('s', null, row.itemTitle || ''),
              h('em', null, row.approved ? '已定稿' : pic ? '待确认' : '未画'))
            }))
            : h('div', { className: 'sd-empty' },
              h('div', null, '还没有人物锚点。'),
              h('div', null, '进任意项目 → 参考图，抽一次人物和场景，定稿之后这里就会汇总。'))))
    }

    /** 素材库：BGM 已接；音效/片头模板还没接，说明清楚，别放个白页。 */
    function AssetLibrary({ data, onReload }) {
      const files = data?.bgmFiles ?? []
      // 进入素材库时重新拉一次 /state：用户刚按提示把文件放进目录，列表要能立刻看到
      useEffect(() => { onReload?.() }, [onReload])
      return h('div', { className: 'sd-pane' },
        h('div', { className: 'sd-head' },
          h('h1', { className: 'sd-h1' }, '素材库'),
          h('div', { className: 'sd-sub' }, 'BGM · 音效 · 片头模板')),
        h('div', { className: 'sd-body' },
          h('div', { className: 'sd-card-block' },
            h('div', { className: 'sd-block-title', style: { display: 'flex', alignItems: 'center', gap: 8 } },
              '背景音乐',
              h('button', {
                className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                onClick: () => onReload?.(),
              }, '刷新')),
            h('div', { className: 'sd-hint' },
              `把 mp3 / m4a / wav / ogg / flac 放进 ${data?.bgmDir || 'assets/bgm'}，在「成片」页的下拉里选；混音时旁白会自动把音乐压下去。`),
            files.length
              ? h('div', { className: 'sd-rows', style: { marginTop: 10 } }, files.map(row => h('div', { className: 'sd-rowitem', key: row.name },
                h('span', { className: 'sd-rowitem-t' }, row.name),
                h('span', { className: 'sd-rowitem-m' }, `${Math.max(1, Math.round(row.size / 1024))} KB`))))
              : h('div', { className: 'sd-hint', style: { marginTop: 10 } }, '目录里还没有文件。')),
          h('div', { className: 'sd-card-block', style: { marginTop: 12 } },
            h('div', { className: 'sd-block-title' }, '音效 / 片头模板'),
            h('div', { className: 'sd-hint' },
              '转场音效和更多片头模板还没接；成片页的片头标题卡已经可用。'))))
    }

    /** 发布：把所有已成片的项目列出来，点进去到那一条的发布页。 */
    // 发布总览按「题目」聚合：上/下集和长版标题去掉括号后是同一个 key
    function topicKeyOf(item = {}) {
      const raw = String(item.topic || item.title || '').replace(/\s+/g, ' ').trim()
      if (!raw) return ''
      const stripped = raw
        .replace(/[（(]\s*(?:上|下|中|上集|下集|上篇|下篇|前篇|后篇|part\s*\d+|[ivx]+)\s*[)）]/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
      const head = stripped.split(/[：:｜|]/)[0].trim() || stripped
      return head.replace(/[\s·,，。.!！?？"'“”‘’]/g, '').toLocaleLowerCase()
    }

    function topicDisplay(item = {}) {
      const raw = String(item.topic || item.title || '').replace(/\s+/g, ' ').trim()
      const stripped = raw
        .replace(/[（(]\s*(?:上|下|中|上集|下集|上篇|下篇|前篇|后篇|part\s*\d+|[ivx]+)\s*[)）]/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
      return stripped.split(/[：:｜|]/)[0].trim() || stripped || raw
    }

    function topicEditionTag(item = {}) {
      const mark = String(item.title || '').match(/[（(]\s*(上|下|中)\s*[)）]/)
      if (mark) return mark[1]
      return Number(item.settings?.width) < Number(item.settings?.height)
        ? '竖版'
        : item.language === 'en' ? '英文长版' : '中文长版'
    }

    const HUB_PLATFORMS = [
      { id: 'x', label: 'X（Twitter）', icon: '𝕏', note: '60 秒竖版切片' },
      { id: 'xiaohongshu', label: '小红书', icon: '红', note: '竖版 · 标题 / 正文 / 封面' },
      { id: 'youtube', label: 'YouTube', icon: '▶', note: '16:9 · 标题 / 简介 / 章节' },
      { id: 'bilibili', label: 'B站', icon: 'B', note: '4:3 封面 · 标题 / 简介 / 标签' },
    ]

    function PublishOverview({ items, onOpenTopic }) {
      const ready = items.filter(item => item.render)
      const groups = []
      const byKey = new Map()
      for (const item of ready) {
        const key = topicKeyOf(item) || item.id
        let group = byKey.get(key)
        if (!group) {
          group = { key, title: topicDisplay(item) || item.title || '未命名', items: [] }
          byKey.set(key, group)
          groups.push(group)
        }
        group.items.push(item)
      }
      for (const group of groups) {
        group.items.sort((a, b) => {
          const rank = item => /[（(]\s*上\s*[)）]/.test(item.title || '') ? 0
            : /[（(]\s*下\s*[)）]/.test(item.title || '') ? 2
              : Number(item.settings?.width) < Number(item.settings?.height) ? 5 : 9
          return rank(a) - rank(b) || String(a.title).localeCompare(String(b.title), 'zh')
        })
      }
      groups.sort((a, b) => {
        const latest = group => Math.max(...group.items.map(item => Date.parse(item.render?.at) || 0))
        return latest(b) - latest(a)
      })
      return h('div', { className: 'sd-pane' },
        h('div', { className: 'sd-head' },
          h('h1', { className: 'sd-h1' }, '发布'),
          h('div', { className: 'sd-sub' },
            ready.length
              ? `${groups.length} 个题目 · ${ready.length} 条成片，按题目看各平台版本`
              : '还没有成片')),
        h('div', { className: 'sd-body' },
          ready.length
            ? h('div', { className: 'sd-hub-list' },
              h('div', { className: 'sd-hint', style: { marginBottom: 2 } },
                '同一题目的上/下集与长版已归到一组；点开题目可以直接看视频、复制各平台文案。'),
              groups.map(group => {
                const labels = group.items.map(item => topicEditionTag(item)).filter(Boolean)
                const platforms = new Set()
                for (const item of group.items) {
                  if (Number(item.settings?.width) < Number(item.settings?.height)) {
                    platforms.add('小红书')
                    platforms.add('X 切片')
                  } else if (item.language === 'en') {
                    platforms.add('YouTube')
                  } else {
                    platforms.add('YouTube')
                    platforms.add('B站')
                  }
                }
                return h('div', { className: 'sd-hub-row', key: group.key },
                  h('div', { className: 'sd-hub-rowmain' },
                    h('span', { className: 'sd-hub-title' }, group.title),
                    h('span', { className: 'sd-hub-meta' },
                      `${group.items.length} 条成片${labels.length ? ' · ' + labels.join(' / ') : ''}`),
                    h('span', { className: 'sd-hub-meta' }, [...platforms].join(' · '))),
                  h('button', {
                    className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                    onClick: () => onOpenTopic(group.items[0].id),
                  }, '打开题目'))
              }))
            : h('div', { className: 'sd-empty' },
              h('div', null, '还没有成片。'),
              h('div', null, '先去项目里合成一条，这里才会出现可发布的东西。'))))
    }

    function PublishTopic({ anchorId, items, onBack, onOpenItem, onOpenPublish }) {
      const [topic, setTopic] = useState(null)
      const [error, setError] = useState(null)
      const [loading, setLoading] = useState(true)
      const [mode, setMode] = useState('cards')
      const [copied, setCopied] = useState('')
      // 宿主没重启时旧进程还没有 publish/topic；用逐条 publish/read 在客户端拼出同一份聚合，
      // 不要求用户为了一个只读页去重启整个工作台。
      const fallbackTopic = async () => {
        const anchor = (items ?? []).find(row => row.id === anchorId)
        const key = topicKeyOf(anchor || {})
        const group = (items ?? []).filter(row => row.render
          && (topicKeyOf(row) || row.id) === (key || anchorId))
        const rank = row => {
          if (/[（(]\s*上\s*[)）]|上集|上篇/.test(row.title || '')) return 0
          if (/[（(]\s*下\s*[)）]|下集|下篇/.test(row.title || '')) return 2
          return Number(row.settings?.width) < Number(row.settings?.height) ? 5 : 9
        }
        group.sort((a, b) => rank(a) - rank(b) || String(a.title).localeCompare(String(b.title), 'zh'))
        const rows = await Promise.all(group.map(async row => ({
          item: row,
          publish: (await post('publish/read', { id: row.id })).publish,
        })))
        const platforms = { x: [], xiaohongshu: [], youtube: [], bilibili: [] }
        for (const { item, publish } of rows) {
          const targets = Array.isArray(publish?.targets) ? publish.targets : []
          const title = String(item.title || '')
          const mark = title.match(/[（(]\s*(上|下|中)\s*[)）]/)
          const vertical = publish?.verticalExists && publish?.vertical
          const dims = vertical ? publish.vertical : publish.video
          const edition = mark ? mark[1]
            : Number(publish?.video?.height) > Number(publish?.video?.width) ? '竖版'
              : item.language === 'en' ? '英文长版' : '中文长版'
          const base = { itemId: item.id, itemTitle: title, edition, renderAt: publish?.renderAt || null }
          const check = platform => {
            const rows2 = (publish?.checks ?? []).filter(c => c.platform === platform)
            return {
              errors: rows2.filter(c => c.state === 'error').length,
              warnings: rows2.filter(c => c.state === 'warn').length,
              published: Boolean((publish?.records ?? []).some(r => r.platform === platform && r.status === 'published')),
            }
          }
          if (targets.includes('x') && publish?.clip?.path) {
            platforms.x.push({ ...base, platform: 'x',
              video: {
                path: publish.clip.path, secs: publish.clip.secs, at: publish.clip.at,
                width: publish.video?.width ?? 0, height: publish.video?.height ?? 0,
              },
              cover: publish.cover?.path ? publish.cover : null,
              copyTitle: '',
              copyText: publish.copyTexts?.x || publish.variants?.x?.text || '',
              copyBody: publish.variants?.x?.text || '', ...check('x') })
          }
          if (targets.includes('xiaohongshu') && dims?.path
            && Number(dims.height) >= Number(dims.width)) {
            platforms.xiaohongshu.push({ ...base, platform: 'xiaohongshu', video: dims,
              cover: publish.cover?.path ? publish.cover : null,
              copyTitle: publish.variants?.xiaohongshu?.title || '',
              copyText: publish.copyTexts?.xiaohongshu || publish.variants?.xiaohongshu?.body || '',
              copyBody: publish.variants?.xiaohongshu?.body || '', ...check('xiaohongshu') })
          }
          for (const platform of ['youtube', 'bilibili']) {
            if (!targets.includes(platform) || !publish?.video?.path) continue
            const variant = publish.variants?.[platform] || {}
            const cover = platform === 'youtube' ? publish.coverYoutube : publish.coverBilibili
            platforms[platform].push({ ...base, platform, video: publish.video,
              cover: cover?.path ? cover : null,
              copyTitle: variant.title || '',
              copyText: publish.copyTexts?.[platform] || variant.description || '',
              copyBody: variant.description || '', ...check(platform) })
          }
        }
        return {
          key,
          title: topicDisplay(anchor || {}) || anchor?.title || '未命名',
          items: group.map(row => row.id),
          platforms,
        }
      }

      const load = async () => {
        setLoading(true)
        setError(null)
        try {
          try {
            const result = await post('publish/topic', { id: anchorId })
            setTopic(result.topic)
          } catch (err) {
            if (!/接口不存在/.test(err.message)) throw err
            setTopic(await fallbackTopic())
          }
        } catch (err) {
          setError(err.message)
        } finally {
          setLoading(false)
        }
      }
      useEffect(() => { load() }, [anchorId])

      const copy = async (key, text) => {
        try {
          await navigator.clipboard.writeText(text)
          setCopied(key)
          setTimeout(() => setCopied(''), 1600)
        } catch (err) {
          setCopied('')
        }
      }

      if (loading && !topic) {
        return h('div', { className: 'sd-pane' },
          h('div', { className: 'sd-body', style: { paddingTop: 48, color: 'var(--dsw-alias-label-tertiary)' } }, '正在读这个题目的发布包…'))
      }
      if (error) {
        return h('div', { className: 'sd-pane' },
          h('div', { className: 'sd-body' },
            h('div', { className: 'sd-error' }, error),
            h('button', { className: 'sd-btn', type: 'button', onClick: load }, '重试')))
      }
      if (!topic) return null

      const editions = [
        ...(topic.platforms?.x ?? []).map(ed => ({ platform: HUB_PLATFORMS[0], ed })),
        ...(topic.platforms?.xiaohongshu ?? []).map(ed => ({ platform: HUB_PLATFORMS[1], ed })),
        ...(topic.platforms?.youtube ?? []).map(ed => ({ platform: HUB_PLATFORMS[2], ed })),
        ...(topic.platforms?.bilibili ?? []).map(ed => ({ platform: HUB_PLATFORMS[3], ed })),
      ]

      const statusOf = ed => {
        if (ed.errors) return { text: `${ed.errors} 个错误`, tone: 'error' }
        if (ed.warnings) return { text: `${ed.warnings} 个提醒`, tone: 'warn' }
        if (ed.published) return { text: '已发布', tone: 'ok' }
        return { text: '未发布', tone: '' }
      }

      const videoOf = (ed, className = 'sd-hub-video') => {
        const version = Date.parse(ed.video?.at || ed.renderAt) || 0
        const portrait = Number(ed.video?.height) > Number(ed.video?.width)
        const poster = ed.cover?.path
          ? mediaUrl(ed.itemId, ed.cover.path, Date.parse(ed.cover.at || ed.renderAt) || version)
          : undefined
        return h('div', { className, 'data-shape': portrait ? 'portrait' : 'landscape' },
          h('video', {
            controls: true,
            preload: 'metadata',
            poster,
            src: mediaUrl(ed.itemId, ed.video.path, version),
          }))
      }

      const editionCard = (ed, platform) => {
        const status = statusOf(ed)
        const key = ed.itemId + ':' + platform.id
        return h('div', { className: 'sd-hub-ed', key },
          videoOf(ed),
          h('div', { className: 'sd-hub-edmain' },
            h('div', { className: 'sd-hub-edhead' },
              h('span', { className: 'sd-hub-edname' }, ed.edition),
              h('span', { className: 'sd-pub-chip', 'data-tone': status.tone || undefined }, status.text)),
            h('div', { className: 'sd-hub-edmeta' },
              `${formatSecs(ed.video.secs || 0)} · ${ed.video.width}×${ed.video.height}`),
            h('div', { className: 'sd-hub-copytitle' },
              ed.copyTitle || (platform.id === 'x' ? 'X 帖文' : '还没有生成标题')),
            h('div', { className: 'sd-hub-copytext' }, ed.copyBody || ed.copyText || '还没有生成文案，去单条发布页生成。'),
            h('div', { className: 'sd-hub-actions' },
              h('button', {
                className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                disabled: !ed.copyText,
                onClick: () => copy(key, ed.copyText),
              }, copied === key ? '已复制' : '复制文案'),
              h('button', {
                className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                onClick: () => onOpenPublish?.(ed.itemId),
              }, '打开发布页'),
              h('button', {
                className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                onClick: () => onOpenItem?.(ed.itemId),
              }, '看成片'))))
      }

      const cards = HUB_PLATFORMS.map(platform => {
        const list = topic.platforms?.[platform.id] ?? []
        if (!list.length) return null
        return h('div', { className: 'sd-hub-card', key: platform.id },
          h('div', { className: 'sd-hub-cardhead' },
            h('span', { className: 'sd-pub-picon', 'data-platform': platform.id }, platform.icon),
            h('div', { style: { minWidth: 0 } },
              h('div', { className: 'sd-hub-cardtitle' }, platform.label),
              h('div', { className: 'sd-hub-cardsub' }, platform.note)),
            h('span', { className: 'sd-pub-chip' }, `${list.length} 个版本`)),
          h('div', { className: 'sd-hub-eds' }, list.map(ed => editionCard(ed, platform))))
      })

      return h('div', { className: 'sd-pane' },
        h('div', { className: 'sd-head' },
          h('div', { className: 'sd-head-row' },
            h('div', { style: { minWidth: 0 } },
              h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: onBack }, '← 发布总览'),
              h('h1', { className: 'sd-h1', style: { marginTop: 8 } }, topic.title || '题目发布'),
              h('div', { className: 'sd-sub' },
                `${topic.items?.length ?? 0} 条成片 · ${editions.length} 个平台版本 · 同一题目的上/下集与长版`)),
            h('div', { className: 'sd-pub-switch', style: { marginTop: 0, alignSelf: 'flex-end' } },
              h('button', { type: 'button', 'data-on': mode === 'cards' ? '1' : '0', onClick: () => setMode('cards') }, '卡片'),
              h('button', { type: 'button', 'data-on': mode === 'matrix' ? '1' : '0', onClick: () => setMode('matrix') }, '矩阵')))),
        h('div', { className: 'sd-body' },
          mode === 'cards'
            ? h('div', { className: 'sd-hub-grid' }, cards)
            : h('div', { className: 'sd-hub-matrix' },
              h('div', { className: 'sd-hub-mhead' },
                h('span', null, '平台'), h('span', null, '版本'), h('span', null, '视频'), h('span', null, '发布文案'), h('span', null, '状态')),
              editions.map(({ platform, ed }) => {
                const status = statusOf(ed)
                const key = ed.itemId + ':' + platform.id
                return h('div', { className: 'sd-hub-mrow', key },
                  h('div', { className: 'sd-hub-mplatform' },
                    h('span', { className: 'sd-pub-picon', 'data-platform': platform.id }, platform.icon),
                    h('span', null, platform.label)),
                  h('div', null, ed.edition, h('br'), h('span', { className: 'sd-hub-mmeta' }, formatSecs(ed.video.secs || 0))),
                  h('div', null, videoOf(ed, 'sd-hub-mvideo')),
                  h('div', { className: 'sd-hub-mcopy' },
                    h('b', null, ed.copyTitle || (platform.id === 'x' ? 'X 帖文' : '还没有生成标题')),
                    h('div', null, ed.copyBody || ed.copyText || '还没有生成文案')),
                  h('div', { className: 'sd-hub-mactions' },
                    h('span', { className: 'sd-pub-chip', 'data-tone': status.tone || undefined }, status.text),
                    h('button', {
                      className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: !ed.copyText,
                      onClick: () => copy(key, ed.copyText),
                    }, copied === key ? '已复制' : '复制'),
                    h('button', {
                      className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                      onClick: () => onOpenPublish?.(ed.itemId),
                    }, '打开发布页')))
              }))))
    }

    /** 数据：本地账本。播放量还没有回流通道，这里只算它真能算的。 */
    function DataOverview({ items, onOpen }) {
      const segs = items.reduce((n, item) => n + (item.counts.segments || 0), 0)
      const secs = items.reduce((n, item) => n + (item.totalSecs || 0), 0)
      const done = items.filter(item => item.render).length
      const imaged = items.reduce((n, item) => n + (item.counts.imaged || 0), 0)
      const voiced = items.reduce((n, item) => n + (item.counts.voiced || 0), 0)
      const people = items.reduce((n, item) => n + ((item.anchors ?? []).length), 0)
      const cards = [
        ['项目', String(items.length)],
        ['已成片', String(done)],
        ['旁白总长', formatSecs(secs)],
        ['段落', String(segs)],
        ['已配音', `${voiced}/${segs}`],
        ['已出图', `${imaged}/${segs}`],
        ['人物锚点', String(people)],
        ['出图成本', '¥0.00'],
      ]
      return h('div', { className: 'sd-pane' },
        h('div', { className: 'sd-head' },
          h('h1', { className: 'sd-h1' }, '数据'),
          h('div', { className: 'sd-sub' }, '本地账本 · 播放数据还没有回流通道，这一页只算工作台自己的账')),
        h('div', { className: 'sd-body' },
          h('div', { className: 'sd-statgrid' }, cards.map(([label, value]) => h('div', { className: 'sd-stat', key: label },
            h('b', null, label), h('s', null, value)))),
          h('div', { className: 'sd-rows' }, items.map(item => h('div', { className: 'sd-rowitem', key: item.id },
            h('span', { className: 'sd-rowitem-t' }, item.title || '未命名'),
            h('span', { className: 'sd-rowitem-m' }, `${item.counts.segments} 段`),
            h('span', { className: 'sd-rowitem-m' }, formatSecs(item.totalSecs || 0)),
            h('span', { className: 'sd-rowitem-m' }, `配音 ${item.counts.voiced}/${item.counts.segments}`),
            h('span', { className: 'sd-rowitem-m' }, item.render ? '已成片' : item.stageLabel),
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: () => onOpen(item.id) }, '打开'))))))
    }

    function EmptyState({ onCreate, model }) {
      return h('div', { className: 'sd-pane' },
        h('div', { className: 'sd-head' },
          h('div', { className: 'sd-head-row' },
            h('div', { className: 'sd-head-title' },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 9 } },
                h(DeskIcon, { size: 24 }),
                h('h1', { className: 'sd-h1' }, '声画工作台')),
              h('div', { className: 'sd-sub' }, '一个主题或一本书 → 稿子 → 旁白 → 分镜图 → 竖屏成片')),
            h('button', { className: 'sd-btn', 'data-kind': 'primary', onClick: onCreate }, '新建项目'))),
        h('div', { className: 'sd-body' },
          h('div', { className: 'sd-empty' },
            h('div', null, '还没有项目。'),
            h('div', null, '给它一个主题（比如「九子夺嫡」「安史之乱怎么爆的」「一场暴雨是怎么形成的」），或者贴一段原文，剩下的它自己往下做。'),
            h('div', { className: 'sd-hint', style: { marginTop: 14 } },
              model ? `文案模型：${model.provider} · ${model.model}` : '还没有可用模型：先去设置里接一个，否则写不了稿'))))
    }

    // ------------------------------------------------------------------ 项目详情

    /** 任务跑了多久，省得用户以为卡死。 */
    function elapsedLabel(startedAt) {
      const started = new Date(startedAt).getTime()
      if (!Number.isFinite(started)) return ''
      const secs = Math.max(0, Math.round((Date.now() - started) / 1000))
      if (secs < 60) return `已用 ${secs} 秒`
      return `已用 ${Math.floor(secs / 60)} 分 ${secs % 60} 秒`
    }

    /** 下载用的文件名：用项目标题，去掉文件系统不认的字符，留个兜底名。 */
    function downloadName(item, suffix = '') {
      const raw = String(item?.title ?? '').trim()
      // / \ : * ? " < > | 在 Windows/macOS/Linux 上至少有一个不认，统一换掉
      const clean = raw.replace(/[\\/:*?"<>|\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
      return `${clean || '成片'}${suffix}`
    }

    /** 并行档位：1、2、4、8，以及不超过本机核数上限的值。 */
    function workerOptions(data) {
      const cores = Number(data?.cpuCores) || 8
      const all = [1, 2, 4, 8, 16]
      return all.filter(n => n <= Math.max(2, cores))
    }

    /** 按当前画面比例给一组常用出图尺寸。 */
    function resolutionPresets(settings) {
      const portrait = Number(settings.imageHeight) >= Number(settings.imageWidth)
      // 服务端会把长边 clamp 到 2048：预设不能超，否则保存后被夹住、下拉也选不回来
      return portrait
        ? [
          { w: 720, h: 1280, note: '快' },
          { w: 1024, h: 1792, note: '标准' },
          { w: 1080, h: 1920, note: '高清' },
          { w: 1152, h: 2048, note: '最高' },
        ]
        : [
          { w: 1280, h: 720, note: '快' },
          { w: 1792, h: 1024, note: '标准' },
          { w: 1920, h: 1080, note: '高清' },
          { w: 2048, h: 1152, note: '最高' },
        ]
    }

    /** 当前尺寸命中预设就返回它，否则返回空串（下拉显示为自定义）。 */
    function resolutionKey(settings) {
      const hit = resolutionPresets(settings).find(row =>
        row.w === Number(settings.imageWidth) && row.h === Number(settings.imageHeight))
      return hit ? `${hit.w}x${hit.h}` : ''
    }

    /** 一句话说清现在用哪家在出图，省得去设置里翻。 */
    function providerLabel(settings) {
      let host = settings.imageEndpoint || ''
      try { host = new URL(host).host } catch { /* 保持原文 */ }
      const model = settings.imageModel ? ` · ${settings.imageModel}` : ''
      return `${host || '未设置地址'}${model}`
    }

    // ------------------------------------------------------------------ 阶段页
    // 五个阶段各是一页，点 Tab 切换。配置放在它真正生效的那一页：
    // 音色在「旁白」，画面风格在「分镜图」，不再是集中一堆让人猜影响谁。

    const TAB_MARK = { idea: '①', scripted: '②', anchors: '③', voiced: '④', imaged: '⑤', rendered: '⑥' }
    const TAB_KEYS = ['idea', 'scripted', 'anchors', 'voiced', 'imaged', 'rendered']
    const DEFAULT_STRUCTURES = [
      { id: 'entireHistory', label: '通史压缩', note: '一条时间线讲完，开场抛反常问题' },
      { id: 'ordeal', label: '第二人称流程', note: '跟着「你」走完一场流程，章节是阶段不是年代' },
      { id: 'dailyLife', label: '日常史', note: '某群人一天怎么过，章节是切面不是年代' },
      { id: 'thesis', label: '论点驱动', note: '先立论，再给证据、反驳与转折' },
      { id: 'povLadder', label: 'POV 阶梯', note: '同一个「你」的等级阶梯，一条贯穿意象' },
      { id: 'companyHistory', label: '公司编年', note: '按年代讲完一家公司的来路，不设冷开场、不设悬念' },
    ]

    /** 这一页做完了没有。判定只认产物，不认用户点过什么。 */
    function tabDone(item, key) {
      const segments = item.segments ?? []
      if (key === 'idea') return segments.length > 0
      if (key === 'scripted') return segments.length > 0 && segments.every(row => String(row.text ?? '').trim())
      if (key === 'voiced') return segments.length > 0 && segments.every(row => row.audioPath)
      // 参考图是可选的：没抽过不算完成（不能打勾），但也不挡后续 —— 「可选」由 tabOptional 表达
      if (key === 'anchors') {
        const list = item.anchors ?? []
        return list.length > 0 && list.every(row => row.approved)
      }
      // 按 host 的口径算（每段所有 shot 都出图才算完成）：段上 imagePath 只是第一张有图的句子
      if (key === 'imaged') return segments.length > 0 && segments.length === (item.counts?.imaged ?? 0)
      return Boolean(item.render)
    }

    /** 可选阶段：没做过就当它不存在，既不打勾也不算欠账。 */
    function tabOptional(item, key) {
      return key === 'anchors' && !(item.anchors ?? []).length
    }

    /** 打开项目时落在第一个没做完的页，而不是永远从①开始。 */
    function defaultTab(item) {
      // 长解说已经有骨架但还没扩写时，直接落在稿子页改大纲，不要停在选题页
      if (item.format === 'long' && item.outline && !(item.segments ?? []).length) return 'scripted'
      return TAB_KEYS.find(key => !tabDone(item, key) && !tabOptional(item, key)) ?? 'rendered'
    }

    function Project({ item, data, busy, notice, onAction, onReload, onSettings, onOpenItem, initialPicked = null }) {
      const [stopping, setStopping] = useState(false)
      const [picked, setPicked] = useState(initialPicked)
      // 体检结果：只在点「体检」时拉一次，不跟着轮询重算
      const [audit, setAudit] = useState(null)
      const [auditBusy, setAuditBusy] = useState(false)
      const [auditError, setAuditError] = useState(null)
      const [deriving, setDeriving] = useState(false)
      const [deriveError, setDeriveError] = useState(null)
      const targetLanguage = item.language === 'en' ? 'zh' : 'en'
      const canDerive = item.format === 'long' && item.outline && !item.derivedMode
        && item.counts.imageTotal > 0 && item.counts.imageDone >= item.counts.imageTotal
      const derive = async () => {
        setDeriving(true)
        setDeriveError(null)
        try {
          const result = await post('derive', { id: item.id, language: targetLanguage })
          await onReload()
          if (result?.id) onOpenItem?.(result.id)
        } catch (err) {
          setDeriveError(err.message)
        } finally {
          setDeriving(false)
        }
      }
      // 换项目时回到自动落页
      useEffect(() => {
        setPicked(initialPicked)
        setAudit(null)
        setAuditError(null)
      }, [item.id, initialPicked])

      // 稿件生成完就带用户去看稿子，不用自己再点一下阶段
      const wasRunning = useRef(false)
      useEffect(() => {
        const running = Boolean(item.task?.running)
        const had = wasRunning.current
        wasRunning.current = running
        // 只有「生成稿件」跑完才该带用户去看稿子；出图、配音、合成都在当前页继续看结果
        if (had && !running && item.task?.kind === 'script' && !item.task?.error && item.segments.length) {
          setPicked('scripted')
        }
        if (had && !running && item.task?.kind === 'outline' && !item.task?.error && item.outline) {
          setPicked('scripted')
        }
      }, [item.task?.running, item.task?.error, item.task?.kind, item.segments.length])
      const active = picked ?? defaultTab(item)
      const task = item.task
      const running = Boolean(task?.running)
      const pct = task && task.total ? Math.min(100, Math.round((task.done / task.total) * 100)) : 0
      const pages = { item, data, busy, notice, onAction, onReload, onSettings, onGoTab: setPicked }

      /** 体检：只读一次，不花钱也不调模型。 */
      const runAudit = async () => {
        setAuditBusy(true)
        setAuditError(null)
        try {
          setAudit(await api(`checks?id=${encodeURIComponent(item.id)}`))
        } catch (err) {
          setAuditError(err?.message || '体检失败')
        } finally {
          setAuditBusy(false)
        }
      }

      /** 从体检结果跳回稿子页，滚到那一段并闪一下，省得自己在几十段里找。 */
      const jumpToIssue = issue => {
        setAudit(null)
        setAuditError(null)
        setPicked('scripted')
        if (!issue?.segmentId) return
        // 下一帧 DOM 才换成稿子页，所以延后一点再滚
        setTimeout(() => {
          const node = document.querySelector(`[data-seg="${issue.segmentId}"]`)
          if (!node) return
          node.scrollIntoView({ block: 'center', behavior: 'smooth' })
          node.setAttribute('data-flash', '1')
          setTimeout(() => node.removeAttribute('data-flash'), 1600)
        }, 80)
      }

      // 阶段轨道：圆点表示完成/当前，下面那行小字只写这一阶段真实的产物
      const stageNodes = []
      TAB_KEYS.forEach((key, index) => {
        const stage = data.stages.find(row => row.id === key)
        const done = tabDone(item, key)
        const optional = tabOptional(item, key)
        const on = active === key
        stageNodes.push(h('button', {
          key, type: 'button', className: 'sd-stage-i',
          'data-on': on ? '1' : '0', 'data-done': done ? '1' : '0',
          'data-optional': optional ? '1' : '0',
          onClick: () => setPicked(key),
        },
          h('span', { className: 'sd-stage-dot' }, done ? '✓' : on ? '●' : optional ? '·' : ''),
          h('span', { className: 'sd-stage-x' },
            h('b', null, stage?.label ?? key),
            h('s', null, stageHint(item, key)))))
        if (index < TAB_KEYS.length - 1) {
          stageNodes.push(h('span', { key: `${key}-l`, className: 'sd-stage-l' }))
        }
      })

      return h('div', { className: 'sd-pane' },
        h('div', { className: 'sd-head' },
          h('div', { className: 'sd-head-row' },
            h('div', { className: 'sd-head-title' },
              h('h1', { className: 'sd-h1' }, item.title || '未命名'),
              h('div', { className: 'sd-sub' },
                item.angle || `主题：${item.topic}`,
                item.counts.segments ? ` · ${item.counts.segments} 段 · 约 ${formatSecs(item.totalSecs || 0)}` : '')),
            // 体检是本地判据，不花钱：稿子写完先过一遍，再决定配不配音
            h('button', {
              className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
              disabled: auditBusy || !item.counts.segments,
              title: item.counts.segments ? '检查稿子里的硬伤（不调模型，不花钱）' : '先写稿',
              onClick: runAudit,
            }, auditBusy ? '体检中…' : '体检'),
            item.format === 'long' && !item.derivedMode
              ? h('button', {
                className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                disabled: !canDerive || busy || running || deriving,
                title: canDerive ? '复制共用分镜和图片，派生另一语言版本' : '长解说出完图后才能派生',
                onClick: derive,
              }, deriving ? '派生中…' : targetLanguage === 'en' ? '派生英文版' : '派生中文版')
              : null,
            // 发布是独立入口，不进六阶段派生；没成片时置灰
            h('button', {
              className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
              disabled: !item.render,
              'data-on': active === 'publish' ? '1' : '0',
              title: item.render ? '生成发布包' : '先合成成片',
              onClick: () => setPicked('publish'),
            }, '发布')),

          h('div', { className: 'sd-stage' }, stageNodes),

          notice ? h('div', {
            className: 'sd-error',
            style: notice.tone === 'error' ? undefined : { color: 'var(--dsw-alias-state-success-primary)' },
          }, typeof notice === 'string' ? notice : notice.text) : null,
          deriveError ? h('div', { className: 'sd-error' }, deriveError) : null),

        h('div', { className: 'sd-body' },
          // key 用当前阶段：切页时重建边界，一页崩了不影响别的页
          h(PageBoundary, { key: active },
            active === 'idea' ? h(IdeaPage, pages)
              : active === 'scripted' ? h(ScriptPage, pages)
                : active === 'voiced' ? h(VoicePage, pages)
                  : active === 'anchors' ? h(AnchorPage, pages)
                    : active === 'imaged' ? h(ImagePage, pages)
                    : active === 'publish' ? h(PublishPage, pages)
                      : h(RenderPage, pages))),

        // 任务卡浮在右下角：切阶段、滚页面都不丢进度
        task && (task.running || task.error)
          ? h('div', {
            className: 'sd-job',
            'data-kind': task.error ? 'error' : 'idle',
          },
            h('div', { className: 'sd-job-head' },
              h('span', {
                className: 'sd-job-spin',
                'data-kind': task.error ? 'error' : 'run',
                'aria-hidden': 'true',
              }),
              h('span', {
                className: 'sd-job-t',
                role: 'status',
                'aria-live': 'polite',
              }, task.message || (task.error ? '任务出错' : '处理中…'))),
            // 单件任务（画一张图、写一次稿）没有分母，用往返滚动的条表示「还在跑」
            task.total > 1
              ? h('div', { className: 'sd-job-bar', 'data-run': task.running ? '1' : '0' },
                h('i', { style: { width: `${pct}%` } }))
              : h('div', { className: 'sd-job-bar', 'data-indet': '1', 'data-run': task.running ? '1' : '0' },
                h('i')),
            task.error ? h('div', { className: 'sd-job-err' }, task.error) : null,
            task.running || task.total > 1
              ? h('div', { className: 'sd-job-foot' },
              task.total > 1 ? h('span', { className: 'sd-job-m' }, `${task.done}/${task.total}`) : null,
              // 慢模型写稿可能好几分钟，让用户看见它还在动
              task.running && task.startedAt ? h('span', { className: 'sd-job-m' }, `已用 ${elapsedLabel(task.startedAt)}`) : null,
              task.total > 1 ? h('span', { className: 'sd-job-pct' }, `${pct}%`) : null,
              task.running
                ? h('button', {
                  className: 'sd-stop', type: 'button',
                  disabled: stopping,
                  onClick: async () => {
                    setStopping(true)
                    try {
                      await post('cancel', { id: item.id })
                    } catch {
                      // 已经结束了也无所谓
                    } finally {
                      setTimeout(() => setStopping(false), 1500)
                    }
                  },
                }, stopping ? '正在停止…' : '停止')
                : null)
              : null)
          : null,

        audit || auditError
          ? h(AuditDialog, {
            result: audit,
            error: auditError,
            onClose: () => { setAudit(null); setAuditError(null) },
            onJump: jumpToIssue,
          })
          : null)
    }

    /** 轨道节点下面那行小字：只写这一阶段真实的产物量，不写文案。 */
    function stageHint(item, key) {
      const n = item.counts.segments
      if (key === 'idea') return item.topic ? String(item.topic).slice(0, 9) : '未定'
      if (key === 'scripted') {
        if (!n && item.format === 'long' && item.outline) return `大纲 ${item.outline.chapters?.length ?? 0} 章 · 待扩写`
        return n ? `${n} 段 · ${formatSecs(item.totalSecs || 0)}` : '待写稿'
      }
      if (key === 'anchors') return item.anchors?.length ? `${item.anchors.length} 条` : '未抽'
      if (key === 'voiced') return n ? `${item.counts.voiced}/${n}` : '—'
      if (key === 'imaged') return n ? `${item.counts.imaged}/${n}` : '—'
      return item.render ? formatSecs(item.render.secs || 0) : '待合成'
    }

    function TabMark({ key, done, index, active }) {
      if (done) return '✓'
      if (active === key) return '●'
      return TAB_MARK[key] ?? String(index + 1)
    }

    /** 还没到这一步时给的提示，带一个跳过去的按钮。 */
    function NeedPrev({ text, onGo, label }) {
      return h('div', { className: 'sd-empty' },
        h('div', null, text),
        onGo ? h('div', { style: { marginTop: 12 } },
          h('button', { className: 'sd-btn', type: 'button', onClick: onGo }, label)) : null)
    }

    // ------------------------------------------------------------------ 大图查看

    /**
     * 分镜大图：滚轮以光标为中心缩放，拖动平移，双击在 1x / 2.4x 之间切换。
     * 原生滚轮事件必须自己挂（React 的 onWheel 是 passive，拦不住页面滚动）。
     */
    function ImageViewer({ src, caption, meta, onClose }) {
      const [scale, setScale] = useState(1)
      const [offset, setOffset] = useState({ x: 0, y: 0 })
      const [dragging, setDragging] = useState(false)
      const boxRef = useRef(null)
      const scaleRef = useRef(1)
      const dragRef = useRef(null)

      useEffect(() => { scaleRef.current = scale }, [scale])

      useEffect(() => {
        const node = boxRef.current
        if (!node) return undefined
        const onWheel = event => {
          event.preventDefault()
          const rect = node.getBoundingClientRect()
          const cx = event.clientX - rect.left - rect.width / 2
          const cy = event.clientY - rect.top - rect.height / 2
          const current = scaleRef.current
          const next = Math.min(8, Math.max(0.4, current * (event.deltaY < 0 ? 1.12 : 1 / 1.12)))
          const ratio = next / current
          setOffset(prev => ({ x: cx - (cx - prev.x) * ratio, y: cy - (cy - prev.y) * ratio }))
          setScale(next)
        }
        node.addEventListener('wheel', onWheel, { passive: false })
        return () => node.removeEventListener('wheel', onWheel)
      }, [])

      useEffect(() => {
        const onKey = event => {
          if (event.key === 'Escape') onClose()
          if (event.key === '0') { setScale(1); setOffset({ x: 0, y: 0 }) }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [onClose])

      const startDrag = event => {
        event.currentTarget.setPointerCapture?.(event.pointerId)
        dragRef.current = { x: event.clientX - offset.x, y: event.clientY - offset.y }
        setDragging(true)
      }
      const moveDrag = event => {
        if (!dragRef.current) return
        setOffset({ x: event.clientX - dragRef.current.x, y: event.clientY - dragRef.current.y })
      }
      const endDrag = () => { dragRef.current = null; setDragging(false) }

      return h('div', {
        className: 'sd-lightbox',
        ref: boxRef,
        onClick: event => { if (event.target === event.currentTarget) onClose() },
      },
        h('div', { className: 'sd-lb-bar' },
          h('span', { className: 'sd-lb-title' }, caption || '画面'),
          meta ? h('span', { className: 'sd-lb-meta' }, meta) : null,
          h('span', { className: 'sd-lb-meta' }, `${Math.round(scale * 100)}%`),
          h('button', { className: 'sd-lb-close', type: 'button', onClick: onClose }, '关闭')),

        h('img', {
          src,
          alt: caption || '',
          draggable: false,
          onPointerDown: startDrag,
          onPointerMove: moveDrag,
          onPointerUp: endDrag,
          onPointerCancel: endDrag,
          onDoubleClick: () => {
            if (scale > 1.2) { setScale(1); setOffset({ x: 0, y: 0 }) } else { setScale(2.4); setOffset({ x: 0, y: 0 }) }
          },
          style: {
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transition: dragging ? 'none' : 'transform .12s ease-out',
            cursor: dragging ? 'grabbing' : 'grab',
          },
        }),

        h('div', { className: 'sd-lb-hint' }, '滚轮缩放 · 拖动平移 · 双击放大 · 0 复位 · Esc 关闭'))
    }

    // ------------------------------------------------------------------ 自绘下拉

    /**
     * 原生 <select> 的弹层由浏览器自己画：深色主题下常常是浅色底，option/optgroup 只认一部分样式，
     * 分组标题（模型提供商）会亮得刺眼，各平台还不一致。这里自绘一个：弹层用面板自己的底色，
     * 分组标题压成三级文字色，键盘上下、回车、Esc 都能走。
     * rows = [{ kind: 'group', key, label } | { kind: 'option', value, label }]，由上层拼好。
     */
    /**
     * 渲染兜底：任何一个页面里抛错，React 会卸载整棵树，用户看到的是「整个工作台不见了」。
     * 之前稿子页引用了一个在别的函数里定义的变量，就是这个下场。
     * 边界把崩溃限制在当前页面，并把它显示出来，而不是白屏。
     */
    class PageBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }

      static getDerivedStateFromError(error) {
        return { error }
      }

      componentDidCatch(error, info) {
        // 控制台留完整栈，界面只给一句话
        console.error('[sound-picture-desk] 页面渲染出错', error, info)
      }

      render() {
        const { error } = this.state
        if (!error) return this.props.children
        return h('div', { className: 'sd-card', style: { padding: 16 } },
          h('div', { className: 'sd-block-title' }, '这个页面渲染出错了'),
          h('div', { className: 'sd-hint', style: { marginTop: 6 } },
            String(error?.message ?? error)),
          h('button', {
            className: 'sd-btn', 'data-kind': 'primary', type: 'button', style: { marginTop: 10 },
            onClick: () => this.setState({ error: null }),
          }, '重新加载这一页'))
      }
    }

    function DropSelect({ value, rows, label, onChange, disabled }) {
      const [open, setOpen] = useState(false)
      const [active, setActive] = useState(-1)
      const [rect, setRect] = useState(null)
      const triggerRef = useRef(null)
      const menuRef = useRef(null)

      const selectable = useMemo(() => rows.filter(row => row.kind === 'option'), [rows])
      const current = selectable.find(row => row.value === value)
      const currentLabel = current ? current.label : (value ? String(value).split('|').pop() : '未选择')

      const close = useCallback(() => { setOpen(false) }, [])

      const openMenu = useCallback(() => {
        const node = triggerRef.current
        if (!node) return
        const box = node.getBoundingClientRect()
        const below = window.innerHeight - box.bottom - 12
        const above = box.top - 12
        // 下面塞不下就翻到上面；都以 320 封顶
        const flip = below < 180 && above > below
        const limit = Math.min(320, Math.max(140, flip ? above : below))
        setRect({
          left: Math.round(box.left),
          width: Math.round(Math.max(box.width, 240)),
          top: flip ? Math.round(box.top - limit - 4) : Math.round(box.bottom + 4),
          maxHeight: Math.round(limit),
        })
        const start = Math.max(0, selectable.indexOf(selectable.find(row => row.value === value) ?? selectable[0] ?? { value: null }))
        setActive(selectable.length ? start : -1)
        setOpen(true)
      }, [selectable, value])

      const commit = useCallback(row => {
        setOpen(false)
        triggerRef.current?.focus()
        if (row && row.value !== value) onChange(row.value)
      }, [onChange, value])

      useEffect(() => {
        if (!open) return undefined
        const onDown = event => {
          if (menuRef.current?.contains(event.target)) return
          if (triggerRef.current?.contains(event.target)) return
          close()
        }
        const onScroll = event => {
          if (menuRef.current?.contains(event.target)) return
          close()
        }
        const onResize = () => close()
        document.addEventListener('mousedown', onDown, true)
        window.addEventListener('scroll', onScroll, true)
        window.addEventListener('resize', onResize)
        return () => {
          document.removeEventListener('mousedown', onDown, true)
          window.removeEventListener('scroll', onScroll, true)
          window.removeEventListener('resize', onResize)
        }
      }, [open, close])

      useEffect(() => {
        if (!open) return
        menuRef.current?.querySelector('[data-active="1"]')?.scrollIntoView({ block: 'center' })
      }, [open, active])

      const onKeyDown = event => {
        if (!open) {
          if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            openMenu()
          }
          return
        }
        if (event.key === 'Escape') { event.preventDefault(); close(); return }
        if (event.key === 'Tab') { close(); return }
        if (event.key === 'ArrowDown') { event.preventDefault(); setActive(i => Math.min(selectable.length - 1, i + 1)); return }
        if (event.key === 'ArrowUp') { event.preventDefault(); setActive(i => Math.max(0, i - 1)); return }
        if (event.key === 'Home') { event.preventDefault(); setActive(0); return }
        if (event.key === 'End') { event.preventDefault(); setActive(selectable.length - 1); return }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          commit(selectable[active])
        }
      }

      const menu = open && rect
        ? h('div', {
          ref: menuRef, className: 'sd-picker-menu', role: 'listbox', 'aria-label': label,
          style: { left: rect.left, top: rect.top, width: rect.width, maxHeight: rect.maxHeight },
        }, rows.map(row => {
          if (row.kind === 'group') {
            return h('div', { key: `g:${row.key}`, className: 'sd-picker-group', role: 'presentation' }, row.label)
          }
          return h('div', {
            key: `o:${row.value}`, className: 'sd-picker-opt', role: 'option',
            'aria-selected': row.value === value ? 'true' : 'false',
            'data-selected': row.value === value ? '1' : undefined,
            'data-active': selectable[active] === row ? '1' : undefined,
            onMouseDown: event => event.preventDefault(),
            onMouseEnter: () => setActive(selectable.indexOf(row)),
            onClick: () => commit(row),
          },
            h('span', { className: 'sd-picker-check', 'aria-hidden': 'true' }, row.value === value ? '✓' : ''),
            h('span', { className: 'sd-picker-opt-label' }, row.label))
        }))
        : null

      return h('div', { className: 'sd-picker' },
        h('button', {
          type: 'button', ref: triggerRef, className: 'sd-select sd-picker-trigger',
          'aria-haspopup': 'listbox', 'aria-expanded': open ? 'true' : 'false', 'aria-label': label,
          disabled, onClick: () => (open ? close() : openMenu()), onKeyDown,
        },
          h('span', { className: 'sd-picker-label' }, currentLabel),
          h('span', { className: 'sd-picker-caret', 'aria-hidden': 'true' }, '▾')),
        menu)
    }

    // ------------------------------------------------------------------ ① 选题

    // 本集必现事实：存在原始材料抬头，不额外占服务端字段，写稿、扩写、切镜都读得到
    const FACTS_MARK = '【本集必现事实 · 写稿必须出现】'

    function splitFacts(text) {
      const src = String(text ?? '')
      if (!src.startsWith(FACTS_MARK)) return { facts: '', body: src }
      const rest = src.slice(FACTS_MARK.length)
      const cut = rest.indexOf('\n\n')
      if (cut < 0) return { facts: rest.trim(), body: '' }
      return { facts: rest.slice(0, cut).trim(), body: rest.slice(cut + 2) }
    }

    function joinFacts(facts, body) {
      const lines = String(facts ?? '').split('\n').map(row => row.trim()).filter(Boolean)
      if (!lines.length) return String(body ?? '')
      const block = lines.map(row => (row.startsWith('-') ? row : `- ${row}`)).join('\n')
      return `${FACTS_MARK}\n${block}\n\n${String(body ?? '')}`
    }

    /** 材料体检：只数年份和数字，不猜内容。给「材料只到 2025」这类坑一个当场可见的提示。 */
    function factStats(text) {
      const src = String(text ?? '')
      const years = src.match(/\b(?:19|20)\d{2}\b/g) ?? []
      const latest = years.length ? Math.max(...years.map(Number)) : 0
      const numbers = src.match(/\d+(?:\.\d+)?\s*(?:亿|万|千亿|千万|%|美元|港元|倍)/g) ?? []
      return { chars: src.length, years: years.length, latest, numbers: numbers.length }
    }

    function IdeaPage({ item, data, busy, onAction, onReload, onGoTab }) {
      // 这个组件的父级是 Project，拿不到它的局部变量，设置要自己算一份
      const settings = { ...data.settings, ...(item.settings ?? {}) }
      const long = item.format === 'long'
      const segSeconds = Math.max(12, Math.min(90, Number(settings.segmentSeconds) || 20))
      const [topic, setTopic] = useState(item.topic ?? '')
      const [minutes, setMinutes] = useState(item.targetMinutes ?? 5)
      const [raw, setRaw] = useState(item.rawText ?? '')
      const [refs, setRefs] = useState(() => (item.references ?? []).map(row => row.url).join('\n'))
      const [modelKey, setModelKey] = useState(item.model ? `${item.model.provider}|${item.model.model}` : '')
      const [saving, setSaving] = useState(false)
      const [error, setError] = useState(null)
      // 原始材料可能有 20 万字，不进 /state：打开页面时单独拉；没拉到之前不能拿空串去覆盖服务端
      const [rawLoaded, setRawLoaded] = useState(false)
      // 原始材料拉取失败时给个提示：本次保存不带 rawText，不会拿空串冲掉服务端材料
      const [rawLoadError, setRawLoadError] = useState(null)
      const [rawBase, setRawBase] = useState('')
      const [facts, setFacts] = useState('')
      const [factsBase, setFactsBase] = useState('')
      const [title, setTitle] = useState(item.title ?? '')
      const savePromiseRef = useRef(null)
      const running = Boolean(item.task?.running)

      // 服务端每次轮询都返回新数组/新对象：依赖它们的身份会把用户正在输入的内容重置回旧值，改成稳定字符串
      const serverRefsKey = (item.references ?? []).map(row => row.url).join('\n')
      const serverModelKey = item.model ? `${item.model.provider}|${item.model.model}` : ''

      useEffect(() => { setTopic(item.topic ?? '') }, [item.topic])
      useEffect(() => { setMinutes(item.targetMinutes ?? 5) }, [item.targetMinutes])
      useEffect(() => { setTitle(item.title ?? '') }, [item.title])
      useEffect(() => { setRefs(serverRefsKey) }, [serverRefsKey])
      useEffect(() => { setModelKey(serverModelKey) }, [serverModelKey])

      // 原始材料不在 /state 里（材料可能有 20 万字），按项目单独拉一次
      useEffect(() => {
        let alive = true
        setRawLoadError(null)
        post('item-raw', { id: item.id })
          .then(body => {
            if (!alive) return
            const parts = splitFacts(body?.rawText ?? '')
            setRaw(parts.body)
            setRawBase(parts.body)
            setFacts(parts.facts)
            setFactsBase(parts.facts)
            setRawLoaded(true)
            setRawLoadError(null)
          })
          .catch(() => {
            // 拉不到就保持未加载：保存时不提交 rawText，免得用空串把服务端材料冲掉
            if (!alive) return
            setRawLoadError('原始材料加载失败，本次保存不会改动服务端已存材料；刷新页面重试')
          })
        return () => { alive = false }
      }, [item.id])

      // 模型列表：第一项跟随默认，其余按提供商分组；分组标题只是标题，选不中
      const modelRows = useMemo(() => {
        const rows = [{ kind: 'option', value: '', label: '跟随 DSH 当前默认模型' }]
        for (const provider of data.engines ?? []) {
          const models = provider.models ?? []
          if (!models.length) continue
          rows.push({ kind: 'group', key: provider.provider, label: provider.name || provider.provider })
          for (const row of models) rows.push({ kind: 'option', value: `${provider.provider}|${row.id}`, label: row.name })
        }
        return rows
      }, [data.engines])

      // 系列上下文：这一页要能看见自己属于哪一系列、第几集、系列默认是什么
      const series = (data.series ?? []).find(row => row.id === item.seriesId) ?? null
      const stats = useMemo(() => factStats(raw), [raw])
      const currentYear = new Date().getFullYear()

      const saveInfo = async () => {
        // 同一时刻只留一个保存请求：输入框失焦和点「生成稿件」会连着触发，后者等前者回来再按最新输入存一次
        if (savePromiseRef.current) {
          const waited = savePromiseRef.current
          try {
            // 上一次请求可能已经挂死：等它有上限，否则点「生成稿件」永远不往下走
            await Promise.race([
              waited,
              new Promise((_, reject) => setTimeout(() => reject(new Error('上一次保存超时')), 65_000)),
            ])
          } catch {
            // 上一次失败也继续按最新输入重试
          }
          // 等待期间可能已经有新保存接手：只有还停在等的那次请求上时才清标记
          if (savePromiseRef.current === waited) {
            savePromiseRef.current = null
            setSaving(false)
          }
        }
        let mine = null
        const run = (async () => {
          setSaving(true)
          setError(null)
          try {
            const [provider, model] = modelKey ? modelKey.split('|') : [null, null]
            const urls = parseRefs(refs)
            // 链接没变就沿用它抓到的标题，别每次保存都重新抓
            const references = urls.map(url => {
              const known = (item.references ?? []).find(row => row.url === url)
              return known ?? { url, title: '', desc: '', error: null }
            })
            const payload = {
              id: item.id,
              topic,
              title: String(title ?? '').trim(),
              targetMinutes: Number(minutes) || 5,
              references,
              model: provider && model ? { provider, model } : null,
            }
            // 没拉到原始材料时不要带 rawText：空串会把服务端的长材料冲掉
            if (rawLoaded) payload.rawText = joinFacts(facts, raw)
            await post('item-info', payload)
            // 新链接抓一次标题；抓不到也要把 error 落下来，否则每次保存都会重抓失败链接
            const fresh = references.filter(row => !row.title && !row.error)
            for (const row of fresh) {
              try {
                const info = await post('reference-inspect', { url: row.url })
                row.title = info?.title || ''
                row.desc = info?.desc || ''
                row.error = info?.error || null
              } catch (err) {
                row.error = err.message || '抓取失败'
              }
            }
            if (fresh.length) await post('item-info', { id: item.id, references })
            setRawBase(raw)
            setFactsBase(facts)
            await onReload()
            return true
          } catch (err) {
            setError(err.message)
            return false
          } finally {
            // 旧请求超时后可能还在跑：别让它把新保存的「保存中」关掉
            if (savePromiseRef.current === mine) setSaving(false)
          }
        })()
        mine = run
        savePromiseRef.current = run
        try {
          return await run
        } finally {
          // 只有还挂着这次保存时才清锁：超时后已接手的新保存不能被旧请求清掉
          if (savePromiseRef.current === mine) {
            savePromiseRef.current = null
            setSaving(false)
          }
        }
      }

      // 切镜预览放在稿子页：它验证的是稿子能不能拆成一镜一画面
      const dirty = topic !== (item.topic ?? '')
        || Number(minutes) !== (item.targetMinutes ?? 5)
        || title !== (item.title ?? '')
        || facts !== factsBase
        || (rawLoaded && raw !== rawBase) // 材料没拉到时不计入，免得把空串当成改动
        || refs !== serverRefsKey
        || modelKey !== serverModelKey

      // 离开输入框就自动保存：切页/切项目时不会把这一页的改动静默丢掉
      const autoSave = () => { if (dirty && !running) saveInfo() }
      const done = tabDone(item, 'idea')
      const refRows = item.references ?? []
      // 保存时只收前 12 条链接：多出来的链接和不像链接的行都不会落库，先让用户看见
      const refDropped = unsavedRefLineCount(refs)

      return h(React.Fragment, null,
        h('div', { className: 'sd-card', style: { padding: 10, marginBottom: 12, borderLeft: '3px solid var(--dsw-alias-link)' } },
          series
            ? h(React.Fragment, null,
              h('div', { className: 'sd-row', style: { gap: 8, alignItems: 'baseline', flexWrap: 'wrap' } },
                h('b', null, series.name),
                h('span', { className: 'sd-hint' }, item.episodeNo ? `第 ${item.episodeNo} 集` : '系列分集'),
                h('span', { className: 'sd-hint' }, `${series.targetMinutes} 分钟 · ${series.visualStyle} · ${series.width}×${series.height}`)),
              h('div', { className: 'sd-hint', style: { marginTop: 4 } }, series.brief || '系列还没写简介'),
              series.motif
                ? h('div', { className: 'sd-hint', style: { marginTop: 2 } }, `贯穿意象：${series.motif}`)
                : null)
            : h('div', { className: 'sd-hint' }, '未归入系列：这一条会独立发布。')),
        h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '这一期讲什么'),
        null,
          h('div', { className: 'sd-field' },
            h('label', null, '标题（列表和封面显示）'),
            h('input', {
              className: 'sd-input', value: title, maxLength: 60,
              placeholder: '例：阿里巴巴 1999-2026',
              onChange: event => setTitle(event.target.value),
              onBlur: autoSave,
            })),
          h('div', { className: 'sd-field' },
            h('label', null, '主题'),
            h('input', {
              className: 'sd-input', value: topic,
              placeholder: '例：九子夺嫡 / 安史之乱 / 一场暴雨是怎么形成的',
              onChange: event => setTopic(event.target.value),
              onBlur: autoSave,
            })),
          h('div', { className: 'sd-row', style: { gap: 12 } },
            h('div', { className: 'sd-field', style: { flex: 1 } },
              h('label', null, '目标时长（分钟）'),
              h('input', {
                className: 'sd-input', type: 'number', min: 1, max: 30, value: minutes,
                onChange: event => setMinutes(event.target.value),
                onBlur: autoSave,
              })),
            long ? h('div', { className: 'sd-field', style: { flex: '0 0 190px' } },
              h('label', null, '叙事结构'),
              h('select', {
                className: 'sd-select', value: settings.structure ?? 'entireHistory',
                onChange: async event => {
                  try {
                    await post('item-settings', { id: item.id, settings: { structure: event.target.value } })
                    await onReload()
                  } catch (err) {
                    setError(err.message)
                  }
                },
              }, (data.structures ?? DEFAULT_STRUCTURES).map(row => h('option', { key: row.id, value: row.id }, row.label))),
              h('div', { className: 'sd-hint', style: { paddingTop: 5 } },
                (data.structures ?? DEFAULT_STRUCTURES).find(row => row.id === (settings.structure ?? 'entireHistory'))?.note ?? '')) : null,
            h('div', { className: 'sd-field', style: { flex: 1 } },
              h('label', null, '写稿用哪个模型'),
              h(DropSelect, {
                value: modelKey, rows: modelRows, label: '写稿用哪个模型',
                onChange: async value => {
                  setModelKey(value)
                  const [provider, model] = value ? value.split('|') : [null, null]
                  setError(null)
                  try {
                    // 只提交 model 一个字段：item-info 是增量更新，不会碰主题/材料等其他字段
                    await post('item-info', { id: item.id, model: provider && model ? { provider, model } : null })
                    await onReload()
                  } catch (err) {
                    setError(err.message)
                  }
                },
              })),
            h('div', { className: 'sd-field', style: { flex: '0 0 118px' } },
              h('label', null, '稿子口吻'),
              // 口吻是按项目存的设置，改完立刻生效于下一次写稿；老项目没存过就落回说书人
              h('select', {
                className: 'sd-select', value: settings.tone ?? 'storyteller',
                onChange: async event => {
                  try {
                    await post('item-settings', { id: item.id, settings: { tone: event.target.value } })
                    await onReload()
                  } catch (err) {
                    setError(err.message)
                  }
                },
              }, (data.tones ?? [{ id: 'storyteller', label: '说书人' }]).map(row =>
                h('option', { key: row.id, value: row.id }, row.label)))),
            h('div', { className: 'sd-field', style: { flex: 1 } },
              h('label', null, '每一段多长（秒）'),
              h('input', {
                key: `idea-seg-${item.id}-${segSeconds}`,
                className: 'sd-input', type: 'number', min: 12, max: 90,
                defaultValue: segSeconds,
                onBlur: async event => {
                  const value = Math.max(12, Math.min(90, Number(event.target.value) || 40))
                  if (value === segSeconds) return
                  try {
                    await post('item-settings', { id: item.id, settings: { segmentSeconds: value } })
                    await onReload()
                  } catch (err) {
                    setError('保存设置失败：' + err.message)
                  }
                },
              }),
              h('div', { className: 'sd-hint', style: { paddingTop: 5 } },
                `约 ${Math.max(1, Math.round((Number(minutes) || 5) * 60 / segSeconds))} 段`))),

          h('div', { className: 'sd-field' },
            h('label', null, '必现事实（一行一条，可选）'),
            h('textarea', {
              className: 'sd-input sd-textarea', value: facts, rows: 4, disabled: !rawLoaded,
              placeholder: '这一集必须出现的数字和事实，会钉在材料抬头里。\n例：1999-06-28 十八个人，杭州湖畔花园\n例：2021-04-10 罚 182.28 亿',
              onChange: event => setFacts(event.target.value),
              onBlur: autoSave,
            }),
            facts.trim()
              ? h('div', { className: 'sd-hint', style: { paddingTop: 5 } },
                `${facts.split('\n').filter(row => row.trim()).length} 条 · 写稿、扩写、切镜都会读到`)
              : h('div', { className: 'sd-hint', style: { paddingTop: 5 } },
                rawLoaded ? '留空也可以：模型会自己从材料里挑数字，但不如钉死稳。' : '材料还没加载完，先等着。')),

          h('div', { className: 'sd-field' },
            h('label', null, `参考视频${refRows.length ? `（已登记 ${refRows.length} 条）` : '（可选）'}`),
            h('textarea', {
              className: 'sd-input sd-textarea', value: refs, rows: 4,
              placeholder: '一行一个链接。写稿时会照着它们的选题角度、开场节奏学，不会照搬内容。\n例：https://www.douyin.com/video/xxxx',
              onChange: event => setRefs(event.target.value),
              onBlur: autoSave,
            }),
            refDropped > 0
              ? h('div', { className: 'sd-hint', style: { paddingTop: 5, color: 'var(--dsw-alias-state-warn-primary)' } },
                `参考链接最多保存 12 条：多出的 ${refDropped} 行（或不是链接的行）不会保存`)
              : null,
            refRows.length
              ? h('div', { className: 'sd-refs' },
                refRows.map(row => h('div', { key: row.url, className: 'sd-ref' },
                  h('span', { className: 'sd-ref-title' }, row.title || '（未抓到标题）'),
                  h('span', { className: 'sd-ref-url' }, row.url),
                  row.error ? h('span', { className: 'sd-ref-err' }, row.error) : null)))
              : null),

          h('div', { className: 'sd-field' },
            h('label', null, `原始材料${raw.trim() ? '' : '（可选）'}`),
            h('textarea', {
              className: 'sd-input sd-textarea', value: raw, rows: 5,
              placeholder: '有现成的稿子、笔记或资料就贴进来，它会照着这份材料写，不照抄原句。',
              onChange: event => setRaw(event.target.value),
              onBlur: autoSave,
            }),
            rawLoadError
              ? h('div', { className: 'sd-hint', style: { paddingTop: 5, color: 'var(--dsw-alias-state-warn-primary)' } }, rawLoadError)
              : null,
            rawLoaded
              ? h('div', { className: 'sd-hint', style: { paddingTop: 5 } },
                `${stats.chars.toLocaleString()} 字 · ${stats.years} 处年份 · ${stats.numbers} 处数字${stats.latest ? ` · 最晚 ${stats.latest}` : ''}`)
              : null,
            rawLoaded && stats.latest && stats.latest < currentYear
              ? h('div', { className: 'sd-hint', style: { paddingTop: 5, color: 'var(--dsw-alias-state-warn-primary)' } },
                `材料最晚只到 ${stats.latest} 年：大纲大概率写不到 ${currentYear}。补一条当年的数字，或在上面「必现事实」里钉一句。`)
              : null,
            rawLoaded
              ? h('div', { className: 'sd-row', style: { paddingTop: 5, gap: 8, alignItems: 'center' } },
                h('span', { className: 'sd-hint', style: { flex: 1 } }, '材料最后一年的语气会被模型当成收尾：补一句「写到今年」最省事。'),
                h('button', {
                  className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                  onClick: () => setRaw(prev => `${String(prev).trimEnd()}\n\n【硬性要求】最后一章必须落在 ${currentYear} 年的现状，并给出该年的具体数字；冷开场与结尾要闭合。\n`),
                }, '补「写到今年」要求'))
              : null),

          error ? h('div', { className: 'sd-hint', style: { marginTop: 8, color: 'var(--dsw-alias-state-error-primary)' } }, error.startsWith('保存') ? error : '保存失败：' + error) : null,

          h('div', { className: 'sd-row', style: { marginTop: 12, gap: 8 } },
            h('button', {
              className: 'sd-btn', type: 'button', disabled: saving || !dirty, onClick: saveInfo,
            }, saving ? '保存中…' : dirty ? '保存改动' : '已保存'),
            h('span', { style: { flex: 1 } }),
            h('button', {
              className: 'sd-btn', 'data-kind': 'primary', type: 'button',
              disabled: busy || running,
              title: running ? '这个项目正在跑任务，等它结束' : undefined,
              onClick: async () => {
                // 保存失败就别往下跑，否则会拿服务端的旧材料写稿
                if (dirty && !(await saveInfo())) return
                if (!long) {
                  // 重新生成会整体替换现有分段：手改的旁白、已配的音、已出的分镜图都会被删
                  if (item.counts.segments && !window.confirm('重新生成稿件会覆盖现有分段：手改过的旁白、已配好的音和已出的分镜图都会删除。确定继续？')) return
                  onAction('script', { id: item.id }, null)
                  return
                }
                // 长解说先出大纲，再回稿子页改；已经有大纲就直接去改/扩写
                if (item.outline) { onGoTab('scripted'); return }
                onAction('outline', { id: item.id }, '正在搭大纲…')
              },
            }, long ? (item.outline ? '去稿子页扩写' : '生成大纲') : '生成稿件'))),

        running
          ? h('div', { className: 'sd-card-block' },
            h('div', { className: 'sd-block-title' }, '正在生成'),
            h('div', { className: 'sd-hint' }, item.task?.message || '正在生成稿件…'),
            h('div', { className: 'sd-progress', style: { marginTop: 8 } },
              h('div', { className: 'sd-progress-bar', style: { width: `${taskPct(item.task)}%` } })),
            h('div', { className: 'sd-hint', style: { marginTop: 6 } },
              item.task?.total > 1 ? `${item.task.done}/${item.task.total} · ` : '',
              elapsedLabel(item.task?.startedAt),
              ' · 完成后自动切到「稿子」确认稿件'))
          : null)
    }

        /** 按阶段 id 跳到对应页签，顺序改了也不会指错地方。 */
    /**
     * 阶段跳转。pages 里的 onGoTab 是正路（PublishPage 一直这么用）；
     * 早期版本靠查 .sd-tabnav-btn 再 click，但阶段条按钮的类名是 sd-stage-i，
     * 查不到就静默什么都不做——「去分镜图出画面」点了没反应就是这个。
     */
    function goTab(key, onGoTab) {
      if (typeof onGoTab === 'function') {
        onGoTab(key)
        return
      }
      const index = TAB_KEYS.indexOf(key)
      if (index < 0) return
      document.querySelectorAll('.sd-stage-i')[index]?.click()
    }

    /** 任务进度百分比，没有任务就是 0。 */
    function taskPct(task) {
      if (!task || !task.total) return 0
      return Math.min(100, Math.round((task.done / task.total) * 100))
    }

    // ------------------------------------------------------------------ ② 稿子

    const SHOT_LABEL = { wide: '全景', medium: '中景', close: '特写', detail: '细节' }

    function cloneOutline(outline) {
      if (!outline) return null
      return {
        title: String(outline.title ?? ''),
        angle: String(outline.angle ?? ''),
        motif: String(outline.motif ?? ''),
        structure: outline.structure ?? 'entireHistory',
        coldOpen: outline.coldOpen
          ? {
            title: String(outline.coldOpen.title ?? ''),
            seconds: Number(outline.coldOpen.seconds) || 25,
            beats: Array.isArray(outline.coldOpen.beats) ? [...outline.coldOpen.beats] : [],
          }
          : null,
        chapters: (outline.chapters ?? []).map(row => ({
          title: String(row.title ?? ''),
          seconds: Number(row.seconds) || 90,
          beats: Array.isArray(row.beats) ? [...row.beats] : [],
        })),
      }
    }

    function OutlineCard({ item, data, disabled, onAction, derived = false }) {
      const task = item.task
      const busy = disabled || Boolean(task?.running)
      const outline = item.outline
      const structures = data.structures?.length ? data.structures : DEFAULT_STRUCTURES
      const structure = structures.find(row => row.id === (outline?.structure ?? item.settings?.structure)) ?? structures[0]
      const [draft, setDraft] = useState(() => cloneOutline(outline))
      const [confirmReplace, setConfirmReplace] = useState(false)
      const [confirmRegenerate, setConfirmRegenerate] = useState(false)
      // 只在「生成了新大纲」「补写了冷开场」或「换项目」时重置草稿；轮询返回同一个对象不打断编辑
      useEffect(() => { setDraft(cloneOutline(outline)) }, [item.id, outline?.generatedAt, outline?.coldOpen?.title])

      if (!outline) {
        return h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '大纲'),
          h('div', { className: 'sd-hint' },
            derived ? '派生任务还没写出目标语言大纲。等任务完成，或回源项目重新派生。'
              : `结构：${structure.label} · ${structure.note ?? ''}`),
          !derived ? h('div', { className: 'sd-row', style: { gap: 8, marginTop: 8 } },
            h('button', {
              className: 'sd-btn', type: 'button', disabled: busy,
              onClick: () => onAction('outline', { id: item.id }, '正在搭大纲…'),
            }, task?.running && task.kind === 'outline' ? '正在搭大纲…' : '生成大纲')) : null,
          task?.running && task.kind === 'outline'
            ? h('div', { className: 'sd-hint', style: { marginTop: 6 } }, task.message)
            : null)
      }
      if (!draft) return null

      const total = draft.chapters.reduce((sum, row) => sum + (Number(row.seconds) || 0), 0)
        + (Number(draft.coldOpen?.seconds) || 0)
      const patch = (index, next) => setDraft(prev => ({
        ...prev,
        chapters: prev.chapters.map((row, i) => (i === index ? { ...row, ...next } : row)),
      }))
      const patchCold = next => setDraft(prev => ({
        ...prev,
        coldOpen: { ...(prev.coldOpen ?? { title: '冷开场', seconds: 25, beats: [] }), ...next },
      }))
      const save = () => onAction('outline/save', {
        id: item.id,
        outline: {
          ...draft,
          coldOpen: draft.coldOpen
            ? {
              title: String(draft.coldOpen.title ?? '').trim(),
              seconds: Number(draft.coldOpen.seconds) || 25,
              beats: (draft.coldOpen.beats ?? []).map(s => String(s).trim()).filter(Boolean),
            }
            : null,
          chapters: draft.chapters.map(row => ({
            title: String(row.title ?? '').trim(),
            seconds: Number(row.seconds) || 90,
            beats: (row.beats ?? []).map(s => String(s).trim()).filter(Boolean),
          })),
        },
      }, '大纲已保存')
      const expand = () => {
        if (item.counts.segments) { setConfirmReplace(true); return }
        onAction('expand', { id: item.id }, '正在按大纲扩写…')
      }

      return h('div', { className: 'sd-card-block' },
        h('div', { className: 'sd-block-title' }, `大纲 · ${structure.label}`),
        h('div', { className: 'sd-hint' },
          `${draft.chapters.length} 章${draft.coldOpen ? ` + 冷开场 ${Number(draft.coldOpen.seconds) || 25} 秒` : ''} · 合计 ${formatSecs(total)} · 目标 ${formatSecs((item.targetMinutes || 0) * 60)}`),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('label', null, '贯穿意象（可选）'),
          h('input', {
            className: 'sd-input', value: draft.motif ?? '', disabled: busy,
            placeholder: '例：半空的自动售货机；每章出现一次',
            onChange: event => setDraft(prev => ({ ...prev, motif: event.target.value })),
          })),
        draft.coldOpen
          ? h('div', { className: 'sd-card', style: { marginTop: 8, padding: 10, borderLeft: '3px solid var(--dsw-alias-link)' } },
            h('div', { className: 'sd-row', style: { gap: 6, alignItems: 'center' } },
              h('span', { className: 'sd-hint', style: { minWidth: 34 } }, '冷开场'),
              h('input', {
                className: 'sd-input', style: { flex: 1 }, value: draft.coldOpen.title,
                placeholder: '冷开场', disabled: busy,
                onChange: event => patchCold({ title: event.target.value }),
              }),
              h('input', {
                className: 'sd-input', style: { width: 74 }, type: 'number',
                min: 20, max: 30, value: draft.coldOpen.seconds, disabled: busy,
                onChange: event => patchCold({ seconds: Number(event.target.value) || 25 }),
              }),
              h('span', { className: 'sd-hint' }, '秒'),
              h('button', {
                className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy,
                onClick: () => setDraft(prev => ({ ...prev, coldOpen: null })),
              }, '删')),
            h('textarea', {
              className: 'sd-input sd-textarea', style: { marginTop: 6, minHeight: 54 },
              value: draft.coldOpen.beats.join('\n'), disabled: busy,
              placeholder: '冷开场必须讲到的事实，一行一条（2–4 条）',
              onChange: event => patchCold({ beats: event.target.value.split('\n') }),
            }),
            (() => {
              const coldTitle = String(draft.coldOpen.title ?? '').trim()
              const done = coldTitle && (item.segments ?? []).some(seg => String(seg.chapter ?? '').trim() === coldTitle)
              return done
                ? h('div', { className: 'sd-hint', style: { marginTop: 6 } }, '冷开场已经入稿，去「旁白」配音、「分镜图」补图即可')
                : h('button', {
                  className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy,
                  style: { marginTop: 6 },
                  onClick: () => onAction('cold-open', {
                    id: item.id,
                    coldOpen: {
                      title: String(draft.coldOpen.title ?? '').trim(),
                      seconds: Number(draft.coldOpen.seconds) || 25,
                      beats: (draft.coldOpen.beats ?? []).map(s => String(s).trim()).filter(Boolean),
                    },
                  }, '正在写冷开场…'),
                }, 'AI 写冷开场旁白')
            })())
          : h('div', { className: 'sd-row', style: { gap: 8, marginTop: 8 } },
            h('button', {
              className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy,
              onClick: () => setDraft(prev => ({ ...prev, coldOpen: { title: '冷开场', seconds: 25, beats: [] } })),
            }, '+ 添加冷开场'),
            h('button', {
              className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy,
              onClick: () => onAction('cold-open', { id: item.id }, '正在写冷开场…'),
            }, 'AI 补冷开场')),
        draft.chapters.map((row, index) => h('div', {
          key: index, className: 'sd-card', style: { marginTop: 8, padding: 10 },
        },
        h('div', { className: 'sd-row', style: { gap: 6, alignItems: 'center' } },
          h('span', { className: 'sd-hint' }, `${index + 1}`),
          h('input', {
            className: 'sd-input', style: { flex: 1 }, value: row.title,
            placeholder: '章节名（具体事件/阶段）', disabled: busy,
            onChange: event => patch(index, { title: event.target.value }),
          }),
          h('input', {
            className: 'sd-input', style: { width: 74 }, type: 'number',
            min: structure.minSeconds ?? 45, max: structure.maxSeconds ?? 120, value: row.seconds,
            disabled: busy,
            onChange: event => patch(index, { seconds: Number(event.target.value) || 0 }),
          }),
          h('span', { className: 'sd-hint' }, '秒'),
          h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy,
            onClick: () => setDraft(prev => ({ ...prev, chapters: prev.chapters.filter((_, i) => i !== index) })),
          }, '删')),
        h('textarea', {
          className: 'sd-input sd-textarea', style: { marginTop: 6, minHeight: 54 },
          value: row.beats.join('\n'), disabled: busy,
          placeholder: '必须讲到的事实，一行一条',
          onChange: event => patch(index, { beats: event.target.value.split('\n') }),
        }))),
        h('div', { className: 'sd-row', style: { gap: 8, marginTop: 8 } },
          h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy,
            onClick: () => setDraft(prev => ({
              ...prev,
              chapters: [...prev.chapters, { title: '', seconds: 90, beats: [] }],
            })),
          }, '+ 添加一章'),
          h('span', { style: { flex: 1 } }),
          !derived ? h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy,
            onClick: () => setConfirmRegenerate(true),
          }, '重新生成大纲') : null,
          h('button', { className: 'sd-btn', type: 'button', disabled: busy, onClick: save }, '保存大纲'),
          !derived ? h('button', {
            className: 'sd-btn', 'data-kind': 'primary', type: 'button', disabled: busy, onClick: expand,
          }, '按大纲扩写') : null),
        (outline.warnings ?? []).length
          ? h('div', { className: 'sd-hint', style: { marginTop: 6 } }, outline.warnings.join('；'))
          : null,
        task?.running
          ? h('div', { className: 'sd-hint', style: { marginTop: 6 } }, task.message)
          : null,
        confirmRegenerate
          ? h('div', { className: 'sd-mask', ...maskHandlers(() => setConfirmRegenerate(false)) },
            h('div', { className: 'sd-dialog', role: 'dialog', 'aria-modal': 'true' },
              h('h3', null, '重新生成大纲？'),
              h('div', { className: 'sd-hint' }, '这会替换当前大纲。已有稿子不会自动删除，但需要重新扩写才能和新大纲对上。'),
              h('div', { className: 'sd-dialog-foot' },
                h('button', {
                  className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                  onClick: () => setConfirmRegenerate(false),
                }, '取消'),
                h('button', {
                  className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                  onClick: () => {
                    setConfirmRegenerate(false)
                    onAction('outline', { id: item.id, regenerate: true }, '正在重新搭大纲…')
                  },
                }, '确认重出'))))
          : null,
        confirmReplace
          ? h('div', { className: 'sd-mask', ...maskHandlers(() => setConfirmReplace(false)) },
            h('div', { className: 'sd-dialog', role: 'dialog', 'aria-modal': 'true' },
              h('h3', null, '按大纲扩写？'),
              h('div', { className: 'sd-hint' }, '这会替换现有稿子、配音和分镜图。大纲和已有图片不受影响。'),
              h('div', { className: 'sd-dialog-foot' },
                h('button', {
                  className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                  onClick: () => setConfirmReplace(false),
                }, '取消'),
                h('button', {
                  className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                  onClick: () => {
                    setConfirmReplace(false)
                    onAction('expand', { id: item.id, replace: true }, '正在按大纲扩写…')
                  },
                }, '确认替换'))))
          : null)
    }

    function DerivedShotRow({ item, seg, shot, disabled, onReload }) {
      const [text, setText] = useState(shot.text ?? '')
      const [saving, setSaving] = useState(false)
      const [error, setError] = useState(null)
      useEffect(() => { setText(shot.text ?? '') }, [shot.id, shot.text])
      const save = async () => {
        const next = text.trim()
        if (!next || next === String(shot.text ?? '').trim()) return
        setSaving(true)
        setError(null)
        try {
          await post('shot-text', { id: item.id, segId: seg.id, shotId: shot.id, text: next })
          await onReload()
        } catch (err) {
          setError(err.message)
        } finally {
          setSaving(false)
        }
      }
      return h('div', { className: 'sd-row', style: { gap: 8, alignItems: 'flex-start', marginTop: 8 } },
        h('img', {
          src: mediaUrl(item.id, shot.imagePath, shot.imageAt ? Date.parse(shot.imageAt) : undefined),
          alt: '', style: { width: 104, borderRadius: 6, flex: '0 0 auto' },
        }),
        h('div', { style: { flex: 1 } },
          h('textarea', {
            className: 'sd-text', rows: 2, value: text, disabled: disabled || saving,
            onChange: event => setText(event.target.value),
            onBlur: save,
          }),
          h('div', { className: 'sd-hint' },
            error ? `保存失败：${error}` : saving ? '保存中…' : '离开输入框自动保存')))
    }

    function DerivedScriptPage({ item, data, busy, onAction, onReload }) {
      const task = item.task
      const running = Boolean(task?.running)
      const source = (data.items ?? []).find(row => row.id === item.derivedFrom)
      const hasSegments = item.counts.segments > 0
      const [confirmWrite, setConfirmWrite] = useState(false)
      const write = () => {
        if (hasSegments) { setConfirmWrite(true); return }
        onAction('derive/write', { id: item.id }, '正在按镜写稿…')
      }
      return h(React.Fragment, null,
        h(OutlineCard, { item, data, disabled: busy, onAction, derived: true }),
        h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '派生稿 · 共用分镜'),
          h('div', { className: 'sd-hint' },
            `从《${source?.title ?? item.derivedFrom}》派生 · ${item.shotPlanCount || 0} 镜 · 目标语言 ${item.language === 'en' ? 'English' : '中文'}`),
          h('div', { className: 'sd-row', style: { gap: 8, marginTop: 8 } },
            h('button', {
              className: 'sd-btn', 'data-kind': 'primary', type: 'button', disabled: busy || running, onClick: write,
            }, hasSegments ? '重新按镜写稿' : '按镜写稿'),
            h('span', { className: 'sd-hint' },
              hasSegments ? '每镜一句，改词不会动图片' : '按共用分镜逐镜写目标语言旁白')),
          hasSegments
            ? item.segments.map(seg => h('div', { key: seg.id, className: 'sd-card-block', style: { marginTop: 10 } },
              h('div', { className: 'sd-block-title' }, seg.chapter || `第 ${seg.idx + 1} 段`),
              (seg.shots ?? []).map(shot => h(DerivedShotRow, {
                key: shot.id, item, seg, shot, disabled: busy || running, onReload,
              }))))
            : h('div', { className: 'sd-hint', style: { marginTop: 8 } },
              '还没有目标语言稿。点「按镜写稿」生成，每镜一句。'),
          confirmWrite
            ? h('div', { className: 'sd-mask', ...maskHandlers(() => setConfirmWrite(false)) },
              h('div', { className: 'sd-dialog', role: 'dialog', 'aria-modal': 'true' },
                h('h3', null, '重新按镜写稿？'),
                h('div', { className: 'sd-hint' }, '这会替换现有目标语言稿和配音；共用图片不受影响。'),
                h('div', { className: 'sd-dialog-foot' },
                  h('button', {
                    className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                    onClick: () => setConfirmWrite(false),
                  }, '取消'),
                  h('button', {
                    className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                    onClick: () => {
                      setConfirmWrite(false)
                      onAction('derive/write', { id: item.id, replace: true }, '正在重新按镜写稿…')
                    },
                  }, '确认替换'))))
            : null))
    }

    function ScriptPage({ item, data, busy, onAction, onReload, onGoTab }) {
      if (item.derivedMode === 'sharedShots') {
        return h(DerivedScriptPage, { item, data, busy, onAction, onReload })
      }
      const long = item.format === 'long'
      const words = item.segments.reduce((sum, row) => sum + String(row.text ?? '').length, 0)
      const estimate = Math.round(words / 4.2)

      if (!item.counts.segments && !long) {
        return h(NeedPrev, {
          text: '还没有稿子。先去「① 选题」定主题并写稿。',
          label: '去选题',
          onGo: () => goTab('idea', onGoTab),
        })
      }

      return h(React.Fragment, null,
        long ? h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-row', style: { gap: 10, alignItems: 'center', flexWrap: 'wrap' } },
            h('div', { className: 'sd-block-title', style: { margin: 0, flex: '0 0 auto' } }, '叙事结构'),
            h('select', {
              className: 'sd-select', style: { maxWidth: 190 }, disabled: busy,
              value: item.settings?.structure ?? item.outline?.structure ?? 'entireHistory',
              onChange: async event => {
                try {
                  await post('item-settings', { id: item.id, settings: { structure: event.target.value } })
                  await onReload()
                } catch (err) {
                  window.alert('切换结构失败：' + err.message)
                }
              },
            }, (data.structures ?? DEFAULT_STRUCTURES).map(row => h('option', { key: row.id, value: row.id }, row.label))),
            h('span', { className: 'sd-hint', style: { flex: 1 } },
              '公司编年 = 按时间讲，不设冷开场与悬念；改完要重新生成大纲并扩写才生效'))) : null,
        long ? h(OutlineCard, { item, data, disabled: busy, onAction }) : null,
        item.counts.segments
          ? h('div', { className: 'sd-card-block' },
            h('div', { className: 'sd-block-title' }, '分段稿'),
            h('div', { className: 'sd-row', style: { gap: 12, alignItems: 'center' } },
              h('div', { className: 'sd-hint', style: { flex: 1 } },
                `共 ${item.segments.length} 段 · ${words} 字 · 念出来约 ${formatSecs(estimate)}`),
              !long ? h('button', {
                className: 'sd-btn', type: 'button', disabled: busy || Boolean(item.task?.running),
                title: item.task?.running ? '这个项目正在跑任务，等它结束' : undefined,
                onClick: () => {
                  // 重新生成会整体替换现有分段：手改的旁白、已配的音、已出的分镜图都会被删
                  if (item.counts.segments && !window.confirm('重新生成稿件会覆盖现有分段：手改过的旁白、已配好的音和已出的分镜图都会删除。确定继续？')) return
                  onAction('script', { id: item.id }, '正在生成稿件…')
                },
              }, '生成稿件') : null),
            item.segments.map(seg => h(SegmentCard, {
              key: seg.id, item, seg, mode: 'script', disabled: busy, onAction, onReload,
            })),
            h('div', { className: 'sd-hint', style: { marginTop: 4 } },
              '直接改文字或画面描述，离开输入框就保存。改过文字的段落需要重新配音。'))
          : h('div', { className: 'sd-hint', style: { marginTop: 8 } },
            '大纲确认后点「按大纲扩写」，会按章生成分段稿。'))
    }

    // ------------------------------------------------------------------ ③ 旁白

    function VoicePage({ item, data, busy, onAction, onReload, onGoTab }) {
      const settings = { ...data.settings, ...(item.settings ?? {}) }
      const samples = item.samples?.voice ?? {}
      const task = item.task
      const recording = task?.running && task.kind === 'tts'
      const missing = item.counts.segments - item.counts.voiced
      const ready = item.counts.segments > 0 && missing === 0
      // 声线列表跟着服务商和项目语言走：MiMo 和 MiniMax 的 id 不通用
      const shotTrials = item.shotTrials ?? []
      const provider = settings.ttsProvider === 'minimax' ? 'minimax' : 'mimo'
      // 服务端音色表要重启才更新；这里先补一批已实测可用的 MiniMax 声线，重启后由服务端表去重
      const MINIMAX_EXTRA = [
        { id: 'male-qn-qingse', label: '青涩青年', note: '男声，偏少年气，适合成长线' },
        { id: 'male-qn-daxuesheng', label: '青年大学生', note: '男声，干净，带一点讲解感' },
        { id: 'audiobook_female_2', label: '女声有声书 2', note: '比 1 更沉，适合正剧' },
        { id: 'female-shaonv', label: '少女', note: '女声，偏轻，别拿来配严肃题材' },
        { id: 'female-chengshu', label: '成熟女性', note: '女声，稳，适合商业史' },
        { id: 'female-tianmei', label: '甜美女性', note: '女声，偏甜，适合轻内容' },
      ]
      const baseVoices = provider === 'minimax'
        ? (item.language === 'en' ? (data.minimaxVoicesEn ?? []) : (data.minimaxVoices ?? []))
        : (item.language === 'en' ? (data.mimoVoicesEn ?? data.mimoVoices ?? []) : (data.mimoVoices ?? data.voices ?? []))
      const voiceList = provider === 'minimax' && item.language !== 'en'
        ? [...baseVoices, ...MINIMAX_EXTRA.filter(row => !baseVoices.some(hit => hit.id === row.id))]
        : baseVoices
      const pickedLabel = voiceList.find(row => row.id === settings.voice)?.label ?? settings.voice
      const [loadingVoice, setLoadingVoice] = useState(null)
      const [error, setError] = useState(null)
      const [customVoice, setCustomVoice] = useState(settings.voice ?? '')
      // 点了预置音色后 settings.voice 会变：输入框要跟着同步，否则失焦时又把旧 voice id 写回去
      useEffect(() => { setCustomVoice(settings.voice ?? '') }, [settings.voice])

      if (!item.counts.segments) {
        return h(NeedPrev, { text: '还没有稿子，先写稿再来配音。', label: '去写稿', onGo: () => goTab('scripted', onGoTab) })
      }

      const patch = async next => {
        setError(null)
        try {
          await post('item-settings', { id: item.id, settings: next })
          await onReload()
        } catch (err) {
          setError(err.message)
        }
      }

      // 点一个音色：没试听档就现场合成这一个，然后直接放；有就只选中
      const audition = async voice => {
        setError(null)
        if (!samples[voice]) {
          setLoadingVoice(voice)
          try {
            const result = await post('voice-sample-one', { id: item.id, voice })
            await onReload()
            if (result?.path) {
              const audio = new Audio(mediaUrl(item.id, result.path))
              audio.play().catch(() => {})
            }
          } catch (err) {
            setError(err.message)
          } finally {
            setLoadingVoice(null)
          }
        }
        await patch({ voice })
      }

      return h(React.Fragment, null,
        h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '第一步：挑声音'),
          h('div', { className: 'sd-hint' },
            `用这期稿子的开头（约 15 秒）。点名字就选中并试听，没听过的现场生成，不用等全部。（当前是 ${provider === 'minimax' ? 'MiniMax' : 'MiMo'} 音色库）${item.language === 'en' ? '英文项目建议用 MiniMax 英文声线。' : provider === 'minimax' ? '历史题材推荐「男性主持人」「男声有声书 1」。' : '推荐从「白桦」开始。'}`),

          h('div', { className: 'sd-voices' },
            voiceList.map((row, index) => {
              const isPicked = settings.voice === row.id
              const loading = loadingVoice === row.id
              const has = Boolean(samples[row.id])
              const blocked = Boolean(loadingVoice) || Boolean(task?.running)
              return h('div', {
                key: row.id, className: 'sd-voice-row', role: 'button', tabIndex: 0,
                'data-on': isPicked ? '1' : '0',
                'data-blocked': blocked ? '1' : '0',
                title: `用「${row.label}」`,
                // 整行都能点：以前只有名字那一小块响应，点行里其他地方像坏了
                onClick: () => { if (!blocked) audition(row.id) },
                onKeyDown: event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (!blocked) audition(row.id) } },
              },
                h('span', { className: 'sd-voice-pick' },
                  h('span', { className: 'sd-voice-name' }, row.label),
                  index === 0 ? h('span', { className: 'sd-tag', 'data-tone': 'ok' }, '推荐') : null,
                  row.note ? h('span', { className: 'sd-voice-note' }, row.note) : null,
                  isPicked ? h('span', { className: 'sd-tag' }, '当前') : null,
                  loading ? h('span', { className: 'sd-hint' }, '合成中…') : null),
                has
                  ? h('audio', {
                    className: 'sd-voice-audio', controls: true, preload: 'none',
                    src: mediaUrl(item.id, samples[row.id]),
                    // 点播放器不该顺手切音色
                    onClick: event => event.stopPropagation(),
                  })
                  : h('span', { className: 'sd-hint', style: { flex: '0 0 auto' } }, '未试听'))
            })),

          h('div', { className: 'sd-field', style: { marginTop: 10 } },
            h('label', null, '自定义 voice id'),
            h('input', {
              className: 'sd-input', value: customVoice, disabled: Boolean(task?.running),
              placeholder: '粘贴服务商的 voice_id；留空用上面的预置',
              onChange: event => setCustomVoice(event.target.value),
              onBlur: () => {
                const value = customVoice.trim()
                if (value && value !== settings.voice) patch({ voice: value })
              },
            }),
            item.language === 'en' && provider !== 'minimax'
              ? h('div', { className: 'sd-hint' }, 'MiMo 目前没有预置英文声线；可换 MiniMax，或在自定义里填一个英文 voice id。')
              : null),

          error ? h('div', { className: 'sd-hint', style: { marginTop: 8, color: 'var(--dsw-alias-state-error-primary)' } }, error) : null),

        h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '第二步：整片配音'),
          h('div', { className: 'sd-hint' },
            `音色定为「${pickedLabel}」。可以现在一次配完，也可以直接去出画面——最后一步「配音并合成」会缺多少补多少。`),
          h('div', { className: 'sd-row', style: { marginTop: 10, gap: 8, alignItems: 'center' } },
            h('button', {
              className: 'sd-btn', 'data-kind': missing ? 'primary' : undefined, type: 'button',
              disabled: busy || recording,
              onClick: () => onAction('tts', { id: item.id }),
            }, recording
              ? '配音中…'
              : missing ? `全部配音（${missing} 段）` : '全部配好了'),
            h('button', { className: 'sd-btn', 'data-kind': missing ? 'ghost' : 'primary', type: 'button', onClick: () => goTab('imaged', onGoTab) }, '去分镜图出画面'),
            h('span', { style: { flex: 1 } }),
            h('span', { className: 'sd-hint' }, `已配 ${item.counts.voiced}/${item.counts.segments} 段`))),

        h('div', { className: 'sd-card-block', style: { display: 'none' } },
          h('div', { className: 'sd-block-title' }, '一句一景 · 试切'),
          h('div', { className: 'sd-hint' },
            '选一段，让模型把它拆成三个镜头并真画出来，看切出来的画面是不是雷同。结果只作参考，不影响正式分镜。'),
          h('div', { className: 'sd-row', style: { marginTop: 10, gap: 8, flexWrap: 'wrap' } },
            [1, 5, 8, 12].filter(n => item.segments.some(seg => seg.idx === n - 1)).map(n => h('button', {
              key: n, className: 'sd-btn', type: 'button', disabled: busy,
              onClick: () => onAction('shots/try', { id: item.id, segIdx: n - 1 }),
            }, `试切第 ${n} 段`))),
          shotTrials.length
            ? shotTrials.map(trial => h('div', { key: trial.segIdx, style: { marginTop: 14 } },
              h('div', { className: 'sd-hint', style: { marginBottom: 8 } }, `第 ${trial.segIdx + 1} 段拆成 ${trial.shots.length} 镜`),
              h('div', { className: 'sd-trial-row' },
                trial.shots.map((shot, index) => h('div', { key: index, className: 'sd-trial-card' },
                  h('div', { className: 'sd-trial-shot' },
                    shot.path
                      ? h('img', { src: mediaUrl(item.id, shot.path), alt: '' })
                      : h('div', { className: 'sd-trial-reuse' }, '沿用上一镜')),
                  h('div', { className: 'sd-trial-meta' },
                    h('span', { className: 'sd-tag' }, SHOT_LABEL[shot.shot] ?? shot.shot),
                    shot.reuse ? h('span', { className: 'sd-tag', 'data-tone': 'warn' }, '评论句') : null),
                  h('div', { className: 'sd-trial-desc' }, shot.desc))))))
            : null),

        item.segments.map(seg => h(SegmentCard, {
          key: seg.id, item, seg, mode: 'voice', disabled: busy, onAction, onReload,
        })))
    }

    // ------------------------------------------------------------------ ④ 参考图

    /**
     * 一键定稿要处理哪些：还没定稿、但已经画过候选的。
     * 已经定过的不动（用户挑过的那张不能被批量覆盖），还没画的不动（没图可定）。
     */
    function anchorsToFinalize(anchors) {
      return (anchors ?? []).filter(row => !row.approved && (row.candidates ?? []).length)
    }

    /** 批量定稿统一取最新画出来的那张，和单条 approve 不传 candidate 时的默认一致。 */
    function latestAnchorCandidate(row) {
      return (row?.candidates ?? []).slice(-1)[0] ?? null
    }

    /**
     * 关键参考：把反复出现的人物和场景先定成一张标准像。
     * 定稿后它的形象描述会拼进每段分镜的 prompt，人物才不会一张一个样。
     */
    // 同一个槽位可能同时有多个请求（比如连续两次失焦保存）：按计数加减，
    // 先回来的那次不能把后一次还在跑的标记清掉
    function bumpBusyCounts(counts, slot, delta) {
      const next = (counts.get(slot) ?? 0) + delta
      if (next > 0) counts.set(slot, next)
      else counts.delete(slot)
      return next > 0
    }

    function AnchorPage({ item, data, busy, onAction, onReload }) {
      const anchors = item.anchors ?? []
      // 同时可能有好几个请求在跑（保存描述、定稿、画图）：按槽位计数，
      // 谁结束只减自己的，先回来的请求不能把别人的「忙」清掉
      const [busySlots, setBusySlots] = useState(() => new Set())
      const busyCounts = useRef(new Map())
      const anyBusy = busySlots.size > 0
      const isBusy = slot => busySlots.has(slot)
      const [viewed, setViewed] = useState(null)
      const [error, setError] = useState(null)
      const [adding, setAdding] = useState(false)
      const [form, setForm] = useState({ name: '', kind: 'person', keywords: '', desc: '' })
      const [photo, setPhoto] = useState(null)
      const [formError, setFormError] = useState(null)
      const task = item.task
      const drawing = task?.running && task.kind === 'anchor'
      const extracting = task?.running && task.kind === 'anchor-extract'
      const approvedCount = anchors.filter(row => row.approved).length

      // 待画 = 没定稿且一张都没有的；待定稿 = 有图但还没定稿的
      const pendingAnchors = anchors.filter(row => !row.approved && !(row.candidates ?? []).length).length
      const pendingApprove = anchorsToFinalize(anchors)

      const beginBusy = slot => {
        bumpBusyCounts(busyCounts.current, slot, 1)
        setBusySlots(prev => prev.has(slot) ? prev : new Set(prev).add(slot))
      }
      const endBusy = slot => {
        if (bumpBusyCounts(busyCounts.current, slot, -1)) return
        setBusySlots(prev => {
          if (!prev.has(slot)) return prev
          const next = new Set(prev)
          next.delete(slot)
          return next
        })
      }

      const call = async (path, payload, slot = 'op') => {
        beginBusy(slot)
        setError(null)
        try {
          await post(path, payload)
          await onReload()
          return true
        } catch (err) {
          setError(err.message)
          return false
        } finally {
          endBusy(slot)
        }
      }

      // 一键定稿：逐条走已有的 approve 接口，每条取最新一张候选。
      // 不另开后台任务——几条很小的写请求，跑完刷一次就够；中途失败也先把已定的显示出来。
      const approveAll = async () => {
        if (!pendingApprove.length) return
        if (busy || anyBusy || extracting) return
        beginBusy('approve-all')
        setError(null)
        try {
          for (const row of pendingApprove) {
            await post('anchors/approve', {
              id: item.id, anchorId: row.id, candidate: latestAnchorCandidate(row),
            })
          }
          await onReload()
        } catch (err) {
          setError(err.message)
          await onReload().catch(() => {})
        } finally {
          endBusy('approve-all')
        }
      }

      return h(React.Fragment, null,
        h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '人物与场景参考'),
          h('div', { className: 'sd-hint' },
            `关键形象先定一张标准像，之后每段分镜都会照着它画${item.counts.segments ? '' : '。建议先在「② 稿子」确认稿件，再来抽角色'}。`),
          anchors.some(row => !row.approved)
            ? h('div', { className: 'sd-hint', style: { marginTop: 4, color: 'var(--dsw-alias-state-warning-primary)' } },
              `还有 ${anchors.filter(row => !row.approved).length} 条没定稿：没定稿的参考不会拼进提示词，也不会当参考图，定稿后才生效。`)
            : null,
          h('div', { className: 'sd-row', style: { marginTop: 10, gap: 8, flexWrap: 'wrap' } },
            h('button', {
              className: 'sd-btn', 'data-kind': anchors.length ? undefined : 'primary', type: 'button',
              disabled: busy || anyBusy || extracting,
              onClick: () => call('anchors/extract', { id: item.id }, 'extract'),
            }, extracting || isBusy('extract') ? '正在分析…' : anchors.length ? '重新提取' : '提取人物和场景'),
            anchors.length
              ? h('button', {
                className: 'sd-btn', 'data-kind': pendingAnchors ? 'primary' : undefined, type: 'button',
                disabled: busy || anyBusy || extracting,
                onClick: () => call('anchors/draw-all', { id: item.id }, 'draw-all'),
              }, isBusy('draw-all')
                ? '正在画…'
                : pendingAnchors ? `生成全部（${pendingAnchors} 条待画）` : '全部都有图了')
              : null,
            anchors.length
              ? h('button', {
                className: 'sd-btn', 'data-kind': pendingApprove.length ? 'primary' : undefined, type: 'button',
                title: '每条还没定稿的参考都用最新一张候选定稿；已经定过的、还没画的不动',
                disabled: busy || anyBusy || extracting || !pendingApprove.length,
                onClick: approveAll,
              }, isBusy('approve-all')
                ? '定稿中…'
                : pendingApprove.length
                  ? `一键定稿（${pendingApprove.length} 条）`
                  : approvedCount === anchors.length ? '全部已定稿' : '还没有可定稿的图')
              : null,

            h('button', {
              className: 'sd-btn', type: 'button', disabled: busy || anyBusy || extracting,
              onClick: () => { setAdding(value => !value); setFormError(null) },
            }, adding ? '取消添加' : '手动添加'),
            anchors.length
              ? h('span', { className: 'sd-hint' }, `已定稿 ${approvedCount}/${anchors.length}`)
              : null,
            extracting
              ? h('span', { className: 'sd-hint' }, task.message || '正在读稿分析…')
              : drawing ? h('span', { className: 'sd-hint' }, `正在画 ${task.done}/${task.total}`) : null)),
          adding
            ? h('div', { className: 'sd-anchor-add' },
              h('div', { className: 'sd-hint' },
                '手动补一条稿子里没抽到的参考。可以只写描述；也可以传一张真照片——之后点名这条（名字或匹配词）的镜头会拿它当参考图，专门治军装/形制画错。'),
              h('div', { className: 'sd-row', style: { gap: 8, marginTop: 8 } },
                h('input', {
                  className: 'sd-input', style: { flex: 1 }, value: form.name,
                  placeholder: '名字，例：日军士兵',
                  onChange: event => setForm({ ...form, name: event.target.value }),
                }),
                h('select', {
                  className: 'sd-select', style: { width: 92 }, value: form.kind,
                  onChange: event => setForm({ ...form, kind: event.target.value }),
                },
                  h('option', { value: 'person' }, '人物'),
                  h('option', { value: 'scene' }, '场景'))),
              h('div', { className: 'sd-row', style: { gap: 8, marginTop: 8 } },
                h('input', {
                  className: 'sd-input', style: { flex: 1 }, value: form.keywords,
                  placeholder: '匹配词（逗号分隔），例：日军，日本兵，鬼子',
                  onChange: event => setForm({ ...form, keywords: event.target.value }),
                })),
              h('textarea', {
                className: 'sd-text', rows: 3, style: { marginTop: 8 }, value: form.desc,
                placeholder: '形象描述：日军士兵，土黄昭五式军装、战斗帽帽正黄星、两侧垂布、皮靴、绑腿、三八式步枪',
                onChange: event => setForm({ ...form, desc: event.target.value }),
              }),
              h('div', { className: 'sd-row', style: { gap: 10, marginTop: 8, alignItems: 'center' } },
                h('input', {
                  type: 'file', accept: 'image/*', className: 'sd-input', style: { flex: 1 },
                  onChange: event => {
                    setFormError(null)
                    setPhoto(null)
                    const file = event.target.files?.[0]
                    if (!file) return
                    if (file.size > 8 * 1024 * 1024) { setFormError('图片太大，上限 8MB'); return }
                    const reader = new FileReader()
                    reader.onload = () => setPhoto(String(reader.result || ''))
                    reader.onerror = () => setFormError('读不了这个图片文件')
                    reader.readAsDataURL(file)
                  },
                }),
                h('button', {
                  className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                  disabled: busy || anyBusy || Boolean(task?.running),
                  onClick: async () => {
                    if (!form.name.trim()) { setFormError('先写一个名字'); return }
                    setFormError(null)
                    const ok = await call('anchors/add', {
                      id: item.id,
                      name: form.name,
                      kind: form.kind,
                      keywords: form.keywords,
                      desc: form.desc,
                      ...(photo ? { image: photo } : {}),
                    }, 'add')
                    // 失败（比如项目正在跑任务，服务端 409）时保留已填内容和照片，别让用户重来
                    if (!ok) return
                    setAdding(false)
                    setForm({ name: '', kind: 'person', keywords: '', desc: '' })
                    setPhoto(null)
                  },
                }, isBusy('add') ? '添加中…' : '添加')),
              photo ? h('div', { className: 'sd-hint' }, '已选照片：添加后作为这条的定稿参考。') : null,
              formError ? h('div', { className: 'sd-hint', style: { color: 'var(--dsw-alias-state-error-primary)' } }, formError) : null)
            : null,
          error ? h('div', { className: 'sd-hint', style: { marginTop: 8, color: 'var(--dsw-alias-state-error-primary)' } }, '操作失败：' + error) : null,

        !anchors.length
          ? h('div', { className: 'sd-empty' },
            h('div', null, '还没有提取。点上面的按钮，它会读完稿子，把需要考虑形象一致的人物与场景列出来。'))
          : anchors.map(row => h(AnchorCard, {
            key: row.id, item, row, busy: busy || drawing, busySlots, call, drawing,
            onZoom: viewed => setViewed(viewed),
          })),
        viewed ? h(ImageViewer, { ...viewed, onClose: () => setViewed(null) }) : null)
    }

    function AnchorCard({ item, row, busy, busySlots, call, drawing, onZoom }) {
      const [desc, setDesc] = useState(row.desc)
      const [keywords, setKeywords] = useState((row.keywords ?? []).join('，'))
      const [note, setNote] = useState('')
      const candidates = row.candidates ?? []
      const [picked, setPicked] = useState(row.approved || candidates.slice(-1)[0] || null)
      const pending = busySlots.has(row.id)

      // 候选数组每轮轮询都是新身份：用字符串键，只在内容真变时才重置选择
      const candidatesKey = candidates.join('|')

      useEffect(() => { setDesc(row.desc) }, [row.desc])
      useEffect(() => {
        setPicked(row.approved || candidates.slice(-1)[0] || null)
      }, [row.approved, candidatesKey])

      return h('div', { className: 'sd-anchor', 'data-approved': row.approved ? '1' : '0' },
        h('div', { className: 'sd-anchor-head' },
          h('span', { className: 'sd-anchor-name' }, row.name),
          h('span', { className: 'sd-tag' }, row.kind === 'scene' ? '场景' : '人物'),
          row.source === 'upload'
            ? h('span', { className: 'sd-tag', 'data-tone': 'ok' }, '照片参考')
            : row.source === 'manual' ? h('span', { className: 'sd-tag' }, '手动') : null,
          row.approved ? h('span', { className: 'sd-tag', 'data-tone': 'ok' }, '已定稿') : null,
          h('span', { style: { flex: 1 } }),
          h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', style: { fontSize: 11, padding: '2px 8px' },
            disabled: busy,
            onClick: () => call('anchors/remove', { id: item.id, anchorId: row.id }, 'remove:' + row.id),
          }, '移除')),

        h('div', { className: 'sd-anchor-body' },
          h('div', { className: 'sd-anchor-figure' },
            picked
              ? h('img', {
                className: 'sd-anchor-img sd-imgzoom',
                src: mediaUrl(item.id, picked),
                alt: row.name,
                title: '点开看大图',
                onClick: () => onZoom?.({ src: mediaUrl(item.id, picked), caption: row.name, meta: row.kind === 'scene' ? '场景' : '人物' }),
              })
              : h('div', { className: 'sd-anchor-empty' }, '还没有图'),

            candidates.length > 1
              ? h('div', { className: 'sd-anchor-thumbs' },
                candidates.map(path => h('button', {
                  key: path, type: 'button', className: 'sd-anchor-thumb',
                  'data-on': picked === path ? '1' : '0',
                  onClick: () => setPicked(path),
                }, h('img', { src: mediaUrl(item.id, path), alt: '' }))))
              : null),

          h('div', { className: 'sd-anchor-main' },
            h('textarea', {
              className: 'sd-text', value: desc, rows: 3,
              onChange: event => setDesc(event.target.value),
              onBlur: () => {
                if (desc.trim() && desc !== row.desc) {
                  call('anchors/save', { id: item.id, anchorId: row.id, desc }, 'save:' + row.id)
                }
              },
            }),
            h('input', {
              className: 'sd-input', value: keywords, style: { marginTop: 6 },
              placeholder: '匹配词（逗号分隔）：点名这些词或名字时，才把这条拼进 prompt / 用作参考图',
              onChange: event => setKeywords(event.target.value),
              onBlur: () => {
                if (keywords !== (row.keywords ?? []).join('，')) {
                  call('anchors/save', { id: item.id, anchorId: row.id, keywords }, 'save:' + row.id)
                }
              },
            }),
            h('div', { className: 'sd-row', style: { gap: 6, marginTop: 6 } },
              h('input', {
                className: 'sd-input', value: note, placeholder: '哪里不对？例如：太年轻、甲胄太亮、要更瘦',
                onChange: event => setNote(event.target.value),
                onKeyDown: async event => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    if (busy || drawing || pending) return
                    // 请求失败（比如项目正在跑任务）时保留指令，别让用户重想一遍
                    const ok = await call('anchors/draw', { id: item.id, anchorId: row.id, instruction: note }, row.id)
                    if (ok) setNote('')
                  }
                },
              }),
              h('button', {
                className: 'sd-btn', type: 'button', disabled: busy || drawing || pending,
                onClick: async () => {
                  const ok = await call('anchors/draw', { id: item.id, anchorId: row.id, instruction: note }, row.id)
                  if (ok) setNote('')
                },
              }, pending ? '重画中…' : candidates.length ? '按这条重画' : '画一张')),

            h('div', { className: 'sd-row', style: { marginTop: 8, gap: 8 } },
              h('button', {
                className: 'sd-btn', 'data-kind': row.approved === picked ? undefined : 'primary', type: 'button',
                disabled: !picked || busy || row.approved === picked,
                onClick: () => call('anchors/approve', { id: item.id, anchorId: row.id, candidate: picked }, 'approve:' + row.id),
              }, row.approved === picked ? '已定稿' : '用这张定稿'),
              row.approved && row.approved !== picked
                ? h('span', { className: 'sd-hint' }, '当前定稿是另一张')
                : null))))
    }

    // ------------------------------------------------------------------ ⑤ 分镜图

    function ImagePage({ item, data, busy, onAction, onReload, onSettings }) {
      const settings = { ...data.settings, ...(item.settings ?? {}) }
      const samples = item.samples?.style ?? {}
      const styleKeys = Object.keys(samples)
      const presetKey = resolutionKey(settings)
      const [viewed, setViewed] = useState(null)
      const [error, setError] = useState(null)
      const task = item.task
      const drawing = task?.running && task.kind === 'style-samples'
      const imageTotal = item.counts.imageTotal ?? item.counts.segments
      const imageDone = item.counts.imageDone ?? item.counts.imaged
      const missing = Math.max(0, imageTotal - imageDone)
      // 竖版图缺几张：9:16 按竖屏构图另出、不裁横版，母版过审前必须出齐（体检条盯的就是它）
      const verticalMissing = verticalMissingCount(item)
      const shotMode = (settings.shotMode ?? 'segment') === 'sentence'
      const shotCount = item.counts.shots ?? 0
      // 只补切提示词坏掉的段，其他段一个字都不动
      const repairIds = shotMode ? segmentsNeedingPromptRepair(item) : []

      if (!item.counts.segments) {
        return h(NeedPrev, { text: '还没有稿子，先写稿再来出图。', label: '去写稿', onGo: () => goTab('scripted', onGoTab) })
      }

      const patch = async next => {
        setError(null)
        try {
          await post('item-settings', { id: item.id, settings: next })
          await onReload()
        } catch (err) {
          setError('保存设置失败：' + err.message)
        }
      }

      return h(React.Fragment, null,
        h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '画面长什么样'),
          h('div', { className: 'sd-row', style: { gap: 12, alignItems: 'flex-end' } },
            h('div', { className: 'sd-field', style: { flex: 1 } },
              h('label', null, '画面风格'),
              h('select', {
                className: 'sd-select', value: settings.visualStyle,
                onChange: event => patch({ visualStyle: event.target.value }),
              }, (data.styles ?? []).map(row => h('option', { key: row.id, value: row.id }, row.label)))),
            h('div', { className: 'sd-field', style: { flex: 1 } },
              h('label', null, '画面比例'),
              h('select', {
                className: 'sd-select', value: `${settings.width}x${settings.height}`,
                onChange: event => {
                  const [w, hh] = event.target.value.split('x').map(Number)
                  patch({ width: w, height: hh, imageWidth: hh >= w ? 1152 : 2048, imageHeight: hh >= w ? 2048 : 1152 })
                },
              },
                h('option', { value: '1080x1920' }, '9:16 竖屏'),
                h('option', { value: '1920x1080' }, '16:9 横屏'))),
            h('button', {
              className: 'sd-btn', type: 'button', disabled: busy || drawing,
              onClick: () => onAction('style-samples', { id: item.id }, null),
            }, drawing ? `试画 ${task.done}/${task.total}` : styleKeys.length ? '换风格重看' : `看 ${(data.styles ?? []).length} 种`)),

          // 角色锁：长解说一条两百多张图，没有它人物每镜都换脸
          h('div', { className: 'sd-field', style: { marginTop: 10 } },
            h('label', null, '角色锁（每张图都带上，跨镜保持一致）'),
            h('textarea', {
              className: 'sd-input', rows: 2, key: `ch-${item.id}`, maxLength: 600,
              defaultValue: settings.character ?? '',
              placeholder: '例：白色圆头小人，黑色豆眼，没有嘴，细黑线条四肢；三头身，始终朝画面右侧。留空则不锁。',
              onBlur: async event => {
                const value = event.target.value.trim().slice(0, 600)
                if (value === (settings.character ?? '')) return
                await patch({ character: value })
              },
            })),

          // 外观锁：族群/面孔的硬约束；结构化逐句提示词也会追加到最终 prompt
          h('div', { className: 'sd-field', style: { marginTop: 10 } },
            h('label', null, '外观锁（族群/面孔，结构化提示词也会带上）'),
            h('textarea', {
              className: 'sd-input', rows: 2, key: `ap-${item.id}`, maxLength: 300,
              defaultValue: settings.appearance ?? '',
              placeholder: '例：所有人物为中国人/东亚面孔：黑发、深棕眼、单眼皮或内双、鼻梁不高；禁止白人/欧美/混血面孔。留空则不锁。',
              onBlur: async event => {
                const value = event.target.value.trim().slice(0, 300)
                if (value === (settings.appearance ?? '')) return
                await patch({ appearance: value })
              },
            })),

          // 出图分辨率：不同通道支持的尺寸不一样，给常用档 + 自定义
          h('div', { className: 'sd-row', style: { gap: 12, marginTop: 10, alignItems: 'flex-end' } },
            h('div', { className: 'sd-field', style: { flex: 1 } },
              h('label', null, '出图分辨率'),
              h('select', {
                className: 'sd-select',
                value: presetKey,
                onChange: event => {
                  const [w, hh] = event.target.value.split('x').map(Number)
                  if (!w || !hh) return
                  patch({ imageWidth: w, imageHeight: hh })
                },
              },
                resolutionPresets(settings).map(row => h('option', {
                  key: `${row.w}x${row.h}`, value: `${row.w}x${row.h}`,
                }, `${row.w}×${row.h}${row.note ? `（${row.note}）` : ''}`)),
                // 当前尺寸不命中预设时给一条对应项，否则下拉是空白
                presetKey ? null : h('option', { key: 'custom', value: '' }, `自定义 ${settings.imageWidth}×${settings.imageHeight}`),
                h('option', { key: 'custom-hint', value: 'custom', disabled: true }, '—— 自定义 ——'))),
            h('div', { className: 'sd-field', style: { flex: 1 } },
              h('label', null, '宽 × 高'),
              h('div', { className: 'sd-row', style: { gap: 6 } },
                h('input', {
                  key: `iw-${item.id}-${settings.imageWidth}`,
                  className: 'sd-input', type: 'number', min: 256, max: 2048, step: 8,
                  defaultValue: settings.imageWidth,
                  onBlur: async event => {
                    const w = Math.max(256, Math.min(2048, Number(event.target.value) || 1152))
                    if (w === settings.imageWidth) return
                    setError(null)
                    try {
                      await post('item-settings', { id: item.id, settings: { imageWidth: w } })
                      await onReload()
                    } catch (err) {
                      setError('保存设置失败：' + err.message)
                    }
                  },
                }),
                h('span', { className: 'sd-hint', style: { alignSelf: 'center' } }, '×'),
                h('input', {
                  key: `ih-${item.id}-${settings.imageHeight}`,
                  className: 'sd-input', type: 'number', min: 256, max: 2048, step: 8,
                  defaultValue: settings.imageHeight,
                  onBlur: async event => {
                    const hh = Math.max(256, Math.min(2048, Number(event.target.value) || 2048))
                    if (hh === settings.imageHeight) return
                    setError(null)
                    try {
                      await post('item-settings', { id: item.id, settings: { imageHeight: hh } })
                      await onReload()
                    } catch (err) {
                      setError('保存设置失败：' + err.message)
                    }
                  },
                }))),
            h('div', { style: { flex: 2, paddingBottom: 6 } },
              h('div', { className: 'sd-hint' },
                `已出 ${imageDone}/${imageTotal} 张；改分辨率只影响之后出的图。`))),

          // 定稿人物图当参考：本机端点才认 images 参数，云端走纯文生图
          h('div', { className: 'sd-row', style: { marginTop: 10, gap: 8, alignItems: 'center' } },
            h('label', {
              className: 'sd-hint',
              style: { display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' },
            },
              h('input', {
                type: 'checkbox', checked: settings.anchorRefs !== false,
                disabled: busy,
                onChange: event => patch({ anchorRefs: event.target.checked }),
              }),
              '定稿人物当参考图'),
            h('div', { className: 'sd-hint', style: { flex: 1 } },
              '只在该镜点名了这位人物时挂 1 张；只对本机生图生效，云端通道会忽略。挂图后出图约慢一倍。')),

          // 风格板：无人物参考图，锁媒介/线条/配色；人物仍由角色锁和定稿图管
          (() => {
            const styleRow = (data.styles ?? []).find(row => row.id === settings.visualStyle)
            if (!styleRow?.styleBoard) return null
            const info = data.styleSheets?.[settings.visualStyle]
            const sheetBusy = task?.running && task.kind === 'style-sheet'
            const src = `${API}/style-sheet/${encodeURIComponent(settings.visualStyle)}.png${info?.at ? `?v=${info.at}` : ''}`
            return h('div', { className: 'sd-field', style: { marginTop: 10 } },
              h('label', null, '风格板（无人物参考图）'),
              h('div', { className: 'sd-row', style: { gap: 10, alignItems: 'center' } },
                info?.exists
                  ? h('img', {
                    src, alt: '风格板',
                    style: { width: 160, height: 90, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--dsw-alias-border-l2)' },
                  })
                  : h('div', {
                    style: {
                      width: 160, height: 90, borderRadius: 6, border: '1px dashed var(--dsw-alias-border-l2)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    },
                  }, h('span', { className: 'sd-hint' }, '还没有风格板')),
                h('div', { style: { flex: 1 } },
                  h('div', { className: 'sd-hint' },
                    '所有使用这个画风的项目共用；生图时挂在参考图第一位，锁住粗描边和平涂。无人物，人物仍由角色锁/定稿人物图管。'),
                  h('label', { className: 'sd-hint', style: { display: 'flex', gap: 6, alignItems: 'center', marginTop: 4, cursor: 'pointer' } },
                    h('input', {
                      type: 'checkbox', checked: settings.styleSheet !== false, disabled: busy,
                      onChange: event => patch({ styleSheet: event.target.checked }),
                    }),
                    '生图时使用风格板')),
                h('button', {
                  className: 'sd-btn', type: 'button', disabled: busy || Boolean(task?.running),
                  onClick: () => onAction('style-sheet', { id: item.id }, null),
                }, sheetBusy ? `生成中 ${task.done}/${task.total}` : info?.exists ? '重新生成风格板' : '生成风格板'))
            )
          })(),
          error ? h('div', { className: 'sd-hint', style: { marginTop: 8, color: 'var(--dsw-alias-state-error-primary)' } }, error) : null,

          h('div', { className: 'sd-hint', style: { marginTop: 8 } },
            '出图通道：', providerLabel(settings), ' · ',
            h('span', {
              style: { cursor: 'pointer', color: 'var(--dsw-alias-link)' },
              onClick: onSettings,
            }, '改设置')),

          styleKeys.length
            ? h('div', { className: 'sd-samples' },
              h('div', { className: 'sd-hint', style: { marginBottom: 7 } }, `同一段文字，${(data.styles ?? []).length} 种画法。点一张定风格；已经出过的分镜图不会自动重画。`),
              h('div', { className: 'sd-style-row' },
                (data.styles ?? []).map(row => h('button', {
                  key: row.id, type: 'button', className: 'sd-style',
                  'data-on': settings.visualStyle === row.id ? '1' : '0',
                  disabled: !samples[row.id],
                  onClick: () => patch({ visualStyle: row.id }),
                  title: row.label,
                },
                  samples[row.id]
                    ? h('img', { src: mediaUrl(item.id, samples[row.id]), alt: row.label })
                    : h('div', { style: { aspectRatio: '9/16', background: 'var(--dsw-alias-bg-layer-2)' } }),
                  h('div', { className: 'sd-style-name' }, row.label)))))
            : null,

          h('div', { className: 'sd-row', style: { marginTop: 2, gap: 12, alignItems: 'flex-end' } },
            h('div', { className: 'sd-field', style: { flex: 1 } },
              h('label', null, '出图方式'),
              h('select', {
                className: 'sd-select',
                value: shotMode ? 'sentence' : 'segment',
                onChange: event => patch({ shotMode: event.target.value }),
              },
                h('option', { value: 'sentence' }, '一句一镜（每句一张）'),
                h('option', { value: 'segment' }, '一段一图'))),
            h('div', { style: { flex: 2, paddingBottom: 6 } },
              h('div', { className: 'sd-hint' }, shotMode
                ? `出图前自动按句切分并给每句写画面；旁白仍按段合成。${shotCount ? `已切 ${shotCount} 句。` : ''}`
                : '一段旁白一张图，画面换得慢。'))),

          h('div', { className: 'sd-row', style: { marginTop: 12, gap: 8 } },
            h('button', {
              className: 'sd-btn', 'data-kind': 'primary', type: 'button',
              disabled: busy || Boolean(item.task?.running) || missing === 0,
              onClick: () => onAction('image', { id: item.id }, null),
            }, missing > 0 ? `补缺图 ${missing} 张` : '没有缺图'),
            h('button', {
              className: 'sd-btn', type: 'button',
              disabled: busy || Boolean(item.task?.running),
              title: '会覆盖已有的分镜图，重新生成全部',
              onClick: () => {
                if (window.confirm && !window.confirm(`会重新生成全部 ${imageTotal} 张分镜图，已有的 ${imageDone} 张也会被覆盖。继续？`)) return
                onAction('image', { id: item.id, force: true }, null)
              },
            }, '全部重出图'),
            h('button', {
              className: 'sd-btn', type: 'button',
              disabled: busy || Boolean(item.task?.running) || verticalMissing === 0,
              title: '9:16 按竖屏构图重出、不裁横版；母版过审前要出齐',
              onClick: () => onAction('image/vertical', { id: item.id }, '竖版图任务已开始'),
            }, verticalButtonLabelOf(verticalMissing)),
            shotMode && shotCount
              ? h('button', {
                className: 'sd-btn', type: 'button', disabled: busy || Boolean(item.task?.running),
                title: '会重新切句并清空这一版按句的图',
                onClick: () => {
                  const total = item.segments?.length ?? 0
                  if (window.confirm && !window.confirm(`会重新切全部 ${total} 段，可能要 10–20 分钟；只想补坏提示词请用「补切缺提示词」。继续？`)) return
                  onAction('shots/plan', { id: item.id, force: true }, null)
                },
              }, '重新切句')
              : null,
            shotMode && repairIds.length
              ? h('button', {
                className: 'sd-btn', type: 'button',
                disabled: busy || Boolean(item.task?.running),
                title: '只重切缺提示词的段，其他段不动',
                onClick: () => {
                  const rest = Math.max(0, (item.segments?.length ?? 0) - repairIds.length)
                  if (window.confirm && !window.confirm(`只补切 ${repairIds.length} 段缺提示词的画面，其他 ${rest} 段不动。继续？`)) return
                  onAction('shots/plan', { id: item.id, only: repairIds, force: true }, null)
                },
              }, `补切缺提示词 ${repairIds.length} 段`)
              : null,
            styleKeys.length ? h('span', { className: 'sd-hint' }, '补缺图只画没出过的；全部重出才会覆盖已有画面') : null)),

        item.segments.map(seg => h(SegmentCard, {
          key: seg.id, item, seg, mode: 'image', disabled: busy, onAction, onReload,
          onZoom: shot => setViewed({
            src: mediaUrl(item.id, shot?.imagePath || seg.imagePath, shot?.imageAt || seg.imageAt),
            caption: `第 ${seg.idx + 1} 段${shot ? ` · 第 ${shot.idx + 1} 句` : ''}`,
            meta: shot?.text || (seg.audioSecs ? formatSecs(seg.audioSecs) : '未配音'),
          }),
        })),

        viewed ? h(ImageViewer, { ...viewed, onClose: () => setViewed(null) }) : null)
    }

    // ------------------------------------------------------------------ ⑤ 成片

    // 封面默认底图：有定稿用定稿；没定稿的只有抽出过候选图才能当底图；
    // 都没有才退到第一张分镜图。不能默认指向「没定稿也没候选」的条目——它不在选项里，host 也会回 400。
    function pickCoverRef(item, explicit) {
      if (explicit) return explicit
      const usable = (item.anchors ?? []).filter(a => a.approved || a.candidates?.length)
      const approved = usable.find(a => a.approved)
      if (approved) return `anchor:${approved.id}`
      const seg = (item.segments ?? []).find(row => row.imagePath)
      if (seg) return `segment:${seg.id}`
      return usable.length ? `anchor:${usable[0].id}` : ''
    }

    function RenderPage({ item, data, busy, onAction, onReload, onSettings }) {
      // 进入成片页时刷新 BGM 列表：用户可能刚往 assets/bgm 里放了文件
      useEffect(() => { onReload?.() }, [onReload])
      const [coverRefValue, setCoverRef] = useState(null)
      const [coverTitle, setCoverTitle] = useState(item.title ?? '')
      const [makingCover, setMakingCover] = useState(false)
      const [coverError, setCoverError] = useState(null)
      const [settingsError, setSettingsError] = useState(null)
      // 有定稿用定稿，没定稿的只有抽出过候选图才能当底图；再退而用第一张分镜图。
      // 没图也没候选的条目不能进默认值：它不在下面的选项里，host 也会以「没有可用的底图」回 400
      const usableAnchors = obj => (obj.anchors ?? []).filter(a => a.approved || a.candidates?.length)
      const coverRef = obj => pickCoverRef(obj, coverRefValue)
      const settings = { ...data.settings, ...(item.settings ?? {}) }
      const [dir, setDir] = useState('')
      const [exporting, setExporting] = useState(false)
      const [result, setResult] = useState(null)

      const missingAudio = item.counts.segments - item.counts.voiced
      const missingImage = Math.max(0, (item.counts.imageTotal ?? item.counts.segments) - (item.counts.imageDone ?? item.counts.imaged))
      // 音由这一步自己补，只有图必须先在分镜图页出好
      const ready = item.counts.segments > 0 && missingImage === 0
      const needDub = missingAudio > 0

      const patch = async next => {
        setSettingsError(null)
        try {
          await post('item-settings', { id: item.id, settings: next })
          await onReload()
        } catch (err) {
          setSettingsError('保存设置失败：' + err.message)
        }
      }

      // 一键出片：切镜 → 配音 → 出图 → 合成，按顺序跑；页面关掉会停在当前这一步，
      // 再点一次会从没做完的那一步接着走（每一步都是幂等的：已完成的会跳过）。
      const [pipeline, setPipeline] = useState({ running: false, done: false, step: '', message: '', error: '' })
      const pipelineRef = useRef(false)

      const waitTask = async (id, kind, label) => {
        const deadline = Date.now() + 90 * 60 * 1000
        let last = ''
        while (Date.now() < deadline) {
          const state = await api('state')
          const current = (state.items ?? []).find(row => row.id === id)
          const task = current?.task
          if (task && task.kind === kind && !task.running) {
            if (task.error) throw new Error(task.error)
            return current
          }
          const message = task?.message || ''
          if (message && message !== last) {
            last = message
            setPipeline(prev => ({ ...prev, step: label, message }))
          }
          await new Promise(resolve => setTimeout(resolve, 4000))
        }
        throw new Error(`${label}等待超时（90 分钟）`)
      }

      const runPipeline = async () => {
        if (pipelineRef.current) return
        pipelineRef.current = true
        setPipeline({ running: true, done: false, step: '准备', message: '', error: '' })
        try {
          let state = await api('state')
          let current = (state.items ?? []).find(row => row.id === item.id)
          const shotMode = current.settings?.shotMode ?? 'segment'
          if (shotMode === 'sentence' && !current.counts.shots) {
            setPipeline(prev => ({ ...prev, step: '切镜' }))
            await post('shots/plan', { id: item.id })
            current = await waitTask(item.id, 'shots-plan', '切镜')
          }
          if (current.counts.voiced < current.counts.segments) {
            setPipeline(prev => ({ ...prev, step: '配音' }))
            await post('tts', { id: item.id })
            current = await waitTask(item.id, 'tts', '配音')
          }
          if (current.counts.imageDone < current.counts.imageTotal) {
            setPipeline(prev => ({ ...prev, step: '出图' }))
            await post('image', { id: item.id })
            current = await waitTask(item.id, 'image', '出图')
          }
          setPipeline(prev => ({ ...prev, step: '合成' }))
          await post('finish', { id: item.id })
          await waitTask(item.id, 'finish', '合成')
          setPipeline({ running: false, done: true, step: '完成', message: '视频好了', error: '' })
          await onReload()
        } catch (err) {
          setPipeline(prev => ({ ...prev, running: false, error: err.message }))
        } finally {
          pipelineRef.current = false
        }
      }

      const doExport = async () => {
        setExporting(true)
        setResult(null)
        try {
          const response = await post('export', { id: item.id, dir })
          setResult(response)
        } catch (err) {
          setResult({ error: err.message })
        } finally {
          setExporting(false)
        }
      }

      return h(React.Fragment, null,
        h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '一键出片'),
          h('div', { className: 'sd-hint' },
            '切镜 → 配音 → 出图 → 合成，一条链跑完；已完成的步骤会跳过。中途出错会停在那一步，改完再点会接着跑。'),
          pipeline.error
            ? h('div', { className: 'sd-hint', style: { marginTop: 6, color: 'var(--dsw-alias-state-error-primary)' } }, '停在「' + pipeline.step + '」：' + pipeline.error)
            : null,
          pipeline.running && pipeline.message
            ? h('div', { className: 'sd-hint', style: { marginTop: 6 } }, `正在${pipeline.step} · ${pipeline.message}`)
            : null,
          h('div', { className: 'sd-row', style: { marginTop: 10, gap: 8 } },
            h('button', {
              className: 'sd-btn', type: 'button', 'data-kind': 'primary',
              disabled: busy || pipeline.running || Boolean(item.task?.running) || !item.counts.segments,
              onClick: runPipeline,
            }, pipeline.running ? `正在${pipeline.step}…` : pipeline.done ? '重新出片' : '一键出片'),
            pipeline.done
              ? h('span', { className: 'sd-hint', style: { flex: 1, color: 'var(--dsw-alias-state-success-primary)' } }, '上一条链已跑完')
              : h('span', { className: 'sd-hint', style: { flex: 1 } }, '从当前进度接着跑，不会重做已完成的部分'))),
        h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '特效'),
          settingsError ? h('div', { className: 'sd-hint', style: { marginTop: 4, color: 'var(--dsw-alias-state-error-primary)' } }, settingsError) : null,
          h('div', { className: 'sd-row', style: { gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' } },
            h('div', { className: 'sd-field', style: { flex: 1, minWidth: 150 } },
              h('label', null, '运镜'),
              h('select', {
                className: 'sd-select', value: settings.motion || 'auto',
                onChange: event => patch({ motion: event.target.value }),
              },
                h('option', { value: 'auto' }, '自动轮换（推荐）'),
                h('option', { value: 'zoom-in' }, '缓慢推近'),
                h('option', { value: 'zoom-out' }, '缓慢拉远'),
                h('option', { value: 'pan-left' }, '横移·左'),
                h('option', { value: 'pan-right' }, '横移·右'),
                h('option', { value: 'tilt-up' }, '上摇'),
                h('option', { value: 'tilt-down' }, '下摇'),
                h('option', { value: 'none' }, '固定不动'))),
            h('div', { className: 'sd-field', style: { flex: 1, minWidth: 150 } },
              h('label', null, '最长单镜'),
              h('select', {
                className: 'sd-select', value: String(settings.shotMaxSeconds ?? 0),
                onChange: event => patch({ shotMaxSeconds: Number(event.target.value) }),
              },
                h('option', { value: '0' }, '跟随句子（不拆）'),
                h('option', { value: '6' }, '最长 6 秒'),
                h('option', { value: '4.5' }, '快剪 · 4.5 秒（推荐）'),
                h('option', { value: '3' }, '快剪 · 3 秒'))),
            h('div', { className: 'sd-field', style: { flex: 1, minWidth: 150 } },
              h('label', null, '调色'),
              h('select', {
                className: 'sd-select', value: settings.grade || 'none',
                onChange: event => patch({ grade: event.target.value }),
              },
                h('option', { value: 'none' }, '原色'),
                h('option', { value: 'warm' }, '暖调'),
                h('option', { value: 'cool' }, '冷调'),
                h('option', { value: 'film' }, '胶片（带暗角）'))),
            h('div', { className: 'sd-field', style: { flex: 1, minWidth: 150 } },
              h('label', null, '转场'),
              h('select', {
                className: 'sd-select', value: settings.transition || 'none',
                onChange: event => patch({ transition: event.target.value }),
              },
                h('option', { value: 'none' }, '硬切（秒级）'),
                h('option', { value: 'fade' }, '淡入淡出（要重编码全片）'),
                h('option', { value: 'fadeblack' }, '经过黑场（要重编码全片）'),
                h('option', { value: 'dissolve' }, '溶解（要重编码全片）'),
                h('option', { value: 'wipeleft' }, '向左擦除（要重编码全片）'),
                h('option', { value: 'circleopen' }, '圆形展开（要重编码全片）'))),
            h('div', { className: 'sd-field', style: { flex: 1, minWidth: 150 } },
              h('label', null, '同时渲染'),
              h('select', {
                className: 'sd-select',
                value: String(settings.renderWorkers ?? 0),
                onChange: event => patch({ renderWorkers: Number(event.target.value) }),
              },
                h('option', { value: '0' }, `自动 · ${data.autoWorkers ?? 2} 个镜头`),
                ...workerOptions(data).map(n => h('option', { key: n, value: String(n) }, `${n} 个镜头`)))),
            h('div', { className: 'sd-field', style: { flex: 1, minWidth: 150 } },
              h('label', null, '片头'),
              h('select', {
                className: 'sd-select', value: settings.intro || 'none',
                onChange: event => patch({ intro: event.target.value }),
              },
                h('option', { value: 'none' }, '不加'),
                h('option', { value: 'title' }, '标题卡（HyperFrames 渲染）')))),

          h('div', { className: 'sd-row', style: { gap: 12, flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 10 } },
            h('div', { className: 'sd-field', style: { flex: 2, minWidth: 220 } },
              h('label', null, '背景音乐'),
              h('select', {
                className: 'sd-select', value: settings.bgm || '',
                onChange: event => patch({ bgm: event.target.value }),
              },
                h('option', { value: '' }, '不加背景音乐'),
                settings.bgm && !(data.bgmFiles ?? []).some(row => row.name === settings.bgm)
                  ? h('option', { value: settings.bgm }, `${settings.bgm}（文件不存在）`)
                  : null,
                ...(data.bgmFiles ?? []).map(row => h('option', { key: row.name, value: row.name }, row.name)))),
            h('button', {
              className: 'sd-btn', 'data-kind': 'ghost', type: 'button', style: { marginBottom: 2 },
              onClick: () => onReload?.(),
            }, '刷新列表'),
            h('div', { className: 'sd-field', style: { flex: 1, minWidth: 120 } },
              h('label', null, 'BGM 音量'),
              h('select', {
                className: 'sd-select', value: String(settings.bgmVolume ?? 0.18),
                onChange: event => patch({ bgmVolume: Number(event.target.value) }),
              },
                [0.1, 0.18, 0.25, 0.35].map(v => h('option', { key: v, value: String(v) }, `${Math.round(v * 100)}%`)))),
            h('label', { className: 'sd-hint', style: { display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer', paddingBottom: 6 } },
              h('input', {
                type: 'checkbox', checked: settings.bgmDuck !== false,
                onChange: event => patch({ bgmDuck: event.target.checked }),
              }),
              '旁白一响自动压低音乐'),
            settings.bgm && (data.bgmFiles ?? []).some(row => row.name === settings.bgm)
              ? h('button', {
                className: 'sd-btn', 'data-kind': 'ghost', type: 'button', style: { marginBottom: 2 },
                onClick: () => {
                  if (typeof Audio !== 'function') return
                  const played = new Audio(bgmUrl(settings.bgm)).play()
                  if (played?.catch) played.catch(() => {})
                },
              }, '试听')
              : null),
          h('div', { className: 'sd-hint', style: { marginTop: 6 } },
            `BGM 从 ${data.bgmDir || 'assets/bgm'} 读取（mp3 / m4a / wav / ogg / flac）。长解说和横屏建议加一条；混音在字幕压制之后，响度归一在混音之后。`),

          h('div', { className: 'sd-row', style: { gap: 18, flexWrap: 'wrap', marginTop: 10 } },
            h('label', { className: 'sd-hint', style: { display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' } },
              h('input', { type: 'checkbox', checked: Boolean(settings.burnSubtitles), onChange: event => patch({ burnSubtitles: event.target.checked }) }),
              '字幕压进画面'),
            h('label', { className: 'sd-hint', style: { display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' } },
              h('input', { type: 'checkbox', checked: settings.endCard !== false, onChange: event => patch({ endCard: event.target.checked }) }),
              '片尾订阅卡'),
            h('label', { className: 'sd-hint', style: { display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' } },
              h('input', {
                type: 'checkbox',
                checked: settings.normalizeAudio !== false,
                onChange: event => patch({ normalizeAudio: event.target.checked }),
              }),
              '响度归一到 -14 LUFS')),
          h('div', { className: 'sd-hint', style: { marginTop: 6 } },
            `${settings.intro === 'title' ? '片头用 HyperFrames 渲染，首次约 25 秒；' : ''}${settings.transition && settings.transition !== 'none' ? '转场需要逐段重编码（有硬件编码时很快）。' : ''}`.trim() || '特效在合成时生效，改完重新合成即可。'),
          settings.transition && settings.transition !== 'none'
            ? h('div', {
              className: 'sd-hint',
              style: { marginTop: 6, color: 'var(--dsw-alias-state-warn-primary, #b7791f)' },
            },
              `转场要把整片重编码一遍，${item.segments.length} 段、约 ${formatSecs(item.segments.reduce((a, s2) => a + (Number(s2.audioSecs) || 0), 0))} 的片子，`
              + `拼接大概要 ${Math.max(1, Math.round(item.segments.reduce((a, s2) => a + (Number(s2.audioSecs) || 0), 0) / 60))} 分钟；`
              + '换成「硬切」是几秒。')
            : null,
          h('div', { className: 'sd-hint', style: { marginTop: 4, opacity: .8 } },
            `该怎么理解这个数：它指的是「同时渲染几个镜头」，不是用几个核。每个镜头的滤镜大约吃掉 2–4 个逻辑核，这台机器 ${data.cpuCores ?? '?'} 核，自动档给 ${data.autoWorkers ?? 2} 个镜头一起跑；同时跑着别的活（本地模型、生图）就往下调。`,
            data.maxWorkers && data.maxWorkers < 100
              ? ` 当前是硬件编码，最多只能同时开 ${data.maxWorkers} 路（显卡的并发会话限制），填更大的值会自动收回到 ${data.maxWorkers}。`
              : ''),
          h('div', { className: 'sd-hint', style: { marginTop: 4, opacity: .8 } },
            '渲染引擎：',
            data.encoder?.hardware
              ? h('span', { style: { color: 'var(--dsw-alias-state-success-primary)' } }, `${data.encoder.label} · 硬件加速`)
              : `${data.encoder?.label ?? 'CPU'} · 未检测到可用的硬件编码器`),
          !ready
            ? h('div', { className: 'sd-hint', style: { marginTop: 8, color: 'var(--dsw-alias-state-warn-primary)' } },
              missingImage > 0 ? `还有 ${missingImage} 张没出图，先去「分镜图」。` : '')
            : h('div', { className: 'sd-hint', style: { marginTop: 8 } },
              needDub
                ? `还有 ${missingAudio} 段没配音，点下面的按钮会先用「${settings.voice}」补齐再合成。`
                : '音画都齐了，直接合成。'),
          h('div', { className: 'sd-row', style: { marginTop: 12, gap: 8 } },
            h('button', {
              className: 'sd-btn', 'data-kind': ready ? 'primary' : undefined, type: 'button',
              disabled: busy || !ready || Boolean(item.task?.running),
              onClick: () => onAction('finish', { id: item.id }, null),
            }, item.task?.running && item.task.kind === 'finish'
              ? `${item.task.done}/${item.task.total}`
              : needDub ? `配音并合成（${missingAudio} 段）` : item.render ? '重新合成' : '合成成片'))),

        h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '封面'),
          h('div', { className: 'sd-row', style: { gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' } },
            h('div', { className: 'sd-field', style: { flex: 2, minWidth: 200 } },
              h('label', null, '底图'),
              h('select', {
                className: 'sd-select',
                value: coverRef(item),
                onChange: event => setCoverRef(event.target.value),
              },
                h('option', { value: '' }, usableAnchors(item).length ? '用定稿参考图' : item.segments.some(seg => seg.imagePath) ? '用第一张分镜图' : '还没有可用底图'),
                usableAnchors(item).map(a =>
                  h('option', { key: a.id, value: `anchor:${a.id}` }, `参考图 · ${a.name}`)),
                item.segments.filter(seg => seg.imagePath).map(seg =>
                  h('option', { key: seg.id, value: `segment:${seg.id}` }, `分镜图 · 第 ${seg.idx + 1} 段`)))),
            h('div', { className: 'sd-field', style: { flex: 3, minWidth: 220 } },
              h('label', null, '标题文字'),
              h('input', {
                className: 'sd-input', value: coverTitle, maxLength: 40,
                placeholder: item.title || '封面标题',
                onChange: event => setCoverTitle(event.target.value),
              })),
            h('button', {
              className: 'sd-btn', 'data-kind': item.cover ? undefined : 'primary', type: 'button',
              disabled: busy || makingCover || !(item.segments.some(seg => seg.imagePath) || usableAnchors(item).length),
              onClick: async () => {
                setMakingCover(true)
                try {
                  await post('cover', { id: item.id, ref: coverRef(item), title: coverTitle.trim() || item.title })
                  await onReload()
                } catch (err) {
                  setCoverError(err.message)
                } finally {
                  setMakingCover(false)
                }
              },
            }, makingCover ? '生成中…' : item.cover ? '重新生成封面' : '生成封面')),
          coverError ? h('div', { className: 'sd-hint', style: { marginTop: 6, color: 'var(--dsw-alias-state-error-primary)' } }, coverError) : null,
          item.cover
            ? h('div', { className: 'sd-row', style: { gap: 14, marginTop: 12, alignItems: 'flex-start' } },
              h('img', {
                className: 'sd-cover-preview',
                src: mediaUrl(item.id, item.cover.path, item.cover.at ? Date.parse(item.cover.at) : undefined),
                alt: '封面预览',
              }),
              h('div', { style: { flex: 1, minWidth: 0 } },
                h('div', { className: 'sd-hint' }, `标题：${item.cover.title}`),
                h('div', { className: 'sd-hint', style: { marginTop: 4 } },
                  `${item.cover.width}×${item.cover.height} · ${item.cover.width > item.cover.height ? '横版' : '竖版'}`),
                h('div', { className: 'sd-row', style: { gap: 8, marginTop: 10 } },
                  h('a', {
                    className: 'sd-btn', 'data-kind': 'ghost',
                    href: mediaUrl(item.id, item.cover.path), download: `${downloadName(item, ' 封面')}.png`, target: '_blank', rel: 'noreferrer',
                  }, '下载封面')),
                h('label', { className: 'sd-hint', style: { display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer', marginTop: 12 } },
                  h('input', {
                    type: 'checkbox', checked: settings.coverInVideo !== false,
                    onChange: event => patch({ coverInVideo: event.target.checked }),
                  }),
                  '合成时放进视频开头（平台抓第一帧当封面）')))
            : h('div', { className: 'sd-hint', style: { marginTop: 8 } },
              '选一张底图，标题会自动压在画面底部。勾选下面那项就会作为视频第一帧；不勾则只导出独立图片，单独上传给平台。')),

        item.render
          ? h('div', { className: 'sd-render' },
            h('video', { className: 'sd-video', controls: true, preload: 'metadata', src: mediaUrl(item.id, item.render.path, renderStamp(item)) }),
            h('div', { className: 'sd-render-side' },
              h('div', { className: 'sd-kicker' }, '成片'),
              h('div', { className: 'sd-h1', style: { fontSize: 14 } },
                `${formatSecs(item.render.secs)} · ${item.render.subtitles ? '已压字幕' : '字幕在 SRT'}`),
              h('div', { className: 'sd-hint' },
                '原始文件在项目目录 renders/ 下，同目录还有一份 video.srt。'),
              h('div', { className: 'sd-field', style: { marginTop: 6 } },
                h('label', null, '导出到'),
                h('div', { className: 'sd-row', style: { gap: 6 } },
                  h('input', {
                    className: 'sd-input', value: dir, spellCheck: false,
                    placeholder: '留空导出到 ~/Downloads',
                    onChange: event => setDir(event.target.value),
                  }),
                  h('button', { className: 'sd-btn', type: 'button', disabled: exporting, onClick: doExport },
                    exporting ? '导出中…' : '导出'))),
              result
                ? h('div', { className: 'sd-hint', style: { marginTop: 6, color: result.error ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-state-success-primary)', wordBreak: 'break-all' } },
                  result.error ? `导出失败：${result.error}` : `已导出 ${result.video}${result.srt ? ' 与 .srt' : ''}`)
                : null,
              h('div', { className: 'sd-card-foot', style: { marginTop: 6 } },
                h('a', {
                  className: 'sd-btn', 'data-kind': 'ghost',
                  href: mediaUrl(item.id, item.render.path, renderStamp(item)), download: `${downloadName(item)}.mp4`, target: '_blank', rel: 'noreferrer',
                }, '下载成片'),
                item.render.srtPath ? h('a', {
                  className: 'sd-btn', 'data-kind': 'ghost',
                  href: mediaUrl(item.id, item.render.srtPath, renderStamp(item)), download: `${downloadName(item)}.srt`, target: '_blank', rel: 'noreferrer',
                }, '下载 SRT') : null)))
          : h('div', { className: 'sd-empty' }, ready ? '素材齐了，点「合成成片」。' : '音画还不齐，先去③④补上。'))
    }

    // ------------------------------------------------------------------ 发布页

    /** 与 src/publish/rules.js 同一口径；改规则时两边一起改。 */
    function xWeightedLength(value) {
      const text = String(value ?? '')
      // URL 遇到空白与中日韩/全角字符就截断，否则紧跟中文的链接会把后面的字吞进 23 里
      const urlPattern = /https?:\/\/[^\s\u3000-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uA960-\uA97F\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]+/g
      // 中日韩文字与全角标点按 2 计重
      const cjkPattern = /[\u1100-\u11FF\u2E80-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uA960-\uA97F\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/
      const weight = chunk => {
        let sum = 0
        for (const ch of String(chunk)) {
          sum += ch.codePointAt(0) > 0xffff ? 2 : cjkPattern.test(ch) ? 2 : 1
        }
        return sum
      }
      let total = 0
      let last = 0
      for (const match of text.matchAll(urlPattern)) {
        // 链接尾部紧贴的 ASCII 标点不属于 URL：URL 仍按 23 计，标点留给普通字符计权
        const url = match[0].replace(/[.,;:!?'")\]]+$/, '')
        total += weight(text.slice(last, match.index)) + 23
        last = match.index + url.length
      }
      return total + weight(text.slice(last))
    }

    function formatFileSize(bytes) {
      const size = Number(bytes) || 0
      if (size < 1024) return size + ' B'
      if (size < 1024 * 1024) return (size / 1024).toFixed(1) + ' KB'
      if (size < 1024 * 1024 * 1024) return (size / 1024 / 1024).toFixed(1) + ' MB'
      return (size / 1024 / 1024 / 1024).toFixed(2) + ' GB'
    }

    function composeVariantText(platformId, variant, extra = {}) {
      if (platformId === 'youtube') {
        const body = String(variant?.description ?? '').trim()
        const chapters = extra.chapters ?? []
        const chapterText = chapters.length
          ? chapters.map(row => `${formatTimestamp(row.start)} ${row.title}`).join('\n')
          : ''
        const disclosure = variant?.alteredContent
          ? (extra.language === 'en'
            ? 'This video was made with AI-generated visuals and narration.'
            : '本视频的画面与旁白由 AI 生成。')
          : ''
        return [
          body,
          chapterText ? (extra.language === 'en' ? 'Chapters' : '章节目录') + '\n' + chapterText : '',
          disclosure,
        ].filter(Boolean).join('\n\n')
      }
      if (platformId === 'bilibili') {
        const parts = []
        const title = String(variant?.title ?? '').trim()
        const description = String(variant?.description ?? '').trim()
        const tags = (Array.isArray(variant?.tags) ? variant.tags : []).map(tag => '#' + String(tag).trim())
        if (title) parts.push(title)
        if (description) parts.push(description)
        if (tags.length) parts.push(tags.join(' '))
        return parts.join('\n\n')
      }
      if (platformId === 'xiaohongshu') {
        const parts = []
        const title = String(variant?.title ?? '').trim()
        const body = String(variant?.body ?? '').trim()
        const tags = (Array.isArray(variant?.tags) ? variant.tags : []).map(tag => '#' + String(tag).trim())
        if (title) parts.push(title)
        if (body) parts.push(body)
        if (tags.length) parts.push(tags.join(' '))
        return parts.join('\n\n')
      }
      const posts = Array.isArray(variant?.posts) && variant.posts.length
        ? variant.posts.map(post => String(post ?? ''))
        : (String(variant?.text ?? '').trim() ? [String(variant.text)] : [])
      if (posts.length <= 1) return String(posts[0] ?? '').trim()
      return posts.map((post, index) => (index === 0 ? '【主帖】\n' : '【回复 ' + index + '】\n') + String(post ?? '').trim()).join('\n\n')
    }

    async function copyPlainText(text) {
      try {
        await navigator.clipboard.writeText(text)
        return true
      } catch {
        // 局域网 http 不是安全上下文，clipboard 用不了，退回 execCommand
      }
      try {
        const area = document.createElement('textarea')
        area.value = text
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(area)
        return ok
      } catch {
        return false
      }
    }

    /**
     * 发布草稿保存串行器：同一时间只发一个请求。
     * 响应回来前草稿又变了，就继续保存最新快照；旧响应只更新 view，
     * commit 的第二参数为 false，调用方据此保留本地草稿。
     */
    function createSerialSaveRunner({ readSnapshot, send, readRevision, commit, onError, onFinish }) {
      let active = null
      let queued = false
      return function requestSave() {
        queued = true
        if (active) return active
        active = (async () => {
          let latest = null
          try {
            while (queued) {
              queued = false
              const snapshot = readSnapshot()
              latest = await send(snapshot)
              const unchanged = snapshot.revision === readRevision()
              commit(latest, unchanged)
              if (!unchanged) queued = true
            }
            return latest
          } catch (err) {
            onError?.(err)
            return null
          } finally {
            active = null
            onFinish?.()
          }
        })()
        return active
      }
    }

    function PublishPage({ item, data, busy, onAction, onReload, onGoTab }) {
      const [view, setView] = useState(null)
      const [loadError, setLoadError] = useState(null)
      const [drafts, setDrafts] = useState(null)
      const [tagInput, setTagInput] = useState('')
      const [coverTitle, setCoverTitle] = useState('')
      const [note, setNote] = useState(null)
      const [saving, setSaving] = useState(false)
      const [makingCover, setMakingCover] = useState(false)
      const [clipBusy, setClipBusy] = useState(false)
      const [clipStart, setClipStart] = useState(0)
      const [cardsBusy, setCardsBusy] = useState(false)
      const [exporting, setExporting] = useState(false)
      const [dir, setDir] = useState('')
      const [exportResult, setExportResult] = useState(null)
      const [copyNote, setCopyNote] = useState('')
      const [pickedPlatform, setPickedPlatform] = useState('')
      const [ytCoverTitle, setYtCoverTitle] = useState('')
      const [ytCoverSubline, setYtCoverSubline] = useState('')
      const [ytCoverBadge, setYtCoverBadge] = useState('')
      const [ytCoverStyle, setYtCoverStyle] = useState('right')
      const [ytCoverAiPrompt, setYtCoverAiPrompt] = useState('')
      const [makingCoverAi, setMakingCoverAi] = useState(false)
      const [biliCoverTitle, setBiliCoverTitle] = useState('')
      const [biliCoverSubline, setBiliCoverSubline] = useState('')
      const [biliCoverBadge, setBiliCoverBadge] = useState('')
      const [biliCoverStyle, setBiliCoverStyle] = useState('right')
      const [makingVertical, setMakingVertical] = useState(false)
      const [feedbackOpen, setFeedbackOpen] = useState(false)
      const [feedbackText, setFeedbackText] = useState('')
      const [feedbackScopes, setFeedbackScopes] = useState([])
      const [revisionBusy, setRevisionBusy] = useState(false)
      const [revisionPending, setRevisionPending] = useState(false)
      const [coverTab, setCoverTab] = useState('text')
      const [coverBusy, setCoverBusy] = useState(false)
      const [coverChoice, setCoverChoice] = useState(0)
      const [historyOpen, setHistoryOpen] = useState(false)
      // 发布页两个视图：文案（编辑 + 预览 + 检查）和台账（记录 + 导出历史）
      const [pane, setPane] = useState('copy')
      // 台账里的链接是本地输入值，点保存才写回；不让刷新把正在编辑的内容冲掉
      const [links, setLinks] = useState({})
      const [linkBusy, setLinkBusy] = useState('')
      // 用户正在输入但还没保存的平台：refresh 不能把输入框冲掉
      const linksTouchedRef = useRef(new Set())
      const [proposalHidden, setProposalHidden] = useState(false)
      // 用户点过「稍后处理」的提案 id：同一份提案别再被每次保存/轮询重新弹出来
      const dismissedIdRef = useRef('')
      const coverTouchedRef = useRef(false)
      const ytCoverTouchedRef = useRef(false)
      const biliCoverTouchedRef = useRef(false)
      const saveTimerRef = useRef(null)
      const dirtyRef = useRef(false)
      const draftsRef = useRef(null)
      const localRevisionRef = useRef(0)
      const savingRef = useRef(false)
      const saveRunnerRef = useRef(null)
      const saveRef = useRef(null)
      const saveItemIdRef = useRef(item.id)
      saveItemIdRef.current = item.id
      // 这批草稿属于哪个项目：卸载兜底保存只能写回它，不能写进切换后的项目
      const draftsOwnerRef = useRef(item.id)
      const prevVariantsRef = useRef(null)
      const generatingRef = useRef(false)
      // 平台页签跟着项目体裁走：短视频是小红书/X，长解说只有 YouTube
      const activePlatform = pickedPlatform || (view?.platforms?.[0]?.id ?? '')
      const task = item.task
      const generating = Boolean(task?.running && task.kind === 'publish-copy')
      const revising = Boolean(task?.running && task.kind === 'publish-revise')
      generatingRef.current = generating
      const taskRunning = Boolean(task?.running)
      // 生成/修订期间输入会被服务端结果覆盖，先锁住，完成后再让用户确认改
      const inputsLocked = generating || revising || taskRunning

      const refresh = useCallback(async () => {
        try {
          const body = await post('publish/read', { id: item.id })
          // 服务端没给快照时先停下：继续读 cover.xxx 只会抛一个看不懂的 TypeError
          const nextView = body?.publish
          if (!nextView) throw new Error('服务端没有返回发布数据')
          setView(nextView)
          // 台账链接以服务端记录为准初始化；正在编辑、还没保存的平台保留本地输入
          const nextLinks = {}
          for (const row of nextView.records ?? []) nextLinks[row.platform] = String(row.url ?? '')
          setLinks(prev => {
            const merged = { ...nextLinks }
            for (const platformId of linksTouchedRef.current) {
              if (Object.prototype.hasOwnProperty.call(prev, platformId)) merged[platformId] = prev[platformId]
            }
            return merged
          })
          if (!coverTouchedRef.current) {
            setCoverTitle(nextView.cover?.title || nextView.variants?.xiaohongshu?.title || item.title || '')
          }
          if (!ytCoverTouchedRef.current) {
            setYtCoverTitle(nextView.coverYoutube?.headline || nextView.coverYoutube?.title || '')
            setYtCoverSubline(nextView.coverYoutube?.subline || '')
            setYtCoverBadge(nextView.coverYoutube?.badge || '')
            setYtCoverStyle(nextView.coverYoutube?.style || 'right')
          }
          if (!biliCoverTouchedRef.current) {
            setBiliCoverTitle(nextView.coverBilibili?.headline || nextView.coverBilibili?.title || '')
            setBiliCoverSubline(nextView.coverBilibili?.subline || '')
            setBiliCoverBadge(nextView.coverBilibili?.badge || '')
            setBiliCoverStyle(nextView.coverBilibili?.style || 'right')
          }
          setLoadError(null)
        } catch (err) {
          setLoadError(err.message)
        }
      }, [item.id, item.title])

      useEffect(() => { refresh() }, [refresh, item.render?.at])

      // 换项目/换体裁后，旧平台页签可能不在新列表里
      useEffect(() => {
        if (view && pickedPlatform && !(view.platforms ?? []).some(row => row.id === pickedPlatform)) {
          setPickedPlatform('')
        }
      }, [view, pickedPlatform])

      // 已有切片时把起点同步到下拉，重新切不会默默从 0 开始
      useEffect(() => {
        if (view?.clip) setClipStart(Number(view.clip.start) || 0)
      }, [view?.clip?.path])

      // 文案生成 / 封面生成这类任务跑完，刷新一次发布数据
      const wasRunning = useRef(false)
      useEffect(() => {
        const running = Boolean(item.task?.running)
        const had = wasRunning.current
        wasRunning.current = running
        if (!running) setRevisionPending(false)
        if (had && !running) refresh()
      }, [item.task?.running, item.task?.finishedAt, refresh])

      // 只合并服务端真正变了的平台；单平台生成完成时，另一平台没保存的草稿要留着
      const variantsKey = view ? JSON.stringify(view.variants ?? {}) : ''
      useEffect(() => {
        if (!view) return
        const next = view.variants ?? {}
        const prev = prevVariantsRef.current
        prevVariantsRef.current = JSON.parse(JSON.stringify(next))
        const current = draftsRef.current
        if (!current || draftsOwnerRef.current !== item.id) {
          // 还没草稿（或换了项目）：直接以这个项目的服务端数据为准，并记下草稿归属
          draftsOwnerRef.current = item.id
          const initial = JSON.parse(JSON.stringify(next))
          draftsRef.current = initial
          setDrafts(initial)
          return
        }
        const merged = JSON.parse(JSON.stringify(current))
        const keptLabels = []
        for (const platformId of Object.keys(next)) {
          const nextKey = JSON.stringify(next[platformId] ?? {})
          const localKey = JSON.stringify(current[platformId] ?? {})
          if (localKey === nextKey) continue // 本地和服务端一致，不用动
          const changed = !prev || JSON.stringify(prev[platformId] ?? {}) !== nextKey
          if (!changed) continue // 服务端没变，本地草稿保留
          if (prev && JSON.stringify(prev[platformId] ?? {}) !== localKey) {
            // 服务端这个平台变了、本地也还有未保存修改：保留本地并提示，不能一覆盖了之
            const label = (view.platforms ?? []).find(row => row.id === platformId)?.label ?? platformId
            keptLabels.push(label)
            continue
          }
          merged[platformId] = JSON.parse(JSON.stringify(next[platformId]))
        }
        draftsRef.current = merged
        setDrafts(merged)
        if (keptLabels.length) {
          setNote({
            tone: 'warn',
            text: `生成结果已更新；本次保留你对「${keptLabels.join('、')}」的未保存修改，确认后可点「保存」覆盖服务端。`,
          })
        }
      }, [variantsKey])

      const draftsSafe = drafts ?? {}
      const dirty = Boolean(view && drafts && JSON.stringify(drafts) !== JSON.stringify(view.variants ?? {}))
      dirtyRef.current = dirty
      draftsRef.current = drafts
      const targets = view?.targets ?? []
      const platformById = id => (view?.platforms ?? []).find(row => row.id === id) ?? { id, label: id, summary: '', composeUrl: '' }
      const platformLabel = id => platformById(id).label
      const countsOf = platformId => {
        if (platformId === 'youtube') {
          const variant = draftsSafe.youtube ?? {}
          const chapters = view?.youtubeChapters ?? []
          const description = composeVariantText('youtube', variant, { chapters, language: item.language })
          const tags = Array.isArray(variant.tags) ? variant.tags.filter(tag => String(tag).trim()) : []
          return {
            title: [...String(variant.title ?? '')].length,
            description: [...description].length,
            tags: tags.length,
            tagChars: tags.join(',').length,
            chapters: chapters.length,
          }
        }
        if (platformId === 'xiaohongshu') {
          return {
            title: [...String(draftsSafe.xiaohongshu?.title ?? '')].length,
            body: [...String(draftsSafe.xiaohongshu?.body ?? '')].length,
            tags: (Array.isArray(draftsSafe.xiaohongshu?.tags) ? draftsSafe.xiaohongshu.tags : []).length,
            comment: [...String(draftsSafe.xiaohongshu?.comment ?? '')].length,
          }
        }
        if (platformId === 'bilibili') {
          return {
            title: [...String(draftsSafe.bilibili?.title ?? '')].length,
            description: [...String(draftsSafe.bilibili?.description ?? '')].length,
            tags: (Array.isArray(draftsSafe.bilibili?.tags) ? draftsSafe.bilibili.tags : []).length,
          }
        }
        const posts = Array.isArray(draftsSafe.x?.posts) && draftsSafe.x.posts.length
          ? draftsSafe.x.posts.map(post => String(post ?? ''))
          : (String(draftsSafe.x?.text ?? '').trim() ? [String(draftsSafe.x.text)] : [])
        const weights = posts.map(post => xWeightedLength(post))
        return { weighted: weights.length ? Math.max(...weights) : 0, posts: weights, count: posts.length }
      }
      // 字段旁的小计数：超限变红，不用等到卡片头或导出的阻断检查
      const fieldCount = (count, max) => h('span', {
        className: 'sd-pub-fcount', 'data-over': count > max ? '1' : '0',
      }, count + '/' + max)

      const scheduleSave = () => {
        if (inputsLocked) return
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
        // 让检查/页签徽标跟着输入走：停止输入 900ms 后自动存一次，不再等 onBlur
        saveTimerRef.current = setTimeout(() => {
          saveTimerRef.current = null
          if (dirtyRef.current && !generatingRef.current) save()
        }, 900)
      }

      const patchDraft = (platformId, patch) => {
        const next = JSON.parse(JSON.stringify(draftsRef.current ?? {}))
        next[platformId] = { ...(next[platformId] ?? {}), ...patch }
        draftsRef.current = next
        // 保存响应靠这个版本号判断是否还能安全回写草稿。
        localRevisionRef.current += 1
        dirtyRef.current = true
        setDrafts(next)
        scheduleSave()
      }

      // 服务端已经采用/回滚了提案：本地草稿与「上一次服务端值」都对齐到新版本。
      // 不这样做的话，合并 effect 会把旧草稿当成「本地未保存修改」保留，
      // 切页时的卸载兜底保存又会把旧草稿写回服务端，覆盖刚采用的修订。
      const syncDraftsFromServer = publish => {
        const synced = JSON.parse(JSON.stringify(publish?.variants ?? {}))
        prevVariantsRef.current = synced
        draftsRef.current = synced
        // 修订采用/回滚也改变了本地基线；正在飞的旧保存响应不能把它当“未变化”回写。
        localRevisionRef.current += 1
        dirtyRef.current = false
        setDrafts(synced)
      }

      const save = async () => {
        if (saveTimerRef.current) {
          clearTimeout(saveTimerRef.current)
          saveTimerRef.current = null
        }
        if (!savingRef.current && taskRunning) return null
        if (!saveRunnerRef.current) {
          saveRunnerRef.current = createSerialSaveRunner({
            // 每次请求都从 ref 取最新草稿；不能依赖本次 render 的闭包快照。
            readSnapshot: () => ({
              payload: JSON.parse(JSON.stringify(draftsRef.current ?? {})),
              revision: localRevisionRef.current,
            }),
            send: async snapshot => {
              const body = await post('publish/save', {
                id: saveItemIdRef.current,
                targets,
                variants: snapshot.payload,
              })
              return body.publish
            },
            readRevision: () => localRevisionRef.current,
            commit: (publish, unchanged) => {
              if (!unchanged) return
              setView(publish)
              const next = JSON.parse(JSON.stringify(publish?.variants ?? {}))
              draftsRef.current = next
              prevVariantsRef.current = next
              dirtyRef.current = false
              setDrafts(next)
              setNote({ tone: 'ok', text: '已保存' })
            },
            onError: err => setNote({ tone: 'error', text: err.message }),
            onFinish: () => {
              savingRef.current = false
              setSaving(false)
            },
          })
        }
        if (!savingRef.current) {
          savingRef.current = true
          setSaving(true)
          setNote(null)
        }
        return saveRunnerRef.current()
      }

      const autoSave = () => {
        if (dirty && !savingRef.current && !generating && !taskRunning) save()
      }
      saveRef.current = save

      // 切走页签/切项目时兜底保存，兜住「打了字直接切页」的常见路径。
      // 草稿只写回它所属的项目：切项目时项目树整棵重挂，A 的草稿绝不能写进 B 的 publish.json
      useEffect(() => () => {
        if (draftsOwnerRef.current !== item.id) return
        if (!dirtyRef.current || generatingRef.current) return
        // 走与定时保存相同的串行器：已有请求在飞时让它排队补存最新草稿，
        // 不能另起一个请求与旧响应抢写。
        saveRef.current?.()
      }, [item.id])

      // 服务端出现新提案时重新弹出；用户点「稍后处理」后同一份提案不再自动弹
      useEffect(() => {
        const pendingId = (view?.revisions ?? []).find(row => row.status === 'proposed')?.id ?? ''
        if (pendingId && pendingId !== dismissedIdRef.current) setProposalHidden(false)
      }, [view?.revisions])

      // 换项目后旧的 dirty 标记作废，避免新项目首帧被误判成有未保存改动
      useEffect(() => { dirtyRef.current = false }, [item.id])

      // 卸载时清掉自动保存定时器，避免组件已卸载还发请求
      useEffect(() => () => {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      }, [])

      const addTag = () => {
        const tag = tagInput.trim().replace(/^#+/, '').trim()
        if (!tag) return
        const xhs = draftsSafe.xiaohongshu ?? { tags: [] }
        const tags = Array.isArray(xhs.tags) ? xhs.tags : []
        const max = platformById('xiaohongshu').tags?.max ?? 10
        if (tags.includes(tag)) { setTagInput(''); return }
        if (tags.length >= max) { setNote({ tone: 'error', text: '话题最多 ' + max + ' 个' }); return }
        patchDraft('xiaohongshu', { tags: [...tags, tag] })
        setTagInput('')
      }

      const generate = async () => {
        if (generating || taskRunning) return
        const has = Boolean(composeVariantText(activePlatform, draftsSafe[activePlatform] ?? {}, { chapters: view?.youtubeChapters, language: item.language }))
        if (has && !window.confirm('会覆盖「' + platformLabel(activePlatform) + '」当前文案，继续？')) return
        // 先落盘再生成：否则模型按服务端旧文案写，完成后又会把刚编辑的内容覆盖掉
        const saved = await save()
        if (!saved) return
        onAction('publish/generate', { id: item.id, targets: [activePlatform] }, null)
      }

      const makeCover = async () => {
        if (makingCover || taskRunning) return
        setMakingCover(true)
        setNote(null)
        try {
          const saved = await save({})
          if (!saved) return
          const body = await post('publish/cover', {
            id: item.id,
            title: coverTouchedRef.current ? coverTitle.trim() : '',
            textSource: coverTouchedRef.current ? 'manual' : (view.cover?.textSource || 'auto'),
          })
          coverTouchedRef.current = false
          setView(body.publish)
          setNote({ tone: 'ok', text: '封面已生成' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setMakingCover(false)
        }
      }

      const makeYoutubeCover = async () => {
        if (makingCover || taskRunning) return
        setMakingCover(true)
        setNote(null)
        try {
          const saved = await save({})
          if (!saved) return
          const body = await post('publish/cover', {
            id: item.id,
            platform: 'youtube',
            headline: ytCoverTouchedRef.current ? (ytCoverTitle.trim() || undefined) : undefined,
            subline: ytCoverTouchedRef.current ? (ytCoverSubline.trim() || undefined) : undefined,
            badge: ytCoverTouchedRef.current ? (ytCoverBadge.trim() || undefined) : undefined,
            style: ytCoverStyle,
            textSource: ytCoverTouchedRef.current ? 'manual' : (view.coverYoutube?.textSource || 'auto'),
          })
          ytCoverTouchedRef.current = false
          setView(body.publish)
          setYtCoverTitle(body.publish?.coverYoutube?.headline || body.publish?.coverYoutube?.title || '')
          setYtCoverSubline(body.publish?.coverYoutube?.subline || '')
          setYtCoverBadge(body.publish?.coverYoutube?.badge || '')
          setYtCoverStyle(body.publish?.coverYoutube?.style || 'right')
          setNote({ tone: 'ok', text: 'YouTube 缩略图已生成' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setMakingCover(false)
        }
      }

      const makeBilibiliCover = async () => {
        if (makingCover || taskRunning) return
        setMakingCover(true)
        setNote(null)
        try {
          const saved = await save({})
          if (!saved) return
          const body = await post('publish/cover', {
            id: item.id,
            platform: 'bilibili',
            headline: biliCoverTouchedRef.current ? (biliCoverTitle.trim() || undefined) : undefined,
            subline: biliCoverTouchedRef.current ? (biliCoverSubline.trim() || undefined) : undefined,
            badge: biliCoverTouchedRef.current ? (biliCoverBadge.trim() || undefined) : undefined,
            style: biliCoverStyle,
            textSource: biliCoverTouchedRef.current ? 'manual' : (view.coverBilibili?.textSource || 'auto'),
          })
          biliCoverTouchedRef.current = false
          setView(body.publish)
          setBiliCoverTitle(body.publish?.coverBilibili?.headline || body.publish?.coverBilibili?.title || '')
          setBiliCoverSubline(body.publish?.coverBilibili?.subline || '')
          setBiliCoverBadge(body.publish?.coverBilibili?.badge || '')
          setBiliCoverStyle(body.publish?.coverBilibili?.style || 'right')
          setNote({ tone: 'ok', text: 'B站封面已生成' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setMakingCover(false)
        }
      }

      const makeVertical = async () => {
        if (makingVertical || taskRunning) return
        setMakingVertical(true)
        setNote(null)
        try {
          // 服务端把派生竖版跑成后台任务，和「合成」共用同一把任务锁；
          // 这里只负责点火，进度和结果靠 item.task 轮询刷新。
          await post('publish/vertical', { id: item.id, force: true })
          setNote({ tone: 'ok', text: '小红书竖版已开始生成，完成后会自动刷新' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setMakingVertical(false)
        }
      }

      const makeYoutubeCoverAi = async () => {
        if (makingCoverAi || taskRunning) return
        setMakingCoverAi(true)
        setNote(null)
        try {
          const saved = await save({})
          if (!saved) return
          await post('publish/cover-ai', {
            id: item.id,
            prompt: ytCoverAiPrompt.trim() || undefined,
            headline: ytCoverTouchedRef.current ? (ytCoverTitle.trim() || undefined) : undefined,
            subline: ytCoverTouchedRef.current ? (ytCoverSubline.trim() || undefined) : undefined,
            badge: ytCoverTouchedRef.current ? (ytCoverBadge.trim() || undefined) : undefined,
            style: ytCoverStyle,
          })
          ytCoverTouchedRef.current = false
          setNote({ tone: 'ok', text: 'H3 封面底图已生成，排版完成后自动刷新' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setMakingCoverAi(false)
        }
      }

      const makeYoutubeCoverAsVideo = async () => {
        if (makingCover || taskRunning || !view.coverYoutube?.path) return
        setMakingCover(true)
        setNote(null)
        try {
          const saved = await save({})
          if (!saved) return
          const body = await post('publish/cover-as-video', { id: item.id })
          setView(body.publish)
          await onAction('render', { id: item.id }, 'YouTube 封面已设为视频首帧，正在重新合成…')
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setMakingCover(false)
        }
      }

      const makeCards = async () => {
        if (cardsBusy || taskRunning) return
        setCardsBusy(true)
        setNote(null)
        try {
          const saved = await save()
          if (!saved) return
          const body = await post('publish/cards', { id: item.id, count: 10 })
          setView(body.publish)
          setNote({ tone: 'ok', text: '图文卡片已生成' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setCardsBusy(false)
        }
      }

      const makeClip = async () => {
        if (clipBusy || taskRunning) return
        setClipBusy(true)
        setNote(null)
        try {
          const body = await post('publish/clip', { id: item.id, start: Number(clipStart) || 0 })
          setView(body.publish)
          setNote({ tone: 'ok', text: 'X 主帖切片已生成' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setClipBusy(false)
        }
      }

      const doExport = async () => {
        if (exporting || taskRunning) return
        setExporting(true)
        setNote(null)
        setExportResult(null)
        try {
          const saved = await save({})
          if (!saved) return
          // 导出可能先补竖版再复制几百 MB，默认 60 秒不够。
          const body = await post('publish/export', { id: item.id, dir }, { timeoutMs: 20 * 60_000 })
          setExportResult(body.export)
          setView(body.publish)
          setNote({ tone: 'ok', text: '发布包已生成' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setExporting(false)
        }
      }

      const markPublished = async platformId => {
        const record = (view?.records ?? []).find(row => row.platform === platformId)
        // 链接改在台账里填，这里不再弹 prompt；没填就先标状态，之后补链接
        const url = String(links[platformId] ?? record?.url ?? '').trim()
        setLinkBusy(platformId)
        try {
          const body = await post('publish/record', {
            id: item.id, platform: platformId, status: 'published', url,
          })
          setView(body.publish)
          linksTouchedRef.current.delete(platformId)
          setLinks(prev => ({ ...prev, [platformId]: url }))
          setNote({ tone: 'ok', text: url ? '已标记发布' : '已标记发布；作品链接可以在「发布记录」里补' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setLinkBusy('')
        }
      }

      const unmarkPublished = async platformId => {
        setLinkBusy(platformId)
        try {
          const body = await post('publish/record', { id: item.id, platform: platformId, status: 'pending' })
          setView(body.publish)
          linksTouchedRef.current.delete(platformId)
          // 服务端会保留链接；从最新 records 回填，避免界面和磁盘分叉
          const kept = (body.publish?.records ?? []).find(row => row.platform === platformId)
          setLinks(prev => ({ ...prev, [platformId]: String(kept?.url ?? '') }))
          setNote({ tone: 'ok', text: '已取消标记，作品链接保留' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setLinkBusy('')
        }
      }

      // 只写链接，不传 status：服务端保留该平台现有发布状态，避免标记发布的并发请求被回退
      const saveLink = async platformId => {
        const url = String(links[platformId] ?? '').trim()
        setLinkBusy(platformId)
        try {
          const body = await post('publish/record', { id: item.id, platform: platformId, url })
          setView(body.publish)
          linksTouchedRef.current.delete(platformId)
          setLinks(prev => ({ ...prev, [platformId]: url }))
          setNote({ tone: 'ok', text: url ? '作品链接已保存' : '链接已清空' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setLinkBusy('')
        }
      }

      const doCopy = async platformId => {
        const ok = await copyPlainText(composeVariantText(platformId, draftsSafe[platformId] ?? {}, { chapters: view?.youtubeChapters, language: item.language }))
        setCopyNote(ok ? platformLabel(platformId) + '文案已复制' : '复制失败，请手动选中复制')
        setTimeout(() => setCopyNote(''), 2500)
      }

      const copyComment = async () => {
        const text = String(draftsSafe.xiaohongshu?.comment ?? '').trim()
        if (!text) { setNote({ tone: 'warn', text: '先写置顶评论，发布后再贴' }); return }
        const ok = await copyPlainText(text)
        setCopyNote(ok ? '置顶评论已复制' : '复制失败，请手动选中复制')
        setTimeout(() => setCopyNote(''), 2500)
      }

      const platformNames = (view?.platforms ?? []).map(row => row.label).join(' / ') || '小红书 / X'
      const head = h('div', { className: 'sd-pub-head' },
        h('div', null,
          h('div', { className: 'sd-pub-kicker' }, '发布准备'),
          h('div', { className: 'sd-pub-title' }, platformNames + ' · 生成文案和发布包，自己上传'),
          h('div', { className: 'sd-pub-sub' }, '不登录平台、不代发；文案可改，检查通过后导出。')),
        view && (view.revisions ?? []).length
          ? h('div', { className: 'sd-pub-head-actions' },
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: () => setHistoryOpen(true) }, '修改历史'))
          : null)

      if (!item.render) {
        return h(React.Fragment, null,
          head,
          h('div', { className: 'sd-empty', style: { marginTop: 14 } },
            h('div', null, '还没有成片，先在「⑥ 成片」合成一条，再来做发布包。'),
            h('div', { style: { marginTop: 12 } },
              h('button', { className: 'sd-btn', type: 'button', onClick: () => onGoTab('rendered') }, '去成片页'))))
      }

      if (loadError) {
        return h(React.Fragment, null,
          head,
          h('div', { className: 'sd-empty', style: { marginTop: 14 } },
            h('div', null, '发布数据加载失败：' + loadError),
            h('div', { style: { marginTop: 12 } },
              h('button', { className: 'sd-btn', type: 'button', onClick: refresh }, '重试'))))
      }

      if (!view) {
        return h(React.Fragment, null, head, h('div', { className: 'sd-hint', style: { paddingTop: 24 } }, '正在读取发布数据…'))
      }

      const revisions = view.revisions ?? []
      let proposed = null
      for (let index = revisions.length - 1; index >= 0; index -= 1) {
        if (revisions[index].status === 'proposed') { proposed = revisions[index]; break }
      }
      const scopeLabel = id => ({ title: '标题', body: '正文', coverText: '封面大字' }[id] ?? id)
      // 隐藏当前提案并记住 id：保存/轮询带来的新数组不会再把它弹出来
      const hideProposal = () => {
        dismissedIdRef.current = proposed?.id ?? ''
        setProposalHidden(true)
      }
      const quickChips = {
        title: ['更短', '更有冲突', '别用问句', '更口语', '突出数字'],
        body: ['开头更抓人', '少一点史料', '多讲人物', '结尾加互动', '压缩到 400 字内'],
        coverText: ['字再少一点', '更口语', '换一个角度', '别用问句', '更有画面感'],
      }

      const openFeedback = scope => {
        setFeedbackScopes([scope])
        setFeedbackText('')
        setFeedbackOpen(true)
      }
      const toggleScope = scopeId => {
        setFeedbackScopes(prev => (prev.includes(scopeId)
          ? (prev.length > 1 ? prev.filter(row => row !== scopeId) : prev)
          : [...prev, scopeId]))
      }
      const submitFeedback = async () => {
        if (revisionBusy || taskRunning) return
        const text = feedbackText.trim()
        if (!feedbackScopes.length) { setNote({ tone: 'error', text: '至少选择一个要修改的字段' }); return }
        if (text.length < 2) { setNote({ tone: 'error', text: '修改意见太短，至少写两个字' }); return }
        setRevisionBusy(true)
        setRevisionPending(true)
        setProposalHidden(false)
        setNote(null)
        try {
          const saved = await save()
          if (!saved) { setRevisionPending(false); return }
          await post('publish/revise', { id: item.id, scope: feedbackScopes, feedback: text })
          // 本地先隐藏旧提案，等新任务完成后 refresh 再显示新提案
          setView(prev => (prev ? {
            ...prev,
            revisions: (prev.revisions ?? []).map(row => (row.status === 'proposed' ? { ...row, status: 'rejected' } : row)),
          } : prev))
          await onReload()
          setFeedbackOpen(false)
          setCoverChoice(0)
          setNote({ tone: 'ok', text: '已提交意见，正在生成修改提案…' })
        } catch (err) {
          setRevisionPending(false)
          setNote({ tone: 'error', text: err.message })
        } finally {
          setRevisionBusy(false)
        }
      }

      const applyRevision = async () => {
        if (!proposed || revisionBusy || taskRunning) return
        const localVariant = draftsSafe.xiaohongshu ?? {}
        const serverVariant = view.variants?.xiaohongshu ?? {}
        const dirtyScopes = []
        if (proposed.scope.includes('title') && String(localVariant.title ?? '') !== String(serverVariant.title ?? '')) dirtyScopes.push('标题')
        if (proposed.scope.includes('body') && String(localVariant.body ?? '') !== String(serverVariant.body ?? '')) dirtyScopes.push('正文')
        if (proposed.scope.includes('coverText') && coverTouchedRef.current && coverTitle.trim() !== String(view.cover?.title ?? '')) dirtyScopes.push('封面大字')
        if (dirtyScopes.length && !window.confirm('你在提案生成后又改过' + dirtyScopes.join('、') + '，采用会覆盖这些未保存的修改，继续？')) return
        setRevisionBusy(true)
        setNote(null)
        let coverWarn = null
        try {
          // 修订写回前先让任何在飞的草稿保存完成；否则旧保存请求可能晚到，
          // 在服务端把刚采用的提案又覆盖回旧文案。
          if (dirtyRef.current || savingRef.current) {
            const saved = await save()
            if (!saved) return
          }
          const payload = { id: item.id, revisionId: proposed.id }
          if (proposed.scope.includes('coverText')) payload.coverTextIndex = coverChoice
          let body
          try {
            body = await post('publish/revise/apply', payload)
          } catch (err) {
            if (/已经改过/.test(err.message)) {
              if (!window.confirm(err.message + '，仍要采用吗？')) return
              // 409 后强制重试：成功同样走下面的「对齐草稿」
              body = await post('publish/revise/apply', { ...payload, force: true })
            } else {
              throw err
            }
          }
          let next = body.publish
          const nextTitle = next?.variants?.xiaohongshu?.title
          // 到这一步提案已经写回服务端了。封面同步失败不能把整个「采用」算失败：
          // 否则弹窗还挂着旧提案，再点「采用」只会收到「已经处理过了」（死锁）
          if (proposed.scope.includes('title') && nextTitle && next?.cover?.path && next?.cover?.textSource !== 'manual') {
            if (window.confirm('标题已改，要把封面大字同步成新标题吗？')) {
              try {
                const coverBody = await post('publish/cover', { id: item.id, title: nextTitle, textSource: 'auto' })
                next = coverBody.publish
              } catch (err) {
                coverWarn = '提案已采用，但封面同步失败：' + err.message
              }
            }
          }
          if (proposed.scope.includes('coverText')) {
            coverTouchedRef.current = false
            if (next?.cover?.title) setCoverTitle(next.cover.title)
          } else if (next?.cover?.title && !coverTouchedRef.current) {
            setCoverTitle(next.cover.title)
          }
          setView(next)
          // 本地草稿与合并基线一起对齐到采用后的服务端版本：
          // 否则合并 effect 会把旧草稿当「本地未保存」保留，卸载兜底保存再写回服务端覆盖修订
          syncDraftsFromServer(next)
          setCoverChoice(0)
          setNote(coverWarn ? { tone: 'warn', text: coverWarn } : { tone: 'ok', text: '已采用修改提案' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setRevisionBusy(false)
        }
      }

      const discardRevision = async () => {
        if (!proposed || revisionBusy) return
        setRevisionBusy(true)
        try {
          // 保留原样会用服务端版本整体替换本地草稿：先把没落盘的改动存掉，别无声丢掉
          if (dirtyRef.current || savingRef.current) {
            const saved = await save()
            if (!saved) {
              // save() 在跑任务且没有在飞请求时返回 null
              setNote({
                tone: 'error',
                text: taskRunning ? '正在跑任务，等结束再保留原样' : '保存失败，先处理保存错误再保留原样',
              })
              return
            }
          }
          const body = await post('publish/revise/discard', { id: item.id, revisionId: proposed.id })
          setView(body.publish)
          syncDraftsFromServer(body.publish)
          setNote({ tone: 'ok', text: '已保留原样' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setRevisionBusy(false)
        }
      }

      const reviseAgain = () => {
        if (!proposed) return
        setFeedbackScopes(proposed.scope)
        setFeedbackText(proposed.feedback)
        setCoverChoice(0)
        setFeedbackOpen(true)
      }

      const revertRevision = async revisionId => {
        if (revisionBusy || !window.confirm('回滚到这次修改前的版本？')) return
        setRevisionBusy(true)
        try {
          if (dirtyRef.current || savingRef.current) {
            const saved = await save()
            if (!saved) return
          }
          const body = await post('publish/revise/revert', { id: item.id, revisionId })
          setView(body.publish)
          syncDraftsFromServer(body.publish)
          setHistoryOpen(false)
          setNote({ tone: 'ok', text: '已回滚' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setRevisionBusy(false)
        }
      }

      const applyCover = async patch => {
        if (coverBusy || taskRunning || makingCover) return
        setCoverBusy(true)
        setNote(null)
        try {
          // 换底图/排版时带上正在编辑的封面大字，别用旧的 view.cover.title 把刚改的字顶回去
          const edited = coverTitle.trim()
          const body = await post('publish/cover', {
            id: item.id,
            title: coverTouchedRef.current ? edited : (view.cover?.title || edited),
            textSource: coverTouchedRef.current ? 'manual' : (view.cover?.textSource || 'auto'),
            ...patch,
          })
          setView(body.publish)
          setNote({ tone: 'ok', text: '封面已更新' })
        } catch (err) {
          setNote({ tone: 'error', text: err.message })
        } finally {
          setCoverBusy(false)
        }
      }

      const platformTabs = h('div', { className: 'sd-pub-tabs', role: 'tablist', 'aria-label': '发布平台' },
        (view.platforms ?? []).map(row => row.id).map(platformId => {
          const info = platformById(platformId)
          const active = activePlatform === platformId
          const errors = view.checks.filter(check => check.platform === platformId && check.state === 'error').length
          const warns = view.checks.filter(check => check.platform === platformId && check.state === 'warn').length
          return h('button', {
            key: platformId, type: 'button', className: 'sd-pub-tab',
            role: 'tab', id: 'sd-pub-tab-' + platformId, 'aria-controls': 'sd-pub-panel',
            'aria-selected': active ? 'true' : 'false',
            'data-on': active ? '1' : '0',
            onClick: () => setPickedPlatform(platformId),
          },
            h('span', { className: 'sd-pub-picon', 'data-platform': platformId },
              platformId === 'xiaohongshu' ? '小红书' : platformId === 'x' ? 'X' : platformId === 'bilibili' ? 'B' : 'YT'),
            h('span', { style: { minWidth: 0, textAlign: 'left' } },
              h('span', { className: 'sd-pub-pname' }, info.label),
              h('span', { className: 'sd-pub-pmeta' },
                platformId === 'xiaohongshu' ? '标题 · 正文 · 置顶评论 · 3:4 封面'
                  : platformId === 'x' ? '2–4 条 thread · 每条 ≤280 加权'
                    : platformId === 'bilibili' ? '标题 · 简介 · 标签 · 4:3 封面'
                      : '标题 · 描述 · 章节 · 缩略图')),
            errors ? h('span', { className: 'sd-pub-taberr' }, errors)
              : warns ? h('span', { className: 'sd-pub-tabwarn' }, '!') : null)
        }))

      const xhsInfo = platformById('xiaohongshu')
      const xhs = draftsSafe.xiaohongshu ?? { title: '', body: '', tags: [] }
      const xhsCount = countsOf('xiaohongshu')
      const xhsCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-picon', 'data-platform': 'xiaohongshu', style: { width: 20, height: 20, fontSize: 5.5, borderRadius: 5 } }, '小红书'),
          h('span', { className: 'sd-pub-card-title' }, '小红书文案'),
          dirty ? h('span', { className: 'sd-pub-chip', 'data-tone': 'warn', style: { marginLeft: 'auto' } }, '未保存') : null),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('div', { className: 'sd-pub-labelrow' },
            h('label', null, '标题'),
            fieldCount(xhsCount.title, xhsInfo.title?.max ?? 20),
            h('button', {
              className: 'sd-pub-ask', type: 'button',
              disabled: taskRunning || saving || revising || generating,
              onClick: () => openFeedback('title'),
            }, '提意见')),
          h('input', {
            className: 'sd-input', value: xhs.title ?? '',
            placeholder: '20 字以内，带钩子',
            disabled: inputsLocked,
            style: inputsLocked ? { opacity: .6 } : undefined,
            onChange: event => patchDraft('xiaohongshu', { title: event.target.value }),
            onBlur: autoSave,
          })),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('div', { className: 'sd-pub-labelrow' },
            h('label', null, '正文'),
            fieldCount(xhsCount.body, xhsInfo.body?.max ?? 1000),
            h('button', {
              className: 'sd-pub-ask', type: 'button',
              disabled: taskRunning || saving || revising || generating,
              onClick: () => openFeedback('body'),
            }, '提意见')),
          h('textarea', {
            className: 'sd-text', value: xhs.body ?? '', rows: 6,
            style: { minHeight: 132, ...(inputsLocked ? { opacity: .6 } : null) },
            placeholder: '300–600 字，分段写',
            disabled: inputsLocked,
            onChange: event => patchDraft('xiaohongshu', { body: event.target.value }),
            onBlur: autoSave,
          })),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('div', { className: 'sd-pub-labelrow' },
            h('label', null, '话题'),
            fieldCount(xhsCount.tags, xhsInfo.tags?.max ?? 10)),
          h('div', { className: 'sd-pub-tags' },
            (Array.isArray(xhs.tags) ? xhs.tags : []).map((tag, index) => h('span', {
              key: String(tag) + index, className: 'sd-tag',
              style: { display: 'inline-flex', alignItems: 'center', gap: 3 },
            },
              '#' + tag,
              h('button', {
                type: 'button', className: 'sd-pub-tagx', title: '移除', disabled: inputsLocked,
                onClick: () => patchDraft('xiaohongshu', {
                  tags: (Array.isArray(xhs.tags) ? xhs.tags : []).filter((row, i) => i !== index),
                }),
              }, '×'))),
            h('input', {
              value: tagInput,
              placeholder: '输入话题，回车添加',
              disabled: inputsLocked,
              style: inputsLocked ? { opacity: .6 } : undefined,
              onChange: event => setTagInput(event.target.value),
              onBlur: autoSave,
              onKeyDown: event => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addTag()
                }
              },
            }))),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('div', { className: 'sd-pub-labelrow' },
            h('label', null, '置顶评论'),
            h('span', { className: 'sd-pub-counter' }, xhsCount.comment + '/' + (xhsInfo.comment?.max ?? 1000))),
          h('textarea', {
            className: 'sd-text', value: xhs.comment ?? '', rows: 4,
            style: { minHeight: 92, ...(inputsLocked ? { opacity: .6 } : null) },
            placeholder: '发布后贴到第一条评论并置顶；定时发布时评论入口要等发布后才开',
            disabled: inputsLocked,
            onChange: event => patchDraft('xiaohongshu', { comment: event.target.value }),
            onBlur: autoSave,
          })),
        h('div', { className: 'sd-card-foot' },
          h('button', {
            className: 'sd-btn', 'data-kind': 'primary', type: 'button',
            disabled: generating || saving || taskRunning, onClick: generate,
          }, generating ? '生成中…' : '一键生成'),
          h('button', { className: 'sd-btn', type: 'button', disabled: saving || taskRunning, onClick: () => save() },
            saving ? '保存中…' : '保存'),
          h('span', { style: { flex: 1 } }),
          h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
            disabled: saving || !String(xhs.comment ?? '').trim(), onClick: copyComment,
          }, '复制置顶评论'),
          h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: saving, onClick: () => doCopy('xiaohongshu') },
            '复制文案')))

      const xInfo = platformById('x')
      const xDraft = draftsSafe.x ?? { text: '', posts: [] }
      const xMaxWeighted = xInfo.text?.maxWeighted ?? 280
      const xMaxPosts = xInfo.thread?.maxPosts ?? 5
      const xPostsSafe = Array.isArray(xDraft.posts) && xDraft.posts.length
        ? xDraft.posts.map(post => String(post ?? ''))
        : (String(xDraft.text ?? '').trim() ? [String(xDraft.text)] : [''])
      const xWeights = xPostsSafe.map(post => xWeightedLength(post))
      const patchXPost = (index, value) => {
        const next = [...xPostsSafe]
        while (next.length <= index) next.push('')
        next[index] = value
        patchDraft('x', { posts: next, text: next[0] ?? '' })
      }
      const addXPost = () => {
        if (xPostsSafe.length >= xMaxPosts) return
        const next = [...xPostsSafe, '']
        patchDraft('x', { posts: next, text: next[0] ?? '' })
      }
      const removeXPost = index => {
        if (xPostsSafe.length <= 1) return
        const next = xPostsSafe.filter((_, i) => i !== index)
        patchDraft('x', { posts: next, text: next[0] ?? '' })
      }
      const xCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-picon', 'data-platform': 'x', style: { width: 20, height: 20, fontSize: 11, borderRadius: 5 } }, 'X'),
          h('span', { className: 'sd-pub-card-title' }, 'X thread'),
          h('span', { className: 'sd-pub-counter' }, xPostsSafe.length + ' 条'),
          dirty ? h('span', { className: 'sd-pub-chip', 'data-tone': 'warn' }, '未保存') : null),
        h('div', { className: 'sd-hint' }, '主帖先发，回复按顺序挂在前一条下；每条都按 280 加权字符检查。'),
        xPostsSafe.map((post, index) => h('div', { key: 'x-post-' + index, className: 'sd-field', style: { marginTop: 0 } },
          h('div', { className: 'sd-pub-labelrow' },
            h('label', null, index === 0 ? '主帖' : '回复 ' + index),
            h('span', { className: 'sd-pub-counter' }, (xWeights[index] ?? 0) + '/' + xMaxWeighted),
            xPostsSafe.length > 1
              ? h('button', {
                className: 'sd-pub-tagx', type: 'button', title: '删除这条', disabled: inputsLocked,
                onClick: () => removeXPost(index),
              }, '×')
              : null),
          h('textarea', {
            className: 'sd-text', value: post, rows: index === 0 ? 4 : 3,
            style: { minHeight: index === 0 ? 92 : 72, ...(inputsLocked ? { opacity: .6 } : null) },
            placeholder: index === 0 ? '主帖：钩子 + 结果 + 关键数字' : '回复：补全片、装法或口径',
            disabled: inputsLocked,
            onChange: event => patchXPost(index, event.target.value),
            onBlur: autoSave,
          }),
          h('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
            h('button', {
              className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
              disabled: !String(post).trim(),
              onClick: async () => {
                const ok = await copyPlainText(String(post).trim())
                setCopyNote(ok ? (index === 0 ? '主帖已复制' : '回复 ' + index + ' 已复制') : '复制失败，请手动选中复制')
                setTimeout(() => setCopyNote(''), 2500)
              },
            }, index === 0 ? '复制主帖' : '复制这条')))),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('div', { className: 'sd-pub-labelrow' },
            h('label', null, 'X 主帖切片'),
            h('span', { className: 'sd-pub-counter' }, view.clip ? Math.round(view.clip.secs) + ' 秒' : '未切')),
          h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
            h('select', {
              className: 'sd-input', value: clipStart, disabled: inputsLocked || clipBusy,
              style: { maxWidth: 230 },
              onChange: event => setClipStart(Number(event.target.value) || 0),
            }, (Array.isArray(view.clipOptions) && view.clipOptions.length ? view.clipOptions : [{ sec: 0, label: '从开头切' }])
              .map(option => h('option', { key: String(option.sec), value: option.sec }, option.label))),
            h('input', {
              className: 'sd-input', type: 'number', min: 0, step: 0.1, value: clipStart,
              disabled: inputsLocked || clipBusy, style: { maxWidth: 96 },
              title: '也可以手填起点秒数', placeholder: '起点秒',
              onChange: event => setClipStart(Math.max(0, Number(event.target.value) || 0)),
            }),
            h('button', {
              className: 'sd-btn', 'data-kind': view.clip ? 'ghost' : 'primary', type: 'button',
              disabled: clipBusy || saving || taskRunning, onClick: makeClip,
            }, clipBusy ? '切…' : view.clip ? '重新切' : '切 60 秒')),
          h('div', { className: 'sd-hint' }, '主帖发 ≤60 秒切片，回复 1 再发全片；导出包会带 x/video-60s.mp4。'),
          view.clip?.path
            ? h('a', {
              className: 'sd-btn', 'data-kind': 'ghost',
              href: mediaUrl(item.id, view.clip.path, view.clip.at ? Date.parse(view.clip.at) : undefined),
              download: 'x-main-60s.mp4', target: '_blank', rel: 'noreferrer', style: { alignSelf: 'flex-start' },
            }, '下载切片')
            : null),
        h('div', { className: 'sd-card-foot' },
          h('button', {
            className: 'sd-btn', 'data-kind': 'primary', type: 'button',
            disabled: generating || saving || taskRunning, onClick: generate,
          }, generating ? '生成中…' : '一键生成'),
          h('button', { className: 'sd-btn', type: 'button', disabled: saving || taskRunning, onClick: () => save() },
            saving ? '保存中…' : '保存'),
          h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
            disabled: saving || inputsLocked || xPostsSafe.length >= xMaxPosts, onClick: addXPost,
          }, '加一条回复'),
          h('span', { style: { flex: 1 } }),
          h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: saving, onClick: () => doCopy('x') },
            '复制全部')))

      const ytInfo = platformById('youtube')
      const yt = draftsSafe.youtube ?? { title: '', description: '', tags: [], alteredContent: true }
      const ytCount = countsOf('youtube')
      const ytChapters = view.youtubeChapters ?? []
      const ytCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-picon', 'data-platform': 'youtube', style: { width: 20, height: 20, fontSize: 9, borderRadius: 5 } }, 'YT'),
          h('span', { className: 'sd-pub-card-title' }, 'YouTube 文案'),
          dirty ? h('span', { className: 'sd-pub-chip', 'data-tone': 'warn', style: { marginLeft: 'auto' } }, '未保存') : null),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('div', { className: 'sd-pub-labelrow' },
            h('label', null, '标题'),
            fieldCount(ytCount.title, ytInfo.title?.max ?? 100)),
          h('input', {
            className: 'sd-input', value: yt.title ?? '',
            placeholder: '100 字符以内，带钩子',
            disabled: inputsLocked,
            style: inputsLocked ? { opacity: .6 } : undefined,
            onChange: event => patchDraft('youtube', { title: event.target.value }),
            onBlur: autoSave,
          })),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('label', null, '描述'),
          fieldCount(ytCount.description, ytInfo.description?.max ?? 5000),
          h('textarea', {
            className: 'sd-text', value: yt.description ?? '', rows: 10,
            style: { minHeight: 220, ...(inputsLocked ? { opacity: .6 } : null) },
            placeholder: '钩子段 + 4–6 个要点；时间戳由工作台自动插入',
            disabled: inputsLocked,
            onChange: event => patchDraft('youtube', { description: event.target.value }),
            onBlur: autoSave,
          })),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('label', null, '标签（逗号分隔）'),
          fieldCount(ytCount.tags, ytInfo.tags?.max ?? 15),
          h('input', {
            className: 'sd-input', value: (Array.isArray(yt.tags) ? yt.tags : []).join(', '),
            placeholder: 'history, edo, japan',
            disabled: inputsLocked,
            style: inputsLocked ? { opacity: .6 } : undefined,
            onChange: event => patchDraft('youtube', {
              tags: event.target.value.split(',').map(tag => tag.trim()).filter(Boolean),
            }),
            onBlur: autoSave,
          })),
        h('label', { className: 'sd-hint', style: { display: 'flex', gap: 6, alignItems: 'center' } },
          h('input', {
            type: 'checkbox', checked: yt.alteredContent !== false, disabled: inputsLocked,
            onChange: event => patchDraft('youtube', { alteredContent: event.target.checked }),
          }),
          '本片含 AI 生成内容（YouTube 上传时也要勾选 Altered content）'),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('label', null, '章节（按成片时间轴生成，自动写进描述）'),
          ytChapters.length
            ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 3 } },
              ytChapters.map(row => h('div', { key: row.start + row.title, className: 'sd-hint' },
                formatTimestamp(row.start) + '  ' + row.title)))
            : h('div', { className: 'sd-hint' }, '合成成片后自动生成章节')),
        h('div', { className: 'sd-card-foot' },
          h('button', {
            className: 'sd-btn', 'data-kind': 'primary', type: 'button',
            disabled: generating || saving || taskRunning, onClick: generate,
          }, generating ? '生成中…' : '一键生成'),
          h('button', { className: 'sd-btn', type: 'button', disabled: saving || taskRunning, onClick: () => save() },
            saving ? '保存中…' : '保存'),
          h('span', { style: { flex: 1 } }),
          h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
            disabled: saving, onClick: () => doCopy('youtube'),
          }, '复制文案')))

      const biliInfo = platformById('bilibili')
      const bili = draftsSafe.bilibili ?? { title: '', description: '', tags: [] }
      const biliCount = countsOf('bilibili')
      const biliCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-picon', 'data-platform': 'bilibili', style: { width: 20, height: 20, fontSize: 9, borderRadius: 5 } }, 'B'),
          h('span', { className: 'sd-pub-card-title' }, 'B站文案'),
          dirty ? h('span', { className: 'sd-pub-chip', 'data-tone': 'warn', style: { marginLeft: 'auto' } }, '未保存') : null),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('div', { className: 'sd-pub-labelrow' },
            h('label', null, '标题'),
            fieldCount(biliCount.title, biliInfo.title?.max ?? 80)),
          h('input', {
            className: 'sd-input', value: bili.title ?? '',
            placeholder: '80 字以内，前 20 字放冲突或数字',
            disabled: inputsLocked,
            style: inputsLocked ? { opacity: .6 } : undefined,
            onChange: event => patchDraft('bilibili', { title: event.target.value }),
            onBlur: autoSave,
          })),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('label', null, '简介'),
          fieldCount(biliCount.description, biliInfo.description?.max ?? 2000),
          h('textarea', {
            className: 'sd-text', value: bili.description ?? '', rows: 10,
            style: { minHeight: 220, ...(inputsLocked ? { opacity: .6 } : null) },
            placeholder: '300–800 字；先讲回答什么问题，再给要点；不要写时间戳',
            disabled: inputsLocked,
            onChange: event => patchDraft('bilibili', { description: event.target.value }),
            onBlur: autoSave,
          })),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('label', null, '标签（逗号分隔）'),
          fieldCount(biliCount.tags, biliInfo.tags?.max ?? 10),
          h('input', {
            className: 'sd-input', value: (Array.isArray(bili.tags) ? bili.tags : []).join(', '),
            placeholder: '阿里巴巴, 商业史, 马云',
            disabled: inputsLocked,
            style: inputsLocked ? { opacity: .6 } : undefined,
            onChange: event => patchDraft('bilibili', {
              tags: event.target.value.split(',').map(tag => tag.trim()).filter(Boolean),
            }),
            onBlur: autoSave,
          })),
        h('div', { className: 'sd-hint' }, 'B站投稿页需声明 AI 参与；简介别写「本视频由 AI 生成」以外的平台规则承诺。'),
        h('div', { className: 'sd-card-foot' },
          h('button', {
            className: 'sd-btn', 'data-kind': 'primary', type: 'button',
            disabled: generating || saving || taskRunning, onClick: generate,
          }, generating ? '生成中…' : '一键生成'),
          h('button', { className: 'sd-btn', type: 'button', disabled: saving || taskRunning, onClick: () => save() },
            saving ? '保存中…' : '保存'),
          h('span', { style: { flex: 1 } }),
          h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
            disabled: saving, onClick: () => doCopy('bilibili'),
          }, '复制文案')))

      const ytCoverBusy = makingCover || makingCoverAi || taskRunning || revising || saving
      const youtubeCoverCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-card-title' }, 'YouTube 缩略图'),
          h('span', { className: 'sd-pub-counter' }, view.coverYoutube
            ? view.coverYoutube.width + '×' + view.coverYoutube.height + ' · 16:9'
            : '1280×720 · 16:9')),
        h('div', { className: 'sd-pub-coverrow' },
          h('div', { className: 'sd-pub-coverbox' },
            view.coverYoutube?.path
              ? h('img', {
                src: mediaUrl(item.id, view.coverYoutube.path, view.coverYoutube.at ? Date.parse(view.coverYoutube.at) : undefined),
                alt: '缩略图预览',
              })
              : h('div', { className: 'sd-pub-cover-empty' }, '还没有缩略图')),
          h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 } },
            h('div', { className: 'sd-hint' }, 'YouTube 缩略图 1280×720；主标题只放 2–6 个词，完整标题留给视频标题。'),
            h('div', { className: 'sd-hint' },
              '发布缩略图和视频首帧是两套字段。要让成片页和视频开头也显示这张图，点下面「设为视频首帧并重合成」。'),
            h('div', { className: 'sd-field', style: { marginTop: 0 } },
              h('label', null, '封面主标题'),
              h('input', {
                className: 'sd-input', value: ytCoverTitle, maxLength: 20,
                placeholder: '留空则自动提取短标题',
                onChange: event => { ytCoverTouchedRef.current = true; setYtCoverTitle(event.target.value) },
              })),
            h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 } },
              h('div', { className: 'sd-field', style: { marginTop: 0 } },
                h('label', null, '副标题'),
                h('input', {
                  className: 'sd-input', value: ytCoverSubline, maxLength: 24,
                  placeholder: '1999 → 2026',
                  onChange: event => { ytCoverTouchedRef.current = true; setYtCoverSubline(event.target.value) },
                })),
              h('div', { className: 'sd-field', style: { marginTop: 0 } },
                h('label', null, '徽章'),
                h('input', {
                  className: 'sd-input', value: ytCoverBadge, maxLength: 16,
                  placeholder: '27 YEARS',
                  onChange: event => { ytCoverTouchedRef.current = true; setYtCoverBadge(event.target.value) },
                }))),
            h('div', { className: 'sd-field', style: { marginTop: 0 } },
              h('label', null, '排版'),
              h('select', {
                className: 'sd-select', value: ytCoverStyle,
                onChange: event => { ytCoverTouchedRef.current = true; setYtCoverStyle(event.target.value) },
              },
              h('option', { value: 'right' }, '人物左 · 信息右'),
              h('option', { value: 'left' }, '信息左 · 人物右'),
              h('option', { value: 'top' }, '顶部横幅 · 全景'))),
            ytCoverTouchedRef.current && (
              ytCoverTitle.trim() !== (view.coverYoutube?.headline ?? view.coverYoutube?.title ?? '')
              || ytCoverSubline.trim() !== (view.coverYoutube?.subline ?? '')
              || ytCoverBadge.trim() !== (view.coverYoutube?.badge ?? '')
              || ytCoverStyle !== (view.coverYoutube?.style ?? 'right')
            )
              ? h('div', { className: 'sd-hint', style: { color: 'var(--dsw-alias-state-warn-primary)' } },
                '封面设置还没生成：改完要点下面的「重新生成」才会生效。')
              : null,
            h('div', { className: 'sd-field', style: { marginTop: 0 } },
              h('label', null, 'H3 封面底图提示词（留空按题材自动生成）'),
              h('textarea', {
                className: 'sd-input sd-textarea', rows: 2,
                value: ytCoverAiPrompt,
                placeholder: '描述画面；右侧留出深色标题区。留空则按项目题材生成。',
                onChange: event => setYtCoverAiPrompt(event.target.value),
              }),
              h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' } },
                h('button', {
                  className: 'sd-btn', type: 'button', disabled: ytCoverBusy,
                  onClick: makeYoutubeCoverAi,
                }, makingCoverAi ? 'H3 生成中…' : 'H3 生成封面底图'),
                h('span', { className: 'sd-hint' }, 'MiniMax H3 · 约 ¥0.25/张 · 用设置 →「封面底图」的密钥'))),
            h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
              h('button', {
                className: 'sd-btn', 'data-kind': view.coverYoutube?.path ? undefined : 'primary', type: 'button',
                disabled: ytCoverBusy, onClick: makeYoutubeCover,
              }, makingCover ? '生成中…' : view.coverYoutube?.path ? '重新生成' : '生成缩略图'),
              view.coverYoutube?.path ? h('a', {
                className: 'sd-btn', 'data-kind': 'ghost',
                href: mediaUrl(item.id, view.coverYoutube.path, view.coverYoutube.at ? Date.parse(view.coverYoutube.at) : undefined),
                download: 'thumbnail-1280x720.png', target: '_blank', rel: 'noreferrer',
              }, '下载缩略图') : null,
              h('button', {
                className: 'sd-btn', type: 'button',
                disabled: ytCoverBusy || !view.coverYoutube?.path,
                onClick: makeYoutubeCoverAsVideo,
              }, makingCover ? '处理中…' : '设为视频首帧并重合成')))))

      const biliCoverBusy = makingCover || taskRunning || revising || saving
      const biliCoverCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-card-title' }, 'B站封面'),
          h('span', { className: 'sd-pub-counter' }, view.coverBilibili
            ? view.coverBilibili.width + '×' + view.coverBilibili.height + ' · 4:3'
            : '1200×900 · 4:3')),
        h('div', { className: 'sd-pub-coverrow' },
          h('div', { className: 'sd-pub-coverbox', 'data-ratio': '4/3' },
            view.coverBilibili?.path
              ? h('img', {
                src: mediaUrl(item.id, view.coverBilibili.path, view.coverBilibili.at ? Date.parse(view.coverBilibili.at) : undefined),
                alt: 'B站封面预览',
              })
              : h('div', { className: 'sd-pub-cover-empty' }, '还没有 B站封面')),
          h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 } },
            h('div', { className: 'sd-hint' }, 'B站封面 1200×900（4:3）；复用 YouTube 封面底图重排，标题只放 2–6 个字。'),
            h('div', { className: 'sd-field', style: { marginTop: 0 } },
              h('label', null, '封面主标题'),
              h('input', {
                className: 'sd-input', value: biliCoverTitle, maxLength: 20,
                placeholder: '留空则自动提取短标题',
                onChange: event => { biliCoverTouchedRef.current = true; setBiliCoverTitle(event.target.value) },
              })),
            h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 } },
              h('div', { className: 'sd-field', style: { marginTop: 0 } },
                h('label', null, '副标题'),
                h('input', {
                  className: 'sd-input', value: biliCoverSubline, maxLength: 24,
                  placeholder: '1999 → 2026',
                  onChange: event => { biliCoverTouchedRef.current = true; setBiliCoverSubline(event.target.value) },
                })),
              h('div', { className: 'sd-field', style: { marginTop: 0 } },
                h('label', null, '徽章'),
                h('input', {
                  className: 'sd-input', value: biliCoverBadge, maxLength: 16,
                  placeholder: '27 年',
                  onChange: event => { biliCoverTouchedRef.current = true; setBiliCoverBadge(event.target.value) },
                }))),
            h('div', { className: 'sd-field', style: { marginTop: 0 } },
              h('label', null, '排版'),
              h('select', {
                className: 'sd-select', value: biliCoverStyle,
                onChange: event => { biliCoverTouchedRef.current = true; setBiliCoverStyle(event.target.value) },
              },
              h('option', { value: 'right' }, '人物左 · 信息右'),
              h('option', { value: 'left' }, '信息左 · 人物右'),
              h('option', { value: 'top' }, '顶部横幅 · 全景'))),
            biliCoverTouchedRef.current && (
              biliCoverTitle.trim() !== (view.coverBilibili?.headline ?? view.coverBilibili?.title ?? '')
              || biliCoverSubline.trim() !== (view.coverBilibili?.subline ?? '')
              || biliCoverBadge.trim() !== (view.coverBilibili?.badge ?? '')
              || biliCoverStyle !== (view.coverBilibili?.style ?? 'right')
            )
              ? h('div', { className: 'sd-hint', style: { color: 'var(--dsw-alias-state-warn-primary)' } },
                '封面设置还没生成：改完要点下面的「生成封面」才会生效。')
              : null,
            h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
              h('button', {
                className: 'sd-btn', 'data-kind': view.coverBilibili?.path ? undefined : 'primary', type: 'button',
                disabled: biliCoverBusy, onClick: makeBilibiliCover,
              }, makingCover ? '生成中…' : view.coverBilibili?.path ? '重新生成' : '生成封面'),
              view.coverBilibili?.path ? h('a', {
                className: 'sd-btn', 'data-kind': 'ghost',
                href: mediaUrl(item.id, view.coverBilibili.path, view.coverBilibili.at ? Date.parse(view.coverBilibili.at) : undefined),
                download: 'cover-1200x900.png', target: '_blank', rel: 'noreferrer',
              }, '下载封面') : null))))

      const verticalTask = Boolean(task?.running && task.kind === 'publish-vertical')
      const verticalBusy = makingVertical || verticalTask || taskRunning || saving
      // 母版本身就是竖屏时不用派生，卡片别出现，避免点了什么也没发生。
      const verticalNeeded = Boolean(view.video && Number(view.video.width) > Number(view.video.height))
      const verticalCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-card-title' }, '小红书竖版视频'),
          h('span', { className: 'sd-pub-counter' }, view.vertical
            ? view.vertical.width + '×' + view.vertical.height + ' · ' + formatTimestamp(view.vertical.secs)
            : '1080×1920 · 9:16')),
        h('div', { className: 'sd-pub-coverrow' },
          h('div', { className: 'sd-pub-coverbox', 'data-ratio': '9/16', style: { maxWidth: 140 } },
            view.vertical?.path
              ? h('video', {
                src: mediaUrl(item.id, view.vertical.path, view.vertical.at ? Date.parse(view.vertical.at) : undefined),
                controls: true, preload: 'metadata', playsInline: true,
                style: { width: '100%', borderRadius: 8, background: '#000' },
              })
              : h('div', { className: 'sd-pub-cover-empty' }, '还没有竖版视频')),
          h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 } },
            h('div', { className: 'sd-hint' }, '横屏母版发小红书会自动转成 1080×1920：16:9 画面居中，上下用模糊放大版补满，底部重新压一遍大号字幕。YouTube / B站 仍用横屏母版。'),
            view.vertical?.path
              ? h('div', { className: 'sd-hint' },
                '源成片：' + (view.vertical.sourcePath || '成片')
                + (view.vertical.sourceRenderAt ? ' · ' + new Date(view.vertical.sourceRenderAt).toLocaleString('zh-CN', { hour12: false }) : '')
                + (view.vertical.subtitles ? ' · 已重压字幕' : ' · 字幕沿用母版'))
              : h('div', { className: 'sd-hint', style: { color: 'var(--dsw-alias-state-warn-primary)' } },
                '导出时如果还没有竖版，会自动补生成；也可以现在先生成。'),
            h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
              h('button', {
                className: 'sd-btn', 'data-kind': view.vertical?.path ? undefined : 'primary', type: 'button',
                disabled: verticalBusy || !view.video, onClick: makeVertical,
              }, makingVertical || verticalTask ? '生成中…' : view.vertical?.path ? '重新生成' : '生成竖版视频'),
              view.vertical?.path ? h('a', {
                className: 'sd-btn', 'data-kind': 'ghost',
                href: mediaUrl(item.id, view.vertical.path, view.vertical.at ? Date.parse(view.vertical.at) : undefined),
                download: 'xiaohongshu-vertical-1080x1920.mp4', target: '_blank', rel: 'noreferrer',
              }, '下载竖版') : null))))

      const guideCard = h('div', { className: 'sd-pub-card', style: { gap: 6 } },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-card-title' }, '复制文案，自己去发'),
          h('span', { className: 'sd-pub-counter' }, '不调用平台接口')),
        h('div', { className: 'sd-hint' }, '打开平台投稿页 → 上传视频 → 回来勾一下「已发布」。'),
        h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
          h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
            onClick: () => window.open(platformById(activePlatform).composeUrl, '_blank', 'noopener,noreferrer'),
          }, '打开' + platformLabel(activePlatform))))

      const coverTabs = h('div', { className: 'sd-rev-tabs', role: 'tablist', 'aria-label': '封面设置' },
        [['text', '文字'], ['source', '底图'], ['layout', '排版']].map(([id, label]) => h('button', {
          key: id, type: 'button', role: 'tab', className: 'sd-rev-tab',
          'aria-selected': coverTab === id ? 'true' : 'false',
          'data-on': coverTab === id ? '1' : '0',
          onClick: () => setCoverTab(id),
        }, label)))

      const coverBusyNow = coverBusy || makingCover || taskRunning || revising || saving
      const coverCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-card-title' }, '小红书封面'),
          h('span', { className: 'sd-pub-counter' }, view.cover
            ? view.cover.width + '×' + view.cover.height + ' · 3:4'
            : '1080×1440 · 3:4'),
          h('button', {
            className: 'sd-pub-ask', type: 'button',
            disabled: taskRunning || revising || makingCover,
            onClick: () => openFeedback('coverText'),
          }, '提意见')),
        coverTabs,
        coverTab === 'text'
          ? h('div', { className: 'sd-pub-coverrow' },
            h('div', { className: 'sd-pub-coverbox' },
              view.cover?.path
                ? h('img', {
                  src: mediaUrl(item.id, view.cover.path, view.cover.at ? Date.parse(view.cover.at) : undefined),
                  alt: '封面预览',
                })
                : h('div', { className: 'sd-pub-cover-empty' }, '还没有封面')),
            h('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 } },
              h('div', { className: 'sd-hint' }, '封面大字单独出图，导出时按 3:4 带上。'),
              h('div', { className: 'sd-field', style: { marginTop: 0 } },
                h('label', null, '封面大字'),
                h('input', {
                  className: 'sd-input', value: coverTitle, maxLength: 40,
                  onChange: event => { coverTouchedRef.current = true; setCoverTitle(event.target.value) },
                }),
                coverTouchedRef.current && coverTitle.trim() !== (view.cover?.title ?? '')
                  ? h('div', { className: 'sd-hint', style: { color: 'var(--dsw-alias-state-warn-primary)' } },
                    '封面大字还没生成：改完要点上面的「重新生成」才会生效，预览里仍是旧大字。')
                  : null),
              h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                h('button', {
                  className: 'sd-btn', 'data-kind': view.cover?.path ? undefined : 'primary', type: 'button',
                  disabled: coverBusyNow,
                  onClick: makeCover,
                }, makingCover ? '生成中…' : view.cover?.path ? '重新生成' : '生成封面'),
                view.cover?.path ? h('a', {
                  className: 'sd-btn', 'data-kind': 'ghost',
                  href: mediaUrl(item.id, view.cover.path, view.cover.at ? Date.parse(view.cover.at) : undefined),
                  download: 'cover-3x4.png', target: '_blank', rel: 'noreferrer',
                }, '下载封面') : null)))
          : coverTab === 'source'
            ? h('div', null,
              h('div', { className: 'sd-hint' }, '从已有分镜图或参考图里换一张底图，文字位置不变。'),
              (view.coverSources ?? []).length
                ? h('div', { className: 'sd-rev-sources' }, view.coverSources.map(src => h('button', {
                  key: src.ref, type: 'button', className: 'sd-rev-source',
                  'data-on': view.cover?.sourceRef === src.ref ? '1' : '0',
                  disabled: coverBusyNow,
                  onClick: () => applyCover({ ref: src.ref }),
                },
                  h('img', { src: mediaUrl(item.id, src.path), alt: src.label }),
                  h('span', null, src.label))))
                : h('div', { className: 'sd-empty', style: { marginTop: 8 } }, '还没有可用底图，先去分镜图页出几张图。'))
            : h('div', null,
              h('div', { className: 'sd-hint' }, '文字位置'),
              h('div', { className: 'sd-rev-quick' },
                [['bottom', '底部'], ['top', '顶部']].map(([value, label]) => h('button', {
                  key: value, type: 'button',
                  'data-on': (view.cover?.layout || 'bottom') === value ? '1' : '0',
                  disabled: coverBusyNow,
                  onClick: () => applyCover({ layout: value }),
                }, label))),
              h('div', { className: 'sd-hint', style: { marginTop: 8 } }, '字号'),
              h('div', { className: 'sd-rev-quick' },
                [[0.85, '小'], [1, '中'], [1.15, '大']].map(([value, label]) => h('button', {
                  key: String(value), type: 'button',
                  'data-on': Math.abs((view.cover?.fontScale ?? 1) - value) < 0.01 ? '1' : '0',
                  disabled: coverBusyNow,
                  onClick: () => applyCover({ fontScale: value }),
                }, label)))))

      const xhsCards = Array.isArray(view.cards) ? view.cards : []
      const cardsCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-card-title' }, '小红书图文卡片'),
          h('span', { className: 'sd-pub-counter' }, xhsCards.length ? xhsCards.length + ' 张 · 3:4' : '未生成')),
        h('div', { className: 'sd-hint' }, '封面 + 分镜说明，1080×1440；发图文笔记时按 01… 顺序上传，导出包写到 xiaohongshu/cards/。'),
        xhsCards.length
          ? h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 } },
            xhsCards.map((card, index) => h('a', {
              key: String(card.path) + index,
              href: mediaUrl(item.id, card.path),
              download: 'xhs-card-' + String(index + 1).padStart(2, '0') + '.png',
              target: '_blank', rel: 'noreferrer',
              style: { display: 'block', minWidth: 0, color: 'inherit', textDecoration: 'none' },
              title: card.title || '卡片 ' + (index + 1),
            },
              h('img', {
                src: mediaUrl(item.id, card.path),
                alt: card.title || '图文卡片',
                loading: 'lazy',
                style: { width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', borderRadius: 6, display: 'block' },
              }),
              h('span', { className: 'sd-hint', style: { display: 'block', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
                String(index + 1).padStart(2, '0') + ' · ' + (card.title || '卡片')))))
          : null,
        h('button', {
          className: 'sd-btn', 'data-kind': xhsCards.length ? 'ghost' : 'primary', type: 'button',
          disabled: cardsBusy || saving || taskRunning,
          onClick: makeCards, style: { alignSelf: 'flex-start' },
        }, cardsBusy ? '生成中…' : xhsCards.length ? '重新生成' : '生成 10 张卡片'))

      const stateColor = state => state === 'error'
        ? 'var(--dsw-alias-state-error-primary)'
        : state === 'warn'
          ? 'var(--dsw-alias-state-warn-primary)'
          : 'var(--dsw-alias-state-success-primary)'
      const activeChecks = view.checks.filter(check => check.platform === activePlatform)
      const activeBlocking = activeChecks.filter(check => check.state === 'error').length
      const otherBlocking = view.blocking - activeBlocking
      const checksCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-card-title' }, '发布前检查 · ' + platformLabel(activePlatform)),
          h('span', {
            className: 'sd-pub-chip', 'data-tone': activeBlocking ? 'error' : 'ok', style: { marginLeft: 'auto' },
          }, activeBlocking ? activeBlocking + ' 项要改' : '本页通过')),
        activeChecks.length
          ? activeChecks.map(check => h('div', { key: check.platform + ':' + check.id, className: 'sd-pub-checkrow' },
            h('span', { className: 'sd-pub-checkmark', style: { color: stateColor(check.state) } },
              check.state === 'ok' ? '✓' : check.state === 'warn' ? '!' : '×'),
            h('span', { className: 'sd-pub-checkname' }, check.label),
            h('span', {
              className: 'sd-pub-checkval', 'data-state': check.state,
              title: [check.detail, check.fix].filter(Boolean).join(' · '),
            }, check.detail)))
          : h('div', { className: 'sd-hint' }, '还没有检查项'),
        otherBlocking > 0
          ? h('div', { className: 'sd-pub-error' }, '另一个平台还有 ' + otherBlocking + ' 项要改，导出会被挡住。')
          : null,
        h('div', { className: 'sd-hint' }, '输入停止约 1 秒后会自动保存，检查与本页徽标会跟着更新。'))

      const exportCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-card-title' }, '发布包'),
          h('span', { className: 'sd-pub-counter' }, '写到项目 exports/')),
        h('div', { className: 'sd-field', style: { marginTop: 0 } },
          h('label', null, '复制到指定目录（可留空）'),
          h('input', {
            className: 'sd-input', value: dir, spellCheck: false,
            placeholder: '留空就只生成在项目里',
            onChange: event => setDir(event.target.value),
          })),
        h('button', {
          className: 'sd-btn', 'data-kind': 'primary', type: 'button',
          disabled: exporting || saving || taskRunning || !view.canExport || view.blocking > 0,
          onClick: doExport,
        }, exporting ? '导出中…' : '导出发布包（' + targets.length + ' 个平台）'),
        view.blocking ? h('div', { className: 'sd-pub-error' }, '先改掉 ' + view.blocking + ' 项超限才能导出。') : null,
        exportResult ? h('div', null,
          h('div', { className: 'sd-pub-ok' },
            '已生成 ' + exportResult.relDir
            + (exportResult.copied && !exportResult.copied.error ? '，并复制到 ' + exportResult.copied : '')),
          exportResult.copied && exportResult.copied.error
            ? h('div', { className: 'sd-pub-error' }, '复制到目录失败：' + exportResult.copied.error)
            : null,
          h('div', { className: 'sd-pub-tree' },
            exportResult.files.map(file => h('div', { key: file.path, className: 'sd-pub-treerow' },
              h('span', { className: 'sd-pub-treepath', title: file.path + ' · ' + formatFileSize(file.bytes) }, file.name),
              h('a', {
                className: 'sd-pub-treelink',
                href: mediaUrl(item.id, file.path),
                download: String(file.name || '').split('/').pop() || 'download',
                target: '_blank', rel: 'noreferrer',
              }, '下载')))))
          : view.exports?.length
            ? h('div', { className: 'sd-hint' }, '上次导出：' + view.exports[view.exports.length - 1].dir)
            : null,
        h('div', { className: 'sd-pub-records' },
          targets.map(platformId => {
            const record = (view.records ?? []).find(row => row.platform === platformId)
            const published = record?.status === 'published'
            return h('div', { key: platformId, className: 'sd-pub-record' },
              h('span', null, platformLabel(platformId)),
              h('span', { className: 'sd-pub-chip', 'data-tone': published ? 'ok' : undefined },
                published ? '已发布' : '待发布'),
              h('button', {
                className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                disabled: linkBusy === platformId,
                onClick: () => (published ? unmarkPublished(platformId) : markPublished(platformId)),
              }, published ? '取消标记' : '标记已发布'))
          })))

      const revisionStatusLabel = status => ({
        proposed: '待采用', accepted: '已采用', rejected: '已放弃', reverted: '已回滚',
      }[status] ?? status)
      const quickForScope = () => {
        const rows = []
        for (const scopeId of feedbackScopes) {
          for (const chip of quickChips[scopeId] ?? []) {
            if (!rows.includes(chip)) rows.push(chip)
          }
        }
        return rows
      }

      const feedbackModal = feedbackOpen ? h('div', { className: 'sd-mask', ...maskHandlers(() => setFeedbackOpen(false)) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': '按意见修改', style: { maxWidth: 580 } },
          h('h3', null, '按意见修改'),
          h('div', { className: 'sd-hint' }, '只改勾选的字段；生成提案后先预览，采用后才写回。'),
          note && note.tone === 'error' ? h('div', { className: 'sd-pub-error', style: { marginTop: 6 } }, note.text) : null,
          h('div', { className: 'sd-rev-scopes' },
            ['title', 'body', 'coverText'].map(scopeId => h('button', {
              key: scopeId, type: 'button', className: 'sd-rev-scope',
              'data-on': feedbackScopes.includes(scopeId) ? '1' : '0',
              onClick: () => toggleScope(scopeId),
            }, scopeLabel(scopeId)))),
          quickForScope().length
            ? h('div', { className: 'sd-field', style: { marginTop: 8 } },
              h('label', null, '快捷意见'),
              h('div', { className: 'sd-rev-quick' },
                quickForScope().map(chip => h('button', {
                  key: chip, type: 'button',
                  onClick: () => setFeedbackText(chip),
                }, chip))))
            : null,
          h('div', { className: 'sd-field' },
            h('label', null, '直接说想怎么改'),
            h('textarea', {
              className: 'sd-text', value: feedbackText, rows: 4,
              placeholder: '例：标题不要用问句，改成陈述式，控制在 16 字内，突出「一杯酒」。',
              onChange: event => setFeedbackText(event.target.value),
            })),
          h('div', { className: 'sd-card-foot' },
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: () => setFeedbackOpen(false) }, '取消'),
            h('span', { style: { flex: 1 } }),
            h('button', {
              className: 'sd-btn', 'data-kind': 'primary', type: 'button',
              disabled: revisionBusy || feedbackText.trim().length < 2 || !feedbackScopes.length,
              onClick: submitFeedback,
            }, revisionBusy ? '提交中…' : '生成修改提案')))) : null

      const proposalModal = proposed && !feedbackOpen && !revisionPending && !revising && !proposalHidden ? h('div', { className: 'sd-mask', ...maskHandlers(hideProposal) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': '修改提案', style: { maxWidth: 620 } },
          h('h3', null, '修改提案'),
          h('div', { className: 'sd-hint' }, '意见：' + (proposed.feedback || '（无）')),
          note && note.tone === 'error' ? h('div', { className: 'sd-pub-error', style: { marginTop: 6 } }, note.text) : null,
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: 12, marginTop: 10 } },
            proposed.scope.includes('title') ? h('div', { className: 'sd-rev-proposal' },
              h('div', { className: 'sd-rev-proposal-head' }, '标题', h('span', null, '提案 · 未采用')),
              h('div', { className: 'sd-rev-old' }, proposed.before?.title || '（空）'),
              h('div', { className: 'sd-rev-new' }, proposed.after?.title || '（空）')) : null,
            proposed.scope.includes('body') ? h('div', { className: 'sd-rev-proposal' },
              h('div', { className: 'sd-rev-proposal-head' }, '正文', h('span', null, '提案 · 未采用')),
              h('div', { className: 'sd-rev-old' }, proposed.before?.body || '（空）'),
              h('div', { className: 'sd-rev-new' }, proposed.after?.body || '（空）')) : null,
            proposed.scope.includes('coverText') ? h('div', { className: 'sd-rev-proposal' },
              h('div', { className: 'sd-rev-proposal-head' }, '封面大字', h('span', null, '提案 · 未采用')),
              h('div', { className: 'sd-rev-old' }, proposed.before?.coverText || '（还没有封面大字）'),
              (proposed.after?.coverTexts ?? []).map((text, index) => h('label', {
                key: String(index), className: 'sd-rev-choice',
                'data-on': coverChoice === index ? '1' : '0',
              },
                h('input', {
                  type: 'radio', name: 'sd-cover-choice', checked: coverChoice === index,
                  onChange: () => setCoverChoice(index),
                }),
                h('span', null, text)))) : null),
          proposed.note ? h('div', { className: 'sd-hint', style: { marginTop: 8 } }, '模型说明：' + proposed.note) : null,
          h('div', { className: 'sd-rev-actions' },
            h('button', {
              className: 'sd-btn', 'data-kind': 'primary', type: 'button',
              disabled: revisionBusy || taskRunning,
              title: taskRunning ? '正在跑任务，等结束再采用' : undefined,
              onClick: applyRevision,
            }, revisionBusy ? '处理中…' : taskRunning ? '等任务结束' : '采用'),
            h('button', { className: 'sd-btn', type: 'button', disabled: revisionBusy, onClick: reviseAgain }, '再改一版'),
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: revisionBusy, onClick: hideProposal }, '稍后处理'),
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: revisionBusy, onClick: discardRevision }, '保留原样')))) : null

      const historyModal = historyOpen ? h('div', { className: 'sd-mask', ...maskHandlers(() => setHistoryOpen(false)) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': '修改历史', style: { maxWidth: 620 } },
          h('h3', null, '修改历史'),
          h('div', { className: 'sd-hint' }, '采用过的提案可以回滚；生成中的提案会显示在上一个弹窗。'),
          revisions.length
            ? h('div', { className: 'sd-rev-history' }, revisions.slice().reverse().map(row => h('div', { key: row.id, className: 'sd-rev-history-row' },
              h('span', null, (row.scope ?? []).map(scopeLabel).join(' / ') + ' · ' + revisionStatusLabel(row.status)),
              h('b', { title: row.feedback }, row.feedback || '（无意见）'),
              row.status === 'accepted'
                ? h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: revisionBusy, onClick: () => revertRevision(row.id) }, '回滚')
                : null)))
            : h('div', { className: 'sd-hint', style: { marginTop: 8 } }, '还没有修改记录。'),
          h('div', { className: 'sd-card-foot', style: { marginTop: 12 } },
            h('span', { style: { flex: 1 } }),
            h('button', { className: 'sd-btn', type: 'button', onClick: () => setHistoryOpen(false) }, '关闭')))) : null

      // 发布前预览：照平台展示顺序排一份示意，只核对版式，不抓平台真实样式
      const recordsByPlatform = new Map((view.records ?? []).map(row => [row.platform, row]))
      const cleanTags = tags => (Array.isArray(tags) ? tags : []).filter(tag => String(tag).trim())
      const ytComposed = composeVariantText('youtube', yt, { chapters: ytChapters, language: item.language })
      const biliPreview = draftsSafe.bilibili ?? { title: '', description: '', tags: [] }
      // 预览单独渲染标题行；正文里不要再把标题拼一次
      const biliComposed = composeVariantText('bilibili', { ...biliPreview, title: '' })
      const previewBody = activePlatform === 'xiaohongshu'
        ? h('div', { className: 'sd-pub-pv-shell' },
          h('div', { className: 'sd-pub-pv-cover' },
            view.cover?.path
              ? h('img', {
                src: mediaUrl(item.id, view.cover.path, view.cover.at ? Date.parse(view.cover.at) : undefined),
                alt: '封面预览',
              })
              : h('div', null, '还没有 3:4 封面')),
          h('div', { className: 'sd-pub-pv-title' }, String(xhs.title ?? '').trim() || '（还没有标题）'),
          h('div', {
            className: 'sd-pub-pv-text',
            'data-clip': [...String(xhs.body ?? '')].length > 180 ? '1' : '0',
          }, String(xhs.body ?? '').trim() || '（还没有正文）'),
          cleanTags(xhs.tags).length
            ? h('div', { className: 'sd-pub-pv-tags' },
              cleanTags(xhs.tags).map((tag, index) => h('span', {
                key: String(tag) + index, className: 'sd-pub-pv-tag',
              }, '#' + tag)))
            : null,
          h('div', { className: 'sd-pub-pv-foot' },
            h('span', null, '小红书 · 3:4 封面 + 正文 + 话题'),
            h('span', null, '示意')))
        : activePlatform === 'x'
          ? h('div', { className: 'sd-pub-pv-shell' },
            xPostsSafe.map((post, index) => h('div', { key: 'x-preview-' + index, className: 'sd-pub-xpost' },
              h('div', { className: 'sd-pub-xpost-head' },
                h('b', null, index === 0 ? '主帖' : '回复 ' + index),
                h('span', { style: { marginLeft: 'auto' } }, (xWeights[index] ?? 0) + '/' + xMaxWeighted)),
              h('div', { className: 'sd-pub-pv-text' }, String(post).trim() || '（这条还没写）'))),
            h('div', { className: 'sd-pub-pv-foot' },
              h('span', null, 'X · 主帖 + ' + Math.max(0, xPostsSafe.length - 1) + ' 条回复'),
              h('span', null, '示意')))
          : activePlatform === 'bilibili'
            ? h('div', { className: 'sd-pub-pv-shell' },
              h('div', { className: 'sd-pub-pv-cover', 'data-ratio': '4/3' },
                view.coverBilibili?.path
                  ? h('img', {
                    src: mediaUrl(item.id, view.coverBilibili.path, view.coverBilibili.at ? Date.parse(view.coverBilibili.at) : undefined),
                    alt: 'B站封面预览',
                  })
                  : h('div', null, '还没有 4:3 封面')),
              h('div', { className: 'sd-pub-pv-title' }, String(biliPreview.title ?? '').trim() || '（还没有标题）'),
              h('div', { className: 'sd-pub-pv-text', style: { maxHeight: 168 } },
                String(biliComposed ?? '').trim() || '（还没有简介）'),
              h('div', { className: 'sd-pub-pv-foot' },
                h('span', null, 'B站 · 4:3 封面 + 简介 + 标签'),
                h('span', null, '示意')))
            : h('div', { className: 'sd-pub-pv-shell' },
              h('div', { className: 'sd-pub-pv-cover', 'data-ratio': '16/9' },
                view.coverYoutube?.path
                ? h('img', {
                  src: mediaUrl(item.id, view.coverYoutube.path, view.coverYoutube.at ? Date.parse(view.coverYoutube.at) : undefined),
                  alt: '缩略图预览',
                })
                : h('div', null, '还没有 16:9 缩略图')),
            h('div', { className: 'sd-pub-pv-title' }, String(yt.title ?? '').trim() || '（还没有标题）'),
            h('div', { className: 'sd-pub-pv-text', style: { maxHeight: 168 } },
              String(ytComposed ?? '').trim() || '（还没有描述）'),
            h('div', { className: 'sd-pub-pv-foot' },
              h('span', null, 'YouTube · 16:9 缩略图 + 描述'),
              h('span', null, '示意')))

      const previewCard = h('div', { className: 'sd-pub-card' },
        h('div', { className: 'sd-pub-card-head' },
          h('span', { className: 'sd-pub-card-title' }, '发布前预览'),
          h('span', { className: 'sd-pub-counter' }, platformLabel(activePlatform) + ' · 只核对版式')),
        h('div', { className: 'sd-hint' }, '按各平台的展示顺序排的示意，不抓平台真实样式；超限在字段旁就标红。'),
        previewBody)

      // 发布记录 + 导出历史：把 exports[] / records[] 从只读后端字段变成能对账的界面
      const recordsCount = (view.records ?? []).filter(row => row.status === 'published' || row.url || row.note).length
      const ledgerPanel = h('div', {
        className: 'sd-pub-grid', role: 'tabpanel', id: 'sd-pub-panel', 'aria-label': '发布记录',
        style: { gridTemplateColumns: 'minmax(0,1fr)' },
      },
        h('div', { className: 'sd-pub-col' },
          h('div', { className: 'sd-pub-card' },
            h('div', { className: 'sd-pub-card-head' },
              h('span', { className: 'sd-pub-card-title' }, '发布记录'),
              h('span', { className: 'sd-pub-counter' }, recordsCount ? recordsCount + ' 条' : '还没有记录')),
            h('div', { className: 'sd-hint' }, '一个平台只留一条，重复保存会覆盖；链接只记在这台机器上。'),
            targets.length
              ? h('div', { style: { maxWidth: 860 } },
                targets.map(platformId => {
                  const record = recordsByPlatform.get(platformId)
                  const published = record?.status === 'published'
                  const busy = linkBusy === platformId
                  return h('div', { key: 'ledger-' + platformId, className: 'sd-pub-lrow' },
                    h('span', null, platformLabel(platformId)),
                    h('span', { className: 'sd-pub-chip', 'data-tone': published ? 'ok' : undefined },
                      published ? '已发布' : '待发布'),
                    h('input', {
                      className: 'sd-input', value: links[platformId] ?? '', spellCheck: false,
                      placeholder: '作品链接（可留空，发布后再补）',
                      disabled: saving || busy,
                      onChange: event => {
                        linksTouchedRef.current.add(platformId)
                        setLinks(prev => ({ ...prev, [platformId]: event.target.value }))
                      },
                    }),
                    h('div', { style: { display: 'flex', gap: 6, justifyContent: 'flex-end' } },
                      h('button', {
                        className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                        disabled: saving || busy, onClick: () => saveLink(platformId),
                      }, busy ? '保存中…' : '保存链接'),
                      h('button', {
                        className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                        disabled: saving || busy,
                        onClick: () => (published ? unmarkPublished(platformId) : markPublished(platformId)),
                      }, published ? '取消标记' : '标记已发布')))
                }))
              : h('div', { className: 'sd-hint' }, '这个体裁没有发布平台。'),
            h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 } },
              targets.map(platformId => h('button', {
                key: 'ledger-copy-' + platformId, className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                disabled: saving, onClick: () => doCopy(platformId),
              }, '复制 ' + platformLabel(platformId) + ' 文案'))),
            (view.records ?? []).some(row => row.metrics && Object.keys(row.metrics).length)
              ? h('div', { className: 'sd-hint' }, '记录里已经带了指标字段，但工作台没有平台数据回流；要看数据得自己导 records.json。')
              : null),
          h('div', { className: 'sd-pub-card' },
            h('div', { className: 'sd-pub-card-head' },
              h('span', { className: 'sd-pub-card-title' }, '导出历史'),
              h('span', { className: 'sd-pub-counter' }, (view.exports ?? []).length
                ? '共 ' + (view.exports ?? []).length + ' 次'
                : '还没导出过')),
            (view.exports ?? []).length
              ? h('div', { style: { display: 'flex', flexDirection: 'column' } },
                (view.exports ?? []).slice().reverse().map((row, index, all) => h('div', {
                  key: String(row.stamp) + index, className: 'sd-pub-lrow',
                  style: { gridTemplateColumns: 'minmax(0,1fr) auto' },
                },
                  h('div', { style: { minWidth: 0 } },
                    h('div', { className: 'sd-pub-lpath', title: row.dir }, row.dir),
                    h('div', { className: 'sd-hint' },
                      new Date(row.at).toLocaleString('zh-CN', { hour12: false })
                      + ' · ' + ((row.targets ?? []).map(platformLabel).join(' / ') || '未记录平台'))),
                  h('span', { className: 'sd-pub-chip' }, '第 ' + (all.length - index) + ' 次'))))
              : h('div', { className: 'sd-hint' }, '导出发布包后，这里会记下目录、时间和平台；导出包可以随时删，记录留着对账。'))))

      // 台账和文案页都会写 note（保存链接、标记发布），所以提示要放在切页之外
      const noteNode = note ? h('div', {
        className: note.tone === 'error' ? 'sd-pub-error' : note.tone === 'warn' ? 'sd-pub-note' : 'sd-pub-ok',
        style: { marginTop: 8, ...(note.tone === 'warn' ? { color: 'var(--dsw-alias-state-warn-primary)' } : null) },
      }, note.text) : null

      const paneSwitch = h('div', { className: 'sd-pub-switch', role: 'tablist', 'aria-label': '发布页视图' },
        [['copy', '文案与预览'], ['ledger', '发布记录' + (recordsCount ? ' · ' + recordsCount : '')]].map(([id, label]) => h('button', {
          key: id, type: 'button', role: 'tab',
          'aria-selected': pane === id ? 'true' : 'false',
          'data-on': pane === id ? '1' : '0',
          onClick: () => setPane(id),
        }, label)))

      return h(React.Fragment, null,
        head,
        paneSwitch,
        pane === 'ledger' ? h(React.Fragment, null, noteNode, ledgerPanel) : h(React.Fragment, null,
          platformTabs,
        noteNode,
        (generating || revising) && task ? h('div', { className: 'sd-pub-note', style: { marginTop: 6 } },
          (task.message || '正在处理…') + (task.total > 1 ? '（' + task.done + '/' + task.total + '）' : '')) : null,
        generating ? h('div', { className: 'sd-pub-note', style: { marginTop: 4, color: 'var(--dsw-alias-state-warn-primary)' } },
          '生成中：完成后会覆盖「' + platformLabel(activePlatform) + '」当前文案，先别改输入框。') : null,
        revising ? h('div', { className: 'sd-pub-note', style: { marginTop: 4, color: 'var(--dsw-alias-state-warn-primary)' } },
          '修订提案生成中：结果先预览，采用后才会写回文案。') : null,
        taskRunning && !generating && !revising
          ? h('div', { className: 'sd-pub-note', style: { marginTop: 4, color: 'var(--dsw-alias-state-warn-primary)' } },
            '项目正在跑任务，发布页文案暂时只能看不能改，等任务结束再编辑。')
          : null,
        !task?.running && task?.error && (task.kind === 'publish-copy' || task.kind === 'publish-revise')
          ? h('div', { className: 'sd-pub-error', style: { marginTop: 6 } }, '处理失败：' + task.error)
          : null,
        copyNote ? h('div', { className: 'sd-pub-ok', style: { marginTop: 6 } }, copyNote) : null,
        h('div', {
          className: 'sd-pub-grid', role: 'tabpanel', id: 'sd-pub-panel',
          'aria-label': platformLabel(activePlatform) + ' 发布页',
        },
          h('div', { className: 'sd-pub-col' },
            activePlatform === 'xiaohongshu' ? xhsCard
              : activePlatform === 'x' ? xCard
                : activePlatform === 'bilibili' ? biliCard : ytCard,
            guideCard),
          h('div', { className: 'sd-pub-col' },
            previewCard,
            activePlatform === 'xiaohongshu' && verticalNeeded ? verticalCard : null,
            activePlatform === 'xiaohongshu' ? coverCard
              : activePlatform === 'youtube' ? youtubeCoverCard
                : activePlatform === 'bilibili' ? biliCoverCard : null,
            activePlatform === 'xiaohongshu' ? cardsCard : null,
            checksCard,
            exportCard))),
        proposalModal,
        feedbackModal,
        historyModal,
        h('div', { className: 'sd-pub-foot' },
          h('span', null, '发布包写到项目 exports/ 目录，可随时删除'),
          h('span', null, '数据只在本机 · 不上传云端')))
    }

    /**
     * 体检结果：错误在前，每条带「去改」跳到对应段落。
     * 判据在 Host 的 src/checks.js，这里只负责展示，不在前端重算。
     */
    function AuditDialog({ result, error, onClose, onJump }) {
      const boxRef = useRef(null)
      useDialog(onClose, boxRef)
      const issues = result?.issues ?? []
      const order = { error: 0, warn: 1, info: 2 }
      const sorted = [...issues].sort((a, b) => (order[a.level] ?? 3) - (order[b.level] ?? 3))
      const counts = result?.counts ?? { error: 0, warn: 0, info: 0 }
      return h('div', { className: 'sd-mask', ...maskHandlers(onClose) },
        h('div', {
          className: 'sd-dialog', role: 'dialog', 'aria-label': '稿子体检', 'aria-modal': 'true',
          ref: boxRef, style: { width: 'min(620px,94vw)' },
        },
          h('h3', null, '稿子体检'),
          h('div', { className: 'sd-hint', style: { marginTop: 4 } },
            error || `判据 ${result?.version ?? ''} · ${counts.error} 处错误 / ${counts.warn} 处提醒 / ${counts.info} 条建议`),
          error
            ? null
            : sorted.length
              ? h('div', { className: 'sd-audit-list' }, sorted.map((issue, index) => h('div', { key: index, className: 'sd-audit-row' },
                h('span', { className: 'sd-audit-dot', 'data-level': issue.level }),
                h('div', { className: 'sd-audit-main' },
                  h('div', { className: 'sd-audit-title' },
                    issue.segmentNo ? `第 ${issue.segmentNo} 段 · ` : '', issue.title),
                  h('div', { className: 'sd-audit-detail' }, issue.detail),
                  issue.hint ? h('div', { className: 'sd-audit-hint' }, '→ ' + issue.hint) : null),
                issue.segmentId
                  ? h('button', {
                    className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                    onClick: () => onJump(issue),
                  }, '去改')
                  : null)))
              : h('div', { className: 'sd-hint', style: { padding: '14px 0' } }, '没发现问题，可以往下走了。'),
          h('div', { className: 'sd-dialog-foot' },
            h('button', { className: 'sd-btn', 'data-kind': 'primary', type: 'button', onClick: onClose }, '关闭'))))
    }

    // ------------------------------------------------------------------ 分段卡片

    /** mode：script 改字、voice 听音、image 看图。只显示这一页用得上的控件。 */
    function SegmentCard({ item, seg, mode, disabled, onAction, onReload, onZoom }) {
      const [text, setText] = useState(seg.text)
      const [prompt, setPrompt] = useState(seg.imagePrompt)
      const [note, setNote] = useState('')
      // 每句一条提示词：点图下的「提示词」打开，改完只重画这一张
      const [editShotId, setEditShotId] = useState(null)
      const [promptDraft, setPromptDraft] = useState('')
      const [rewritingId, setRewritingId] = useState(null)
      const [saveError, setSaveError] = useState(null)
      const dirty = mode === 'script' && (text !== seg.text || prompt !== seg.imagePrompt)
      // 图页没有保存按钮：输入框里的提示词和上次保存的不同，就还算未保存
      const imageDirty = mode === 'image' && prompt !== seg.imagePrompt
      const shots = Array.isArray(seg.shots) ? seg.shots : []
      const hasShots = shots.length > 0
      const editingShot = editShotId ? shots.find(shot => shot.id === editShotId) ?? null : null
      // 优先用结构化的 shot.prompt（干净的五段正文），老数据没有它才退回 lastPrompt；
      // lastPrompt 是上次真正发出去的整条（含风格后缀与画幅），更适合排查而不是编辑。
      const isStructuredPrompt = value => /(^|\n)(Frame|Subject|Environment|Foreground|Light):/i.test(String(value ?? ''))
      const shotPromptText = shot => {
        const own = String(shot.prompt ?? '').trim()
        const last = String(shot.lastPrompt ?? '').trim()
        if (isStructuredPrompt(own)) return own
        if (isStructuredPrompt(last)) return last
        return own || last || seg.imagePrompt || shot.text || ''
      }

      useEffect(() => { setText(seg.text) }, [seg.text])
      useEffect(() => { setPrompt(seg.imagePrompt) }, [seg.imagePrompt])

      const save = useCallback(async () => {
        if (!dirty) return
        try {
          // 只提交本段，避免两段连着保存时用旧快照盖掉前一段的改动
          await post('segments', { id: item.id, segment: { id: seg.id, text, imagePrompt: prompt } })
          setSaveError(null)
          await onReload()
        } catch (err) {
          // 保存失败时保留输入，不闪回旧稿；但错误得让用户看见
          setSaveError('保存失败：' + err.message + '，请重试')
        }
      }, [dirty, item, seg.id, text, prompt, onReload])

      const toggleImageLock = async () => {
        // 无图但锁定了的历史脏状态也要允许解锁，否则这段永远补不出图
        if (disabled || (!seg.imagePath && !seg.imageLocked)) return
        try {
          await post('segments', {
            id: item.id,
            segment: { id: seg.id, imageLocked: !seg.imageLocked },
          })
          setSaveError(null)
          await onReload()
        } catch (err) {
          setSaveError('保存锁定状态失败：' + err.message)
        }
      }

      const rewritePrompt = async shot => {
        if (disabled || seg.imageLocked || rewritingId) return
        setRewritingId(shot.id)
        setSaveError(null)
        try {
          const result = await post('shot/prompt', {
            id: item.id, segId: seg.id, shotId: shot.id,
          }, { timeoutMs: 180000 })
          setEditShotId(shot.id)
          setPromptDraft(result.prompt)
          await onReload()
        } catch (err) {
          setSaveError('重写提示词失败：' + err.message)
        } finally {
          setRewritingId(null)
        }
      }

      const voiced = Boolean(seg.audioPath && seg.audioSecs > 0)
      return h('div', { className: 'sd-card', 'data-mode': mode, 'data-seg': seg.id },
        // 图只在分镜图页出现：稿子页、旁白页只管自己的事，不渲染缩略图也不占位。
        // 分镜图页保留「无图」空位——那页就是管图的，没画出来得看得见。
        mode !== 'image'
          ? null
          : hasShots
            ? h('div', { className: 'sd-shotstrip' }, shots.map(shot => h('div', { key: shot.id, className: 'sd-shotcard' },
              shot.imagePath
                ? h('img', {
                  className: 'sd-shotimg',
                  src: mediaUrl(item.id, shot.imagePath, shot.imageAt),
                  alt: `第 ${seg.idx + 1} 段第 ${shot.idx + 1} 句`,
                  title: '点开看大图',
                  onClick: () => onZoom?.(shot),
                })
                : h('div', { className: 'sd-shotempty' }, '无图'),
              h('div', { className: 'sd-shottext', title: shot.text }, shot.text),
              h('div', { className: 'sd-shotbtns' },
                h('button', {
                  className: 'sd-btn sd-shotbtn',
                  'data-kind': shot.imagePath ? 'ghost' : 'primary',
                  type: 'button',
                  disabled: disabled || seg.imageLocked,
                  title: '用原提示词直接重画这一张',
                  onClick: () => onAction('image/shot', { id: item.id, segId: seg.id, shotId: shot.id }, null),
                }, shot.imagePath ? '重出' : '出图'),
                h('button', {
                  className: 'sd-btn sd-shotbtn',
                  'data-kind': shot.needsRepair ? 'primary' : 'ghost',
                  type: 'button',
                  disabled: disabled || seg.imageLocked || Boolean(rewritingId),
                  title: '让模型按这一句重新写画面描述；写好后可先看，再决定重画',
                  onClick: () => rewritePrompt(shot),
                }, rewritingId === shot.id ? '重写中' : '重写'),
                h('button', {
                  className: 'sd-btn sd-shotbtn',
                  'data-kind': editingShot?.id === shot.id ? 'primary' : 'ghost',
                  type: 'button',
                  disabled,
                  title: '查看并修改这一张的画面描述',
                  onClick: () => {
                    if (editingShot?.id === shot.id) { setEditShotId(null); return }
                    setEditShotId(shot.id)
                    setPromptDraft(shotPromptText(shot))
                  },
                }, '提示词')),
              shot.needsRepair
                ? h('div', { className: 'sd-shotwarn', title: '这一句的提示词过简或还是旁白兜底，建议先点「重写」再出图' }, '词待修')
                : null)))
            : seg.imagePath
              ? h('img', {
                className: onZoom ? 'sd-thumb sd-imgzoom' : 'sd-thumb',
                src: mediaUrl(item.id, seg.imagePath, seg.imageAt),
                alt: `第 ${seg.idx + 1} 段画面`,
                title: onZoom ? '点开看大图' : undefined,
                onClick: () => onZoom?.(null),
              })
              : h('div', { className: 'sd-thumb-empty' }, '无图'),
        // 每张图自己的提示词：点图下「提示词」展开，改完只重画这一张。
        mode === 'image' && editingShot
          ? h('div', { className: 'sd-shotprompt' },
            h('div', { className: 'sd-hint', title: editingShot.text },
              `第 ${editingShot.idx + 1} 句 · 这张图的画面描述（改完只重画这一张；风格后缀与画幅由程序追加）`),
            h('textarea', {
              className: 'sd-readprompt sd-editable',
              value: promptDraft, rows: 3,
              placeholder: '这一张的画面描述',
              'aria-label': `第 ${seg.idx + 1} 段第 ${editingShot.idx + 1} 句的提示词`,
              onChange: event => setPromptDraft(event.target.value),
            }),
            h('div', { className: 'sd-card-foot', style: { marginTop: 6 } },
              h('button', {
                className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                disabled: disabled || seg.imageLocked || !promptDraft.trim(),
                onClick: () => {
                  onAction('image/shot', {
                    id: item.id, segId: seg.id, shotId: editingShot.id, prompt: promptDraft,
                  }, null)
                  setEditShotId(null)
                },
              }, `按新提示词重画第 ${editingShot.idx + 1} 句`),
              h('button', {
                className: 'sd-btn', type: 'button',
                disabled: disabled || seg.imageLocked || Boolean(rewritingId),
                title: '让模型按这一句重新写一版，写好后仍可修改',
                onClick: () => rewritePrompt(editingShot),
              }, rewritingId === editingShot.id ? '重写中…' : '重新生成提示词'),
              h('button', {
                className: 'sd-btn', type: 'button',
                onClick: () => setEditShotId(null),
              }, '取消')))
          : null,
        // 候选图：同一段一次出几张，挑一张定稿。一句一镜没有「段图」概念，先不显示。
        mode !== 'image' || hasShots
          ? null
          : h('div', { className: 'sd-cand-block' },
            h('button', {
              className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
              style: { fontSize: 11, padding: '2px 8px' },
              disabled,
              onClick: () => onAction('image/candidates', { id: item.id, segId: seg.id, count: 4 }, null),
            }, (seg.candidates ?? []).length ? '再出 4 张' : '出 4 张候选'),
            (seg.candidates ?? []).length
              ? h('div', { className: 'sd-anchor-thumbs', style: { marginTop: 6 } },
                seg.candidates.map(cand => h('button', {
                  key: cand.path, type: 'button', className: 'sd-anchor-thumb',
                  title: `seed ${cand.seed}`,
                  onClick: async () => {
                    try {
                      await post('image/pick', { id: item.id, segId: seg.id, path: cand.path })
                      await onReload()
                    } catch (err) {
                      setSaveError('选定失败：' + err.message)
                    }
                  },
                }, h('img', { src: mediaUrl(item.id, cand.path), alt: `候选 ${cand.seed}` }))))
              : null),
        h('div', { className: 'sd-card-main' },
          h('div', { className: 'sd-card-top' },
            h('span', { className: 'sd-idx' }, String(seg.idx + 1).padStart(2, '0')),
            voiced ? h('span', { className: 'sd-tag', 'data-tone': 'ok' }, formatSecs(seg.audioSecs)) : h('span', { className: 'sd-tag', 'data-tone': 'warn' }, '未配音'),
            // 「未出图」同样是分镜图页的事，别的页不挂这个状态
            mode === 'image' && !seg.imagePath ? h('span', { className: 'sd-tag', 'data-tone': 'warn' }, '未出图') : null,
            mode === 'image' && hasShots ? h('span', { className: 'sd-tag' }, `${shots.length} 句`) : null,
            mode === 'image' && seg.imageLocked ? h('span', { className: 'sd-tag', 'data-tone': 'ok' }, '已锁定') : null,
            dirty || imageDirty ? h('span', { className: 'sd-tag' }, '未保存') : null,
            seg.error ? h('span', { className: 'sd-tag', 'data-tone': 'warn', title: seg.error }, '出错了') : null),

          mode === 'script'
            ? h(React.Fragment, null,
              h('textarea', {
                className: 'sd-text', value: text, rows: 3,
                onChange: event => setText(event.target.value),
                onBlur: save,
                'aria-label': `第 ${seg.idx + 1} 段旁白`,
              }),
              h('textarea', {
                className: 'sd-prompt', value: prompt, rows: 2, placeholder: '这一段的画面描述',
                onChange: event => setPrompt(event.target.value),
                onBlur: save,
                'aria-label': `第 ${seg.idx + 1} 段画面描述`,
              }))
            : h('div', { className: 'sd-readtext' }, seg.text),

          mode === 'image' && hasShots
            ? h('div', { className: 'sd-hint' }, '画面按句生成；点某句的「提示词」可以看并改这张图的画面描述，再只重画这一张；风格后缀由程序追加。')
            : mode === 'image'
            ? h('textarea', {
              className: 'sd-readprompt sd-editable',
              value: prompt, rows: 3,
              placeholder: '这一段的画面描述，直接改，离开输入框保存',
              onChange: event => setPrompt(event.target.value),
              onBlur: async () => {
                if (prompt === seg.imagePrompt) return
                try {
                  await post('segments', { id: item.id, segment: { id: seg.id, imagePrompt: prompt } })
                  setSaveError(null)
                  await onReload()
                } catch (err) {
                  // 失败也保留「未保存」提示，别让用户以为已经存上了
                  setSaveError('保存失败：' + err.message + '，请重试')
                }
              },
            })
            : null,

          // 把真正发给模型的提示词摊开，方便核对意见有没有被用上
          mode === 'image' && seg.lastPrompt
            ? h('details', { className: 'sd-lastprompt' },
              h('summary', null, '上次发给模型的画面描述（不含风格后缀与画幅）'),
              h('div', null, seg.lastPrompt))
            : null,

          mode === 'image'
            ? h('div', { className: 'sd-fixrow' },
              h('input', {
                className: 'sd-input', value: note, spellCheck: false,
                placeholder: '这张哪里不对？例：太暗、人物太年轻、要更空旷',
                onChange: event => setNote(event.target.value),
                onKeyDown: event => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    onAction('image', { id: item.id, only: [seg.id], note }, null)
                    setNote('')
                  }
                },
              }),
              h('button', {
                className: 'sd-btn', 'data-kind': seg.imagePath ? undefined : 'primary', type: 'button',
                disabled: disabled || (seg.imageLocked && Boolean(seg.imagePath)) || (!seg.imagePrompt && !seg.text),
                onClick: () => {
                  onAction('image', { id: item.id, only: [seg.id], note }, null)
                  setNote('')
                },
              }, seg.imageLocked ? '已锁定' : hasShots
                ? (shots.some(shot => shot.imagePath) ? `重出本段 ${shots.length} 张` : `出本段 ${shots.length} 张`)
                : seg.imagePath ? '按这条重出图' : '出这一张'))
            : null,

          seg.error
            ? h('div', { className: 'sd-hint', style: { marginTop: 6, color: 'var(--dsw-alias-state-warn-primary)', wordBreak: 'break-word' } }, seg.error)
            : null,

          saveError
            ? h('div', { className: 'sd-hint', style: { marginTop: 6, color: 'var(--dsw-alias-state-error-primary)', wordBreak: 'break-word' } }, saveError)
            : null,

          mode === 'image' && hasShots
            ? h('div', { className: 'sd-hint', style: { marginTop: 4, opacity: .7 } }, `本段 ${shots.length} 句 → ${shots.filter(shot => shot.imagePath).length} 张图`)
            : mode === 'image' && seg.imageSize
              ? h('div', { className: 'sd-hint', style: { marginTop: 4, opacity: .7 } }, `实际尺寸 ${seg.imageSize}`)
              : null,

          h('div', { className: 'sd-card-foot' },
            mode !== 'image' && seg.audioPath
              ? h('audio', { className: 'sd-audio', controls: true, preload: 'none', src: mediaUrl(item.id, seg.audioPath) })
              : null,
            h('span', { style: { flex: 1 } }),
            mode !== 'image'
              ? h('button', {
                className: 'sd-btn', 'data-kind': 'ghost', disabled,
                onClick: () => onAction('tts', { id: item.id, only: [seg.id] }, null),
              }, seg.audioPath ? '重配音' : '配音')
              : h('button', {
                className: 'sd-btn', 'data-kind': 'ghost',
                disabled: disabled || (!seg.imagePath && !seg.imageLocked),
                onClick: toggleImageLock,
              }, seg.imageLocked ? '解锁这张' : '锁定这张'),
            null)))
    }

    // ------------------------------------------------------------------ 新建

    /** 系列自身的共享设置。每集仍是独立项目，这里只决定新建分集的默认值。 */
    /**
     * 系列弹窗：只写「题」这一层——名字、一句话、母题。
     * 尺寸/语言/时长/结构不在这里，它们属于通道（SeriesDialog）。
     */
    function GroupDialog({ initial = null, error = null, onClose, onSave }) {
      const [name, setName] = useState(initial?.name ?? '')
      const [brief, setBrief] = useState(initial?.brief ?? '')
      const [motif, setMotif] = useState(initial?.motif ?? '')
      const [busy, setBusy] = useState(false)
      const [formError, setFormError] = useState(null)
      const boxRef = useRef(null)
      useDialog(onClose, boxRef)
      const submit = async () => {
        if (!name.trim()) { setFormError('先写系列名'); return }
        setBusy(true)
        setFormError(null)
        try {
          await onSave({ name: name.trim(), brief: brief.trim(), motif: motif.trim() })
        } catch (err) {
          setFormError(err.message)
        } finally {
          setBusy(false)
        }
      }
      return h('div', { className: 'sd-mask', ...maskHandlers(onClose) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': initial ? '系列设置' : '新建系列', 'aria-modal': 'true', ref: boxRef },
          h('h3', null, initial ? '系列设置' : '新建系列'),
          h('div', { className: 'sd-hint' }, '系列是「题」这一层：一句话和母题跨通道共用；尺寸、语言、时长、结构留给通道。'),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-group-name' }, '系列名'),
            h('input', {
              id: 'sd-group-name', className: 'sd-input', value: name, autoFocus: true,
              placeholder: '例：走到今天',
              onChange: event => setName(event.target.value),
            })),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-group-brief' }, '一句话'),
            h('input', {
              id: 'sd-group-brief', className: 'sd-input', value: brief,
              placeholder: '例：阿里巴巴从 1999 到今天：一个人、一个时代、182 亿。',
              onChange: event => setBrief(event.target.value),
            })),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-group-motif' }, '母题'),
            h('input', {
              id: 'sd-group-motif', className: 'sd-input', value: motif,
              placeholder: '例：一张桌子、一笔账、一群人',
              onChange: event => setMotif(event.target.value),
            })),
          (error || formError) ? h('div', { className: 'sd-error' }, error || formError) : null,
          h('div', { className: 'sd-dialog-foot' },
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: onClose, disabled: busy }, '取消'),
            h('button', { className: 'sd-btn', 'data-kind': 'primary', type: 'button', onClick: submit, disabled: busy },
              busy ? '正在保存…' : (initial ? '保存系列' : '建系列')))))
    }

    /**
     * 通道弹窗：一条通道 = 一个平台上的规格（尺寸/语言/时长/结构/画风）。
     * 从系列页「＋加通道」进来时带 groupContext，名字预填「系列名｜」，平台默认 B站。
     */
    function SeriesDialog({ initial = null, groupContext = null, error = null, onClose, onSave, styles = [], structures = [] }) {
      const [name, setName] = useState(initial?.name ?? (groupContext ? `${groupContext.name}｜` : ''))
      const [platform, setPlatform] = useState(
        initial?.platform ?? (groupContext ? 'bilibili' : 'other'),
      )
      const [brief, setBrief] = useState(initial?.brief ?? '')
      const [motif, setMotif] = useState(initial?.motif ?? '')
      const [format, setFormat] = useState(initial?.format === 'short' ? 'short' : 'long')
      const [minutes, setMinutes] = useState(String(initial?.targetMinutes ?? 14))
      const [structure, setStructure] = useState(initial?.structure || 'thesis')
      const [visualStyle, setVisualStyle] = useState(initial?.visualStyle || 'flatExplain')
      const [language, setLanguage] = useState(initial?.language === 'en' ? 'en' : 'zh')
      const [aspect, setAspect] = useState(
        initial?.height >= initial?.width && initial?.width ? '1080x1920' : '1920x1080',
      )
      const [busy, setBusy] = useState(false)
      const [formError, setFormError] = useState(null)
      const boxRef = useRef(null)
      useDialog(onClose, boxRef)
      const submit = async () => {
        if (!name.trim()) { setFormError('先写系列名'); return }
        const [width, height] = aspect.split('x').map(Number)
        setBusy(true)
        setFormError(null)
        try {
          await onSave({
            name: name.trim(),
            platform,
            brief: brief.trim() || (groupContext?.brief ?? ''),
            motif: motif.trim() || (groupContext?.motif ?? ''),
            format,
            targetMinutes: Number(minutes) || 14,
            structure: format === 'long' ? structure : '',
            segmentSeconds: format === 'long' ? 90 : 20,
            visualStyle,
            width,
            height,
            language,
          })
        } catch (err) {
          setFormError(err.message)
        } finally {
          setBusy(false)
        }
      }
      const addingToGroup = Boolean(groupContext)
      return h('div', { className: 'sd-mask', ...maskHandlers(onClose) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': initial ? '通道设置' : '新建通道', 'aria-modal': 'true', ref: boxRef },
          h('h3', null, initial ? '通道设置' : addingToGroup ? '加一条通道' : '新建通道'),
          h('div', { className: 'sd-hint' }, addingToGroup
            ? `加到「${groupContext.name}」里：一条通道 = 一个平台的一整套规格，尺寸、语言、时长、结构只影响这条通道。`
            : '一条通道 = 一个平台的一整套规格；同一个题在 B站、YouTube、小红书 各建一条。'),
          h('div', { className: 'sd-field' },
            h('label', null, '发布通道'),
            h('div', { className: 'sd-dur' }, Object.entries(CHANNEL_META).map(([value, meta]) => h('button', {
              key: value, className: 'sd-dur-chip', type: 'button',
              'data-on': platform === value ? '1' : '0',
              onClick: () => {
                setPlatform(value)
                // 名字还在默认前缀时跟着通道改，省得手打一遍
                if (addingToGroup && (!name.trim() || name.trim() === `${groupContext.name}｜`)) {
                  setName(`${groupContext.name}｜${meta.label}`)
                }
              },
            }, meta.label)))),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-series-name' }, '通道名'),
            h('input', {
              id: 'sd-series-name', className: 'sd-input', value: name, autoFocus: true,
              placeholder: addingToGroup ? `例：${groupContext.name}｜YouTube` : '例：机器来了以后｜B站完整版',
              onChange: event => setName(event.target.value),
            })),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-series-brief' }, '一句话格式'),
            h('input', {
              id: 'sd-series-brief', className: 'sd-input', value: brief,
              placeholder: addingToGroup ? '留空就跟系列用同一句' : '例：机器出现后，消失的是什么？',
              onChange: event => setBrief(event.target.value),
            })),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-series-motif' }, '贯穿意象'),
            h('input', {
              id: 'sd-series-motif', className: 'sd-input', value: motif,
              placeholder: addingToGroup ? '留空就跟系列用同一个' : '例：手、工具与机器',
              onChange: event => setMotif(event.target.value),
            })),
          h('div', { className: 'sd-field' },
            h('label', null, '默认体裁'),
            h('div', { className: 'sd-dur' },
              [['long', '长解说'], ['short', '短视频']].map(([value, label]) => h('button', {
                key: value, className: 'sd-dur-chip', type: 'button',
                'data-on': format === value ? '1' : '0',
                onClick: () => setFormat(value),
              }, label)))),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-series-minutes' }, '默认时长'),
            h('div', { className: 'sd-dur' },
              [10, 12, 14, 16, 18, 20].map(n => h('button', {
                key: n, className: 'sd-dur-chip', type: 'button',
                'data-on': Number(minutes) === n ? '1' : '0',
                onClick: () => setMinutes(String(n)),
              }, `${n} 分`)),
              h('input', {
                id: 'sd-series-minutes', className: 'sd-input sd-dur-input', type: 'number', min: 1, max: 30,
                value: minutes, onChange: event => setMinutes(event.target.value),
              }))),
          format === 'long' ? h('div', { className: 'sd-field' },
            h('label', null, '默认结构'),
            h('div', { className: 'sd-dur' },
              (structures.length ? structures : DEFAULT_STRUCTURES).map(row => h('button', {
                key: row.id, className: 'sd-dur-chip', type: 'button',
                'data-on': structure === row.id ? '1' : '0',
                title: row.note ?? '',
                onClick: () => setStructure(row.id),
              }, row.label)))) : null,
          h('div', { className: 'sd-field' },
            h('label', null, '默认画面风格'),
            h('select', {
              className: 'sd-select', value: visualStyle,
              onChange: event => setVisualStyle(event.target.value),
            }, (styles.length ? styles : [{ id: 'flatExplain', label: '扁平解说' }])
              .map(row => h('option', { key: row.id, value: row.id }, row.label)))),
          h('div', { className: 'sd-field' },
            h('label', null, '默认画幅'),
            h('div', { className: 'sd-dur' },
              [['1920x1080', '16:9 横屏'], ['1080x1920', '9:16 竖屏']].map(([value, label]) => h('button', {
                key: value, className: 'sd-dur-chip', type: 'button',
                'data-on': aspect === value ? '1' : '0',
                onClick: () => setAspect(value),
              }, label)))),
          h('div', { className: 'sd-field' },
            h('label', null, '默认语言'),
            h('div', { className: 'sd-dur' },
              [['zh', '中文'], ['en', 'English']].map(([value, label]) => h('button', {
                key: value, className: 'sd-dur-chip', type: 'button',
                'data-on': language === value ? '1' : '0',
                onClick: () => setLanguage(value),
              }, label)))),
          (error || formError) ? h('div', { className: 'sd-error' }, error || formError) : null,
          h('div', { className: 'sd-dialog-foot' },
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: onClose, disabled: busy }, '取消'),
            h('button', { className: 'sd-btn', 'data-kind': 'primary', type: 'button', onClick: submit, disabled: busy },
              busy ? '正在保存…' : '保存系列'))))
    }

    function AttachProjectDialog({ series, items = [], onClose, onAttach }) {
      const boxRef = useRef(null)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      useDialog(onClose, boxRef)
      const attach = async itemId => {
        setBusy(true)
        setError(null)
        try {
          await onAttach(itemId)
        } catch (err) {
          setError(err.message)
        } finally {
          setBusy(false)
        }
      }
      return h('div', { className: 'sd-mask', ...maskHandlers(onClose) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': '导入已有项目', 'aria-modal': 'true', ref: boxRef },
          h('h3', null, `导入到「${series.name}」`),
          h('div', { className: 'sd-hint' }, '只改变归属，不移动文件，也不会清掉已有稿子或成片。'),
          items.length
            ? h('div', { className: 'sd-attach-list' }, items.map(item => h('div', { key: item.id, className: 'sd-rowitem' },
              h('span', { className: 'sd-rowitem-t' }, item.title || '未命名'),
              h('span', { className: 'sd-rowitem-m' }, item.stageLabel || item.stage || '草稿'),
              h('button', { className: 'sd-btn', 'data-kind': 'primary', type: 'button', disabled: busy, onClick: () => attach(item.id) }, '加入系列'))))
            : h('div', { className: 'sd-home-empty' }, '没有可导入的单条项目。'),
          error ? h('div', { className: 'sd-error' }, error) : null,
          h('div', { className: 'sd-dialog-foot' },
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: onClose, disabled: busy }, '关闭'))))
    }

    function NewDialog({ error, onClose, onCreate, initialTopic = '', initialIdea = null, initialSeries = null, styles = [], structures = [] }) {
      // 从选题池带过来的题：预填体裁/时长/结构/语言，别让用户再选一遍
      const initialLong = initialIdea?.format === 'long' || Boolean(initialIdea?.structure) || Boolean(initialIdea?.chapters?.length) || initialSeries?.format === 'long'
      const [topic, setTopic] = useState(initialIdea?.title || initialTopic)
      const [minutes, setMinutes] = useState(initialIdea?.minutes
        ? String(initialIdea.minutes)
        : String(initialSeries?.targetMinutes || (initialLong ? '18' : '5')))
      // 语言从立项就定：它决定写稿、配音指令和字幕口径，后面再改等于重做
      const [language, setLanguage] = useState((initialIdea?.language || initialSeries?.language) === 'en' ? 'en' : 'zh')
      // 画面节奏：一段多少秒 = 画面多久换一次。15 秒偏快，40 秒偏慢
      const [segSeconds, setSegSeconds] = useState(initialSeries?.segmentSeconds || (initialLong ? 90 : 20))
      // 画面风格与比例也是「这部片子长什么样」，跟着项目定
      const [visualStyle, setVisualStyle] = useState(initialSeries?.visualStyle || 'cinematic')
      const [aspect, setAspect] = useState(initialSeries
        ? `${initialSeries.width}x${initialSeries.height}`
        : (initialLong ? '1920x1080' : '1080x1920'))
      // 体裁：短视频一次写完；长解说先搭大纲再逐章扩写，节奏、画幅、时长都另有一套默认
      const [format, setFormat] = useState(initialLong ? 'long' : 'short')
      // 长解说的结构只在创建时定；生成大纲后只读
      const [structure, setStructure] = useState(initialIdea?.structure || initialSeries?.structure || 'entireHistory')
      // 时长不再默认 5 分钟：题目输完后按它估一个，用户可改
      const [durAdvice, setDurAdvice] = useState(null)
      const [durBusy, setDurBusy] = useState(false)
      const [rawText, setRawText] = useState('')
      const [showRaw, setShowRaw] = useState(false)
      const [busy, setBusy] = useState(false)
      const [formError, setFormError] = useState(null)
      const boxRef = useRef(null)
      const askedRef = useRef('')
      const touchedRef = useRef(Boolean(initialIdea?.minutes))
      // 回车/连点可能在建项目请求返回前触发两次：用 ref 锁住，state 在极端连发下不够快
      const submitLockRef = useRef(false)
      // 时长建议请求的序号：晚回来的旧题建议不能覆盖新题
      const durSeqRef = useRef(0)
      useDialog(onClose, boxRef)

      // 停止输入 1.2 秒后估一次；同一题目不重复问；用户手动改过就不再覆盖
      useEffect(() => {
        const seq = ++durSeqRef.current
        const text = topic.trim()
        if (text.length < 2 || text === askedRef.current) {
          setDurBusy(false)
          return undefined
        }
        const timer = setTimeout(async () => {
          askedRef.current = text
          setDurBusy(true)
          try {
            const out = await post('topic/suggest', { topic: text })
            // 题目已经改了：旧建议（包括默认时长）不能覆盖新题的
            if (seq !== durSeqRef.current) return
            setDurAdvice(out)
            if (!touchedRef.current && out?.minutes) setMinutes(String(out.minutes))
          } catch {
            // 估不出来就维持原值，不挡建项目
          } finally {
            if (seq === durSeqRef.current) setDurBusy(false)
          }
        }, 1200)
        return () => clearTimeout(timer)
      }, [topic])

      const pickMinutes = value => {
        touchedRef.current = true
        setMinutes(value)
      }

      const submit = async () => {
        if (submitLockRef.current) return
        if (!topic.trim()) { setFormError('先写一个主题'); return }
        submitLockRef.current = true
        setBusy(true)
        setFormError(null)
        try {
          const [aspectW, aspectH] = aspect.split('x').map(Number)
          await onCreate({
            topic: topic.trim(), targetMinutes: Number(minutes) || 5, rawText, language, format,
            structure: format === 'long' ? structure : undefined,
            segmentSeconds: segSeconds, visualStyle, width: aspectW, height: aspectH,
            // 新项目默认一句一镜；老项目没有 shotMode 仍按段出图
            shotMode: 'sentence',
            ...(initialSeries?.id ? { seriesId: initialSeries.id } : {}),
          })
        } catch (err) {
          setFormError(err.message)
        } finally {
          submitLockRef.current = false
          setBusy(false)
        }
      }

      return h('div', { className: 'sd-mask', ...maskHandlers(onClose) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': '新建项目', 'aria-modal': 'true', ref: boxRef },
          h('h3', null, initialSeries ? `添加分集 · ${initialSeries.name}` : '新建单条'),
          h('div', { className: 'sd-hint' }, '给一个主题就行。有现成材料就展开贴上，稿子会照着材料写。'),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-topic' }, '主题'),
            h('input', {
              id: 'sd-topic', className: 'sd-input', value: topic, autoFocus: true, disabled: busy,
              placeholder: '例：九子夺嫡 / 安史之乱 / 一场暴雨是怎么形成的',
              onChange: event => setTopic(event.target.value),
              onKeyDown: event => {
                if (event.key !== 'Enter') return
                // 中文输入法选词时的 Enter 是确认候选，不是提交（合成事件不带 isComposing，看原生事件）
                if (event.nativeEvent?.isComposing || event.keyCode === 229) return
                submit()
              },
            })),
          h('div', { className: 'sd-field' },
            h('label', { htmlFor: 'sd-minutes' }, '目标时长'),
            h('div', { className: 'sd-dur' },
              (format === 'long' ? [12, 14, 16, 18, 20] : [5, 8, 10, 15, 20]).map(n => h('button', {
                key: n, className: 'sd-dur-chip', type: 'button',
                'data-on': Number(minutes) === n ? '1' : '0',
                onClick: () => pickMinutes(String(n)),
              }, `${n} 分`)),
              h('input', {
                id: 'sd-minutes', className: 'sd-input sd-dur-input',
                type: 'number', min: 1, max: 30, value: minutes,
                onChange: event => pickMinutes(event.target.value),
              })),
            // 体裁决定后面几条默认：长解说要横屏、18 分钟、90 秒一章，选完直接带着走
            h('div', { className: 'sd-dur', style: { marginTop: 12 } },
              h('span', { className: 'sd-find-lb' }, '体裁'),
              [['short', '短视频'], ['long', '长解说']].map(([value, label]) => h('button', {
                key: value, className: 'sd-dur-chip', type: 'button',
                'data-on': format === value ? '1' : '0',
                onClick: () => {
                  setFormat(value)
                  if (value === 'long') {
                    touchedRef.current = true
                    setMinutes('18')
                    setAspect('1920x1080')
                    setSegSeconds(90)
                  } else {
                    setSegSeconds(20)
                    setAspect('1080x1920')
                  }
                },
              }, label)),
              h('span', { className: 'sd-dur-tip', style: { marginTop: 0, marginLeft: 6 } },
                format === 'long'
                  ? '12–30 分钟，先搭 10 章大纲再逐章写，一句一镜；默认 16:9'
                  : '1–10 分钟，一次写完；默认 9:16 竖屏')),
            format === 'long' ? h('div', { className: 'sd-dur', style: { marginTop: 12 } },
              h('span', { className: 'sd-find-lb' }, '结构'),
              (structures.length ? structures : DEFAULT_STRUCTURES).map(row => h('button', {
                key: row.id, className: 'sd-dur-chip', type: 'button',
                'data-on': structure === row.id ? '1' : '0',
                title: row.note ?? '',
                onClick: () => setStructure(row.id),
              }, row.label)),
              h('span', { className: 'sd-dur-tip', style: { marginTop: 0, marginLeft: 6 } },
                (structures.length ? structures : DEFAULT_STRUCTURES).find(row => row.id === structure)?.note ?? '')) : null,
            h('div', { className: 'sd-dur', style: { marginTop: 12 } },
              h('span', { className: 'sd-find-lb' }, '画面风格'),
              h('select', {
                className: 'sd-select', style: { width: 148 }, value: visualStyle,
                onChange: event => setVisualStyle(event.target.value),
              }, (styles.length ? styles : [{ id: 'cinematic', label: '电影写实' }])
                .map(row => h('option', { key: row.id, value: row.id }, row.label))),
              h('span', { className: 'sd-find-lb', style: { marginLeft: 10 } }, '比例'),
              [['1080x1920', '9:16 竖屏'], ['1920x1080', '16:9 横屏']].map(([value, label]) => h('button', {
                key: value, className: 'sd-dur-chip', type: 'button',
                'data-on': aspect === value ? '1' : '0',
                onClick: () => setAspect(value),
              }, label))),
            h('div', { className: 'sd-dur', style: { marginTop: 12 } },
              h('span', { className: 'sd-find-lb' }, '画面节奏'),
              (format === 'long' ? [[90, '90 秒/章']] : [[15, '15 秒'], [20, '20 秒'], [30, '30 秒'], [40, '40 秒']]).map(([value, label]) => h('button', {
                // 20 秒是推荐档：84 字讲清一个事件，画面 20 秒换一次
                key: value, className: 'sd-dur-chip', type: 'button',
                'data-on': segSeconds === value ? '1' : '0',
                onClick: () => setSegSeconds(value),
              }, label)),
              h('span', { className: 'sd-dur-tip', style: { marginTop: 0, marginLeft: 6 } },
                segSeconds <= 20 ? '画面换得勤，段落要短，稿子会碎一些'
                  : segSeconds >= 40 ? '画面换得慢，一段讲完一件事，适合长镜头叙事'
                    : '折中，一段能讲清一个转折')),
            h('div', { className: 'sd-dur', style: { marginTop: 12 } },
              h('span', { className: 'sd-find-lb' }, '语言'),
              [['zh', '中文'], ['en', 'English']].map(([value, label]) => h('button', {
                key: value, className: 'sd-dur-chip', type: 'button',
                'data-on': language === value ? '1' : '0',
                onClick: () => setLanguage(value),
              }, label)),
              h('span', { className: 'sd-dur-tip', style: { marginTop: 0, marginLeft: 6 } },
                language === 'en'
                  ? '稿子、配音、字幕都按英文走'
                  : '按中文写稿与配音')),
            durBusy
              ? h('div', { className: 'sd-dur-tip' }, '正在按题目估时长…')
              : durAdvice
                ? h('div', { className: 'sd-dur-tip' },
                  `建议 ${durAdvice.minutes} 分钟`,
                  durAdvice.reason ? ` · ${durAdvice.reason}` : '',
                  Number(minutes) !== durAdvice.minutes
                    ? h('button', {
                      className: 'sd-dur-redo', type: 'button',
                      onClick: () => pickMinutes(String(durAdvice.minutes)),
                    }, `用建议值 ${durAdvice.minutes}`)
                    : null)
                : null),
          h('div', { className: 'sd-field' },
            h('label', { style: { cursor: 'pointer', color: 'var(--dsw-alias-link)' }, onClick: () => setShowRaw(v => !v) },
              showRaw ? '收起原始材料' : '有原始材料？贴进来（可选）'),
            showRaw ? h('textarea', {
              className: 'sd-input sd-textarea', value: rawText,
              placeholder: '贴一段原文、笔记或资料。它会照着这份材料写，不照抄原句。',
              onChange: event => setRawText(event.target.value),
            }) : null),
          (error || formError) ? h('div', { className: 'sd-error' }, error || formError) : null,
          h('div', { className: 'sd-dialog-foot' },
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', onClick: onClose, disabled: busy }, '取消'),
            h('button', { className: 'sd-btn', 'data-kind': 'primary', onClick: submit, disabled: busy },
              busy ? '正在建…' : '建项目'))))
    }

    // ------------------------------------------------------------------ 设置

    /** 检测结果的一行小字：绿=通、红=不通、灰=还没测。 */
    function TestResult({ state }) {
      if (!state) return null
      const tone = state.busy ? 'var(--dsw-alias-label-tertiary)'
        : state.ok ? 'var(--dsw-alias-state-success-primary)'
          : 'var(--dsw-alias-state-error-primary)'
      return h('div', { className: 'sd-hint', style: { color: tone, marginTop: 6 } },
        `${state.busy ? '· ' : state.ok ? '✓ ' : '✕ '}${state.detail}`)
    }

    /** 按当前地址+模型反查是哪家服务商；改过地址就自然变成「自定义」。 */
    function presetIdOf(presets, endpoint, model) {
      const hit = (presets ?? []).find(row => row.endpoint === (endpoint ?? '') && (row.model ?? '') === (model ?? ''))
      return hit ? hit.id : 'custom'
    }

    /**
     * 遮罩关闭守卫：按下和松开都落在遮罩上才算「点空白关闭」。
     * 在对话框里按下、拖到遮罩上松开（编辑时框选文字很常见）不算，避免误关丢输入。
     */
    function maskHandlers(onClose) {
      let downOnMask = false
      let upOnMask = false
      return {
        onMouseDown: event => { downOnMask = event.target === event.currentTarget },
        onMouseUp: event => { upOnMask = event.target === event.currentTarget },
        onClick: event => {
          if (downOnMask && upOnMask && event.target === event.currentTarget) onClose()
        },
      }
    }

    /**
     * 弹窗通用交互：打开时把焦点放进第一个可操作控件，Esc 关闭，Tab 焦点圈在弹窗里。
     * onClose 用 ref 存：父组件每轮轮询都会重渲染，不能因此把焦点重置一遍。
     */
    function useDialog(onClose, boxRef) {
      const closeRef = useRef(onClose)
      closeRef.current = onClose
      useEffect(() => {
        const node = boxRef.current
        if (!node) return undefined
        const selector = 'button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]'
        const first = node.querySelector(selector)
        if (first) first.focus()
        const onKey = event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            closeRef.current?.()
            return
          }
          if (event.key !== 'Tab') return
          const rows = [...node.querySelectorAll(selector)].filter(row => row.offsetParent !== null)
          if (!rows.length) return
          const head = rows[0]
          const tail = rows[rows.length - 1]
          const active = document.activeElement
          if (event.shiftKey && (active === head || !node.contains(active))) {
            event.preventDefault()
            tail.focus()
          } else if (!event.shiftKey && (active === tail || !node.contains(active))) {
            event.preventDefault()
            head.focus()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [boxRef])
    }

    /** 删除前的确认。文案说清「进回收站还能找回」，免得用户以为是彻底删除。 */
    function ConfirmDelete({ item, days, error, onCancel, onConfirm, busy }) {
      const boxRef = useRef(null)
      useDialog(onCancel, boxRef)
      return h('div', { className: 'sd-mask', ...maskHandlers(onCancel) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': '删除项目', 'aria-modal': 'true', ref: boxRef, style: { width: 'min(420px,92vw)' } },
          h('h3', null, '删除这个项目？'),
          h('div', { className: 'sd-hint', style: { marginTop: 6, lineHeight: 1.8 } },
            '「', item.title || '未命名', '」会移进回收站，',
            h('b', null, `${days} 天内可以还原`),
            '，到期自动彻底删除。'),
          error ? h('div', { className: 'sd-error' }, error) : null,
          h('div', { className: 'sd-dialog-foot' },
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', type: 'button', onClick: onCancel, disabled: busy }, '取消'),
            h('button', {
              className: 'sd-btn', 'data-kind': 'primary', type: 'button', disabled: busy,
              style: { background: 'var(--dsw-alias-state-error-base, #c0392b)' },
              onClick: onConfirm,
            }, busy ? '删除中…' : '删除'))))
    }

    /** 回收站：列出来、能还原、也能提前彻底删。 */
    function TrashDialog({ onClose, onChanged }) {
      const [data, setData] = useState(null)
      const [busy, setBusy] = useState(null)
      const [error, setError] = useState(null)
      const boxRef = useRef(null)
      useDialog(onClose, boxRef)

      const load = useCallback(async () => {
        try {
          setData(await post('trash-list', {}))
          setError(null)
        } catch (err) {
          setError(err.message)
        }
      }, [])

      useEffect(() => { load() }, [load])

      const act = async (path, payload) => {
        setBusy(payload.id ?? 'all')
        try {
          await post(path, payload)
          await load()
          await onChanged()
        } catch (err) {
          setError(err.message)
        } finally {
          setBusy(null)
        }
      }

      const left = iso => {
        const ms = Date.parse(iso) - Date.now()
        if (!Number.isFinite(ms) || ms <= 0) return '即将删除'
        const days = Math.floor(ms / 86400_000)
        const hours = Math.floor((ms % 86400_000) / 3600_000)
        return days > 0 ? `还剩 ${days} 天` : `还剩 ${hours} 小时`
      }

      const items = data?.items ?? []

      return h('div', { className: 'sd-mask', ...maskHandlers(onClose) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': '回收站', 'aria-modal': 'true', ref: boxRef, style: { width: 'min(520px,94vw)' } },
          h('h3', null, '回收站'),
          h('div', { className: 'sd-hint', style: { marginTop: 4 } },
            `保留 ${data?.days ?? 7} 天，到期自动彻底删除。天数可在设置里改。`),
          error ? h('div', { className: 'sd-hint', style: { color: 'var(--dsw-alias-state-error-primary, #c0392b)', marginTop: 8 } }, error) : null,
          h('div', { style: { marginTop: 12 } },
            items.length
              ? items.map(row => h('div', { className: 'sd-trash-row', key: row.id },
                h('div', { className: 'sd-trash-main' },
                  h('div', { className: 'sd-trash-name' }, row.title || '未命名'),
                  h('div', { className: 'sd-trash-meta' }, `${row.segments} 段 · 删除于 ${String(row.deletedAt).slice(5, 16).replace('T', ' ')} · ${left(row.expiresAt)}`)),
                h('button', {
                  className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy !== null,
                  onClick: () => act('trash-restore', { id: row.id }),
                }, '还原'),
                h('button', {
                  className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy !== null,
                  style: { color: 'var(--dsw-alias-state-error-primary, #c0392b)' },
                  onClick: () => {
                    // 彻底删除不可恢复，必须先确认
                    if (!window.confirm(`彻底删除「${row.title || '未命名'}」？文件会从磁盘删掉，不可恢复。`)) return
                    act('trash-purge', { id: row.id })
                  },
                }, '彻底删除')))
              : h('div', { className: 'sd-hint', style: { padding: '14px 0' } }, '回收站是空的。')),
          h('div', { className: 'sd-dialog-foot' },
            items.length
              ? h('button', {
                className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy !== null,
                onClick: () => {
                  if (!window.confirm(`清空回收站？里面的 ${items.length} 个项目会被连文件一起删掉，不可恢复。`)) return
                  act('trash-purge', { all: true })
                },
              }, '清空回收站')
              : null,
            h('button', { className: 'sd-btn', 'data-kind': 'primary', type: 'button', onClick: onClose }, '关闭'))))
    }

    function SettingsDialog({ data, theme = 'warm', onTheme, onClose, onSaved }) {
      const settings = data.settings
      const [form, setForm] = useState(() => ({ ...settings }))
      const [ttsKey, setTtsKey] = useState('')
      const [imageKey, setImageKey] = useState('')
      const [coverKey, setCoverKey] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const [test, setTest] = useState({ image: null, cover: null, tts: null })
      const [tab, setTab] = useState('image')
      const [modelManual, setModelManual] = useState(false)

      const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }))
      const keyFor = target => (
        target === 'image' ? imageKey.trim()
          : target === 'cover' ? coverKey.trim()
            : ttsKey.trim()
      )

      // 有未保存改动时点遮罩/取消要先确认，别一声不吭把填的东西全丢了
      const dirty = useMemo(() => {
        const base = settings ?? {}
        const changed = Object.keys({ ...base, ...form }).some(key => JSON.stringify(form[key]) !== JSON.stringify(base[key]))
        return changed || Boolean(ttsKey.trim() || imageKey.trim() || coverKey.trim())
      }, [form, settings, ttsKey, imageKey, coverKey])
      const requestClose = useCallback(() => {
        if (!dirty || window.confirm('设置有改动还没保存，确定关闭？')) onClose()
      }, [dirty, onClose])
      const boxRef = useRef(null)
      useDialog(requestClose, boxRef)

      const imageModels = test.image?.models ?? []
      // 候选 = 服务端返回 + 当前值（图像模型常常不在 /models 里，当前值必须保住）
      const imageModelChoices = [...new Set([form.imageModel || '', ...imageModels].filter(Boolean))]
      const imagePresetId = presetIdOf(data.imagePresets, form.imageEndpoint, form.imageModel)
      const ttsPresetId = presetIdOf(data.ttsPresets, form.ttsEndpoint, form.ttsModel)
      // 当前预设支持哪些模型；选「自定义」时退回手填。已存的模型若不在列表里也带上，免得被悄悄改掉
      const ttsPresetModels = (data.ttsPresets ?? []).find(row => row.id === ttsPresetId)?.models ?? []
      const ttsModelChoices = ttsPresetModels.length
        ? [...new Set([form.ttsModel, ...ttsPresetModels].filter(Boolean))]
        : []
      const imagePreset = (data.imagePresets ?? []).find(row => row.id === imagePresetId)
      // 封面通道只有 MiniMax H3 一个预设；其余走自定义地址/模型
      const coverPresets = (data.imagePresets ?? []).filter(row => row.id === 'minimax-h3')
      const coverPresetId = presetIdOf(data.imagePresets, form.coverImageEndpoint, form.coverImageModel)
      const coverPreset = (data.imagePresets ?? []).find(row => row.id === coverPresetId)

      // 选服务商就把地址和模型填好；选「自定义」只把地址留给用户改，不动已经填的内容
      const changeImagePreset = id => {
        setTest(prev => ({ ...prev, image: null }))
        const preset = (data.imagePresets ?? []).find(row => row.id === id)
        if (!preset) return
        setForm(prev => ({ ...prev, imageEndpoint: preset.endpoint, imageModel: preset.model }))
      }

      const changeCoverPreset = id => {
        setTest(prev => ({ ...prev, cover: null }))
        const preset = (data.imagePresets ?? []).find(row => row.id === id)
        if (!preset) return
        setForm(prev => ({ ...prev, coverImageEndpoint: preset.endpoint, coverImageModel: preset.model }))
      }

      const changeTtsPreset = id => {
        setTest(prev => ({ ...prev, tts: null }))
        const preset = (data.ttsPresets ?? []).find(row => row.id === id)
        if (!preset) return
        setForm(prev => ({
          ...prev,
          ttsEndpoint: preset.endpoint,
          ttsModel: preset.model,
          ttsProvider: preset.provider ?? 'mimo',
          // 换服务商时声线要跟着换，否则会拿 MiMo 的 id 去请求 MiniMax
          voice: (preset.provider === 'minimax' ? data.minimaxVoices : data.mimoVoices)?.[0]?.id ?? prev.voice,
        }))
      }

      const runTest = async target => {
        setTest(prev => ({ ...prev, [target]: { busy: true, ok: null, detail: '正在打一次真实请求…' } }))
        try {
          const payload = target === 'image'
            ? { target: 'image', endpoint: form.imageEndpoint, model: form.imageModel, key: keyFor('image') }
            : target === 'cover'
              ? { target: 'cover', endpoint: form.coverImageEndpoint, model: form.coverImageModel, key: keyFor('cover') }
              : { target: 'tts', endpoint: form.ttsEndpoint, model: form.ttsModel, key: keyFor('tts'), voice: form.voice, provider: form.ttsProvider ?? 'mimo', groupId: form.ttsGroupId ?? '' }
          // TTS 检测服务端自带 60 秒上限：客户端要等它先返回具体原因，别在 60 秒同时掐断
          const result = await post('test', payload, { timeoutMs: 90_000 })
          setTest(prev => ({
            ...prev,
            [target]: { busy: false, ok: Boolean(result.ok), detail: result.detail || '', models: result.models ?? [] },
          }))
        } catch (err) {
          setTest(prev => ({ ...prev, [target]: { busy: false, ok: false, detail: err.message } }))
        }
      }

      const save = async () => {
        setBusy(true)
        setError(null)
        try {
          // 每段时长统一按 12–90 秒这一档走，和选题页、服务端口径一致
          const segmentSeconds = Math.max(12, Math.min(90, Number(form.segmentSeconds) || 20))
          await post('settings', { settings: { ...form, segmentSeconds, theme } })
          if (ttsKey.trim()) await post('secrets', { ttsKey: ttsKey.trim() })
          if (imageKey.trim()) await post('secrets', { imageKey: imageKey.trim() })
          if (coverKey.trim()) await post('secrets', { coverImageKey: coverKey.trim() })
          await onSaved()
        } catch (err) {
          setError(err.message)
        } finally {
          setBusy(false)
        }
      }

      // 服务商下拉：预设 + 自定义
      const providerOptions = (presets, currentId) => [
        ...(presets ?? []).map(row => h('option', { key: row.id, value: row.id }, row.label)),
        h('option', { key: 'custom', value: 'custom' }, '自定义（自己填地址）'),
      ]

      return h('div', { className: 'sd-mask', ...maskHandlers(requestClose) },
        h('div', { className: 'sd-dialog', role: 'dialog', 'aria-label': '声画工作台设置', 'aria-modal': 'true', ref: boxRef },
          h('h3', null, '设置'),
          h('div', { className: 'sd-hint' },
            data.model ? `文案模型跟随当前默认模型：${data.model.provider} · ${data.model.model}` : '当前没有默认模型，写稿会失败，先去接一个模型'),

          // 两块内容做成页签：点一个只显示对应的，避免一个长表单要滚半天
          h('div', { className: 'sd-tabs', role: 'tablist' },
            h('button', {
              className: 'sd-tab', type: 'button', role: 'tab',
              'data-on': tab === 'image' ? '1' : '0', 'aria-selected': tab === 'image' ? 'true' : 'false',
              onClick: () => setTab('image'),
            }, '生成图片'),
            h('button', {
              className: 'sd-tab', type: 'button', role: 'tab',
              'data-on': tab === 'cover' ? '1' : '0', 'aria-selected': tab === 'cover' ? 'true' : 'false',
              onClick: () => setTab('cover'),
            }, '封面底图'),
            h('button', {
              className: 'sd-tab', type: 'button', role: 'tab',
              'data-on': tab === 'tts' ? '1' : '0', 'aria-selected': tab === 'tts' ? 'true' : 'false',
              onClick: () => setTab('tts'),
            }, '生成声音'),
            h('button', {
              className: 'sd-tab', type: 'button', role: 'tab',
              'data-on': tab === 'general' ? '1' : '0', 'aria-selected': tab === 'general' ? 'true' : 'false',
              onClick: () => setTab('general'),
            }, '通用')),
          h('div', { className: 'sd-tabpanel' },
            tab === 'general'
              ? h('div', { className: 'sd-section' },
                h('div', { className: 'sd-section-title' }, '外观'),
                h('div', { className: 'sd-field' },
                  h('label', null, '界面配色'),
                  h('div', { className: 'sd-row', style: { gap: 8 } },
                    h('button', {
                      className: 'sd-btn', type: 'button',
                      'data-kind': theme === 'warm' ? 'primary' : 'ghost',
                      onClick: () => onTheme?.('warm'),
                    }, '工作台暖调'),
                    h('button', {
                      className: 'sd-btn', type: 'button',
                      'data-kind': theme === 'dsh' ? 'primary' : 'ghost',
                      onClick: () => onTheme?.('dsh'),
                    }, '跟随 DSH')),
                  h('div', { className: 'sd-hint', style: { marginTop: 6 } },
                    '暖调是墨褐底配暖金强调，跟片子的调性一致；跟随 DSH 用中性深灰底配蓝强调，跟宿主界面一个调子。点一下立即生效，不用保存。')),
                h('div', { className: 'sd-section-title', style: { marginTop: 18 } }, '回收站'),
                h('div', { className: 'sd-field' },
                  h('label', null, '保留天数'),
                  h('input', {
                    className: 'sd-input', type: 'number', min: 1, max: 365,
                    value: form.trashDays ?? 7,
                    onChange: event => set('trashDays', Math.max(1, Math.min(365, Number(event.target.value) || 7))),
                  }),
                  h('div', { className: 'sd-hint', style: { marginTop: 5 } },
                    '删掉的项目先进回收站，超过这个天数自动彻底删除。改小之后，回收站里已过期的项目下次启动会被清掉。')),
                h('div', { className: 'sd-section-title', style: { marginTop: 18 } }, '成片'),
                h('div', { className: 'sd-row', style: { gap: 18, flexWrap: 'wrap' } },
                  h('label', { className: 'sd-hint', style: { display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' } },
                    h('input', { type: 'checkbox', checked: Boolean(form.burnSubtitles), onChange: event => set('burnSubtitles', event.target.checked) }),
                    '字幕压进画面'),
                  h('label', { className: 'sd-hint', style: { display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' } },
                    h('input', { type: 'checkbox', checked: form.endCard !== false, onChange: event => set('endCard', event.target.checked) }),
                    '片尾订阅卡'),
                  h('label', { className: 'sd-hint', style: { display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' } },
                    h('input', { type: 'checkbox', checked: (form.motion || 'auto') !== 'none', onChange: event => set('motion', event.target.checked ? 'auto' : 'none') }),
                    '默认开启运镜')),
                h('div', { className: 'sd-hint', style: { marginTop: 6 } },
                  '运镜方向、调色、转场、片头在「成片」页逐个项目调，这里只给新项目定个默认。'))
              : null,
            tab === 'image'
              ? h('div', { className: 'sd-section' },
                h('div', { className: 'sd-section-title' }, '生成图片'),
            h('div', { className: 'sd-field' },
              h('label', null, '服务商'),
              h('select', {
                className: 'sd-select', value: imagePresetId,
                onChange: event => changeImagePreset(event.target.value),
              }, providerOptions(data.imagePresets))),
            h('div', { className: 'sd-field' },
              h('label', null, '地址'),
              h('input', {
                className: 'sd-input', value: form.imageEndpoint, spellCheck: false,
                placeholder: 'https://xxx/v1（本机填 http://127.0.0.1:30021/v1）',
                onChange: event => { set('imageEndpoint', event.target.value); setTest(prev => ({ ...prev, image: null })) },
              })),
            h('div', { className: 'sd-field' },
              h('label', null, '模型'),
              (!imageModels.length || modelManual)
                ? h(React.Fragment, null,
                  h('input', {
                    className: 'sd-input', value: form.imageModel, placeholder: 'qwen-image-2.1-turbo',
                    onChange: event => { set('imageModel', event.target.value); setTest(prev => ({ ...prev, image: null })) },
                  }),
                  imageModels.length
                    ? h('div', {
                        className: 'sd-hint', style: { cursor: 'pointer', color: 'var(--dsw-alias-link)' },
                        onClick: () => setModelManual(false),
                      }, '从检测到的列表里选')
                    : null)
                : h(React.Fragment, null,
                  h('select', {
                    className: 'sd-select',
                    value: imageModelChoices.includes(form.imageModel) ? form.imageModel : '__custom__',
                    onChange: event => {
                      const value = event.target.value
                      if (value === '__custom__') { setModelManual(true); return }
                      set('imageModel', value)
                      setTest(prev => ({ ...prev, image: null }))
                    },
                  },
                    imageModelChoices.map(name => h('option', { key: name, value: name }, name)),
                    h('option', { key: '__custom__', value: '__custom__' }, '自定义模型名…')),
                  h('div', { className: 'sd-hint' }, `检测到 ${imageModels.length} 个模型。图像模型常常不在这个列表里，可以选「自定义模型名」直接填。`))),
            h('div', { className: 'sd-field' },
              h('label', null, `密钥${data.secrets.imageKey ? '（已配置，留空不改）' : ''}`),
              h('input', {
                className: 'sd-input', type: 'password', value: imageKey, spellCheck: false,
                placeholder: '本机服务可留空；其余填 Bearer key',
                onChange: event => { setImageKey(event.target.value); setTest(prev => ({ ...prev, image: null })) },
              })),
            imagePreset?.note ? h('div', { className: 'sd-hint', style: { marginTop: 4 } }, imagePreset.note) : null,
            // 画面风格与比例不在这里：它们在新项目弹窗里定、在分镜图页能改，第三处只会让人猜哪一处生效
            h('div', { className: 'sd-row', style: { marginTop: 10, gap: 8 } },
              h('button', {
                className: 'sd-btn', type: 'button',
                disabled: test.image?.busy, onClick: () => runTest('image'),
              }, test.image?.busy ? '检测中…' : '检测连接')),
            h(TestResult, { state: test.image }))
              : tab === 'cover'
                ? h('div', { className: 'sd-section' },
                h('div', { className: 'sd-section-title' }, '封面底图'),
            h('div', { className: 'sd-field' },
              h('label', null, '服务商'),
              h('select', {
                className: 'sd-select', value: coverPresetId,
                onChange: event => changeCoverPreset(event.target.value),
              }, providerOptions(coverPresets))),
            h('div', { className: 'sd-field' },
              h('label', null, '地址'),
              h('input', {
                className: 'sd-input', value: form.coverImageEndpoint, spellCheck: false,
                placeholder: 'https://api.minimaxi.com/v1',
                onChange: event => { set('coverImageEndpoint', event.target.value); setTest(prev => ({ ...prev, cover: null })) },
              })),
            h('div', { className: 'sd-field' },
              h('label', null, '模型'),
              h('input', {
                className: 'sd-input', value: form.coverImageModel, spellCheck: false,
                placeholder: 'MiniMax-H3-Image-Highspeed',
                onChange: event => { set('coverImageModel', event.target.value); setTest(prev => ({ ...prev, cover: null })) },
              })),
            h('div', { className: 'sd-field' },
              h('label', null, `密钥${data.secrets.coverImageKey ? '（已配置，留空不改）' : ''}`),
              h('input', {
                className: 'sd-input', type: 'password', value: coverKey, spellCheck: false,
                placeholder: '填 MiniMax 的 sk-api key；只写不读',
                onChange: event => { setCoverKey(event.target.value); setTest(prev => ({ ...prev, cover: null })) },
              })),
            h('div', { className: 'sd-hint', style: { marginTop: 4 } },
              coverPreset?.note || '封面底图走独立通道，和分镜生图分开计费；H3-Image 约 ¥0.25/张。'),
            h('div', { className: 'sd-row', style: { marginTop: 10, gap: 8 } },
              h('button', {
                className: 'sd-btn', type: 'button',
                disabled: test.cover?.busy, onClick: () => runTest('cover'),
              }, test.cover?.busy ? '检测中…' : '检测连接')),
            h(TestResult, { state: test.cover }))
              : tab === 'tts'
                ? h('div', { className: 'sd-section' },
                h('div', { className: 'sd-section-title' }, '生成声音'),
            h('div', { className: 'sd-field' },
              h('label', null, '服务商'),
              h('select', {
                className: 'sd-select', value: ttsPresetId,
                onChange: event => changeTtsPreset(event.target.value),
              }, providerOptions(data.ttsPresets))),
            h('div', { className: 'sd-field' },
              h('label', null, '地址'),
              h('input', {
                className: 'sd-input', value: form.ttsEndpoint, spellCheck: false,
                placeholder: 'https://token-plan-cn.xiaomimimo.com/v1',
                onChange: event => { set('ttsEndpoint', event.target.value); setTest(prev => ({ ...prev, tts: null })) },
              })),
            h('div', { className: 'sd-field' },
              h('label', null, '模型'),
              ttsModelChoices.length
                ? h('select', {
                  className: 'sd-select', value: form.ttsModel,
                  onChange: event => { set('ttsModel', event.target.value); setTest(prev => ({ ...prev, tts: null })) },
                }, ttsModelChoices.map(m => h('option', { key: m, value: m }, m)))
                : h('input', {
                  className: 'sd-input', value: form.ttsModel, placeholder: 'mimo-v2.5-tts',
                  onChange: event => { set('ttsModel', event.target.value); setTest(prev => ({ ...prev, tts: null })) },
                })),

            h('div', { className: 'sd-field' },
              h('label', null, `密钥${data.secrets.ttsKey ? '（已配置，留空不改）' : ''}`),
              h('input', {
                className: 'sd-input', type: 'password', value: ttsKey, spellCheck: false,
                placeholder: '只写不读，保存后不回显',
                onChange: event => { setTtsKey(event.target.value); setTest(prev => ({ ...prev, tts: null })) },
              })),
            h('div', { className: 'sd-row', style: { gap: 12, marginTop: 4 } },
              h('div', { className: 'sd-field', style: { flex: 1 } },
                h('label', null, '音色'),
                h('select', { className: 'sd-select', value: form.voice, onChange: event => set('voice', event.target.value) },
                  (form.ttsProvider === 'minimax' ? data.minimaxVoices : data.mimoVoices ?? data.voices)
                    .map(row => h('option', { key: row.id, value: row.id }, row.label)))),
              h('div', { className: 'sd-field', style: { flex: 1 } },
                h('label', null, '每段时长（秒）'),
                h('input', {
                  className: 'sd-input', type: 'number', min: 12, max: 90, value: form.segmentSeconds,
                  onChange: event => set('segmentSeconds', Math.max(12, Math.min(90, Number(event.target.value) || 20))),
                }))),
            h('div', { className: 'sd-row', style: { marginTop: 10, gap: 8 } },
              h('button', {
                className: 'sd-btn', type: 'button',
                disabled: test.tts?.busy, onClick: () => runTest('tts'),
              }, test.tts?.busy ? '检测中…' : '检测连接')),
            h(TestResult, { state: test.tts }))
              : null),

          // ------------------------------------------------------ 装配开关
          error ? h('div', { className: 'sd-error' }, error) : null,

          h('div', { className: 'sd-dialog-foot' },
            h('button', { className: 'sd-btn', 'data-kind': 'ghost', onClick: requestClose, disabled: busy }, '取消'),
            h('button', { className: 'sd-btn', 'data-kind': 'primary', onClick: save, disabled: busy },
              busy ? '保存中…' : '保存'))))
    }

    // ------------------------------------------------------------------ 注册

    return {
      inject: ['slots'],
      // 客户端没有组件测试运行时；暴露无副作用的状态机给 node:test 做竞态回归。
      // Project 是自包含组件（只吃 props），导出给渲染冒烟测试挂载用
      __test: { createSerialSaveRunner, StoryDesk, Project, IdeasView, HomeView, GroupCard, GroupView, StoryRow, ChannelSection, EpisodeRow, LooseRow, GroupDialog, seriesGroupsView, groupCoverOf, groupStatsOf, storyPlatLights, storyRowMeta, storyPlatformStateOf, masterLinePartsOf, StoryDialog, StoryView, StoryPage, ReviewDialog, DeriveDialog, verticalMissingCount, verticalButtonLabelOf, platformFootOf, platformSpecTagsOf, storyStatuslineOf, masterDescOf, ImagePage, SeriesDialog, AttachProjectDialog, NewDialog, PublishPage, ScriptPage, VoicePage, AnchorPage, AnchorCard, RenderPage, projectThumb, segmentsNeedingPromptRepair, anchorsToFinalize, latestAnchorCandidate, tabDone, pickCoverRef, unsavedRefLineCount, bumpBusyCounts, api },
      apply(ctx) {
        // 中央面板：侧栏条目 id 就是 main 的 key
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: MAIN_KEY }, StoryDesk))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 6,
          label: () => '声画工作台',
        }, () => h(DeskIcon, { size: 16 })))
      },
    }
  },
})
