import{A as e,D as t,F as n,M as r,N as i,O as a,P as o,j as s,k as c,m as l}from"./src-C8LzMp_n.js";var u=4e3,d=e=>/^https?:\/\//.test(e.trim()),f=e=>e.frames.map(t=>Math.max(t.holdMs??e.holdMs,e.fadeMs,300));function p(e,t){let n=Math.max(0,t),r=e.map(e=>Math.max(e,n,1)),i=[],a=0;for(let e of r)i.push(a),a+=e+n;return{v:i,total:a,f:n}}var m=e=>e>0?e:2;function h(e,t,n,r,i,a=!1){let o=m(i),s=e<t-1?n[e+1]:r;if(a){let a=h(e,t,n,r,i).z;return e===0?{opacity:[[0,1],[s-o,1],[s,0],[r-o,0],[r,1]],z:a}:e===t-1?{opacity:[[0,0],[n[e]-o,0],[n[e],1],[r-o,1],[r,0]],z:a}:{opacity:[[0,0],[n[e]-o,0],[n[e],1],[s-o,1],[s,0],[r,0]],z:a}}if(e===0)return{opacity:[[0,1],[s,1],[s+o,0],[r-o,0],[r,1]],z:[[0,2],[s,1],[s+o,0],[r-o,3]]};let c=n[e]-o;return e===t-1?{opacity:[[0,1],[o,0],[c,0],[n[e],1],[r,1]],z:[[0,1],[o,0],[c,3],[n[e],2]]}:{opacity:[[0,0],[c,0],[n[e],1],[s,1],[s+o,0],[r,0]],z:[[0,0],[c,3],[n[e],2],[s,1],[s+o,0]]}}function g(e,t,n,r){let i=[],a=-1;for(let[e,o]of n){let n=+(e/r*100).toFixed(4);n<=a&&(n=+(a+1e-4).toFixed(4)),!(n>100)&&(a=n,i.push(`${n}%{${t}:${o}}`))}return i[0]?.startsWith(`0%`)||i.unshift(`0%{${t}:${n[0][1]}}`),a<100&&i.push(`100%{${t}:${n[n.length-1][1]}}`),`@keyframes ${e}{${i.join(``)}}`}function _(e){let t=e.holds.length;if(t<2)return{css:``,total:0};let{v:n,total:r,f:i}=p(e.holds,e.fadeMs),a=`${-Math.round(m(i))}ms`,o=e.name??``,s=``,c=``;for(let l=0;l<t;l++){let u=h(l,t,n,r,i,e.crossfade);s+=g(`${o}o${l}`,`opacity`,u.opacity,r)+g(`${o}z${l}`,`z-index`,u.z,r),c+=`${e.scope} .ol-fr:nth-of-type(${l+1}){animation:${o}o${l} ${Math.round(r)}ms linear ${a} ${e.rounds} both,${o}z${l} ${Math.round(r)}ms step-end ${a} ${e.rounds} both}`}return{css:s+c,total:r}}function v(e){let t=e.loop.forever?`infinite`:String(Math.max(1,Math.round(e.loop.times)));return _({scope:`.ol-frames`,holds:f(e),fadeMs:e.fadeMs,rounds:t,crossfade:!!(e.backgroundColor||e.backgroundImage)})}function y(l){let u={...l,width:o(l.width),height:o(l.height),backgroundColor:i(l.backgroundColor),fit:n(l.fit,[`cover`,`contain`,`fill`])},{css:d}=v(u),f=u.responsive?`width:100%;aspect-ratio:`+u.width+`/`+u.height:`width:${u.width}px;height:${u.height}px`,p=u.backgroundColor?`background:${u.backgroundColor};`:``,m=u.backgroundImage?`<div class="ol-bg" style="background:url('${t(u.backgroundImage)}') center center/cover no-repeat"></div>\n`:``,h=u.frames.map((e,t)=>`<img class="ol-fr${t===0?` ol-first`:``}" src="${a(e.image)}" alt="" draggable="false" decoding="async">`).join(`
`),g=u.respectMotion?`@media (prefers-reduced-motion:reduce){.ol-fr{animation:none!important}.ol-fr:not(.ol-first){opacity:0!important}.ol-first{opacity:1!important;z-index:2!important}}`:``,_=u.pauseOnHover?`.ol-frames:hover .ol-fr{animation-play-state:paused}`:``;return`<!DOCTYPE html>
<html lang="et">
<head>
<meta charset="UTF-8">
<title>${a(u.campaign)}</title>
<meta name="viewport" content="${u.responsive?`width=device-width,initial-scale=1`:`width=${u.width},user-scalable=no`}">
<script>${s}<\/script>
<style>
html,body{margin:0;padding:0${u.responsive?`;width:100%`:``}}
body{cursor:pointer}
.ol-frames{position:relative;overflow:hidden;${f};${p}}
.ol-bg,.ol-fr{position:absolute;left:0;top:0;width:100%;height:100%;display:block;user-select:none;-webkit-user-drag:none}
.ol-bg{z-index:0}
.ol-fr{object-fit:${u.fit===`fill`?`fill`:u.fit};opacity:0;z-index:0;will-change:opacity;backface-visibility:hidden;transform:translateZ(0)}
.ol-first{opacity:1;z-index:2}
${d}${_}${g}
</style>
</head>
<body onclick="${r(c(u.href))}">
<div class="ol-frames" role="img" aria-label="${a(u.campaign)}">
${m}${h}
</div>
<script type="application/json" id="ol-banner">${e(u)}<\/script>
</body>
</html>
`}function b(e,t=`en`){let n=l(t),r=[];e.campaign.trim()||r.push({message:n.campaign,field:`campaign`}),e.frames.length<2&&r.push({message:n.frameMin(2,e.frames.length),field:`frames-add`});let i=e=>!Number.isFinite(e)||e<20||e>4e3;(i(e.width)||i(e.height))&&r.push({message:n.frameSize(20,u),field:`size-width`});let a=e.frames.map(t=>t.holdMs??e.holdMs);return a.some(e=>!Number.isFinite(e)||e<300)?r.push({message:n.frameHold(300/1e3),field:`hold`}):(!Number.isFinite(e.fadeMs)||e.fadeMs<0||e.fadeMs>Math.min(...a))&&r.push({message:n.frameFade,field:`fade`}),!e.loop.forever&&!(e.loop.times>=1)&&r.push({message:n.frameLoop,field:`loop-times`}),e.href.trim()!==``&&!d(e.href)&&r.push({message:n.frameHref,field:`href`}),e.backgroundColor&&!/^#[0-9a-fA-F]{6}$/.test(e.backgroundColor)&&r.push({message:n.frameBgColor,field:`bg-color`}),r}export{b as i,_ as n,y as r,f as t};