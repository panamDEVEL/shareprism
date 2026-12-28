/*! SharePrism Studio v1.14.0 | shareprism.js v1.12.0 */
// SharePrism Studio · <script src="./shareprism.js" defer></script>
(() => {
"use strict";
const sharePrismV1 = {"buttonShadow":"none","hover":"none","buttonImage":"","stroke":"1","modalShadow":"medium","iconMode":"brand","labels":"auto","surface":"#121214","tile":"#1e1e21","line":"#363639","fill":"#0a0a0a","ink":"#ffffff","accent":"#ff0055","second":"#7000ff","outline":"#ff0055","icon":"⚡","style":"neon","size":"normal","width":360,"radius":15,"align":"center","animate":true,"buttonTheme":"both","stripTracking":true,"stripSensitive":false,"stripHash":false,"stripQuery":false,"minify":false,"obfuscate":false,"lang":"en","title":"SHARE NOW","heading":"SHARE VIA","copyText":"Direct link","subMode":"auto","sub":"","theme":"both","layout":"horizontal","perRow":2,"perColumn":6,"mobileLayout":"horizontal","mobilePerRow":2,"mobilePerColumn":6,"iconSize":"16","mobileIconSize":"16","mobileLabels":"auto","copy":true,"native":true,"alternate":{"surface":"#ffffff","tile":"#e6eaf1","line":"#cbd2df","stroke":"1","modalShadow":"medium","iconMode":"brand"},"buttonAlternate":{"fill":"#ffffff","ink":"#19191c","accent":"#c00048","second":"#7000ff","outline":"#c00048","icon":"⚡","buttonImage":"","style":"neon","size":"normal","width":360,"radius":15,"align":"center","animate":true,"buttonShadow":"none","hover":"none"},"languageVersion":3,"custom":[],"order":["wa","rd","tg","x","fb","pin","li","bs","ma","th","slack"],"selected":["wa","rd","tg","x","fb","pin","li","bs","ma","th","slack"]};
function serviceURL(template, url, title) {
  return template.replace(/\{(url|title)\}/g, (_, key) => {
    const value = key === "url" ? url : title;
    return encodeURIComponent(value.toWellFormed ? value.toWellFormed() : value);
  });
}
function serviceLogo(doc, service) {
  const img = doc.createElement("img");
  img.alt = "";
  img.width = img.height = 16;
  // Keep the SVG isolated from the HTML document by loading it as an image.
  img.src = "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(service.svg.replace(/\bcurrentColor\b/gi, service.color));
  return img;
}
function launcherImage(doc,config){
  const img=doc.createElement("img");
  img.alt="";
  img.src=config.buttonImage.startsWith("data:image/png;base64,")?config.buttonImage:
    "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(config.buttonImage.replace(/\bcurrentColor\b/gi,config.ink));
  return img;
}
function shareAddress(raw, filters) {
  if (!filters) return raw;
  const hash = raw.indexOf("#");
  const fragment = hash < 0 || (filters & 4) ? "" : raw.slice(hash);
  const base = hash < 0 ? raw : raw.slice(0, hash);
  const query = base.indexOf("?");
  if (query < 0 || !(filters & 11)) return base + fragment;
  const kept = filters & 8 ? [] : base.slice(query + 1).split("&").filter(pair => {
    const key = new URLSearchParams(pair).keys().next().value || "";
    if ((filters & 1) && /^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|ttclid|igshid|mc_cid|mc_eid|_ga|_gl|yclid|li_fat_id)$/i.test(key)) return false;
    return !(filters & 2) || !/^(?:.*[_-])?(token|key|secret|signature|sig|auth|authorization|accessToken|idToken|refreshToken|apiKey|password|pass|pwd|session|sessionid|sid|jwt|email|code|otp|credential|csrf|nonce|state|ticket|sso|hash)$/i.test(key);
  });
  return base.slice(0, query) + (kept.length ? "?" + kept.join("&") : "") + fragment;
}
function paintButton(open,c) {
    const symbol=open.querySelector("[data-icon]");
    if(c.icon==="custom")symbol.replaceChildren(launcherImage(open.ownerDocument,c));
    else symbol.textContent=c.icon;
    open.parentElement.style.justifyContent=c.align;
    open.dataset.style=c.style;
    open.dataset.size=c.size;
    open.style.maxWidth=c.width+"px";
    open.style.setProperty("--corner",c.radius+"px");
    open.style.setProperty("--accent",c.accent);
    open.style.setProperty("--second",c.second);
    open.style.setProperty("--outline",c.outline);
    open.style.setProperty("--ink",c.ink);
    open.style.setProperty("--fill",c.fill);
    const shadows={none:"none",soft:"0 3px 9px #0003",medium:"0 8px 24px #0005",strong:"0 15px 40px #0008"};
    if(c.hover!=="none")open.dataset.hover=c.hover;
    else delete open.dataset.hover;
    if(c.buttonShadow!=="none")open.style.setProperty("--shadow",shadows[c.buttonShadow]);
    else open.style.removeProperty("--shadow");
    open.querySelector(".btn-glow").style.animation=!c.animate&&c.hover!=="glow"?"none":"";
}
function paintDialog(modal,grid,c,mode) {
    modal.dataset.theme=mode;
    delete grid.dataset.mono;
    delete grid.dataset.gray;
    delete grid.dataset.plate;
    grid.style.removeProperty("--mono");
    const shadows={none:"none",soft:"0 3px 9px #0003",medium:"0 8px 24px #0005",strong:"0 15px 40px #0008"};
    const inkFor=hex=>{
      const light=hex.slice(1).match(/../g).reduce((sum,pair,i)=>{
        const v=parseInt(pair,16)/255;
        return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      },0);
      return light>.179?"#000":"#fff";
    };
    for(const key of ["surface","tile","line"])modal.style.setProperty("--"+key,c[key]);
    modal.style.setProperty("--ink",inkFor(c.surface));
    modal.style.setProperty("--tile-ink",inkFor(c.tile));
    modal.style.setProperty("--stroke",c.stroke+"px");
    modal.style.setProperty("--drop",shadows[c.modalShadow]);
    const mono={mono:inkFor(c.tile),white:"#fff",black:"#000"}[c.iconMode];
    if(mono){
      grid.dataset.mono=mono==="#fff"?"white":"black";
      grid.style.setProperty("--mono",mono);
      if(mono!==inkFor(c.tile))grid.setAttribute("data-plate","");
    }
    if(c.iconMode==="gray")grid.setAttribute("data-gray","");
}
function followTheme(host,apply) {
    const system=matchMedia("(prefers-color-scheme: dark)");
    const nodes=[];
    // An explicit choice near the embed takes priority over the device preference.
    for(let node=host.parentElement;node;node=node.parentElement)nodes.push(node);
    function detect(){
      for(const node of nodes){
        for(const hint of [node.dataset.theme,node.dataset.bsTheme,node.dataset.colorScheme,...node.classList]){
          const mode=/^(?:theme-)?(dark|light)(?:-theme)?$/i.exec(hint)?.[1];
          if(mode)return mode.toLowerCase();
        }
      }
      const scheme=getComputedStyle(nodes[0]).colorScheme.replace(/\bonly\b/g,"").trim();
      return scheme==="dark"||scheme==="light"?scheme:system.matches?"dark":"light";
    }
    let previous;
    const observer=new MutationObserver(update);
    function update(){
      if(!host.isConnected){
        observer.disconnect();
        system.removeEventListener("change",update);
        return;
      }
      const mode=detect();
      if(mode!==previous){previous=mode;apply(mode)}
    }
    for(const node of nodes)observer.observe(node,{childList:true,attributes:true,attributeFilter:["class","data-theme","data-bs-theme","data-color-scheme","style"]});
    system.addEventListener("change",update);
    update();
}
function mountShare(c, markup, words, preview) {
    "use strict";
    const script = document.currentScript;
    const doc = preview ? preview.doc : document;
    const host = doc.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    /*STYLE_START*/
    const cssEnd = markup.indexOf("</style>");
    let css = markup.slice(markup.indexOf("<style>")+7, cssEnd);
    root.innerHTML = markup.slice(cssEnd+8);
    /*STYLE_END*/
    if(doc.defaultView){
      if("adoptedStyleSheets" in root){
        const sheet = new doc.defaultView.CSSStyleSheet();
        sheet.replaceSync(css);
        root.adoptedStyleSheets = [sheet];
      }else{
        const style = doc.createElement("style");
        if(script?.nonce) style.nonce = script.nonce;
        style.textContent = css;
        root.prepend(style);
      }
    }
    const get = selector => root.querySelector(selector);
    const modal = get("#shareModal");
    const open = get("#openShare");
    const copy = get(".m-cp");
    const grid = get("[data-destinations]");
    const slack = get(".m-slack");
    const native = get(".m-native");
    host.lang = c.lang;
    /*CUSTOM_START*/
    const customLinks = new Map();
    const definitions = new Map(c.custom.map(item=>[item.id,item]));
    for(const link of grid.querySelectorAll("[data-service]")){
      const service = definitions.get(link.dataset.service);
      link.style.setProperty("--stripe",service.color);
      if(!preview?.serialize) link.firstElementChild.append(serviceLogo(doc,service));
      link.append(" "+service.name);
      customLinks.set(link,service);
    }
    /*CUSTOM_END*/
    /*LAYOUT_START*/
    // Positive limits count items per row. Negative limits count items per column.
    function arrange(limit,labels,iconSize) {
      if(labels==="auto")delete grid.dataset.labels;
      else grid.dataset.labels=labels;
      modal.toggleAttribute("data-scaled",iconSize!=="16");
      if(iconSize==="16")modal.style.removeProperty("--glyph-size");
      else modal.style.setProperty("--glyph-size",iconSize+"px");
      const items=Array.from(grid.querySelectorAll(".m-item"));
      const across=limit>0;
      const count=Math.max(1,across?Math.min(limit,items.length):Math.ceil(items.length/-limit));
      const focus=grid.contains(root.activeElement)?root.activeElement:null;
      if(across){
        if(grid.firstElementChild?.classList.contains("stack"))grid.replaceChildren(...items);
      }else{
        const stacks=doc.createDocumentFragment(),height=-limit;
        for(let i=0;i<items.length;i+=height){
          const column=doc.createElement("div");
          column.className="stack";
          column.append(...items.slice(i,i+height));
          stacks.append(column);
        }
        grid.replaceChildren(stacks);
        if(words.layouts && native?.hidden && native.parentElement.childElementCount===1)native.parentElement.hidden=true;
      }
      grid.dataset.limit=limit;
      modal.style.setProperty("--limit",(count===1?330:60+220*count)+"px");
      if(modal.open)fit();
      if(focus && root.activeElement!==focus)focus.focus();
    }
    /*LAYOUT_END*/
    /*STATIC_START*/
    const names = Array.from(grid.querySelectorAll("a.m-item"),el=>el.textContent.trim());
    const plus = words.suffix;
    const sub = c.subMode === "auto"
      ? names.slice(0,3).join(", ") + (names.length>3 ? plus : "")
      : c.subMode === "custom" ? c.sub : "";
    get(".main-txt").textContent = c.title;
    get(".sub-txt").textContent = sub;
    const heading=get(".modal-title");
    if(c.heading.trim())heading.textContent=c.heading;
    else{
      heading.remove();
      modal.removeAttribute("aria-labelledby");
      modal.setAttribute("aria-label",c.title);
    }
    get(".close-mod").setAttribute("aria-label",words.close);
    if(copy)copy.lastElementChild.textContent=c.copyText||words.copy;
    if(native) native.lastChild.textContent = " "+words.more;
    if(c.buttonTheme!=="both")paintButton(open,c);
    if(c.theme!=="both")paintDialog(modal,grid,c,c.theme);
    for(const item of grid.querySelectorAll(".m-item")){
      item.title=item===slack?words.slack:item.textContent.trim();
    }
    if(!words.layouts)arrange(c.layout==="horizontal"?c.perRow:-c.perColumn,c.labels,c.iconSize);
    if(preview?.serialize)return preview.serialize(c,words,root,css,open,modal,grid);
    /*STATIC_END*/
    if(preview) {
      doc.body.replaceChildren(host);
      modal.classList.add("demo");
      modal.addEventListener("click", event=>{
        const link=event.target.closest("a");
        if(link) {event.preventDefault();preview.inspect(link.href)}
      });
    } else if (script && doc.body.contains(script)) {
      script.before(host);
    } else {
      doc.body.append(host);
    }
    /*THEME_START*/
    if(c.buttonTheme==="both"||c.theme==="both"){
      followTheme(host,mode=>{
        if(c.buttonTheme==="both")paintButton(open,mode==="light"?c.buttonAlternate:c);
        if(c.theme==="both")paintDialog(modal,grid,mode==="light"?c.alternate:c,mode);
        if(modal.open)fit();
      });
    }
    /*THEME_END*/
    // Account for actual space, including scrollbars, and unavailable native sharing.
    function fit(){
      const width=grid.clientWidth;
      if(!width)return;
      const limit=+grid.dataset.limit,across=limit>0;
      const count=grid.childElementCount-Number(!!grid.lastElementChild?.hidden);
      const gap=parseFloat(doc.defaultView.getComputedStyle(grid).columnGap);
      const mode=grid.dataset.labels;
      const min=mode==="show"||(!across&&!mode)?165:44;
      const cols=Math.max(1,Math.min(count,across?limit:count,Math.floor((width+gap)/(min+gap))));
      grid.style.setProperty("--columns",cols);
      grid.toggleAttribute("data-tight",mode==="hide"||(!mode&&(width+gap)/cols-gap<145));
      grid.toggleAttribute("data-single",cols>1&&count%cols===1);
    }
    function show(on) {
      if(on) {
        /*LAYOUT_START*/
        if(words.layouts){
          const desktop=doc.defaultView.matchMedia("(min-width: 768px)");
          const apply=()=>arrange(...words.layouts[desktop.matches?0:1]);
          apply();
          desktop.addEventListener("change",apply);
          modal.addEventListener("close",()=>desktop.removeEventListener("change",apply),{once:true});
        }
        /*LAYOUT_END*/
        if(preview) modal.setAttribute('open','');
        else modal.showModal();
        fit();
        const observer=new ResizeObserver(fit);
        observer.observe(grid);
        modal.addEventListener("close",()=>observer.disconnect(),{once:true});
      } else modal.close();
      if(preview) {
        get("[data-launcher]").style.display=on?"none":"flex";
        preview.change(on);
      }
    }
    function pageData() {
      const url = shareAddress(preview ? "https://example.org/post" : window.location.href, words.filters);
      const title = preview ? "Sample post" : document.title;
      return { url, title, text: title ? title + " " + url : url };
    }

    function pinterestImage() {
      for (const selector of [
        'meta[property="og:image"]',
        'meta[name="twitter:image"]',
        'link[rel="image_src"]',
        'img[data-pin-media]:not([data-pin-nopin])',
        'article img:not([data-pin-nopin]), main img:not([data-pin-nopin])',
      ]) {
        const element = document.querySelector(selector);
        const value = element?.content || element?.href || element?.dataset.pinMedia ||
          element?.currentSrc || element?.getAttribute("src");
        if (!value?.trim()) continue;
        try {
          const image = new URL(value, document.baseURI);
          if (image.protocol === "https:" || image.protocol === "http:") return shareAddress(image.href,words.filters);
        } catch {
          // Try the next source if the image URL is invalid.
        }
      }
    }

    function updateLinks() {
      const { url, title, text } = pageData();
      for(const [link, service] of customLinks) {
        link.href = serviceURL(service.template, url, title);
      }
      const setLink = (selector, endpoint, params) => {
        if (!modal.querySelector(selector)) return;
        const target = new URL(endpoint);
        target.search = new URLSearchParams(params).toString();
        modal.querySelector(selector).href = target.href;
      };

      setLink(".m-wa", "https://api.whatsapp.com/send", { text });
      setLink(".m-rd", "https://www.reddit.com/submit", { url, title });
      setLink(".m-tg", "https://t.me/share/url", { url, text: title });
      setLink(".m-x", "https://twitter.com/intent/tweet", { url, text: title });

      // Facebook and LinkedIn read the preview title from the linked page.
      setLink(".m-fb", "https://www.facebook.com/sharer/sharer.php", { u: url });
      const pin = { url, description: title };
      const media = !preview && modal.querySelector(".m-pin") && pinterestImage();
      if (media) pin.media = media;
      setLink(".m-pin", "https://www.pinterest.com/pin/create/button/", pin);
      setLink(".m-li", "https://www.linkedin.com/sharing/share-offsite/", { url });
      setLink(".m-bs", "https://bsky.app/intent/compose", { text });
      if (modal.querySelector(".m-ma")) modal.querySelector(".m-ma").href =
        "https://share.joinmastodon.org/#text=" + encodeURIComponent(text);
      setLink(".m-th", "https://www.threads.com/intent/post", { text });
    }


    // Preserve ordinary links for keyboard, context menu and new-tab actions.
    open.onclick = () => {
      updateLinks();
      show(true);
      grid.scrollTop = 0;
      get(".modal-glass").scrollTop = 0;
    };
    updateLinks();
    for (const type of ["click", "pointerdown", "contextmenu", "auxclick"]) {
      grid.addEventListener(type, event => {
        if (event.target.closest("a.m-item")) updateLinks();
      }, true);
    }
    get(".close-mod").onclick = () => show(false);
    modal.addEventListener("click", event => {
      if (event.target === modal) show(false);
    });

    function copyAction(control, output, text, feedback) {
      const idle = output.textContent;
      let restore;
      control.onclick = async () => {
        const value = text(pageData());
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          window.prompt(control.title || idle, value);
          return;
        }
        output.textContent = feedback;
        control.setAttribute("data-copied","");
        clearTimeout(restore);
        restore = setTimeout(() => { output.textContent = idle; control.removeAttribute("data-copied"); }, 2000);
      };
    }
    if (copy) copyAction(copy, copy.lastElementChild, data => data.url, words.done);
    if (slack && !preview) copyAction(slack, slack.lastElementChild, data => data.text, words.copied);
    if (native && (preview || typeof navigator.share === "function")) {
      native.hidden = false;
      native.onclick = async () => {
        const {title, url, text} = pageData();
        if (preview) return preview.inspect(text);
        try {
          await navigator.share({title, text:title, url});
        } catch (reason) {
          if (reason?.name !== "AbortError") window.prompt(words.copy, url);
        }
      };
    }
    if(native?.hidden && native.parentElement!==grid && native.parentElement.childElementCount===1)
      native.parentElement.hidden=true;
    if(!grid.querySelector(".m-item:not([hidden])")) grid.hidden=true;
    if(preview && preview.open) show(true);
}
const html = `<style>:host { all:initial; color-scheme:only light; display:block; min-inline-size:0; }
*,*::before { box-sizing:border-box }
button,a { font:inherit; color:inherit; cursor:pointer; padding:0; border:0; background:none; text-decoration:none; text-align:start; }
[hidden],[data-icon]:empty,.sub-txt:empty { display:none!important }
[data-launcher],dialog { font:700 14px/1.26 Arial,sans-serif; overflow-wrap:anywhere; }
[data-launcher] { display:flex; padding:clamp(14px,4vw,30px) min(10px,3%); }
#openShare {
  position:relative; isolation:isolate; display:flex; align-items:center; gap:12px;
  inline-size:100%; min-height:75px; font:normal 13.3333px Arial,sans-serif;
  padding:10px 20px; border-radius:var(--corner); overflow:hidden;
  color:var(--ink); background:transparent; box-shadow:var(--shadow,none); -webkit-tap-highlight-color:transparent;
}
.glow-track { position:absolute; z-index:-2; inset:0; container-type:size }
.btn-glow {
  position:absolute; left:50%; top:50%; translate:-50% -50%;
  width:200%; aspect-ratio:1; width:150cqmax;
  background:conic-gradient(var(--accent),var(--second),var(--accent));
  animation:rotateShare 4s linear infinite;
}
@keyframes rotateShare { to { transform:rotate(360deg) } }
#openShare::before { content:""; position:absolute; z-index:-1; inset:3px; border-radius:max(0px,calc(var(--corner) - 3px)); background:var(--fill) }
#openShare[data-style=line] { background:var(--outline) }
[data-style=solid] .btn-glow,[data-style=line] .btn-glow { display:none }
[data-style=solid]::before { inset:0!important; border-radius:inherit!important }
[data-style=line]::before { inset:2px!important; border-radius:max(0px,calc(var(--corner) - 2px))!important }
[data-icon] { flex:none; font-size:28px }
[data-size=small] [data-icon] { font-size:21px }
.button-text { min-width:0; display:flex; flex-direction:column }
[data-icon] img { display:block; width:1em; height:1em; object-fit:contain }
.main-txt,.sub-txt { white-space:pre-wrap }
.main-txt { font-size:16px; font-weight:900; line-height:1.1 }
.sub-txt { color:var(--accent); font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; margin-top:4px }
#openShare[data-size=large] { min-height:88px }
[data-size=large] .main-txt { font-size:19px }
#openShare[data-size=small] { padding:8px 14px; min-height:46px }
[data-size=small] .main-txt { font-size:14px }
@media(max-width:380px){
  #openShare[data-size=normal] { min-height:65px }
  .main-txt { font-size:14px }
  .sub-txt { font-size:9px }
}
#openShare[data-hover]{transition:transform .18s ease,box-shadow .18s ease}
:is([data-hover=scale],[data-hover=lift]):is(:hover,:focus-visible){transform:scale(1.025)}
#openShare:is([data-hover=shadow],[data-hover=lift]):is(:hover,:focus-visible){box-shadow:0 12px 30px #0006, var(--shadow,0 0 transparent)}
#openShare[data-hover=glow] .btn-glow{display:block;opacity:0;animation-play-state:paused}
#openShare[data-hover=glow]:is(:hover,:focus-visible){background:transparent;box-shadow:0 0 15px var(--second)}
#openShare[data-hover=glow]:is(:hover,:focus-visible) .btn-glow{opacity:1;animation-play-state:running}
#openShare[data-hover=glow]:is(:hover,:focus-visible)::before{inset:3px!important;border-radius:max(0px,calc(var(--corner) - 3px))!important}
@media(prefers-reduced-motion:reduce){#openShare[data-hover]{transition:none;transform:none}}
@media(prefers-reduced-motion:reduce){.btn-glow{animation:none}}
dialog {
  --stripe:#bbb; --focus:#87beff; --limit:500px; --room:clamp(10px,2.7vw,20px);
  background:none; color:var(--ink); border:none; padding:0; margin:auto;
  position:fixed; inset:0; inline-size:100%; block-size:100%; max-width:none; max-height:none;
}
dialog[open] { display:grid; grid-template: minmax(0,1fr) / minmax(0,1fr); place-items:center; padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left)); }
dialog::backdrop { background:rgb(10 10 12/.87); backdrop-filter:blur(5px) }
dialog.demo { z-index:1 }
dialog[data-theme=light] { --focus:#1644bf }
.modal-glass {
  background:var(--surface); width:min(100%,var(--limit)); min-width:0; max-height:100%;
  display:flex; flex-direction:column; box-shadow:var(--drop);
  border:var(--stroke) solid var(--line); border-radius:21px; padding:0 var(--room) var(--room);
  overflow:auto; overscroll-behavior:contain; scrollbar-width:thin;
}

header { display:grid; grid-template-columns:1fr minmax(0,6fr) 1fr; align-items:center; min-height:52px; flex:none }
h2 { text-align:center; font:800 14px/1.3 Arial,sans-serif; letter-spacing:.12em; grid-column:2; margin:9px 0 }
.close-mod { grid-column:3; justify-self:end; text-align:center; width:40px; height:40px; margin-right:-9px; font-size:28px; color:inherit; opacity:.72; border-radius:12px }
[data-destinations] { display:grid; --gap:8px; gap:var(--gap);
  grid-template-columns:repeat(var(--columns,1),minmax(0,1fr));
  overflow-y:auto; overscroll-behavior:contain; scrollbar-width:thin; min-height:44px; }
[data-destinations]:has(> .stack > :nth-child(2)) { row-gap:calc(2 * var(--gap)) }
.stack { display:flex; flex-direction:column; gap:var(--gap); min-width:0 }
.m-item { min-width:0; min-height:clamp(44px,7vh,50px); padding:9px 10px; border-radius:10px;
  color:var(--tile-ink); background:var(--tile); border-inline-start:4px solid var(--stripe);
  display:flex; gap:7px; align-items:center; font-size:14px; }
[data-single] > .stack:nth-last-child(1 of :not([hidden])):has(> .m-item:only-child) { grid-column:1/-1 }
[data-single] > .m-item:nth-last-child(1 of :not([hidden])) { grid-column:1/-1; justify-content:center }
.glyph { display:inline-grid; place-items:center; flex:none; width:var(--glyph-size,16px); height:var(--glyph-size,16px); overflow:hidden; line-height:0; vertical-align:middle }
.glyph>* { color-scheme:only light; display:block; width:100%; height:100%; object-fit:contain; object-position:center }
.m-item:hover { background:color-mix(in srgb,var(--tile),var(--tile-ink) 8%) }
.close-mod:hover { opacity:1 }
.m-cp { --stripe:#eba720 }
dialog :is(.m-x,.m-th) { --stripe:var(--tile-ink) }
:is(.m-x,.m-th) svg { fill:var(--tile-ink) }
[data-tight] .m-item { justify-content:center; padding:0; gap:0; font-size:0; border-width:0; position:relative }
[data-tight] .m-cp[data-copied] .glyph { display:none }
[data-tight] .m-cp[data-copied]::after { content:"✓";font-size:20px }
[data-mono] .m-item { border-color:var(--mono) }
[data-mono] .glyph { color:var(--mono) }
[data-mono] .glyph svg[data-symbol],[data-mono] .m-slack path { fill:var(--mono) }
[data-mono] .glyph svg[data-symbol] :is(circle,rect,polygon)[fill] { display:none }
[data-mono=black] .glyph img { filter:brightness(0) }
[data-mono=white] .glyph img { filter:brightness(0) invert(1) }
[data-plate] .glyph { background:var(--tile-ink);box-shadow:0 0 0 2px var(--tile-ink);border-radius:3px }
[data-gray] .glyph { filter:grayscale(1) }
[data-gray] .m-item { border-color:var(--tile-ink) }
:focus-visible { outline:3px solid var(--focus,#458eff); outline-offset:-3px }
@media(max-height:560px){
  dialog { --room:12px }
  header { min-height:44px }
  [data-destinations] { --gap:6px }
}
@media(max-height:265px) {
  [data-destinations] { overflow:visible; flex:none }
  header { position:sticky; top:0; background:var(--surface); z-index:1 }
}
.m-wa{--stripe:#25D366}
.m-rd{--stripe:#FF4500}
.m-tg{--stripe:#26A5E4}
.m-x{--stripe:#000000}
.m-fb{--stripe:#0866FF}
.m-pin{--stripe:#E60023}
.m-li{--stripe:#0A66C2}
.m-bs{--stripe:#0560FF}
.m-ma{--stripe:#6364FF}
.m-th{--stripe:#000000}
.m-slack{--stripe:#21b9dc}
</style><div data-launcher>
  <button id="openShare" type="button" aria-controls="shareModal" aria-haspopup="dialog">
    <span class="glow-track" aria-hidden="true"><span class="btn-glow"></span></span>
    <span data-icon aria-hidden="true"></span>
    <span class="button-text">
      <span class="main-txt"></span>
      <span class="sub-txt"></span>
    </span>
  </button>
</div>
<dialog id="shareModal" aria-labelledby="share-title">
  <section class="modal-glass">
    <header>
      <h2 class="modal-title" id="share-title"></h2>
      <button type="button" class="close-mod" aria-label="Close">×</button>
    </header>
    <div data-destinations><a class="m-item m-wa" target="_blank" rel="noopener noreferrer nofollow external"><i class="glyph" aria-hidden="true"><svg data-symbol="wa" width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" fill="#25D366"><circle cx="12" cy="12" r="10.9" fill="#fff"/><polygon points="4,15 1.6,22.4 10,20.2" fill="#fff"/><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></i> WhatsApp</a>
<a class="m-item m-rd" target="_blank" rel="noopener noreferrer nofollow external"><i class="glyph" aria-hidden="true"><svg data-symbol="rd" width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" fill="#FF4500"><circle cx="12" cy="12" r="11" fill="#fff"/><path d="M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z"/></svg></i> Reddit</a>
<a class="m-item m-tg" target="_blank" rel="noopener noreferrer nofollow external"><i class="glyph" aria-hidden="true"><svg data-symbol="tg" width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" fill="#26A5E4"><circle cx="12" cy="12" r="11" fill="#fff"/><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg></i> Telegram</a>
<a class="m-item m-x" target="_blank" rel="noopener noreferrer nofollow external"><i class="glyph" aria-hidden="true"><svg data-symbol="x" width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z"/></svg></i> X / Twitter</a>
<a class="m-item m-fb" target="_blank" rel="noopener noreferrer nofollow external"><i class="glyph" aria-hidden="true"><svg data-symbol="fb" width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" fill="#0866FF"><circle cx="12" cy="12" r="11.9" fill="#fff"/><path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"/></svg></i> Facebook</a>
<a class="m-item m-pin" target="_blank" rel="noopener noreferrer nofollow external"><i class="glyph" aria-hidden="true"><svg data-symbol="pin" width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" fill="#E60023"><circle cx="12" cy="12" r="11.9" fill="#fff"/><path d="M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.193.6 2.165 1.775 2.165 2.128 0 3.768-2.245 3.768-5.487 0-2.861-2.063-4.869-5.008-4.869-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.099.12.112.225.085.345-.09.375-.293 1.199-.334 1.363-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.55.535 6.607 0 11.985-5.365 11.985-11.987C23.97 5.39 18.592.026 11.985.026L12.017 0z"/></svg></i> Pinterest</a>
<a class="m-item m-li" target="_blank" rel="noopener noreferrer nofollow external"><i class="glyph" aria-hidden="true"><svg data-symbol="li" width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" fill="#0A66C2"><rect width="24" height="24" rx="2" fill="#fff"/><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg></i> LinkedIn</a>
<a class="m-item m-bs" target="_blank" rel="noopener noreferrer nofollow external"><i class="glyph" aria-hidden="true"><svg data-symbol="bs" width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" fill="#0560FF"><path d="M5.202 2.857C7.954 4.922 10.913 9.11 12 11.358c1.087-2.247 4.046-6.436 6.798-8.501C20.783 1.366 24 .213 24 3.883c0 .732-.42 6.156-.667 7.037-.856 3.061-3.978 3.842-6.755 3.37 4.854.826 6.089 3.562 3.422 6.299-5.065 5.196-7.28-1.304-7.847-2.97-.104-.305-.152-.448-.153-.327 0-.121-.05.022-.153.327-.568 1.666-2.782 8.166-7.847 2.97-2.667-2.737-1.432-5.473 3.422-6.3-2.777.473-5.899-.308-6.755-3.369C.42 10.04 0 4.615 0 3.883c0-3.67 3.217-2.517 5.202-1.026"/></svg></i> Bluesky</a>
<a class="m-item m-ma" target="_blank" rel="noopener noreferrer nofollow external"><i class="glyph" aria-hidden="true"><svg data-symbol="ma" width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" fill="#6364FF"><rect x="4" y="3" width="16" height="12.5" rx="2" fill="#fff"/><path d="M23.268 5.313c-.35-2.578-2.617-4.61-5.304-5.004C17.51.242 15.792 0 11.813 0h-.03c-3.98 0-4.835.242-5.288.309C3.882.692 1.496 2.518.917 5.127.64 6.412.61 7.837.661 9.143c.074 1.874.088 3.745.26 5.611.118 1.24.325 2.47.62 3.68.55 2.237 2.777 4.098 4.96 4.857 2.336.792 4.849.923 7.256.38.265-.061.527-.132.786-.213.585-.184 1.27-.39 1.774-.753a.057.057 0 0 0 .023-.043v-1.809a.052.052 0 0 0-.02-.041.053.053 0 0 0-.046-.01 20.282 20.282 0 0 1-4.709.545c-2.73 0-3.463-1.284-3.674-1.818a5.593 5.593 0 0 1-.319-1.433.053.053 0 0 1 .066-.054c1.517.363 3.072.546 4.632.546.376 0 .75 0 1.125-.01 1.57-.044 3.224-.124 4.768-.422.038-.008.077-.015.11-.024 2.435-.464 4.753-1.92 4.989-5.604.008-.145.03-1.52.03-1.67.002-.512.167-3.63-.024-5.545zm-3.748 9.195h-2.561V8.29c0-1.309-.55-1.976-1.67-1.976-1.23 0-1.846.79-1.846 2.35v3.403h-2.546V8.663c0-1.56-.617-2.35-1.848-2.35-1.112 0-1.668.668-1.67 1.977v6.218H4.822V8.102c0-1.31.337-2.35 1.011-3.12.696-.77 1.608-1.164 2.74-1.164 1.311 0 2.302.5 2.962 1.498l.638 1.06.638-1.06c.66-.999 1.65-1.498 2.96-1.498 1.13 0 2.043.395 2.74 1.164.675.77 1.012 1.81 1.012 3.12z"/></svg></i> Mastodon</a>
<a class="m-item m-th" target="_blank" rel="noopener noreferrer nofollow external"><i class="glyph" aria-hidden="true"><svg data-symbol="th" width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z"/></svg></i> Threads</a>
<a class="m-item m-slack" target="_blank" rel="noopener noreferrer nofollow external" href="https://app.slack.com/client/" aria-label="Slack"><i class="glyph" aria-hidden="true"><svg data-symbol="slack" width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24"><path fill="#E01E5A" d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52z"/><path fill="#E01E5A" d="M6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z"/><path fill="#36C5F0" d="M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834z"/><path fill="#36C5F0" d="M8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z"/><path fill="#2EB67D" d="M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834z"/><path fill="#2EB67D" d="M17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z"/><path fill="#ECB22E" d="M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52z"/><path fill="#ECB22E" d="M15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z"/></svg></i> <span>Slack</span></a>
<button class="m-item m-cp" type="button" aria-live="polite"><i class="glyph" aria-hidden="true"><svg viewBox="0 0 20 20" fill="currentColor"><path d="M1.5 17Q2 6.5 11 6V2l7.5 7-7.5 7v-4.5q-5-.2-9.5 5.5Z"/></svg></i><span></span></button>
<button class="m-item m-native" type="button" hidden><i class="glyph" aria-hidden="true"><svg width="16" height="16" preserveAspectRatio="xMidYMid meet" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><circle cx="3" cy="9" r="1.7"/><circle cx="9" cy="9" r="1.7"/><circle cx="15" cy="9" r="1.7"/></svg></i> More options</button></div>
  </section>
</dialog>
`;
const words = {"close":"Close","copy":"Direct link","done":"✅ COPIED!","more":"More options","slack":"Copy title and link, then open Slack","copied":"Copied!","suffix":" and more","filters":1};
const start = () => mountShare(sharePrismV1, html, words);
if (document.body) start();
else document.addEventListener("DOMContentLoaded", start, {once:true});
})();
