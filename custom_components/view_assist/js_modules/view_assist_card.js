function e(e,t,i,o){var s,a=arguments.length,r=a<3?t:null===o?o=Object.getOwnPropertyDescriptor(t,i):o;if("object"==typeof Reflect&&"function"==typeof Reflect.decorate)r=Reflect.decorate(e,t,i,o);else for(var n=e.length-1;n>=0;n--)(s=e[n])&&(r=(a<3?s(r):a>3?s(t,i,r):s(t,i))||r);return a>3&&r&&Object.defineProperty(t,i,r),r}"function"==typeof SuppressedError&&SuppressedError;const t=globalThis,i=t.ShadowRoot&&(void 0===t.ShadyCSS||t.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,o=Symbol(),s=new WeakMap;let a=class{constructor(e,t,i){if(this._$cssResult$=!0,i!==o)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o;const t=this.t;if(i&&void 0===e){const i=void 0!==t&&1===t.length;i&&(e=s.get(t)),void 0===e&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),i&&s.set(t,e))}return e}toString(){return this.cssText}};const r=(e,...t)=>{const i=1===e.length?e[0]:t.reduce((t,i,o)=>t+(e=>{if(!0===e._$cssResult$)return e.cssText;if("number"==typeof e)return e;throw Error("Value passed to 'css' function must be a 'css' function result: "+e+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+e[o+1],e[0]);return new a(i,e,o)},n=i?e=>e:e=>e instanceof CSSStyleSheet?(e=>{let t="";for(const i of e.cssRules)t+=i.cssText;return(e=>new a("string"==typeof e?e:e+"",void 0,o))(t)})(e):e,{is:l,defineProperty:c,getOwnPropertyDescriptor:d,getOwnPropertyNames:h,getOwnPropertySymbols:p,getPrototypeOf:u}=Object,m=globalThis,g=m.trustedTypes,v=g?g.emptyScript:"",f=m.reactiveElementPolyfillSupport,w=(e,t)=>e,b={toAttribute(e,t){switch(t){case Boolean:e=e?v:null;break;case Object:case Array:e=null==e?e:JSON.stringify(e)}return e},fromAttribute(e,t){let i=e;switch(t){case Boolean:i=null!==e;break;case Number:i=null===e?null:Number(e);break;case Object:case Array:try{i=JSON.parse(e)}catch(e){i=null}}return i}},y=(e,t)=>!l(e,t),_={attribute:!0,type:String,converter:b,reflect:!1,useDefault:!1,hasChanged:y};Symbol.metadata??=Symbol("metadata"),m.litPropertyMetadata??=new WeakMap;let x=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=_){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){const i=Symbol(),o=this.getPropertyDescriptor(e,i,t);void 0!==o&&c(this.prototype,e,o)}}static getPropertyDescriptor(e,t,i){const{get:o,set:s}=d(this.prototype,e)??{get(){return this[t]},set(e){this[t]=e}};return{get:o,set(t){const a=o?.call(this);s?.call(this,t),this.requestUpdate(e,a,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??_}static _$Ei(){if(this.hasOwnProperty(w("elementProperties")))return;const e=u(this);e.finalize(),void 0!==e.l&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(w("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(w("properties"))){const e=this.properties,t=[...h(e),...p(e)];for(const i of t)this.createProperty(i,e[i])}const e=this[Symbol.metadata];if(null!==e){const t=litPropertyMetadata.get(e);if(void 0!==t)for(const[e,i]of t)this.elementProperties.set(e,i)}this._$Eh=new Map;for(const[e,t]of this.elementProperties){const i=this._$Eu(e,t);void 0!==i&&this._$Eh.set(i,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){const t=[];if(Array.isArray(e)){const i=new Set(e.flat(1/0).reverse());for(const e of i)t.unshift(n(e))}else void 0!==e&&t.push(n(e));return t}static _$Eu(e,t){const i=t.attribute;return!1===i?void 0:"string"==typeof i?i:"string"==typeof e?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),void 0!==this.renderRoot&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){const e=new Map,t=this.constructor.elementProperties;for(const i of t.keys())this.hasOwnProperty(i)&&(e.set(i,this[i]),delete this[i]);e.size>0&&(this._$Ep=e)}createRenderRoot(){const e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return((e,o)=>{if(i)e.adoptedStyleSheets=o.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(const i of o){const o=document.createElement("style"),s=t.litNonce;void 0!==s&&o.setAttribute("nonce",s),o.textContent=i.cssText,e.appendChild(o)}})(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,i){this._$AK(e,i)}_$ET(e,t){const i=this.constructor.elementProperties.get(e),o=this.constructor._$Eu(e,i);if(void 0!==o&&!0===i.reflect){const s=(void 0!==i.converter?.toAttribute?i.converter:b).toAttribute(t,i.type);this._$Em=e,null==s?this.removeAttribute(o):this.setAttribute(o,s),this._$Em=null}}_$AK(e,t){const i=this.constructor,o=i._$Eh.get(e);if(void 0!==o&&this._$Em!==o){const e=i.getPropertyOptions(o),s="function"==typeof e.converter?{fromAttribute:e.converter}:void 0!==e.converter?.fromAttribute?e.converter:b;this._$Em=o;const a=s.fromAttribute(t,e.type);this[o]=a??this._$Ej?.get(o)??a,this._$Em=null}}requestUpdate(e,t,i,o=!1,s){if(void 0!==e){const a=this.constructor;if(!1===o&&(s=this[e]),i??=a.getPropertyOptions(e),!((i.hasChanged??y)(s,t)||i.useDefault&&i.reflect&&s===this._$Ej?.get(e)&&!this.hasAttribute(a._$Eu(e,i))))return;this.C(e,t,i)}!1===this.isUpdatePending&&(this._$ES=this._$EP())}C(e,t,{useDefault:i,reflect:o,wrapped:s},a){i&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,a??t??this[e]),!0!==s||void 0!==a)||(this._$AL.has(e)||(this.hasUpdated||i||(t=void 0),this._$AL.set(e,t)),!0===o&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}const e=this.scheduleUpdate();return null!=e&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(const[e,t]of this._$Ep)this[e]=t;this._$Ep=void 0}const e=this.constructor.elementProperties;if(e.size>0)for(const[t,i]of e){const{wrapped:e}=i,o=this[t];!0!==e||this._$AL.has(t)||void 0===o||this.C(t,void 0,i,o)}}let e=!1;const t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(e=>e.hostUpdate?.()),this.update(t)):this._$EM()}catch(t){throw e=!1,this._$EM(),t}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(e){}firstUpdated(e){}};x.elementStyles=[],x.shadowRootOptions={mode:"open"},x[w("elementProperties")]=new Map,x[w("finalized")]=new Map,f?.({ReactiveElement:x}),(m.reactiveElementVersions??=[]).push("2.1.2");const A=globalThis,$=e=>e,k=A.trustedTypes,C=k?k.createPolicy("lit-html",{createHTML:e=>e}):void 0,H="$lit$",V=`lit$${Math.random().toFixed(9).slice(2)}$`,M="?"+V,L=`<${M}>`,z=document,S=()=>z.createComment(""),E=e=>null===e||"object"!=typeof e&&"function"!=typeof e,q=Array.isArray,T="[ \t\n\f\r]",P=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,N=/-->/g,R=/>/g,O=RegExp(`>|${T}(?:([^\\s"'>=/]+)(${T}*=${T}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`,"g"),D=/'/g,j=/"/g,Z=/^(?:script|style|textarea|title)$/i,I=e=>(t,...i)=>({_$litType$:e,strings:t,values:i}),F=I(1),U=I(2),W=Symbol.for("lit-noChange"),B=Symbol.for("lit-nothing"),Q=new WeakMap,X=z.createTreeWalker(z,129);function G(e,t){if(!q(e)||!e.hasOwnProperty("raw"))throw Error("invalid template strings array");return void 0!==C?C.createHTML(t):t}class J{constructor({strings:e,_$litType$:t},i){let o;this.parts=[];let s=0,a=0;const r=e.length-1,n=this.parts,[l,c]=((e,t)=>{const i=e.length-1,o=[];let s,a=2===t?"<svg>":3===t?"<math>":"",r=P;for(let t=0;t<i;t++){const i=e[t];let n,l,c=-1,d=0;for(;d<i.length&&(r.lastIndex=d,l=r.exec(i),null!==l);)d=r.lastIndex,r===P?"!--"===l[1]?r=N:void 0!==l[1]?r=R:void 0!==l[2]?(Z.test(l[2])&&(s=RegExp("</"+l[2],"g")),r=O):void 0!==l[3]&&(r=O):r===O?">"===l[0]?(r=s??P,c=-1):void 0===l[1]?c=-2:(c=r.lastIndex-l[2].length,n=l[1],r=void 0===l[3]?O:'"'===l[3]?j:D):r===j||r===D?r=O:r===N||r===R?r=P:(r=O,s=void 0);const h=r===O&&e[t+1].startsWith("/>")?" ":"";a+=r===P?i+L:c>=0?(o.push(n),i.slice(0,c)+H+i.slice(c)+V+h):i+V+(-2===c?t:h)}return[G(e,a+(e[i]||"<?>")+(2===t?"</svg>":3===t?"</math>":"")),o]})(e,t);if(this.el=J.createElement(l,i),X.currentNode=this.el.content,2===t||3===t){const e=this.el.content.firstChild;e.replaceWith(...e.childNodes)}for(;null!==(o=X.nextNode())&&n.length<r;){if(1===o.nodeType){if(o.hasAttributes())for(const e of o.getAttributeNames())if(e.endsWith(H)){const t=c[a++],i=o.getAttribute(e).split(V),r=/([.?@])?(.*)/.exec(t);n.push({type:1,index:s,name:r[2],strings:i,ctor:"."===r[1]?ie:"?"===r[1]?oe:"@"===r[1]?se:te}),o.removeAttribute(e)}else e.startsWith(V)&&(n.push({type:6,index:s}),o.removeAttribute(e));if(Z.test(o.tagName)){const e=o.textContent.split(V),t=e.length-1;if(t>0){o.textContent=k?k.emptyScript:"";for(let i=0;i<t;i++)o.append(e[i],S()),X.nextNode(),n.push({type:2,index:++s});o.append(e[t],S())}}}else if(8===o.nodeType)if(o.data===M)n.push({type:2,index:s});else{let e=-1;for(;-1!==(e=o.data.indexOf(V,e+1));)n.push({type:7,index:s}),e+=V.length-1}s++}}static createElement(e,t){const i=z.createElement("template");return i.innerHTML=e,i}}function K(e,t,i=e,o){if(t===W)return t;let s=void 0!==o?i._$Co?.[o]:i._$Cl;const a=E(t)?void 0:t._$litDirective$;return s?.constructor!==a&&(s?._$AO?.(!1),void 0===a?s=void 0:(s=new a(e),s._$AT(e,i,o)),void 0!==o?(i._$Co??=[])[o]=s:i._$Cl=s),void 0!==s&&(t=K(e,s._$AS(e,t.values),s,o)),t}class Y{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){const{el:{content:t},parts:i}=this._$AD,o=(e?.creationScope??z).importNode(t,!0);X.currentNode=o;let s=X.nextNode(),a=0,r=0,n=i[0];for(;void 0!==n;){if(a===n.index){let t;2===n.type?t=new ee(s,s.nextSibling,this,e):1===n.type?t=new n.ctor(s,n.name,n.strings,this,e):6===n.type&&(t=new ae(s,this,e)),this._$AV.push(t),n=i[++r]}a!==n?.index&&(s=X.nextNode(),a++)}return X.currentNode=z,o}p(e){let t=0;for(const i of this._$AV)void 0!==i&&(void 0!==i.strings?(i._$AI(e,i,t),t+=i.strings.length-2):i._$AI(e[t])),t++}}class ee{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,i,o){this.type=2,this._$AH=B,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=i,this.options=o,this._$Cv=o?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode;const t=this._$AM;return void 0!==t&&11===e?.nodeType&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=K(this,e,t),E(e)?e===B||null==e||""===e?(this._$AH!==B&&this._$AR(),this._$AH=B):e!==this._$AH&&e!==W&&this._(e):void 0!==e._$litType$?this.$(e):void 0!==e.nodeType?this.T(e):(e=>q(e)||"function"==typeof e?.[Symbol.iterator])(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==B&&E(this._$AH)?this._$AA.nextSibling.data=e:this.T(z.createTextNode(e)),this._$AH=e}$(e){const{values:t,_$litType$:i}=e,o="number"==typeof i?this._$AC(e):(void 0===i.el&&(i.el=J.createElement(G(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===o)this._$AH.p(t);else{const e=new Y(o,this),i=e.u(this.options);e.p(t),this.T(i),this._$AH=e}}_$AC(e){let t=Q.get(e.strings);return void 0===t&&Q.set(e.strings,t=new J(e)),t}k(e){q(this._$AH)||(this._$AH=[],this._$AR());const t=this._$AH;let i,o=0;for(const s of e)o===t.length?t.push(i=new ee(this.O(S()),this.O(S()),this,this.options)):i=t[o],i._$AI(s),o++;o<t.length&&(this._$AR(i&&i._$AB.nextSibling,o),t.length=o)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){const t=$(e).nextSibling;$(e).remove(),e=t}}setConnected(e){void 0===this._$AM&&(this._$Cv=e,this._$AP?.(e))}}class te{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,i,o,s){this.type=1,this._$AH=B,this._$AN=void 0,this.element=e,this.name=t,this._$AM=o,this.options=s,i.length>2||""!==i[0]||""!==i[1]?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=B}_$AI(e,t=this,i,o){const s=this.strings;let a=!1;if(void 0===s)e=K(this,e,t,0),a=!E(e)||e!==this._$AH&&e!==W,a&&(this._$AH=e);else{const o=e;let r,n;for(e=s[0],r=0;r<s.length-1;r++)n=K(this,o[i+r],t,r),n===W&&(n=this._$AH[r]),a||=!E(n)||n!==this._$AH[r],n===B?e=B:e!==B&&(e+=(n??"")+s[r+1]),this._$AH[r]=n}a&&!o&&this.j(e)}j(e){e===B?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}}class ie extends te{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===B?void 0:e}}class oe extends te{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==B)}}class se extends te{constructor(e,t,i,o,s){super(e,t,i,o,s),this.type=5}_$AI(e,t=this){if((e=K(this,e,t,0)??B)===W)return;const i=this._$AH,o=e===B&&i!==B||e.capture!==i.capture||e.once!==i.once||e.passive!==i.passive,s=e!==B&&(i===B||o);o&&this.element.removeEventListener(this.name,this,i),s&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){"function"==typeof this._$AH?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}}class ae{constructor(e,t,i){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(e){K(this,e)}}const re={I:ee},ne=A.litHtmlPolyfillSupport;ne?.(J,ee),(A.litHtmlVersions??=[]).push("3.3.3");const le=globalThis;let ce=class extends x{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){const e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){const t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=((e,t,i)=>{const o=i?.renderBefore??t;let s=o._$litPart$;if(void 0===s){const e=i?.renderBefore??null;o._$litPart$=s=new ee(t.insertBefore(S(),e),e,void 0,i??{})}return s._$AI(e),s})(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return W}};ce._$litElement$=!0,ce.finalized=!0,le.litElementHydrateSupport?.({LitElement:ce});const de=le.litElementPolyfillSupport;de?.({LitElement:ce}),(le.litElementVersions??=[]).push("4.2.2");const he=e=>(...t)=>({_$litDirective$:e,values:t});let pe=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,i){this._$Ct=e,this._$AM=t,this._$Ci=i}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};const ue=he(class extends pe{constructor(e){if(super(e),1!==e.type||"class"!==e.name||e.strings?.length>2)throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.")}render(e){return" "+Object.keys(e).filter(t=>e[t]).join(" ")+" "}update(e,[t]){if(void 0===this.st){this.st=new Set,void 0!==e.strings&&(this.nt=new Set(e.strings.join(" ").split(/\s/).filter(e=>""!==e)));for(const e in t)t[e]&&!this.nt?.has(e)&&this.st.add(e);return this.render(t)}const i=e.element.classList;for(const e of this.st)e in t||(i.remove(e),this.st.delete(e));for(const e in t){const o=!!t[e];o===this.st.has(e)||this.nt?.has(e)||(o?(i.add(e),this.st.add(e)):(i.remove(e),this.st.delete(e)))}return W}}),me={attribute:!0,type:String,converter:b,reflect:!1,hasChanged:y},ge=(e=me,t,i)=>{const{kind:o,metadata:s}=i;let a=globalThis.litPropertyMetadata.get(s);if(void 0===a&&globalThis.litPropertyMetadata.set(s,a=new Map),"setter"===o&&((e=Object.create(e)).wrapped=!0),a.set(i.name,e),"accessor"===o){const{name:o}=i;return{set(i){const s=t.get.call(this);t.set.call(this,i),this.requestUpdate(o,s,e,!0,i)},init(t){return void 0!==t&&this.C(o,void 0,e,t),t}}}if("setter"===o){const{name:o}=i;return function(i){const s=this[o];t.call(this,i),this.requestUpdate(o,s,e,!0,i)}}throw Error("Unsupported decorator location: "+o)};function ve(e){return(t,i)=>"object"==typeof i?ge(e,t,i):((e,t,i)=>{const o=t.hasOwnProperty(i);return t.constructor.createProperty(i,e),o?Object.getOwnPropertyDescriptor(t,i):void 0})(e,t,i)}function fe(e){return ve({...e,state:!0,attribute:!1})}function we(e,t){return(t,i,o)=>((e,t,i)=>(i.configurable=!0,i.enumerable=!0,Reflect.decorate&&"object"!=typeof t&&Object.defineProperty(e,t,i),i))(t,i,{get(){return(t=>t.renderRoot?.querySelector(e)??null)(this)}})}const{I:be}=re,ye=e=>e,_e=()=>document.createComment(""),xe=(e,t,i)=>{const o=e._$AA.parentNode,s=void 0===t?e._$AB:t._$AA;if(void 0===i){const t=o.insertBefore(_e(),s),a=o.insertBefore(_e(),s);i=new be(t,a,e,e.options)}else{const t=i._$AB.nextSibling,a=i._$AM,r=a!==e;if(r){let t;i._$AQ?.(e),i._$AM=e,void 0!==i._$AP&&(t=e._$AU)!==a._$AU&&i._$AP(t)}if(t!==s||r){let e=i._$AA;for(;e!==t;){const t=ye(e).nextSibling;ye(o).insertBefore(e,s),e=t}}}return i},Ae=(e,t,i=e)=>(e._$AI(t,i),e),$e={},ke=(e,t=$e)=>e._$AH=t,Ce=e=>{e._$AR(),e._$AA.remove()},He=(e,t,i)=>{const o=new Map;for(let s=t;s<=i;s++)o.set(e[s],s);return o},Ve=he(class extends pe{constructor(e){if(super(e),2!==e.type)throw Error("repeat() can only be used in text expressions")}dt(e,t,i){let o;void 0===i?i=t:void 0!==t&&(o=t);const s=[],a=[];let r=0;for(const t of e)s[r]=o?o(t,r):r,a[r]=i(t,r),r++;return{values:a,keys:s}}render(e,t,i){return this.dt(e,t,i).values}update(e,[t,i,o]){const s=(e=>e._$AH)(e),{values:a,keys:r}=this.dt(t,i,o);if(!Array.isArray(s))return this.ut=r,a;const n=this.ut??=[],l=[];let c,d,h=0,p=s.length-1,u=0,m=a.length-1;for(;h<=p&&u<=m;)if(null===s[h])h++;else if(null===s[p])p--;else if(n[h]===r[u])l[u]=Ae(s[h],a[u]),h++,u++;else if(n[p]===r[m])l[m]=Ae(s[p],a[m]),p--,m--;else if(n[h]===r[m])l[m]=Ae(s[h],a[m]),xe(e,l[m+1],s[h]),h++,m--;else if(n[p]===r[u])l[u]=Ae(s[p],a[u]),xe(e,s[h],s[p]),p--,u++;else if(void 0===c&&(c=He(r,u,m),d=He(n,h,p)),c.has(n[h]))if(c.has(n[p])){const t=d.get(r[u]),i=void 0!==t?s[t]:null;if(null===i){const t=xe(e,s[h]);Ae(t,a[u]),l[u]=t}else l[u]=Ae(i,a[u]),xe(e,s[h],i),s[t]=null;u++}else Ce(s[p]),p--;else Ce(s[h]),h++;for(;u<=m;){const t=xe(e,l[m+1]);Ae(t,a[u]),l[u++]=t}for(;h<=p;){const e=s[h++];null!==e&&Ce(e)}return this.ut=r,ke(e,l),W}}),Me="important",Le=" !"+Me,ze=he(class extends pe{constructor(e){if(super(e),1!==e.type||"style"!==e.name||e.strings?.length>2)throw Error("The `styleMap` directive must be used in the `style` attribute and must be the only part in the attribute.")}render(e){return Object.keys(e).reduce((t,i)=>{const o=e[i];return null==o?t:t+`${i=i.includes("-")?i:i.replace(/(?:^(webkit|moz|ms|o)|)(?=[A-Z])/g,"-$&").toLowerCase()}:${o};`},"")}update(e,[t]){const{style:i}=e.element;if(void 0===this.ft)return this.ft=new Set(Object.keys(t)),this.render(t);for(const e of this.ft)null==t[e]&&(this.ft.delete(e),e.includes("-")?i.removeProperty(e):i[e]=null);for(const e in t){const o=t[e];if(null!=o){this.ft.add(e);const t="string"==typeof o&&o.endsWith(Le);e.includes("-")||t?i.setProperty(e,t?o.slice(0,-11):o,t?Me:""):i[e]=o}}return W}}),Se=Symbol.for(""),Ee=e=>{if(e?.r===Se)return e?._$litStatic$},qe=e=>({_$litStatic$:e,r:Se}),Te=new Map,Pe=(e=>(t,...i)=>{const o=i.length;let s,a;const r=[],n=[];let l,c=0,d=!1;for(;c<o;){for(l=t[c];c<o&&void 0!==(a=i[c],s=Ee(a));)l+=s+t[++c],d=!0;c!==o&&n.push(a),r.push(l),c++}if(c===o&&r.push(t[o]),d){const e=r.join("$$lit$$");void 0===(t=Te.get(e))&&(r.raw=r,Te.set(e,t=r)),i=n}return e(t,...i)})(F),Ne="0.1.12",Re="view-assist-card",Oe=`${Re}-editor`,De="View Assist Card";function je(e,t){customElements.get(e)||customElements.define(e,t)}const Ze=new Set;class Ie extends ce{constructor(){super(...arguments),this.fit="cover",this.dim=0,this._layers=[void 0,void 0],this._active=0,this._instant=!1}willUpdate(e){if(!e.has("url"))return;if(!this.url)return void(this._layers=[void 0,void 0]);if(this.url===this._layers[this._active])return;if(!this._layers[this._active]&&Ze.has(this.url)){const e=[void 0,void 0];return e[this._active]=this.url,this._layers=e,void(this._instant=!0)}const t=0===this._active?1:0,i=[...this._layers];i[t]=this.url,this._layers=i}_loaded(e){const t=this._layers[e];t&&Ze.add(t),t===this.url&&(this._active=e),this._instant=!1}render(){const e=this.color?F`<div class="color" style=${ze({background:this.color})}></div>`:B;return this.url?F`
      ${e}
      ${[0,1].map(e=>this._layers[e]?F`<img
              class=${ue({visible:e===this._active,instant:this._instant})}
              src=${this._layers[e]}
              alt=""
              style=${ze({objectFit:this.fit})}
              @load=${()=>this._loaded(e)}
            />`:B)}
      ${this.dim>0?F`<div class="dim" style=${ze({opacity:String(this.dim/100)})}></div>`:B}
    `:e}static{this.styles=r`
    :host {
      position: absolute;
      inset: 0;
      overflow: hidden;
      pointer-events: none;
      border-radius: inherit;
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      opacity: 0;
      transition: opacity var(--va-background-transition, 1s) ease-in-out;
    }
    img.visible {
      opacity: 1;
    }
    img.instant {
      transition: none;
    }
    .color,
    .dim {
      position: absolute;
      inset: 0;
      background: var(--va-background-dim-color, #000);
    }
  `}}e([ve()],Ie.prototype,"url",void 0),e([ve()],Ie.prototype,"color",void 0),e([ve()],Ie.prototype,"fit",void 0),e([ve({type:Number})],Ie.prototype,"dim",void 0),e([fe()],Ie.prototype,"_layers",void 0),e([fe()],Ie.prototype,"_active",void 0),e([fe()],Ie.prototype,"_instant",void 0),je("va-card-background",Ie);const Fe=["view_assist","image","color","none"],Ue=["cover","contain"],We={source:"view_assist",fit:"cover",dim:20},Be=/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;function Qe(e){return"string"==typeof e&&Be.test(e)}function Xe(e){if(!Qe(e))return;return(4===e.length?[...e.slice(1)].map(e=>e+e):[e.slice(1,3),e.slice(3,5),e.slice(5,7)]).map(e=>parseInt(e,16))}function Ge(e){return`#${e.slice(0,3).map(e=>Math.max(0,Math.min(255,Math.round(e))).toString(16).padStart(2,"0")).join("")}`}function Je(e){const t=Xe(e);if(!t)return!1;const[i,o,s]=t.map(e=>{const t=e/255;return t<=.03928?t/12.92:((t+.055)/1.055)**2.4});return.2126*i+.7152*o+.0722*s<.179}function Ke(e){if(null==e)return{};if("string"==typeof e)return Fe.includes(e)?{source:e}:Qe(e)?{source:"color",color:e}:{source:"image",image:e};if("object"!=typeof e||Array.isArray(e))throw new Error("background must be an object or a string");return e}function Ye(e){const t={...We,...Ke(e)};if(!Fe.includes(t.source))throw new Error(`background: source must be one of ${Fe.join(", ")}`);if("image"===t.source&&("string"!=typeof t.image||!t.image))throw new Error("background: image is required when source is image");if("color"===t.source&&!Qe(t.color))throw new Error('background: color must be a hex colour (e.g. "#1e3a5f") when source is color');if(!Ue.includes(t.fit))throw new Error(`background: fit must be one of ${Ue.join(", ")}`);if("number"!=typeof t.dim||t.dim<0||t.dim>90)throw new Error("background: dim must be between 0 and 90");return t}var et="M11,15H13V17H11V15M11,7H13V13H11V7M12,2C6.47,2 2,6.5 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20Z",tt="M3,5A2,2 0 0,1 5,3H19A2,2 0 0,1 21,5V19A2,2 0 0,1 19,21H5C3.89,21 3,20.1 3,19V5M5,5V19H19V5H5M11,7H13A2,2 0 0,1 15,9V17H13V13H11V17H9V9A2,2 0 0,1 11,7M11,9V11H13V9H11Z",it="M9.5,13.09L10.91,14.5L6.41,19H10V21H3V14H5V17.59L9.5,13.09M10.91,9.5L9.5,10.91L5,6.41V10H3V3H10V5H6.41L10.91,9.5M14.5,13.09L19,17.59V14H21V21H14V19H17.59L13.09,14.5L14.5,13.09M13.09,9.5L17.59,5H14V3H21V10H19V6.41L14.5,10.91L13.09,9.5Z",ot="M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z",st="M20,20H4A2,2 0 0,1 2,18V6A2,2 0 0,1 4,4H20A2,2 0 0,1 22,6V18A2,2 0 0,1 20,20M4,6V18H20V6H4Z",at="M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z",rt="M12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22C6.47,22 2,17.5 2,12A10,10 0 0,1 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z",nt="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z",lt="M8,3A2,2 0 0,0 6,5V9A2,2 0 0,1 4,11H3V13H4A2,2 0 0,1 6,15V19A2,2 0 0,0 8,21H10V19H8V14A2,2 0 0,0 6,12A2,2 0 0,0 8,10V5H10V3M16,3A2,2 0 0,1 18,5V9A2,2 0 0,0 20,11H21V13H20A2,2 0 0,0 18,15V19A2,2 0 0,1 16,21H14V19H16V14A2,2 0 0,1 18,12A2,2 0 0,1 16,10V5H14V3H16Z",ct="M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19M8,9H16V19H8V9M15.5,4L14.5,3H9.5L8.5,4H5V6H19V4H15.5Z",dt="M3,5H9V11H3V5M5,7V9H7V7H5M11,7H21V9H11V7M11,15H21V17H11V15M5,20L1.5,16.5L2.91,15.09L5,17.17L9.59,12.59L11,14L5,20Z",ht="M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3M13.96,12.29L11.21,15.83L9.25,13.47L6.5,17H17.5L13.96,12.29Z",pt="M11 15H17V17H11V15M9 7H7V9H9V7M11 13H17V11H11V13M11 9H17V7H11V9M9 11H7V13H9V11M21 5V19C21 20.1 20.1 21 19 21H5C3.9 21 3 20.1 3 19V5C3 3.9 3.9 3 5 3H19C20.1 3 21 3.9 21 5M19 5H5V19H19V5M9 15H7V17H9V15Z",ut="M3,6H21V8H3V6M3,11H21V13H3V11M3,16H21V18H3V16Z",mt="M6,2H18A2,2 0 0,1 20,4V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V4A2,2 0 0,1 6,2M6,4V8H18V4H6Z",gt="M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z",vt="M21,9L17,5V8H10V10H17V13M7,11L3,15L7,19V16H14V14H7V11Z",ft="M3,4H20A2,2 0 0,1 22,6V8H18V6H5V18H14V20H3A2,2 0 0,1 1,18V6A2,2 0 0,1 3,4M17,10H23A1,1 0 0,1 24,11V21A1,1 0 0,1 23,22H17A1,1 0 0,1 16,21V11A1,1 0 0,1 17,10M18,12V19H22V12H18Z",wt="M12,20A7,7 0 0,1 5,13A7,7 0 0,1 12,6A7,7 0 0,1 19,13A7,7 0 0,1 12,20M19.03,7.39L20.45,5.97C20,5.46 19.55,5 19.04,4.56L17.62,6C16.07,4.74 14.12,4 12,4A9,9 0 0,0 3,13A9,9 0 0,0 12,22C17,22 21,17.97 21,13C21,10.88 20.26,8.93 19.03,7.39M11,14H13V8H11M15,1H9V3H15V1Z",bt="M20.41,3C21.8,5.71 22.35,8.84 22,12C21.8,15.16 20.7,18.29 18.83,21L17.3,20C18.91,17.57 19.85,14.8 20,12C20.34,9.2 19.89,6.43 18.7,4L20.41,3M5.17,3L6.7,4C5.09,6.43 4.15,9.2 4,12C3.66,14.8 4.12,17.57 5.3,20L3.61,21C2.21,18.29 1.65,15.17 2,12C2.2,8.84 3.3,5.71 5.17,3M12.08,10.68L14.4,7.45H16.93L13.15,12.45L15.35,17.37H13.09L11.71,14L9.28,17.33H6.76L10.66,12.21L8.53,7.45H10.8L12.08,10.68Z",yt="M3 11H11V3H3M5 5H9V9H5M13 21H21V13H13M15 15H19V19H15M3 21H11V13H3M5 15H9V19H5M13 3V11H21V3M19 9H15V5H19Z",_t="M6,19A5,5 0 0,1 1,14A5,5 0 0,1 6,9C7,6.65 9.3,5 12,5C15.43,5 18.24,7.66 18.5,11.03L19,11A4,4 0 0,1 23,15A4,4 0 0,1 19,19H6M19,13H17V12A5,5 0 0,0 12,7C9.5,7 7.45,8.82 7.06,11.19C6.73,11.07 6.37,11 6,11A3,3 0 0,0 3,14A3,3 0 0,0 6,17H19A2,2 0 0,0 21,15A2,2 0 0,0 19,13Z",xt="M17.75,4.09L15.22,6.03L16.13,9.09L13.5,7.28L10.87,9.09L11.78,6.03L9.25,4.09L12.44,4L13.5,1L14.56,4L17.75,4.09M21.25,11L19.61,12.25L20.2,14.23L18.5,13.06L16.8,14.23L17.39,12.25L15.75,11L17.81,10.95L18.5,9L19.19,10.95L21.25,11M18.97,15.95C19.8,15.87 20.69,17.05 20.16,17.8C19.84,18.25 19.5,18.67 19.08,19.07C15.17,23 8.84,23 4.94,19.07C1.03,15.17 1.03,8.83 4.94,4.93C5.34,4.53 5.76,4.17 6.21,3.85C6.96,3.32 8.14,4.21 8.06,5.04C7.79,7.9 8.75,10.87 10.95,13.06C13.14,15.26 16.1,16.22 18.97,15.95M17.33,17.97C14.5,17.81 11.7,16.64 9.53,14.5C7.36,12.31 6.2,9.5 6.04,6.68C3.23,9.82 3.34,14.64 6.35,17.66C9.37,20.67 14.19,20.78 17.33,17.97Z",At="M12.74,5.47C15.1,6.5 16.35,9.03 15.92,11.46C17.19,12.56 18,14.19 18,16V16.17C18.31,16.06 18.65,16 19,16A3,3 0 0,1 22,19A3,3 0 0,1 19,22H6A4,4 0 0,1 2,18A4,4 0 0,1 6,14H6.27C5,12.45 4.6,10.24 5.5,8.26C6.72,5.5 9.97,4.24 12.74,5.47M11.93,7.3C10.16,6.5 8.09,7.31 7.31,9.07C6.85,10.09 6.93,11.22 7.41,12.13C8.5,10.83 10.16,10 12,10C12.7,10 13.38,10.12 14,10.34C13.94,9.06 13.18,7.86 11.93,7.3M13.55,3.64C13,3.4 12.45,3.23 11.88,3.12L14.37,1.82L15.27,4.71C14.76,4.29 14.19,3.93 13.55,3.64M6.09,4.44C5.6,4.79 5.17,5.19 4.8,5.63L4.91,2.82L7.87,3.5C7.25,3.71 6.65,4.03 6.09,4.44M18,9.71C17.91,9.12 17.78,8.55 17.59,8L19.97,9.5L17.92,11.73C18.03,11.08 18.05,10.4 18,9.71M3.04,11.3C3.11,11.9 3.24,12.47 3.43,13L1.06,11.5L3.1,9.28C3,9.93 2.97,10.61 3.04,11.3M19,18H16V16A4,4 0 0,0 12,12A4,4 0 0,0 8,16H6A2,2 0 0,0 4,18A2,2 0 0,0 6,20H19A1,1 0 0,0 20,19A1,1 0 0,0 19,18Z",$t="M4,10A1,1 0 0,1 3,9A1,1 0 0,1 4,8H12A2,2 0 0,0 14,6A2,2 0 0,0 12,4C11.45,4 10.95,4.22 10.59,4.59C10.2,5 9.56,5 9.17,4.59C8.78,4.2 8.78,3.56 9.17,3.17C9.9,2.45 10.9,2 12,2A4,4 0 0,1 16,6A4,4 0 0,1 12,10H4M19,12A1,1 0 0,0 20,11A1,1 0 0,0 19,10C18.72,10 18.47,10.11 18.29,10.29C17.9,10.68 17.27,10.68 16.88,10.29C16.5,9.9 16.5,9.27 16.88,8.88C17.42,8.34 18.17,8 19,8A3,3 0 0,1 22,11A3,3 0 0,1 19,14H5A1,1 0 0,1 4,13A1,1 0 0,1 5,12H19M18,18H4A1,1 0 0,1 3,17A1,1 0 0,1 4,16H18A3,3 0 0,1 21,19A3,3 0 0,1 18,22C17.17,22 16.42,21.66 15.88,21.12C15.5,20.73 15.5,20.1 15.88,19.71C16.27,19.32 16.9,19.32 17.29,19.71C17.47,19.89 17.72,20 18,20A1,1 0 0,0 19,19A1,1 0 0,0 18,18Z";const kt="default",Ct=["background","night_mode","header","layout","widgets"],Ht=e=>Array.isArray(e?.alternates)?e.alternates:[];function Vt(e){return[kt,...Ht(e).map(e=>e.name)]}function Mt(e,t){const i=t===kt?e:Ht(e).find(e=>e.name===t),o={};if(!i)return o;for(const e of Ct)void 0!==i[e]&&(o[e]=i[e]);return o}const Lt=["header","background","night_mode","layout","widgets"],zt=["type","version","variables",...Lt,"alternates"],St=["name","devices",...Lt];function Et(e,t){const i={};for(const o of t)o in e&&(i[o]=e[o]);for(const[t,o]of Object.entries(e))t in i||(i[t]=o);return i}const qt=e=>Array.isArray(e)?e.map(e=>e&&"object"==typeof e&&!Array.isArray(e)?function(e){return Et(e,["type",...Object.keys(e).filter(e=>"type"!==e).sort()])}(e):e):e;function Tt(e,t){return"string"==typeof e&&e.trim()?e===kt?"reserved":t.includes(e)?"duplicate":void 0:"empty"}const Pt=new Set;let Nt;function Rt(e){e!==Nt&&(Nt=e,Pt.forEach(t=>t(e)))}const Ot={brightness:10};function Dt(e){if(null==e)return{...Ot};if("object"!=typeof e||Array.isArray(e))throw new Error("night_mode must be an object");const t=e.brightness;if(void 0!==t&&("number"!=typeof t||!(t>=0&&t<=50)))throw new Error("night_mode: brightness must be a percentage from 0 to 50");return{brightness:t??Ot.brightness}}function jt(e){return Object.fromEntries(Object.entries(e).filter(([,e])=>void 0!==e&&""!==e))}function Zt(e,t){return Object.fromEntries(Object.entries(jt(e)).filter(([e,i])=>!((e,t)=>e===t||"object"==typeof e&&JSON.stringify(e)===JSON.stringify(t))(t[e],i)))}const It=new RegExp(`^\\d+(\\.\\d+)?(${["px","rem","em","%","vw","vh","vmin","vmax","cqi","cqw","cqh"].join("|")})?$`);function Ft(e){return"number"==typeof e?Number.isFinite(e)&&e>=0:"string"==typeof e&&It.test(e.trim())}function Ut(e){if(null==e||""===e||!Ft(e))return;const t=String(e).trim();return/\d$/.test(t)?`${t}px`:t}function Wt(e){return!("string"!=typeof e||!e.trim())&&("undefined"==typeof CSS||"function"!=typeof CSS.supports||CSS.supports("color",e.trim()))}const Bt={thin:100,extra_light:200,light:300,regular:400,medium:500,semi_bold:600,bold:700,extra_bold:800,black:900},Qt=e=>"string"==typeof e&&Object.hasOwn(Bt,e);function Xt(e){return e&&Qt(e)?String(Bt[e]):void 0}function Gt(e){return{select:{mode:"dropdown",options:Object.keys(Bt).map(t=>({value:t,label:`${e(`font_weights.${t}`)} (${Bt[t]})`}))}}}function Jt(e,t){return{type:"expandable",name:e,flatten:!0,schema:t}}function Kt(e){return e.every(e=>"schema"in e&&Array.isArray(e.schema)&&Kt(e.schema))}function Yt(e){const t=[];let i=[];const o=()=>{i.length&&t.push({schema:i}),i=[]};for(const s of e)"type"in s&&"expandable"===s.type&&s.flatten&&s.name?(o(),t.push({name:s.name,schema:[...s.schema]})):i.push(s);return o(),t.filter(e=>!Kt(e.schema))}function ei(e){return e.flatMap(e=>"type"in e&&"expandable"===e.type&&e.flatten?ei(e.schema):[e])}function ti(e,t){return{name:e,selector:{select:{mode:"list",options:t.map(e=>({value:String(e.value),label:e.label}))}},icon_choice:t}}function ii(e){return"selector"in e?e.icon_choice:void 0}const oi=[2026,1];function si(e){const[t,i]=String(e?.config?.version??"").split(".").map(e=>parseInt(e,10));return!(!Number.isFinite(t)||!Number.isFinite(i))&&(t>oi[0]||t===oi[0]&&i>=oi[1])}function ai(e,t,{active:i,translationKey:o}){return{name:e,selector:{choose:{choices:Object.fromEntries(Object.entries(t).map(([e,t])=>[e,{selector:t}])),translation_key:o}},choose_active:i}}function ri(e){return"selector"in e?e.choose_active:void 0}const ni=["M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3M12,17H14V7H10V9H12","M15,15H11V13H13A2,2 0 0,0 15,11V9C15,7.89 14.1,7 13,7H9V9H13V11H11A2,2 0 0,0 9,13V17H15M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3Z","M15,15V13.5A1.5,1.5 0 0,0 13.5,12A1.5,1.5 0 0,0 15,10.5V9C15,7.89 14.1,7 13,7H9V9H13V11H11V13H13V15H9V17H13A2,2 0 0,0 15,15M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3Z","M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3M13,17H15V7H13V11H11V7H9V13H13","M15,15V13C15,11.89 14.1,11 13,11H11V9H15V7H9V13H13V15H9V17H13A2,2 0 0,0 15,15M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3Z","M11,13H13V15H11M11,17H13A2,2 0 0,0 15,15V13C15,11.89 14.1,11 13,11H11V9H15V7H11A2,2 0 0,0 9,9V15C9,16.11 9.9,17 11,17M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3Z"];function li(e,t){return ti(e,t.map((e,t)=>({...e,icon:ni[Math.min(t,ni.length-1)]})))}const ci=100;function di(e){if(e)return`color-mix(in srgb, var(--va-card-base-background) ${ci-Math.min(Math.max(e,0),ci)}%, transparent)`}const hi=e=>di(e)??"var(--va-card-base-background)",pi=e=>(e??0)<=50;function ui(e,t){if(void 0!==t&&("number"!=typeof t||t<0||t>ci))throw new Error(`${e}: transparency must be a number from 0 to 100`)}const mi={number:{min:0,max:ci,step:5,mode:"slider",unit_of_measurement:"%"}},gi=r`
  .surface {
    background: var(--surface-background);
    border-radius: var(--ha-card-border-radius, 12px);
  }
  .surface.solid {
    --primary-text-color: var(--va-theme-primary-text-color);
    --secondary-text-color: var(--va-theme-secondary-text-color);
    text-shadow: none;
  }
`,vi=["left","center","right"],fi=["none","degree","full"],wi=["clock","weather","timers","status_icons","menu"],bi=["small","default","large","x_large"],yi={number:{min:-50,max:50,step:10,mode:"slider",unit_of_measurement:"%"}};function _i(e,t){if(!t)return;const i=t.config?.unit_system?.temperature||"°C",o=new Intl.NumberFormat(t.locale?.language||t.language).format("°F"===i?70:21);return"none"===e?o:"degree"===e?`${o}°`:`${o} ${i}`}function xi(e,t){return[Ai(e,t),{name:"icon_size",selector:yi},{name:"text_size",selector:yi}]}function Ai(e,t){return ti("unit",fi.map(i=>({value:i,label:_i(i,t)??e(`units.${i}`),icon:"none"===i?"M4,17V9H2V7H6V17H4M22,15C22,16.11 21.1,17 20,17H16V15H20V13H18V11H20V9H16V7H20A2,2 0 0,1 22,9V10.5A1.5,1.5 0 0,1 20.5,12A1.5,1.5 0 0,1 22,13.5V15M14,15V17H8V13C8,11.89 8.9,11 10,11H12V9H8V7H12A2,2 0 0,1 14,9V11C14,12.11 13.1,13 12,13H10V15H14Z":"degree"===i?"M12,10A2,2 0 0,0 10,12C10,13.11 10.9,14 12,14C13.11,14 14,13.11 14,12A2,2 0 0,0 12,10Z":"°F"===t?.config?.unit_system?.temperature?"M11,20V5H20V8H14V11H19V14H14V20H11M6,3A3,3 0 0,1 9,6A3,3 0 0,1 6,9A3,3 0 0,1 3,6A3,3 0 0,1 6,3M6,5A1,1 0 0,0 5,6A1,1 0 0,0 6,7A1,1 0 0,0 7,6A1,1 0 0,0 6,5Z":"M16.5,5C18.05,5 19.5,5.47 20.69,6.28L19.53,9.17C18.73,8.44 17.67,8 16.5,8C14,8 12,10 12,12.5C12,15 14,17 16.5,17C17.53,17 18.47,16.66 19.23,16.08L20.37,18.93C19.24,19.61 17.92,20 16.5,20A7.5,7.5 0 0,1 9,12.5A7.5,7.5 0 0,1 16.5,5M6,3A3,3 0 0,1 9,6A3,3 0 0,1 6,9A3,3 0 0,1 3,6A3,3 0 0,1 6,3M6,5A1,1 0 0,0 5,6A1,1 0 0,0 6,7A1,1 0 0,0 7,6A1,1 0 0,0 6,5Z"})))}function $i(e,t){if(void 0!==e.unit&&!fi.includes(e.unit))throw new Error(`${t}: unit must be one of ${fi.join(", ")}`);for(const i of["icon_size","text_size"]){const o=e[i];if(!(void 0===o||"number"==typeof o&&Math.abs(o)<=50))throw new Error(`${t}: ${i} must be a number from -50 to 50`)}}const ki={type:"weather",icon:At,defaults:{show:!1,position:"left",unit:"full",icon_size:0,text_size:0},stub:{type:"weather"},tapAction:!1,normalize(e){const t={...e};return delete t.tap_action,t},schema:(e,t,i)=>[Jt("style",xi(e,i))],validate:$i},Ci={type:"clock",icon:rt,defaults:{show:!0,position:"left",show_seconds:!1},stub:{type:"clock"},tapAction:!1,normalize(e){const t={...e};return delete t.time_format,delete t.tap_action,t},schema:()=>[{name:"",type:"grid",schema:[{name:"show_seconds",selector:{boolean:{}}},{name:"font_size",selector:{text:{}}}]}],validate(e,t){if(void 0!==e.font_size&&""!==e.font_size&&!Ft(e.font_size))throw new Error(`${t}: font_size must be a number (px) or a size such as 2rem`)},describe:(e,t)=>t.show_seconds?e("fields.show_seconds"):void 0},Hi=new Map([Ci,ki,{type:"timers",icon:wt,defaults:{show:!0,position:"center",show_name:!1},stub:{type:"timers"},tapAction:!1,normalize(e){const t={...e};return delete t.tap_action,delete t.count,t},schema:()=>[{name:"show_name",selector:{boolean:{}}}]},{type:"status_icons",icon:"M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22A10,10 0 0,1 2,12A10,10 0 0,1 12,2M12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4M12,10.5A1.5,1.5 0 0,1 13.5,12A1.5,1.5 0 0,1 12,13.5A1.5,1.5 0 0,1 10.5,12A1.5,1.5 0 0,1 12,10.5M7.5,10.5A1.5,1.5 0 0,1 9,12A1.5,1.5 0 0,1 7.5,13.5A1.5,1.5 0 0,1 6,12A1.5,1.5 0 0,1 7.5,10.5M16.5,10.5A1.5,1.5 0 0,1 18,12A1.5,1.5 0 0,1 16.5,13.5A1.5,1.5 0 0,1 15,12A1.5,1.5 0 0,1 16.5,10.5Z",defaults:{show:!0,position:"right"},stub:{type:"status_icons"},tapAction:!1,normalize(e){const t={...e};return delete t.show_menu,t},schema:()=>[]},{type:"menu",icon:ut,defaults:{show:!0,position:"right",transparency:10},stub:{type:"menu"},tapAction:!1,normalize(e){const t={...e};return delete t.width,t},schema:()=>[{name:"transparency",selector:mi}],validate(e,t){if(void 0!==e.name&&"string"!=typeof e.name)throw new Error(`${t}: name must be text`);ui(t,e.transparency)},describe:(e,t)=>t.name||void 0}].map(e=>[e.type,e])),Vi=e=>Hi.get(e),Mi={left:"M4 22H2V2H4V22M22 7H6V10H22V7M16 14H6V17H16V14Z",center:"M11 2H13V7H21V10H13V14H18V17H13V22H11V17H6V14H11V10H3V7H11V2Z",right:"M20 2H22V22H20V2M2 10H18V7H2V10M8 17H18V14H8V17Z"},Li=e=>!!e&&"object"==typeof e&&!Array.isArray(e);function zi(e){return wi.map(t=>{const i=e?.[t];return{...Li(i)?i:{},type:t}})}function Si(e,t){const i=Vi(t.type);if(!i)return e;const o={...e},s=Zt(i.normalize?i.normalize(t):t,i.defaults);return delete s.type,Object.keys(s).length?o[t.type]=s:delete o[t.type],o}const Ei={view_assist_icons:"status_icons"},qi=new Set(["status_icon"]),Ti=new Set(["clock","status_icons","menu"]);function Pi(e){if(!Li(e))return e;const t={...e};let i=!1;if(Array.isArray(e.elements)){const i=new Map;for(const t of e.elements){if(!Li(t)||"string"!=typeof t.type)continue;const e=Ei[t.type]??t.type;qi.has(e)||i.has(e)||i.set(e,{...t,type:e})}for(const e of wi){const o=i.get(e);t[e]=o?{...o,show:!1!==o.show}:{show:Ti.has(e)}}}if("elements"in e&&(delete t.elements,i=!0),Li(e.view_assist_icons)){const i=e.view_assist_icons;t.status_icons={...i,show:!0===i.show}}if("view_assist_icons"in e&&(delete t.view_assist_icons,i=!0),Array.isArray(e.status_icons)&&(Li(t.status_icons)||delete t.status_icons,i=!0),!i)return e;let o=t;for(const e of wi)Li(t[e])&&(o=Si(o,{...t[e],type:e}));return o}function Ni(e){if(null==e)return;if(!Li(e))throw new Error("header must be an object");if(void 0!==e.elements){if(!Array.isArray(e.elements))throw new Error("header.elements must be a list");e.elements.forEach((e,t)=>{const i=`header.elements[${t}]`;if(!Li(e)||"string"!=typeof e.type)throw new Error(`${i}: each element needs a type`);const o=e.type;if(!Vi(Ei[o]??o)&&!qi.has(o))throw new Error(`${i}: unknown element type "${o}"`)})}const t=Pi(e);if(void 0!==t.height&&!bi.includes(t.height))throw new Error(`header: height must be one of ${bi.join(", ")}`);if(void 0!==t.overlay&&"boolean"!=typeof t.overlay)throw new Error("header: overlay must be true or false");const i=wi.map(e=>{const i=Vi(e),o=`header.${e}`,s=t[e];if(null!=s&&!Li(s))throw new Error(`${o} must be a set of options`);const a={...s,type:e};if(void 0!==a.position&&!vi.includes(a.position))throw new Error(`${o}: position must be one of ${vi.join(", ")}`);if(void 0!==a.show&&"boolean"!=typeof a.show)throw new Error(`${o}: show must be true or false`);return i.validate?.(a,o),{...i.defaults,...a}});return!1!==t.show?{elements:i.filter(e=>!1!==e.show),height:t.height??"default",overlay:t.overlay??!1}:void 0}function Ri(e,t,i){if(1!==e.size||!e.has("hass"))return!0;const o=e.get("hass");return!o||!t||o.connected!==t.connected||o.themes!==t.themes||o.locale!==t.locale||o.localize!==t.localize||i.some(e=>!!e&&o.states[e]!==t.states[e])}class Oi extends ce{constructor(){super(...arguments),this.preview=!1}get entities(){}shouldUpdate(e){if(!this.config)return!1;const t=this.entities;return t?Ri(e,this.hass,t):[...e.keys()].some(e=>"hass"!==e&&"va"!==e)}static{this.styles=r`
    :host {
      display: block;
      height: 100%;
      box-sizing: border-box;
    }
  `}}function Di(e,t){return je(e.element,t),e}e([ve({attribute:!1})],Oi.prototype,"config",void 0),e([ve({attribute:!1})],Oi.prototype,"hass",void 0),e([ve({attribute:!1})],Oi.prototype,"va",void 0),e([ve({type:Boolean})],Oi.prototype,"preview",void 0);const ji="auto",Zi=["stretch","start","center","end"],Ii="stretch",Fi={start:"flex-start",center:"center",end:"flex-end"},Ui={stretch:"M13,9V15H16L12,19L8,15H11V9H8L12,5L16,9H13M4,2H20V4H4V2M4,20H20V22H4V20Z",start:"M22 2V4H2V2H22M7 22H10V6H7V22M14 16H17V6H14V16Z",center:"M22 11H17V6H14V11H10V3H7V11H1.8V13H7V21H10V13H14V18H17V13H22V11Z",end:"M22 22H2V20H22V22M10 2H7V18H10V2M17 8H14V18H17V8Z"},Wi=["row","column","row_span","column_span"],Bi=(e,t,i)=>Math.min(Math.max(e,t),i);function Qi(e){return{columns:Bi(Math.round(e.columns??2),1,4),rows:Bi(Math.round(e.rows??2),1,3)}}function Xi(e){const t=Math.floor(100/e);return Array.from({length:e},(i,o)=>t+(o<100-t*e?1:0))}const Gi=e=>Array.isArray(e)&&e.length>0&&e.every(e=>"number"==typeof e&&Number.isFinite(e)&&e>0);function Ji(e,t){return Gi(e)&&e.length===t?e:void 0}function Ki(e,t){const i=Ji(e,t);return i?i.map(e=>`minmax(0, ${e}fr)`).join(" "):`repeat(${t}, minmax(0, 1fr))`}function Yi(e,t){const{columns:i,rows:o}=Qi(t),s=Array.from({length:o},()=>new Array(i).fill(!1)),a=(e,t,i,o)=>{for(let a=e;a<e+i;a++)for(let e=t;e<t+o;e++)if(s[a-1][e-1])return!1;return!0},r=e=>{for(let t=e.row;t<e.row+e.rowSpan;t++)for(let i=e.column;i<e.column+e.columnSpan;i++)s[t-1][i-1]=!0},n=[],l=[];e.forEach((e,t)=>{if(void 0===e?.row||void 0===e.column)return void l.push(t);const s=Bi(e.row,1,o),a=Bi(e.column,1,i),c={index:t,row:s,column:a,rowSpan:Bi(e.row_span??1,1,o-s+1),columnSpan:Bi(e.column_span??1,1,i-a+1)};r(c),n.push(c)});for(const t of l){const s=e[t],l=Bi(s?.row_span??1,1,o),c=Bi(s?.column_span??1,1,i);e:for(let e=1;e+l-1<=o;e++)for(let o=1;o+c-1<=i;o++)if(a(e,o,l,c)){const i={index:t,row:e,column:o,rowSpan:l,columnSpan:c};r(i),n.push(i);break e}}return n.sort((e,t)=>e.index-t.index)}class eo extends Oi{render(){const{columns:e,rows:t}=Qi(this.config);return F`
      <div
        class="grid"
        style=${ze({"--column-template":Ki(this.config.column_widths,e),"--row-template":Ki(this.config.row_heights,t),"--gap":`${Math.max(this.config.gap??8,0)}px`,"--grid-padding":`${Math.max(this.config.padding??8,0)}px`,"--va-item-overflow":this.config.overflow?"visible":"hidden","--va-item-card-overflow":this.config.overflow?"visible":"clip","--va-item-max-height":this.config.overflow?"none":"100%"})}
      >
        <slot name="main"></slot>
      </div>
    `}static{this.styles=[Oi.styles,r`
      /* Slotted items are the grid's items (a slot is display: contents). */
      .grid {
        display: grid;
        height: 100%;
        box-sizing: border-box;
        padding: var(--va-card-padding, var(--grid-padding));
        gap: var(--gap);
        grid-template-columns: var(--column-template);
        grid-template-rows: var(--row-template);
        /* Automatic items fill gaps left by placed ones. */
        grid-auto-flow: row dense;
        grid-auto-rows: minmax(0, 1fr);
        /*
         * Every item fills its box unless its placement anchors it. Set here, so a card
         * embedded in an item starts afresh.
         */
        --va-item-align: flex-start;
        --va-item-height: 100%;
      }
      ::slotted(*) {
        min-width: 0;
        min-height: 0;
        box-sizing: border-box;
        /*
         * Explicit, because grid items with an aspect-ratio (weather, timers) would otherwise
         * align to the start at their ratio height instead of filling the box. Placement
         * alignment anchors the content inside instead (see placementStyle).
         */
        align-self: stretch;
        justify-self: stretch;
      }
    `]}}const to=Di({type:"grid",element:"va-card-layout-grid",icon:yt,slots:["main"],defaults:{columns:2,rows:2,gap:8,padding:8,overflow:!1},gridOptions:{columns:"full",rows:8,min_columns:6,min_rows:4},editorElement:"va-card-grid-sizer",validate(e){for(const t of["column_widths","row_heights"]){const i=e[t];if(void 0!==i&&!Gi(i))throw new Error(`grid: ${t} must be a list of percentages above 0`)}for(const t of["gap","padding"]){const i=e[t];if(void 0!==i&&!("number"==typeof i&&i>=0))throw new Error(`grid: ${t} must be a number of px from 0`)}if(void 0!==e.overflow&&"boolean"!=typeof e.overflow)throw new Error("grid: overflow must be true or false")},normalize(e){const t={...e},{columns:i,rows:o}=Qi(e),s=(e,i)=>{const o=Ji(t[e],i);o&&!o.every(e=>e===o[0])||delete t[e]};return s("column_widths",i),s("row_heights",o),t},schema:()=>[{name:"",type:"grid",column_min_width:"100px",schema:[{name:"columns",selector:{number:{min:1,max:4,step:1,mode:"slider"}}},{name:"rows",selector:{number:{min:1,max:3,step:1,mode:"slider"}}}]},{name:"gap",selector:{number:{min:0,max:48,step:1,mode:"slider",unit_of_measurement:"px"}}},{name:"padding",selector:{number:{min:0,max:48,step:1,mode:"slider",unit_of_measurement:"px"}}},{name:"overflow",selector:{boolean:{}}}],placement:{validate(e,t){if(void 0===e)return;if(!e||"object"!=typeof e||Array.isArray(e))throw new Error(`${t}: placement must be an object`);for(const i of Wi){const o=e[i];if(void 0!==o&&(!Number.isInteger(o)||o<1))throw new Error(`${t}: placement.${i} must be a whole number from 1`)}const i=e.align;if(void 0!==i&&!Zi.includes(i))throw new Error(`${t}: placement.align must be one of ${Zi.join(", ")}`)},style:(e,t)=>function(e,t){const{columns:i,rows:o}=Qi(t),s=(e,t,i)=>{if(void 0===e)return`span ${Bi(t??1,1,i)}`;const o=Bi(e,1,i);return`${o} / span ${Bi(t??1,1,i-o+1)}`};if(!e)return{};const a={},r=void 0!==e.row&&void 0!==e.column;return(r||void 0!==e.column_span)&&(a["grid-column"]=s(r?e.column:void 0,e.column_span,i)),(r||void 0!==e.row_span)&&(a["grid-row"]=s(r?e.row:void 0,e.row_span,o)),e.align&&"stretch"!==e.align&&Zi.includes(e.align)&&(a["--va-item-align"]=Fi[e.align],a["--va-item-height"]="auto"),a}(e,t),toForm(e){const t=e??{};return{box:void 0!==t.row&&void 0!==t.column?`${t.row}:${t.column}`:ji,column_span:t.column_span??1,row_span:t.row_span??1,align:t.align&&Zi.includes(t.align)?t.align:Ii}},fromForm(e,t){const{columns:i,rows:o}=Qi(t),s={};if("string"==typeof e.box&&e.box!==ji){const[t,i]=e.box.split(":").map(Number);t>=1&&i>=1&&Object.assign(s,{row:t,column:i})}const a=Bi(Math.round(Number(e.column_span)||1),1,i-(s.column??1)+1),r=Bi(Math.round(Number(e.row_span)||1),1,o-(s.row??1)+1);a>1&&(s.column_span=a),r>1&&(s.row_span=r);const n=e.align;return n&&n!==Ii&&Zi.includes(n)&&(s.align=n),Object.keys(s).length?s:void 0},schema(e,t,i){const{columns:o,rows:s}=Qi(t),[a,r]="string"==typeof i.box&&i.box!==ji?i.box.split(":").map(Number):[1,1],n=[{value:ji,label:e("automatic")}];for(let t=1;t<=s;t++)for(let i=1;i<=o;i++)n.push({value:`${t}:${i}`,label:e("box_label",{row:t,column:i})});const l=e=>e>1?{number:{min:1,max:e,step:1,mode:"slider"}}:{number:{min:1,max:1,step:1,mode:"box"}};return[{name:"box",selector:{select:{mode:"dropdown",options:n}}},{name:"",type:"grid",schema:[{name:"column_span",selector:l(o-r+1)},{name:"row_span",selector:l(s-a+1)}]}]},editorElement:"va-card-placement-grid",iconChoices:e=>[{name:"align",options:Zi.map(t=>({value:t,label:e(`align_options.${t}`),icon:Ui[t]}))}]}},eo),io={en:{common:{font_weights:{thin:"Thin",extra_light:"Extra light",light:"Light",regular:"Regular",medium:"Medium",semi_bold:"Semi bold",bold:"Bold",extra_bold:"Extra bold",black:"Black"},align:{left:"Left",center:"Center",right:"Right"}},card:{timers:{active:"{count} timers running"},unknown_layout:"Unknown layout: {type}",unknown_widget:"Unknown widget: {type}",invalid_widget:"A variable gave this widget an invalid option: {type}",menu:{title:"Menu",open:"Open menu",close:"Close menu",empty:"This device has no menu items.",no_device:"Menu items come from the View Assist device (its Menu options), so none show here."}},editor:{tabs:{header:"Header",devices:"Devices"},configs:{default:"Default",add:"Add alternate configuration",add_button:"Add config",name:"Name",name_helper:"A name for this alternate configuration in the editor.",remove:'Delete alternate configuration "{name}"',errors:{empty:"Enter a name",reserved:'"default" is the main configuration',duplicate:"Another configuration has this name"}},devices:{title:"View Assist devices",help:"The selected View Assist devices show this configuration instead of Default. A device selected in more than one alternate shows the first.",claimed:"{device} (uses {config})",missing:"{device} (not set up)",none:"No View Assist devices are set up in Home Assistant."},widgets:"Widgets & cards",add_widget:"Add widget or card",no_widgets:"No widgets or cards yet. Add one below.",edit:"Edit",remove:"Remove",show:"Show",move_up:"Move up",move_down:"Move down",back:"Back",slot:"Position",header:{elements:"Elements",no_elements:"Nothing shown",element_types:{weather:"Weather",clock:"Clock",timers:"Timers",status_icons:"Status icons",menu:"Menu"},units:{none:"None",degree:"Degree symbol",full:"Degree symbol and C/F"},positions:{left:"Left",center:"Middle",right:"Right"},fields:{show_header:"Show header",position:"Position",tap_action:"Tap action",show_name:"Show names",show_seconds:"Show seconds",font_size:"Font size",height:"Header size",overlay:"Overlay the content",unit:"Units",icon_size:"Icon size",text_size:"Text size",transparency:"Panel transparency"},helpers:{font_size:"e.g. 24px, 2rem or 6cqi. Leave empty to match the header.",height:"Icons and text, and so the header height. All sizes scale with the screen width.",overlay:"Draws the header over the content, which then starts at the top of the screen.",icon_size:"Smaller or larger than the header's icons, by up to 50%.",text_size:"Smaller or larger than the header's text, by up to 50%.",transparency:"How much of the card shows through the menu panel. 0% is solid."},heights:{small:"Small",default:"Medium",large:"Large",x_large:"Extra large"},sections:{position:"Position",position_action:"Position & tap action",header:"Header",header_help:"A bar along the top of the card with the weather, clock, timers, status icons and menu.",appearance:"Appearance",elements_help:"Everything the header can show. Turn each on or off, or select it to change its position and options."}},background:{fields:{source:"Background",image:"Image URL",color:"Colour",fit:"Fit",dim:"Dim"},helpers:{source:"View Assist uses this device's background, including rotating images.",image:"For example /local/backgrounds/kitchen.jpg or a full https:// URL.",dim:"Darkens the image so text stays readable."},options:{source:{view_assist:"View Assist background",image:"Custom image",color:"Colour",none:"None (theme background)"}},sections:{source:"Source",appearance:"Appearance"},tiles:{source:{view_assist:"View Assist",image:"Custom image",color:"Colour",none:"None"},fit:{cover:"Fill",contain:"Fit"}}},config_version:"Configuration version",variables:{title:"Variables",help:"Named values for the Home Assistant cards on this card, shared by every configuration: write {var:name} in a card's options to use one. A value can be plain text, a View Assist value such as {va:config.default.weather_entity}, or a Home Assistant template such as {{ states('sensor.outside_temperature') }}, which stays up to date.",none:"No variables yet.",add:"Add variable",remove:"Remove variable",remove_title:"Remove {name}?",remove_message:"Cards using it will no longer get its value.",invalid_name:"Use only letters, digits and _, starting with a letter or _.",duplicate:"Another variable already has this name.",fields:{name:"Name",value:"Value"},helpers:{name:"Used as {var:name} in card options, and as name in this card's templates.",value:"Text, a {va:...} value, or a template. The editor's test button shows the result as cards get it: {va:...} filled in and the other variables available by name."}},night_mode:{title:"Night mode",help:"While the View Assist device is in night mode, the card turns black with dimmed, warm colours so it doesn't light up the room.",fields:{brightness:"Night brightness"},helpers:{brightness:"How bright the card is at night; lower is darker, 0 is a black screen."}},version:"{name} {version}",groups:{alternate:{title:"Alternate configuration",help:"Shown instead of Default on the devices you choose."},layout:{title:"Layout",help:"How the widgets and cards are arranged. Select a layout to change its settings."},widgets:{help:"What the card shows, in order. Select one to change its options."},card:{title:"Card settings",help:"The header, background and night mode of this configuration, and the card's variables (shared by every configuration)."}},pages:{background:"Background"},summaries:{header_hidden:"Hidden",night_mode:"{brightness}% brightness at night",no_variables:"None",no_devices:"No devices selected: not shown anywhere"},layout_no_options:"This layout has no options.",layout_options:"Options",close:"Close",item_options:"Options",sections:{layout:"Layout and Positioning",style:"Style",settings:"Settings"},confirm:{cancel:"Cancel",delete:"Delete",remove:"Remove",delete_alternate_title:"Delete alternate configuration?",delete_alternate:"“{name}” and all its settings will be deleted.",remove_item_title:"Remove {name}?",remove_item:"It and its options will be removed from this configuration."}},layouts:{view:{name:"Dashboard view",description:"An existing dashboard view",page:{title:"Dashboard view",help:"The view to show inside the card, from this dashboard or another."},no_view:"Choose a view to show.",not_found:"View not found: {view}",loop:"This view contains this card, so it can't be shown inside itself.",strategy:"This view is generated automatically by Home Assistant and can't be shown here.",load_error:"Couldn't load the dashboard: {error}",default_dashboard:"Overview",view_number:"View {number}",fields:{dashboard:"Dashboard",view:"View"},helpers:{dashboard:"Leave empty for the dashboard this card is on.",view:"Pick a view, or type its path."}},grid:{name:"Grid",description:"A grid of boxes; each item picks its box and size",page:{title:"Grid size",help:"How many boxes across and down, the space between them and the space around the grid."},fields:{rows:"Rows",gap:"Gap between boxes",padding:"Space around the grid",overflow:"Let items extend beyond their box"},helpers:{columns:"1 to 4 boxes across.",rows:"1 to 3 boxes down.",padding:"Between the grid and the edge of the card (or screen).",overflow:"Off: anything larger than its box (e.g. a set font size) is cut off at the edge. On: it is drawn over the boxes around it."},sizer:{title:"Column and row sizes",help:"Drag the lines between the columns and rows to resize them (or focus a line and use the arrow keys; Shift for 5%). Each is at least {min}%.",reset:"Make equal",box:"{row}, {column}",between_columns:"Size of columns {first} and {second}",between_rows:"Size of rows {first} and {second}"},placement:{automatic:"Automatic (next free box)",box_label:"Row {row}, column {column}",fields:{box:"Box",column_span:"Columns to fill",row_span:"Rows to fill",align:"Vertical alignment"},helpers:{box:"The top-left box this item starts in."},align_options:{stretch:"Fill the box",start:"Top",center:"Middle",end:"Bottom"},area:"Row {row}, column {column} · {columns} × {rows}",automatic_at:"Automatic (next free box): {position}",no_room:"No free box: it is added below the grid. Click a box to place it.",make_automatic:"Place automatically",grid_help:"Drag it to move it, or drag an edge to fill more or fewer columns and rows. Click a box to move it there."}}},widgets:{clock:{name:"Clock",fields:{show_seconds:"Show seconds",show_date:"Show date",date_format:"Date format",time_format:"12/24 hour",time_style:"Time format",time_font_size:"Time font size",date_font_size:"Date font size",time_font_weight:"Time font weight",date_font_weight:"Date font weight",date_spacing:"Space between time and date",size_mode:"Text size",date_ratio:"Date size",align:"Horizontal alignment"},helpers:{show_seconds:"Adds the seconds to the time (e.g. 10:42:07), updating every second.",show_date:"Shows the date under the time, in the date format chosen below.",time_font_size:"e.g. 96px, 6rem or 20vh. Leave empty for 40vh.",date_spacing:"0 puts the date closest to the time, 5 furthest away.",date_ratio:"The date's size as a share of the time's."},options:{size_mode:{auto:"Fit the box",manual:"Set sizes"},date_format:{short:"Short",medium:"Medium",long:"Long",full:"Full (weekday)"},time_format:{12:"12 hour",24:"24 hour",auto:"View Assist"},time_style:{"h:mm":"9:05","hh:mm":"09:05","h:mm a":"9:05 AM","hh:mm a":"09:05 AM"}},sections:{style:{help:"Leave sizes empty for the defaults: time 40vh, date 10vh (a share of the screen height)."}}},weather:{name:"Weather",no_entity:"No weather entity: set one on the View Assist device (default weather entity).",entity_not_found:"Weather entity not available: {entity}",feels_like:"Feels like",humidity:"Humidity",wind:"Wind",high:"H",low:"L",fields:{layout:"Mode",days:"Forecast days",show_details:"Show details",show_hourly:"Show hourly forecast",hours:"Hours",align:"Horizontal alignment",unit:"Units",icon_font_size:"Icon size",temperature_font_size:"Temperature font size",temperature_font_weight:"Temperature font weight",show_background:"Show background",transparency:"Transparency"},helpers:{layout:"Full page: the forecast days in a row under the current weather. Panel: the current weather on top with the days listed below it. Element: the icon and temperature, as the header's weather element.",icon_font_size:"e.g. 96px, 6rem or 15vh. Leave empty for 10cqi (a tenth of the card width).",temperature_font_size:"e.g. 64px, 4rem or 10vh. Leave empty for 7cqi.",show_details:"Feels like, humidity and wind.",show_hourly:"Shown to the right of the current weather, if the weather entity provides hourly data.",show_background:"The theme's card background behind the weather.",transparency:"Makes the background see-through, e.g. over the View Assist background."},options:{layout:{full:"Full page",panel:"Panel",element:"Element"}},units:{none:"None",degree:"Degree symbol",full:"Degree symbol and C/F"}},timers:{name:"Timers",empty:"No timers set",sounding:"Sounding",snoozed:"Snoozed",cancel:"Cancel",dismiss:"Dismiss",days:"{days}d",classes:{timer:"Timer",alarm:"Alarm",reminder:"Reminder",command:"Delayed command"},title:"Timers",fields:{layout:"Mode",title:"Title",show_background:"Show background",transparency:"Background transparency",confirm_cancel:"Confirm before cancelling"},helpers:{layout:"Full page: timers two wide, centred, a single timer larger. Panel: a titled list, one timer per row.",title:'Leave empty for "Timers".',show_background:"The theme's card background behind the timers.",transparency:"Makes the background see-through, e.g. over the View Assist background."},options:{layout:{full:"Full page",panel:"Panel"}}},todo:{name:"To-do list",title:"To-do list",empty:"Nothing to do",entity_not_found:"To-do list not available: {entity}",previous:"Previous page",next:"Next page",page:"{page} / {pages}",fields:{layout:"Mode",style:"Theme",title:"Title",show_completed:"Show completed items",transparency:"Background transparency",scale:"Item size",show_background:"Show background"},helpers:{title:"Leave empty for the list's name. The list is the View Assist device's list, or one chosen on the screen while it has none.",show_completed:"Off: only items still to do. On: completed items too, after them.",transparency:"Makes the background see-through, e.g. over the View Assist background.",scale:"Makes the items larger or smaller (100% is the normal size). Fewer or more then fit on a page.",layout:"Full page: the whole screen, the list in up to three columns. Panel: a narrow titled panel (about a third of the screen), one column, or two when wide enough.",show_background:"The theme's card background behind the list.",style:"Theme: follows your Home Assistant theme. Notepaper: a handwritten list on lined notepaper."},device_list:"View Assist device's list",options:{layout:{full:"Full page",panel:"Panel"},style:{default:"Home Assistant",notepaper:"Notepaper"}},choose_title:"Choose a list",no_lists:"No to-do lists found",change_list:"Choose another list"},alert:{name:"Alert",empty:"Add the alert's text in Settings.",fields:{align:"Text alignment",layout:"Mode",transparency:"Background transparency",header_font_size:"Header font size",header_font_weight:"Header font weight",text_font_size:"Text font size",text_font_weight:"Text font weight",icon:"Icon",icon_color:"Icon colour",header_color:"Header colour",lines_color:"Lines colour",show_divider:"Show divider",header:"Header",lines:"Text lines"},helpers:{layout:"Full page: the icon on the left, then the text. Panel: the icon on top and the text below, for a narrow column.",transparency:"Makes the background see-through, e.g. over the View Assist background.",header_font_size:"e.g. 48px, 3rem or 10cqi. Leave empty to fit the box.",text_font_size:"e.g. 24px, 1.5rem or 5cqi. Leave empty for 60% of the header.",icon:"Built in: pick an icon. Placeholder: a variable or View Assist value holding an icon name, e.g. {var:alert_icon} or {va:alert.icon}. Leave empty for the default icon.",icon_color:"A colour name, hex or rgb, e.g. red, #ff0000, rgb(255, 0, 0) or var(--primary-color). Leave empty for the text colour. Can use {var:name} and {va:path}.",header_color:"A colour name, hex or rgb, as the icon colour. Leave empty for the theme's text colour. Can use {var:name} and {va:path}.",lines_color:"A colour name, hex or rgb, as the icon colour. Leave empty for the theme's secondary text colour. Can use {var:name} and {va:path}.",show_divider:"A line between the icon and the text.",header:"The heading, larger and bold. Can use {var:name} and {va:path}.",lines:"The text under the header, one line per entry. Each can use {var:name} and {va:path}."},options:{layout:{full:"Full page",panel:"Panel"}},selector:{icon:{choices:{builtin:"Built in",placeholder:"Placeholder"}}},sections:{style:{help:"Leave sizes empty to fit the text to the box."}}},html:{name:"HTML",empty:"Add the HTML in Settings.",fields:{align:"Text alignment",layout:"Mode",show_background:"Show background",transparency:"Background transparency",title:"Title",html:"HTML"},helpers:{layout:"Full page: the content over the whole area. Panel: a titled column on the card background.",show_background:"The theme's card background behind the content.",transparency:"Makes the background see-through, e.g. over the View Assist background.",title:"Shown above the content. Leave empty for none.",html:"Any HTML, including a <style> block for it. Use {var:name} and {va:path} for values (shown as text). Scripts and event handlers are removed."},options:{layout:{full:"Full page",panel:"Panel"}}},card_grid:{name:"Card Grid",summary:"{count} cards",summary_va:"Cards from {value}",empty:"No cards to show",empty_hint:"Add cards in the Cards panel.",fields:{align:"Horizontal alignment",card_vertical_align:"Card vertical alignment",max_size:"Max size",transparency:"Background transparency",card_transparency:"Card transparency"},helpers:{align:"Where a row with fewer cards sits. The cards are arranged automatically by how many there are.",card_vertical_align:"Where the cards sit when the widget fills its grid box (vertical alignment Stretch).",max_size:"Cards fill the available width, keeping their aspect ratio, with no size limit when there are only 1 or 2 across.",transparency:"The theme's card background behind the cards. 100% (the default) is no background.",card_transparency:"Makes each card's background see-through, e.g. over the View Assist background. Text and icons stay solid."},options:{card_vertical_align:{top:"Top",middle:"Middle",bottom:"Bottom"}},sections:{editor:{title:"Cards",help:"The cards in the grid, in order. Add any Home Assistant card."}},editor:{add:"Add card",no_cards:"No cards yet.",card:"Card {number}",remove_title:"Remove card {number}?",remove:"The card and its options are removed from the grid.",from_va:"The cards come from {value}, set in the code editor: a View Assist value (each device shows its own cards) or a card variable.",use_list:"Use a list of cards",use_list_title:"Use a list of cards?",use_list_message:"The View Assist value is replaced by a list of cards you add here."}},card:{name:"Home Assistant card",not_selected:"No card selected",not_installed:"This view requires “{card}”, which is not installed.",choose:"Choose a card",change_type:"Change card type",show_code:"Show code editor",show_visual:"Show visual editor",loading:"Loading the Home Assistant card editor…",fields:{transparency:"Transparency",scale:"Scale",show_border:"Show border"},helpers:{transparency:"Makes the card background see-through, e.g. over the View Assist background. Text and icons stay solid.",scale:"Makes the whole card larger or smaller (100% is its normal size). It still fills its space.",show_border:"Turn off to remove the card's border."},add_title:"Add card",sections:{style:{help:"Its background, size and border within this card."},settings:{help:"The card's own options, in its own editor."}}}}}};function oo(e,t){let i=e;for(const e of t.split(".")){if("object"!=typeof i)return;i=i[e]}return"string"==typeof i?i:void 0}function so(e,t,i={}){const o=e?.locale?.language??e?.language??"en",s=oo(io[o],t)??oo(io[o.split("-")[0]],t)??oo(io.en,t);return s?.replace(/\{(\w+)\}/g,(e,t)=>t in i?String(i[t]):e)}function ao(e,t,i={}){return so(e,t,i)??t}function ro(e,t){return(i,o)=>ao(e,`${t}.${i}`,o)}let no;async function lo(e,{hass:t,preview:i=!1,onRebuild:o}){const s=await(!no&&window.loadCardHelpers&&(no=window.loadCardHelpers(),no.catch(()=>no=void 0)),no);if(!s)return;const a=await s.createCardElement(e);return t&&(a.hass=t),a.preview=i,a.addEventListener("ll-rebuild",e=>{e.stopPropagation(),o()},{once:!0}),a}const co=new Map;let ho;const po=e=>e??"",uo=e=>{const t=po(e);let i=co.get(t);return i||(i={listeners:new Set},co.set(t,i)),i};function mo(e,t){const i=(e?.trim()||t?.panelUrl||"").replace(/^\/+|\/+$/g,"");return i&&"lovelace"!==i?i:null}function go(e){return co.get(po(e))?.config}function vo(e,t){const i=uo(t);return i.loading??=e.callWS({type:"lovelace/config",url_path:t,force:!1}).then(e=>{i.config=e,i.error=void 0},e=>{i.error=e instanceof Error?e.message:String(e?.message??e)}).finally(()=>{i.loading=void 0,i.listeners.forEach(e=>e())}),i.loading}const fo=(e,t)=>e.path||String(t),wo=12,bo={columns:wo,rows:"auto"},yo=(e,t=-1/0,i=1/0)=>Math.min(Math.max(e,t),i);class _o extends Oi{constructor(){super(...arguments),this._loop=!1,this._hasSlotted=!1,this._buildId=0}get _urlPath(){return mo(this.config?.dashboard,this.hass)}get _target(){return`${this._urlPath??""}|${this.config?.view??""}`}get _view(){return function(e,t){const i=e?.views??[];if(!t)return;const o=t.replace(/^\/+/,"").split("/").pop();return i.find(e=>e.path===o)??(/^\d+$/.test(o)?i[Number(o)]:void 0)}(this._dashboard,this.config.view)}connectedCallback(){super.connectedCallback(),this.hasUpdated&&this._subscribe()}disconnectedCallback(){super.disconnectedCallback(),this._resizeObserver?.disconnect(),this._resizeObserver=void 0,this._unsubscribe?.(),this._unsubscribe=void 0,this._subscribedTo=void 0}shouldUpdate(e){return!!this.config&&(e.has("hass")&&this.hass&&this._cards().forEach(e=>e.element.hass=this.hass),e.has("preview")&&this._cards().forEach(e=>e.element.preview=this.preview),!this.hasUpdated||[...e.keys()].some(e=>"hass"!==e&&"va"!==e))}willUpdate(e){super.willUpdate(e),this.hasUpdated||(this._hasSlotted=[...this.children].some(e=>"main"===e.getAttribute("slot"))),this._subscribe(),e.has("config")&&(this._loop=this._isNested());const t=this._loop?void 0:this._view,i=t&&!t.strategy?JSON.stringify(t):void 0;i!==this._builtFor&&(this._builtFor=i,this._build(i?t:void 0))}_subscribe(){if(!this.hass||!this.config)return;const e=this._urlPath,t=e??"";if(t===this._subscribedTo)return;this._unsubscribe?.(),this._subscribedTo=t;const i=()=>{this._dashboard=go(e),this._loadError=function(e){return co.get(po(e))?.error}(e)};i(),this._unsubscribe=function(e,t,i){const o=uo(t);return o.listeners.add(i),o.config||o.loading||vo(e,t),ho??=e.connection.subscribeEvents(t=>{const i=t.data?.url_path??null,o=co.get(po(i));o?.listeners.size?vo(e,i):o&&co.delete(po(i))},"lovelace_updated").catch(()=>{}),()=>o.listeners.delete(i)}(this.hass,e,i)}_isNested(){const e=this._target;let t=this.parentNode;for(;t;t=t instanceof ShadowRoot?t.host:t.parentNode)if(t instanceof _o&&t._target===e)return!0;return!1}_cards(){const e=this._built;return e?"panel"===e.kind?e.card?[e.card]:[]:"masonry"===e.kind?e.cards:e.sections.flatMap(e=>e.cards):[]}async _build(e){const t=++this._buildId;if(!e)return void(this._built=void 0);const i=async(e,t)=>{const i=await lo(e,{hass:this.hass,preview:this.preview,onRebuild:()=>{this._build(this._view)}});return i&&t&&(i.layout=t),i?{config:e,element:i}:void 0},o=async(e=[],t)=>(await Promise.all(e.map(e=>i(e,t)))).filter(e=>!!e);let s;if("panel"===e.type){const t=e.cards?.[0];s={kind:"panel",card:t?await i(t):void 0}}else s="sections"===e.type?{kind:"sections",maxColumns:e.max_columns??4,sections:await Promise.all((e.sections??[]).map(async e=>({span:Math.max(Math.round(e.column_span??1),1),rowSpan:Math.max(Math.round(e.row_span??1),1),cards:await o(e.cards,"grid")})))}:{kind:"masonry",cards:await o(e.cards)};t===this._buildId&&(this._built=s)}render(){return F`
      <div class="view">
        <div class="extras ${this._hasSlotted?"":"empty"}">
          <slot name="main" @slotchange=${this._slotChanged}></slot>
        </div>
        ${this._renderView()}
      </div>
    `}_renderView(){const e=(e,t)=>ao(this.hass,`layouts.view.${e}`,t);if(!this.config.view)return this._alert("info",e("no_view"));if(this._loop)return this._alert("warning",e("loop"));if(!this._dashboard)return this._loadError?this._alert("error",e("load_error",{error:this._loadError})):B;const t=this._view;if(this._dashboard.strategy||t?.strategy)return this._alert("warning",e("strategy"));if(!t)return this._alert("warning",e("not_found",{view:this.config.view}));const i=this._built;if(!i)return B;if("panel"===i.kind)return F`<div class="panel">${i.card?.element??B}</div>`;if("masonry"===i.kind)return F`<div class="masonry">${i.cards.map(e=>e.element)}</div>`;const o=Math.min(this._columns??i.maxColumns,i.maxColumns);return F`
      <div class="sections" style=${ze({"--columns":String(o)})}>
        ${i.sections.map(e=>F`
            <div
              class="section"
              style=${ze({"--column-span":String(Math.min(e.span,o)),"--row-span":String(e.rowSpan)})}
            >
              ${e.cards.map(e=>{const{columns:t,rows:i}=function(e){const t={...bo,...e.element.getGridOptions?.(),...e.config.grid_options},{columns:i=wo,rows:o="auto"}=t;return{columns:"number"==typeof i?yo(i,t.min_columns,t.max_columns):i,rows:"number"==typeof o?yo(o,t.min_rows,t.max_rows):o}}(e);return F`<div
                  class=${ue({card:!0,"full-width":"full"===t,"fit-rows":"number"==typeof i})}
                  style=${ze({"--column-size":"number"==typeof t?String(t):null,"--row-size":"number"==typeof i?String(i):null})}
                >
                  ${e.element}
                </div>`})}
            </div>
          `)}
      </div>
    `}updated(e){super.updated(e),"sections"===this._built?.kind&&this._observeWidth()}_observeWidth(){if(this._resizeObserver||"undefined"==typeof ResizeObserver)return;const e=this.renderRoot.querySelector(".view");e&&(this._resizeObserver=new ResizeObserver(e=>{const t=e[0]?.contentRect.width,i=this._built;if(!t||"sections"!==i?.kind)return;const o=getComputedStyle(this),s=(e,t)=>{const i=parseFloat(o.getPropertyValue(e));return Number.isFinite(i)?i:t},a=t<=600?s("--ha-view-sections-narrow-column-gap",8):s("--ha-view-sections-column-gap",32),r=function(e,t,i=320,o=32){return yo(Math.floor((e+o)/(i+o)),1,Math.max(t,1))}(t,i.maxColumns,s("--ha-view-sections-column-min-width",320),a);r!==this._columns&&(this._columns=r),this.style.getPropertyValue("--column-gap")!==`${a}px`&&this.style.setProperty("--column-gap",`${a}px`)}),this._resizeObserver.observe(e))}_alert(e,t){return F`<ha-alert alert-type=${e}>${t}</ha-alert>`}_slotChanged(e){this._hasSlotted=e.target.assignedElements().length>0}static{this.styles=[Oi.styles,r`
      /* The view scrolls inside the card when it's taller than the screen; the header stays. */
      :host {
        overflow-y: auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
        --view-gap: var(--va-view-gap, 8px);
        --row-height: var(--ha-section-grid-row-height, 56px);
      }
      .view {
        box-sizing: border-box;
        min-height: 100%;
        display: flex;
        flex-direction: column;
        gap: var(--view-gap);
        padding: var(--va-view-padding, var(--view-gap));
      }
      .extras.empty {
        display: none;
      }

      /* Panel: the first card fills the space. */
      .panel {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }
      .panel > * {
        flex: 1;
      }

      /* Masonry / sidebar: cards flow down balanced columns. */
      .masonry {
        column-width: var(--va-view-column-width, 360px);
        column-gap: var(--view-gap);
      }
      .masonry > * {
        display: block;
        break-inside: avoid;
        margin-bottom: var(--view-gap);
      }

      /*
       * Sections, as HA's sections view: the column count comes from _observeWidth(); each column
       * is at most 500px and the whole grid is centred. A section spans --column-span columns, and
       * its card grid has 12 columns per spanned column, so card sizes keep their meaning.
       */
      .sections {
        --column-max-width: var(--ha-view-sections-column-max-width, 500px);
        --section-row-gap: var(--ha-view-sections-row-gap, 24px);
        display: grid;
        grid-template-columns: repeat(var(--columns, 1), minmax(0, 1fr));
        gap: var(--section-row-gap) var(--column-gap, 32px);
        align-items: start;
        width: 100%;
        max-width: calc(
          var(--columns, 1) * var(--column-max-width) + (var(--columns, 1) - 1) *
            var(--column-gap, 32px)
        );
        margin-inline: auto;
      }
      .section {
        --grid-column-count: calc(12 * var(--column-span, 1));
        grid-column: span var(--column-span, 1);
        grid-row: span var(--row-span, 1);
        display: grid;
        grid-template-columns: repeat(var(--grid-column-count), minmax(0, 1fr));
        grid-auto-rows: auto;
        gap: var(--ha-section-grid-row-gap, 8px) var(--ha-section-grid-column-gap, 8px);
      }
      .card {
        grid-column: span min(var(--column-size, 12), var(--grid-column-count));
      }
      .card.full-width {
        grid-column: 1 / -1;
      }
      .card.fit-rows {
        height: calc(var(--row-size, 1) * (var(--row-height) + var(--view-gap)) - var(--view-gap));
      }
      .card > * {
        display: block;
        height: 100%;
      }
    `]}}e([fe()],_o.prototype,"_dashboard",void 0),e([fe()],_o.prototype,"_loadError",void 0),e([fe()],_o.prototype,"_built",void 0),e([fe()],_o.prototype,"_loop",void 0),e([fe()],_o.prototype,"_hasSlotted",void 0),e([fe()],_o.prototype,"_columns",void 0);const xo=Di({type:"view",element:"va-card-layout-view",icon:"M19,5V7H15V5H19M9,5V11H5V5H9M19,13V19H15V13H19M9,17V19H5V17H9M21,3H13V9H21V3M11,3H3V13H11V3M21,11H13V21H21V11M11,15H3V21H11V15Z",slots:["main"],defaults:{},gridOptions:{columns:"full",rows:8,min_columns:6,min_rows:4},schema:(e,t,i)=>[{name:"dashboard",selector:{select:{mode:"dropdown",options:Object.values(i?.panels??{}).filter(e=>"lovelace"===e.component_name).map(t=>({value:t.url_path,label:t.title||("lovelace"===t.url_path?e("default_dashboard"):t.url_path)}))}}},{name:"view",selector:{select:{mode:"dropdown",custom_value:!0,options:(go(mo(t.dashboard,i))?.views??[]).map((t,i)=>({value:fo(t,i),label:t.title||t.path||e("view_number",{number:i+1})}))}}}],loadEditorData:(e,t)=>{const i=mo(t.dashboard,e);return go(i)?Promise.resolve():vo(e,i)}},_o),Ao=[to,xo],$o=new Map(Ao.map(e=>[e.type,e])),ko=to.type,Co=e=>$o.get(e);function Ho(e){if("string"==typeof e&&e)return{type:e};if(e&&"object"==typeof e&&!Array.isArray(e)){const t=e;return{...t,type:"string"==typeof t.type?t.type:ko}}return{type:ko}}const Vo=new Set(["weather","timers"]);function Mo(e){const t=Lo(e);if(!Array.isArray(e.alternates))return t;let i=!1;const o=e.alternates.map(e=>{if(!e||"object"!=typeof e)return e;const t=Lo(e);return i||=t!==e,t});return i?{...t,alternates:o}:t}function Lo(e){const t=Pi(e.header);return function(e){const t=e.layout,i="string"==typeof t?t:t?.type;if(void 0===i||"stack"===i)return function(e){const t="object"==typeof e.layout&&e.layout?e.layout:{},i=Math.max(Array.isArray(e.widgets)?e.widgets.length:0,1),o="horizontal"===t.direction,s=t.gap;return{...e,layout:{type:"grid",columns:o?Math.min(i,zo):1,rows:o?1:Math.min(i,So),..."number"==typeof s?{gap:s}:{}}}}(e);if(!i||!Vo.has(i))return e;const o="object"==typeof t&&t?{...t}:{};return delete o.type,{...e,layout:{type:"grid",columns:1,rows:1},widgets:[{type:i,...o},...Array.isArray(e.widgets)?e.widgets:[]]}}(t===e.header?e:{...e,header:t})}const zo=4,So=3;function Eo(e,t,i,o={}){const s=new CustomEvent(t,{bubbles:o.bubbles??!0,cancelable:o.cancelable??!1,composed:o.composed??!0,detail:i});return e.dispatchEvent(s),s}const qo=[{tags:["ha-form","ha-selector"],card:{type:"tile",entity:"sun.sun"}},{tags:["hui-card-picker","hui-card-element-editor"],card:{type:"vertical-stack",cards:[]}}];function To(e,t){let i=e;for(const e of t.split(".")){if(null===i||"object"!=typeof i)return;i=i[e]}return i}const Po="[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*",No=new RegExp(`\\{va:(${Po})\\}`,"g"),Ro=new RegExp(`^\\{va:(${Po})\\}$`),Oo=new RegExp(`\\{(va|var):(${Po})\\}`,"g"),Do=new RegExp(`^\\{(va|var):(${Po})\\}$`),jo=new RegExp(`\\{var:(${Po})\\}`),Zo=e=>"string"==typeof e&&Do.test(e),Io=(e,t,i)=>To("va"===e?i.va:i.vars,t),Fo=Symbol("remove");function Uo(e){return"string"==typeof e?e.includes("{var:")&&jo.test(e):Array.isArray(e)?e.some(Uo):!(!e||"object"!=typeof e)&&Object.values(e).some(Uo)}function Wo(e){return"string"==typeof e?e.includes("{va:")&&new RegExp(No).test(e):Array.isArray(e)?e.some(Wo):!(!e||"object"!=typeof e)&&Object.values(e).some(Wo)}const Bo=e=>null==e?"":Array.isArray(e)?e.map(Bo).join(", "):"object"==typeof e?JSON.stringify(e):String(e);function Qo(e,t,i){if("string"==typeof e){if(!e.includes("{va"))return e;const o=e=>"var"===e?!t.vars:!("va"in t),s=Do.exec(e);if(s){if(o(s[1]))return e;const a=Io(s[1],s[2],t);return null!=a?a:(i(),Fo)}return e.replace(Oo,(e,s,a)=>{if(o(s))return e;const r=Io(s,a,t);return null==r&&i(),Bo(r)})}if(Array.isArray(e))return e.map(e=>Qo(e,t,i)).filter(e=>e!==Fo);if(e&&"object"==typeof e){const o={};for(const[s,a]of Object.entries(e)){const e=Qo(a,t,i);e!==Fo&&(o[s]=e)}return o}return e}function Xo(e,t){let i=!0;return{config:Qo(e,t,()=>i=!1),complete:i}}const Go="viewassist-status-changed",Jo=new Set;let Ko,Yo,es;function ts(){const e=window.viewassist?.config;return e&&Object.keys(e).length?e:void 0}let is=!1;function os(){is||(is=!0,queueMicrotask(()=>{is=!1,ss()}))}function ss(){!function(){const e=window.viewassist;if(!e||e===es)return;const t=Object.getOwnPropertyDescriptor(e,"config");if(t&&(!t.configurable||t.get||t.set))return;let i=t?.value;try{Object.defineProperty(e,"config",{configurable:!0,enumerable:!0,get:()=>i,set:e=>{i=e,os()}}),es=e}catch{}}();const e=ts();e!==Yo&&(Yo=e,Jo.forEach(t=>t(e)))}function as(){try{return"registered"===window.localStorage?.getItem("view_assist_status")}catch{return!1}}function rs(){return window.viewassist?.server_time_delta??0}class ns extends ce{constructor(){super(...arguments),this.preview=!1}get entities(){return[]}shouldUpdate(e){if(!this.config)return!1;if(e.has("variables")){if(1===e.size)return!1;const t=new Map(e);return t.delete("variables"),Ri(t,this.hass,this.entities)}return Ri(e,this.hass,this.entities)}static{this.styles=r`
    /*
     * A flex column, so a grid item anchored to the top, middle or bottom of its box
     * (--va-item-align, from the grid placement) can draw its content at its own height
     * (--va-item-height: auto) there. Unset, the content fills the host as before.
     */
    :host {
      display: flex;
      flex-direction: column;
      justify-content: var(--va-item-align, flex-start);
      min-width: 0;
    }
  `}}function ls(e,t){return je(e.element,t),e}e([ve({attribute:!1})],ns.prototype,"hass",void 0),e([ve({attribute:!1})],ns.prototype,"config",void 0),e([ve({attribute:!1})],ns.prototype,"va",void 0),e([ve({attribute:!1})],ns.prototype,"variables",void 0),e([ve({type:Boolean})],ns.prototype,"preview",void 0);const cs="card",ds=e=>e.type===cs,hs=e=>e?.type?.replace(/^custom:/,"");class ps extends ns{constructor(){super(...arguments),this._buildId=0,this._builtId=0,this._complete=!0,this._usesVa=!1,this._usesVars=!1,this._waitedOut=!1}connectedCallback(){super.connectedCallback(),this.hasUpdated&&this._mustWait()&&this._startWait()}disconnectedCallback(){super.disconnectedCallback(),this._stopWait()}shouldUpdate(){return!!this.config}willUpdate(e){if(e.has("config")){const t=e.get("config");t&&JSON.stringify(t.card)===JSON.stringify(this.config.card)||(this._usesVa=Wo(this.config.card),this._usesVars=Uo(this.config.card),this._refresh(!0))}else(e.has("va")&&this._usesVa||e.has("variables")&&this._usesVars)&&this._refresh(!1);if(e.has("config")){const e=di(this.config.transparency);e?this.style.setProperty("--ha-card-background",e):this.style.removeProperty("--ha-card-background"),!1===this.config.show_border?this.style.setProperty("--ha-card-border-width","0"):this.style.removeProperty("--ha-card-border-width")}this._element&&(e.has("hass")&&this.hass&&(this._element.hass=this.hass),e.has("preview")&&(this._element.preview=this.preview),e.has("config")&&this._setLayout(this._element))}_setLayout(e){const t="auto"!==getComputedStyle(this).getPropertyValue("--va-item-height").trim()?"grid":void 0;e.layout!==t&&(e.layout=t)}_mustWait(){return!this._waitedOut&&(!(!this._usesVars||!this.variables?.pending)||this._usesVa&&!this.va&&!this.preview&&as())}_startWait(){void 0===this._waitTimer&&(this._waitTimer=window.setTimeout(()=>{this._waitTimer=void 0,this._waitedOut=!0,this._refresh(!1)},1e4))}_stopWait(){window.clearTimeout(this._waitTimer),this._waitTimer=void 0}_refresh(e){if(this._mustWait())return void this._startWait();this._stopWait();const t=this.config.card,{config:i,complete:o}=t&&(this._usesVa||this._usesVars)?Xo(t,{va:this.va,vars:this.variables?.values??{}}):{config:t,complete:!0},s=void 0!==this._element||this._buildId>0;if(!e&&s&&JSON.stringify(i)===JSON.stringify(this._resolved))return;const a=this._resolved,r=this._complete;this._resolved=i,this._complete=o;const n=this._element,l=this._builtId===this._buildId;if(!e&&n&&i&&l&&r&&a?.type===i.type&&"hui-error-card"!==n.localName)try{return void n.setConfig(i)}catch{}this._build()}async _build(){const e=++this._buildId,t=this._resolved;if(!t)return this._element=void 0,void(this._missing=void 0);const i=(e=>"string"==typeof e.type&&e.type.startsWith("custom:")?e.type.slice(7):void 0)(t);if(i&&!customElements.get(i)){const o=customElements.whenDefined(i).then(()=>!0);let s;const a=new Promise(e=>{s=window.setTimeout(()=>e(!1),2e3)}),r=await Promise.race([o,a]);if(window.clearTimeout(s),e!==this._buildId)return;if(!r)return this._element=void 0,this._missing=hs(t),void o.then(()=>{e===this._buildId&&this._build()})}this._missing=void 0;const o=await lo(t,{hass:this.hass,preview:this.preview,onRebuild:()=>{this._build()}});o&&e===this._buildId&&(this._setLayout(o),this._element=o,this._builtId=e)}render(){const e=this.config.scale,t=e&&100!==e?`${e}%`:null;return this._missing?F`
        <div class="missing">
          <div class="missing-bar" role="alert">
            <ha-svg-icon .path=${et}></ha-svg-icon>
            <span
              >${ao(this.hass,"widgets.card.not_installed",{card:this._missing})}</span
            >
          </div>
        </div>
      `:this._element?F`<div class="fill" style=${ze({zoom:t})}>${this._element}</div>`:B}static{this.styles=[ns.styles,r`
      /*
       * In a grid box the card fills it, or (anchored) keeps its own height at the top, middle or
       * bottom. Clipped to the box unless the grid lets items overflow; clip (not hidden) with a
       * margin, so the card's shadow still shows.
       */
      :host {
        width: 100%;
        overflow: var(--va-item-card-overflow, visible);
        overflow-clip-margin: 8px;
      }
      .fill {
        flex: none;
        height: var(--va-item-height, 100%);
      }
      .fill > * {
        height: 100%;
      }
      /*
       * Not installed: a solid, screen-scaled bar at the bottom of the card's area, readable across
       * a room (sizes in cqi of the card width, which ha-card provides).
       */
      .missing {
        height: 100%;
        min-height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        box-sizing: border-box;
        padding: clamp(8px, 1.5cqi, 24px);
      }
      .missing-bar {
        display: flex;
        align-items: center;
        gap: clamp(10px, 1.5cqi, 24px);
        padding: clamp(12px, 2cqi, 32px) clamp(16px, 2.5cqi, 40px);
        border-radius: var(--ha-card-border-radius, 12px);
        background: var(--va-card-missing-background, var(--error-color, #db4437));
        color: var(--va-card-missing-color, #fff);
        font-size: clamp(1rem, 2.2cqi, 1.9rem);
        font-weight: var(--ha-font-weight-normal, 400);
        line-height: 1.3;
        text-shadow: none;
        box-shadow: 0 1px 6px rgba(0, 0, 0, 0.2);
      }
      .missing-bar ha-svg-icon {
        flex: none;
        --mdc-icon-size: 1.4em;
        width: 1.4em;
        height: 1.4em;
      }
    `]}}e([fe()],ps.prototype,"_element",void 0),e([fe()],ps.prototype,"_missing",void 0);const us=ls({type:cs,element:"va-card-widget-card",icon:st,defaults:{},stub:{type:cs},schema:()=>[],validate(e){const t=e.card;if(void 0!==t&&(!t||"object"!=typeof t||"string"!=typeof t.type))throw new Error("card: `card` must be a card configuration with a type");if(ui("card",e.transparency),void 0!==e.show_border&&"boolean"!=typeof e.show_border)throw new Error("card: `show_border` must be true or false");const i=e.scale;if(void 0!==i&&("number"!=typeof i||!(i>=25&&i<=200)))throw new Error("card: `scale` must be a percentage from 25 to 200")},describe:(e,t)=>hs(t.card)??e("not_selected")},ps);function ms(e){return F`
    <button class="nav-row" id="row-${e.id}" @click=${e.onClick}>
      <ha-svg-icon class="nav-icon" .path=${e.icon}></ha-svg-icon>
      <span class="nav-text">
        <span class="nav-title">${e.title}</span>
        ${e.description?F`<span class="nav-description">${e.description}</span>`:B}
      </span>
      <ha-svg-icon class="chevron" .path=${at}></ha-svg-icon>
    </button>
  `}const gs=r`
  .group {
    display: block;
    border: 1px solid var(--divider-color);
    border-radius: var(--ha-card-border-radius, 12px);
    background: var(--card-background-color, var(--ha-card-background));
    padding: 16px;
    margin-bottom: 16px;
  }
  .group-title {
    font-size: var(--ha-font-size-l, 16px);
    font-weight: var(--ha-font-weight-medium, 500);
    color: var(--primary-text-color);
  }
  .group-help {
    margin: 4px 0 0;
    color: var(--secondary-text-color);
    font-size: var(--ha-font-size-s, 12px);
    line-height: 1.5;
  }
  /*
   * The same gap under every panel's heading (title, or title and help), so a first field without
   * a label of its own (a switch, a slider, a list row) doesn't sit on the title. Rows that reach
   * the panel's edges have their own padding.
   */
  .group > .group-title + :not(.group-help):not(.nav-row),
  .group > .title-row + :not(.group-help):not(.nav-row),
  .group > .group-help + :not(.nav-row) {
    margin-top: 12px;
  }
  .group > .group-help + .nav-row {
    margin-top: 4px;
  }
  /*
   * Controls in a panel, one per line: icon tiles and forms placed one after another get the
   * same space as fields inside an ha-form, rather than touching.
   */
  .group > :is(va-card-icon-radio, ha-form) + :is(va-card-icon-radio, ha-form) {
    margin-top: 24px;
  }
  /* Forms and other parts take the gap above (custom elements are inline by default). */
  .group > ha-form,
  .group > ha-alert {
    display: block;
  }
  /* Rows reach the group's edges, as in HA's settings lists. */
  .nav-row {
    display: flex;
    align-items: center;
    gap: 16px;
    width: calc(100% + 32px);
    margin: 0 -16px;
    padding: 10px 16px;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .info-row {
    box-sizing: border-box;
    cursor: default;
  }
  .nav-row:not(.info-row):hover {
    background: rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.04);
  }
  .nav-row:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
  }
  .nav-row:last-child {
    margin-bottom: -8px;
    border-radius: 0 0 var(--ha-card-border-radius, 12px) var(--ha-card-border-radius, 12px);
  }
  .nav-icon {
    flex: none;
    color: var(--secondary-text-color);
  }
  .nav-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .nav-title {
    color: var(--primary-text-color);
  }
  .nav-description {
    color: var(--secondary-text-color);
    font-size: var(--ha-font-size-s, 12px);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chevron {
    flex: none;
    color: var(--secondary-text-color);
  }
  .page-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 16px;
  }
  .page-header ha-svg-icon {
    color: var(--secondary-text-color);
  }
  .page-title {
    font-size: var(--ha-font-size-l, 16px);
    font-weight: var(--ha-font-weight-medium, 500);
  }
`;class vs extends ce{constructor(){super(...arguments),this.label="",this.options=[],this.value=""}render(){return F`
      <div class="label" id="label">${this.label}</div>
      <div class="options" role="radiogroup" aria-labelledby="label" @keydown=${this._onKeyDown}>
        ${this.options.map(e=>{const t=e.value===this.value;return F`
            <button
              role="radio"
              aria-checked=${t?"true":"false"}
              tabindex=${t?"0":"-1"}
              class=${t?"checked":""}
              data-value=${e.value}
              @click=${()=>this._select(e.value)}
            >
              <ha-svg-icon .path=${e.icon}></ha-svg-icon>
              <span>${e.label}</span>
            </button>
          `})}
      </div>
    `}_select(e){e!==this.value&&Eo(this,"icon-radio-changed",{value:e})}_onKeyDown(e){const t="ArrowRight"===e.key||"ArrowDown"===e.key?1:"ArrowLeft"===e.key||"ArrowUp"===e.key?-1:0;if(!t||!this.options.length)return;e.preventDefault();const i=this.options.findIndex(e=>e.value===this.value),o=this.options[(i+t+this.options.length)%this.options.length].value;this._select(o),this.updateComplete.then(()=>this.shadowRoot?.querySelector(`[data-value="${o}"]`)?.focus())}static{this.styles=r`
    :host {
      display: block;
    }
    .label {
      margin-bottom: 8px;
      color: var(--secondary-text-color);
      font-size: var(--ha-font-size-s, 12px);
    }
    .options {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(72px, 1fr));
      gap: 8px;
    }
    button {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 10px 6px 8px;
      border: 1px solid var(--divider-color);
      border-radius: var(--ha-border-radius-md, 8px);
      background: none;
      color: var(--secondary-text-color);
      font: inherit;
      font-size: var(--ha-font-size-s, 12px);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition:
        border-color 0.15s,
        background 0.15s,
        color 0.15s;
    }
    button:hover {
      border-color: var(--primary-color);
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    button.checked {
      border-color: var(--primary-color);
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.1);
      color: var(--primary-color);
      font-weight: var(--ha-font-weight-medium, 500);
    }
    ha-svg-icon {
      --mdc-icon-size: 24px;
    }
    /* Longer labels (e.g. an example date) wrap, centred under the icon. */
    span {
      text-align: center;
      line-height: 1.3;
    }
  `}}e([ve()],vs.prototype,"label",void 0),e([ve({attribute:!1})],vs.prototype,"options",void 0),e([ve()],vs.prototype,"value",void 0),je("va-card-icon-radio",vs);const fs=r`
  :host {
    display: block;
  }
  /* Elements like ha-form set their own display, which would override the hidden attribute. */
  [hidden] {
    display: none !important;
  }
  va-card-editor-tabs + * {
    margin-top: 16px;
  }
  .section-title {
    margin: 24px 0 8px;
    font-size: var(--ha-font-size-l, 16px);
    font-weight: var(--ha-font-weight-medium, 500);
    color: var(--primary-text-color);
  }
  .section-title:first-child {
    margin-top: 0;
  }
  .secondary {
    color: var(--secondary-text-color);
    font-size: var(--ha-font-size-s, 12px);
  }
`,ws={view_assist:"M21,17H7V3H21M21,1H7A2,2 0 0,0 5,3V17A2,2 0 0,0 7,19H21A2,2 0 0,0 23,17V3A2,2 0 0,0 21,1M3,5H1V21A2,2 0 0,0 3,23H19V21H3M15.96,10.29L13.21,13.83L11.25,11.47L8.5,15H19.5L15.96,10.29Z",image:ht,color:"M17.5,12A1.5,1.5 0 0,1 16,10.5A1.5,1.5 0 0,1 17.5,9A1.5,1.5 0 0,1 19,10.5A1.5,1.5 0 0,1 17.5,12M14.5,8A1.5,1.5 0 0,1 13,6.5A1.5,1.5 0 0,1 14.5,5A1.5,1.5 0 0,1 16,6.5A1.5,1.5 0 0,1 14.5,8M9.5,8A1.5,1.5 0 0,1 8,6.5A1.5,1.5 0 0,1 9.5,5A1.5,1.5 0 0,1 11,6.5A1.5,1.5 0 0,1 9.5,8M6.5,12A1.5,1.5 0 0,1 5,10.5A1.5,1.5 0 0,1 6.5,9A1.5,1.5 0 0,1 8,10.5A1.5,1.5 0 0,1 6.5,12M12,3A9,9 0 0,0 3,12A9,9 0 0,0 12,21A1.5,1.5 0 0,0 13.5,19.5C13.5,19.11 13.35,18.76 13.11,18.5C12.88,18.23 12.73,17.88 12.73,17.5A1.5,1.5 0 0,1 14.23,16H16A5,5 0 0,0 21,11C21,6.58 16.97,3 12,3Z",none:"M22 20.7L3.3 2L2 3.3L3 4.3V19C3 20.1 3.9 21 5 21H19.7L20.7 22L22 20.7M5 19V6.3L12.6 13.9L11.1 15.8L9 13.1L6 17H15.7L17.7 19H5M8.8 5L6.8 3H19C20.1 3 21 3.9 21 5V17.2L19 15.2V5H8.8"},bs="#000000",ys={cover:it,contain:"M20,2H4C2.89,2 2,2.89 2,4V20C2,21.11 2.89,22 4,22H20C21.11,22 22,21.11 22,20V4C22,2.89 21.11,2 20,2M20,20H4V4H20M13,8V10H11V8H9L12,5L15,8M16,15V13H14V11H16V9L19,12M10,13H8V15L5,12L8,9V11H10M15,16L12,19L9,16H11V14H13V16"};class _s extends ce{render(){if(!this.hass)return B;let e;try{e={...We,...Ke(this.background)}}catch{e={...We}}const t=t=>F`
      <ha-form
        .hass=${this.hass}
        .data=${e}
        .schema=${t}
        .computeLabel=${e=>this._t(`fields.${e.name}`)}
        .computeHelper=${e=>so(this.hass,`editor.background.helpers.${e.name}`)}
        @value-changed=${this._valueChanged}
      ></ha-form>
    `;return F`
      <div class="group" id="group-source">
        <div class="group-title">${this._t("sections.source")}</div>
        <va-card-icon-radio
          data-name="source"
          .label=${this._t("fields.source")}
          .options=${Fe.map(e=>({value:e,label:this._t(`tiles.source.${e}`),icon:ws[e]}))}
          .value=${e.source}
          @icon-radio-changed=${t=>{t.stopPropagation(),this._setValue({...e,source:t.detail.value})}}
        ></va-card-icon-radio>
        ${"image"===e.source?t(this._imageSchema()):B}
        ${"color"===e.source?this._renderColor(e):B}
      </div>
      ${"none"===e.source||"color"===e.source?B:F`<div class="group" id="group-appearance">
              <div class="group-title">${this._t("sections.appearance")}</div>
              <va-card-icon-radio
                data-name="fit"
                .label=${this._t("fields.fit")}
                .options=${Ue.map(e=>({value:e,label:this._t(`tiles.fit.${e}`),icon:ys[e]}))}
                .value=${e.fit}
                @icon-radio-changed=${t=>{t.stopPropagation(),this._setValue({...e,fit:t.detail.value})}}
              ></va-card-icon-radio>
              ${t(this._appearanceSchema())}
            </div>`}
    `}_t(e){return ao(this.hass,`editor.background.${e}`)}_renderColor(e){return F`
      <ha-form
        .hass=${this.hass}
        .data=${{color:Xe(e.color)??Xe(bs)}}
        .schema=${[{name:"color",required:!0,selector:{color_rgb:{}}}]}
        .computeLabel=${()=>this._t("fields.color")}
        @value-changed=${t=>{t.stopPropagation();const i=t.detail.value.color;Array.isArray(i)&&i.length>=3&&this._setValue({...e,color:Ge(i)})}}
      ></ha-form>
    `}_imageSchema(){return[{name:"image",required:!0,selector:{text:{type:"url"}}}]}_appearanceSchema(){return[{name:"dim",selector:{number:{min:0,max:90,step:5,mode:"slider",unit_of_measurement:"%"}}}]}_valueChanged(e){e.stopPropagation(),this._setValue(e.detail.value)}_setValue(e){const t={...e};"image"!==t.source&&delete t.image,"color"===t.source?t.color??=bs:delete t.color,"none"!==t.source&&"color"!==t.source||(delete t.fit,delete t.dim);const i=Zt(t,We);Eo(this,"background-changed",{background:Object.keys(i).length?i:void 0})}static{this.styles=[fs,gs]}}e([ve({attribute:!1})],_s.prototype,"hass",void 0),e([ve({attribute:!1})],_s.prototype,"background",void 0),je("va-card-background-editor",_s);const xs={grid:U`
    <rect x="2" y="2" width="27" height="12" rx="1.5" />
    <rect x="31" y="2" width="15" height="12" rx="1.5" />
    <rect x="2" y="16" width="13" height="12" rx="1.5" />
    <rect x="17" y="16" width="29" height="12" rx="1.5" />
  `,view:U`
    <rect x="2" y="2" width="44" height="5" rx="1.5" />
    <rect x="2" y="9" width="14" height="19" rx="1.5" />
    <rect x="18" y="9" width="12" height="9" rx="1.5" />
    <rect x="18" y="20" width="12" height="8" rx="1.5" />
    <rect x="32" y="9" width="14" height="19" rx="1.5" />
  `},As=U`<rect x="2" y="2" width="44" height="26" rx="1.5" />`;class $s extends ce{constructor(){super(...arguments),this.selected=""}render(){return F`
      <div class="tiles" role="radiogroup">
        ${Ao.map(e=>{const t=e.type===this.selected,i=ao(this.hass,`layouts.${e.type}.name`);return F`
            <div class="tile ${t?"active":""}" data-type=${e.type}>
              <button
                class="radio"
                role="radio"
                aria-checked=${t?"true":"false"}
                aria-label=${i}
                @click=${()=>this._select(e.type)}
              >
                <span class="dot"></span>
              </button>
              <button class="body" @click=${()=>this._open(e.type)}>
                <svg class="picture" viewBox="0 0 48 30" aria-hidden="true">
                  ${xs[e.type]??As}
                </svg>
                <span class="text">
                  <span class="name">${i}</span>
                  <span class="description"
                    >${ao(this.hass,`layouts.${e.type}.description`)}</span
                  >
                </span>
                ${t?F`<ha-svg-icon .path=${at}></ha-svg-icon>`:B}
              </button>
            </div>
          `})}
      </div>
    `}_select(e){e!==this.selected&&Eo(this,"layout-selected",{type:e})}_open(e){this._select(e),Eo(this,"layout-open",{type:e})}static{this.styles=r`
    :host {
      display: block;
    }
    .tiles {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .tile {
      display: flex;
      align-items: stretch;
      border: 1px solid var(--divider-color);
      border-radius: var(--ha-border-radius-md, 8px);
      overflow: hidden;
      transition:
        border-color 0.15s,
        background 0.15s;
    }
    .tile.active {
      border-color: var(--primary-color);
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.08);
    }
    button {
      border: none;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }
    .radio {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 52px;
      border-right: 1px solid var(--divider-color);
    }
    .dot {
      width: 18px;
      height: 18px;
      box-sizing: border-box;
      border-radius: 50%;
      border: 2px solid var(--secondary-text-color);
    }
    .active .dot {
      border-color: var(--primary-color);
      background: radial-gradient(var(--primary-color) 45%, transparent 50%);
    }
    .body {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 10px 12px 10px 16px;
      text-align: start;
    }
    .body:hover {
      background: rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.04);
    }
    .picture {
      flex: none;
      width: 48px;
      height: 30px;
      fill: var(--secondary-text-color);
      opacity: 0.55;
    }
    .active .picture {
      fill: var(--primary-color);
      opacity: 0.8;
    }
    .text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .name {
      font-weight: var(--ha-font-weight-medium, 500);
      color: var(--primary-text-color);
    }
    .description {
      color: var(--secondary-text-color);
      font-size: var(--ha-font-size-s, 12px);
    }
    ha-svg-icon {
      flex: none;
      color: var(--secondary-text-color);
    }
  `}}e([ve({attribute:!1})],$s.prototype,"hass",void 0),e([ve()],$s.prototype,"selected",void 0),je("va-card-layout-picker",$s);class ks extends ce{render(){if(!this.hass)return B;const e={brightness:this.nightMode?.brightness??Ot.brightness};return F`
      <div class="group" id="group-night-mode">
        <div class="group-title">${ao(this.hass,"editor.night_mode.title")}</div>
        <div class="group-help">${ao(this.hass,"editor.night_mode.help")}</div>
        <ha-form
          .hass=${this.hass}
          .data=${e}
          .schema=${[{name:"brightness",selector:{number:{min:0,max:50,step:5,mode:"slider",unit_of_measurement:"%"}}}]}
          .computeLabel=${e=>ao(this.hass,`editor.night_mode.fields.${e.name}`)}
          .computeHelper=${e=>so(this.hass,`editor.night_mode.helpers.${e.name}`)}
          @value-changed=${this._valueChanged}
        ></ha-form>
      </div>
    `}_valueChanged(e){e.stopPropagation();const t=Zt({brightness:e.detail.value.brightness},Ot);Eo(this,"night-mode-changed",{nightMode:Object.keys(t).length?t:void 0})}static{this.styles=[fs,gs]}}e([ve({attribute:!1})],ks.prototype,"hass",void 0),e([ve({attribute:!1})],ks.prototype,"nightMode",void 0),je("va-card-night-mode-editor",ks);const Cs=/^[A-Za-z_][A-Za-z0-9_]*$/,Hs=e=>"string"==typeof e&&/\{\{|\{%/.test(e),Vs=new RegExp("\\{va:([A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*)\\}","y"),Ms={"{{":"}}","{%":"%}","{#":"#}"};function Ls(e,t){const i={},o=new Map;let s,a,r="",n=0;for(;n<e.length;){const l=e[n],c=e.slice(n,n+2);if(!s&&Ms[c]){s=Ms[c],r+=c,n+=2;continue}if(s&&!a&&c===s){s=void 0,r+=c,n+=2;continue}const d=void 0!==s&&"#}"!==s;if(d&&a&&"\\"===l){r+=e.slice(n,n+2),n+=2;continue}if(d&&('"'===l||"'"===l)&&(!a||a===l)){a=a?void 0:l,r+=l,n++;continue}Vs.lastIndex=n;const h=Vs.exec(e);if(h){const e=h[1],s=To(t,e);if(d&&!a){let t=o.get(e);t||(t=`_va_${o.size}`,o.set(e,t),i[t]=s??null),r+=t}else r+=Bo(s);n+=h[0].length;continue}r+=l,n++}return{template:r,variables:i}}function zs(e,t){const i={};for(const[o,s]of Object.entries(e??{}))if(!Hs(s))if("string"==typeof s){const{config:e}=Xo({value:s},{va:t});void 0!==e.value&&(i[o]=e.value)}else i[o]=s;return i}class Ss{constructor(e,t={}){this._host=e,this._options=t,this.errors={},this.pendingNames=new Set,this._subscriptions=new Map,this._results=new Map,this._plain={},this._templates=[],this._connected=!1,e.addController(this)}hostConnected(){this._connected=!0,this._templates.length&&this._host.requestUpdate()}hostDisconnected(){this._connected=!1;for(const e of[...this._subscriptions.keys()])this._unsubscribe(e)}update(e,t,i){const o=zs(e,i),s=[];for(const[t,o]of Object.entries(e??{}))Hs(o)&&s.push([t,Ls(o,i)]);this._plain=o,this._templates=s.map(([e])=>e);for(const e of[...this._subscriptions.keys()])this._templates.includes(e)||this._unsubscribe(e);for(const e of[...this._results.keys()])this._templates.includes(e)||this._results.delete(e);if(t?.connection&&this._connected)for(const[e,i]of s){const s={...o,...i.variables},a=JSON.stringify([i.template,s]);this._subscriptions.get(e)?.key!==a&&(this._unsubscribe(e),this._subscribe(t,e,i.template,s,a))}this._recompute()}_subscribe(e,t,i,o,s){const a=(e,i)=>{if(this._subscriptions.get(t)?.key!==s)return;i&&!this._options.quiet&&console.warn(`view-assist-card: variable ${t}: ${i}`);const o=this._results.get(t)?.error!==i;this._results.set(t,{value:e,error:i}),(this._recompute()||o)&&this._host.requestUpdate()},r=e.connection.subscribeMessage(e=>{if("error"in e){if("WARNING"===e.level)return;a(void 0,e.error)}else a(e.result)},{type:"render_template",template:i,variables:o,report_errors:!0});r.catch(e=>{a(void 0,String(e?.message??e))}),this._subscriptions.set(t,{key:s,unsubscribe:r})}_unsubscribe(e){const t=this._subscriptions.get(e);t&&(this._subscriptions.delete(e),t.unsubscribe.then(e=>e()).catch(()=>{}))}_recompute(){const e={};for(const t of this._templates){const i=this._results.get(t)?.error;i&&(e[t]=i)}if(this.errors=e,this.pendingNames=new Set(this._templates.filter(e=>!this._results.has(e))),!this._templates.length&&!Object.keys(this._plain).length){const e=void 0!==this.current;return this.current=void 0,e}const t={...this._plain};let i=!1;for(const e of this._templates){const o=this._results.get(e);o?void 0!==o.value&&null!==o.value&&(t[e]=o.value):i=!0}const o={values:t,pending:i};return!(this.current&&JSON.stringify(this.current)===JSON.stringify(o)||(this.current=o,0))}}function Es(e,t){const i=(i,o,s)=>{const a=o;if("render_template"!==a.type||"string"!=typeof a.template)return e.subscribeMessage(i,o,s);const{va:r,variables:n}=t(),l=Ls(a.template,r);return e.subscribeMessage(i,{...o,template:l.template,variables:{...n,...l.variables,...a.variables&&"object"==typeof a.variables?a.variables:{}}},s)};return new Proxy(e,{get(e,t){if("subscribeMessage"===t)return i;const o=Reflect.get(e,t,e);return"function"==typeof o?o.bind(e):o}})}class qs{constructor(e){this._host=e,e.addController(this)}hostConnected(){var e;this._unsubscribe=(e=e=>{this.status=e,this._host.requestUpdate()},ss(),Jo.add(e),e(Yo),void 0===Ko&&(Ko=window.setInterval(ss,1e3),window.addEventListener(Go,os)),()=>{Jo.delete(e),Jo.size||(window.clearInterval(Ko),Ko=void 0,window.removeEventListener(Go,os))})}hostDisconnected(){this._unsubscribe?.(),this._unsubscribe=void 0}}class Ts extends ce{async ask(e){this._finish(!1),this._options=e,await this.updateComplete;const t=this._dialog;return!!t&&("function"==typeof t.showModal?t.showModal():t.setAttribute("open",""),this._cancelButton?.focus(),new Promise(e=>this._resolve=e))}_finish(e){const t=this._resolve;this._resolve=void 0,t?.(e);const i=this._dialog;i?.open&&"function"==typeof i.close?i.close():i?.removeAttribute("open")}render(){const e=this._options;return F`
      <dialog
        role="alertdialog"
        aria-labelledby="title"
        aria-describedby="message"
        @close=${()=>this._finish(!1)}
        @click=${this._backdropClick}
      >
        <div class="title" id="title">${e?.title}</div>
        <div class="message" id="message">${e?.message}</div>
        <div class="buttons">
          <button class="cancel" @click=${()=>this._finish(!1)}>${e?.cancel}</button>
          <button class="confirm" @click=${()=>this._finish(!0)}>${e?.confirm}</button>
        </div>
      </dialog>
    `}_backdropClick(e){if(e.target!==this._dialog)return;const t=this._dialog.getBoundingClientRect();e.clientX>=t.left&&e.clientX<=t.right&&e.clientY>=t.top&&e.clientY<=t.bottom||this._finish(!1)}static{this.styles=r`
    dialog {
      width: min(90vw, 400px);
      padding: 24px;
      border: none;
      border-radius: var(--ha-dialog-border-radius, 24px);
      background: var(--ha-dialog-surface-background, var(--card-background-color, #fff));
      color: var(--primary-text-color);
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
    }
    dialog::backdrop {
      background: var(--ha-dialog-scrim-color, rgba(0, 0, 0, 0.55));
    }
    .title {
      font-size: var(--ha-font-size-xl, 20px);
      margin-bottom: 12px;
    }
    .message {
      color: var(--secondary-text-color);
      line-height: 1.5;
    }
    .buttons {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 24px;
    }
    button {
      padding: 8px 16px;
      border: none;
      border-radius: 999px;
      font: inherit;
      font-weight: var(--ha-font-weight-medium, 500);
      cursor: pointer;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    .cancel {
      background: none;
      color: var(--primary-color);
    }
    .cancel:hover {
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.1);
    }
    .confirm {
      background: var(--error-color, #db4437);
      color: var(--text-primary-color, #fff);
    }
    .confirm:hover {
      filter: brightness(1.1);
    }
  `}}e([fe()],Ts.prototype,"_options",void 0),e([we("dialog")],Ts.prototype,"_dialog",void 0),e([we(".cancel")],Ts.prototype,"_cancelButton",void 0),je("va-card-confirm-dialog",Ts);const Ps="hassConnection",Ns=[{name:"name",selector:{text:{}}},{name:"value",selector:{template:{}}}];class Rs extends ce{constructor(){super(...arguments),this._rows=[],this._va=new qs(this),this._consumers=new Set,this._onContextRequest=e=>{const t=e;if(t.context!==Ps||t.contextTarget===this)return;t.stopPropagation();const{callback:i}=t;if(t.subscribe){this._consumers.add(i);const e=this._connectionValue();e&&i(e,()=>this._consumers.delete(i))}else{const e=this._connectionValue();e&&i(e)}},this._add=()=>{let e=this._rows.length+1;for(;this._rows.some(t=>t.name===`variable_${e}`);)e++;this._rows=[...this._rows,{name:`variable_${e}`,value:""}],this._save()}}_t(e,t){return ao(this.hass,`editor.variables.${e}`,t)}connectedCallback(){super.connectedCallback(),this.addEventListener("context-request",this._onContextRequest);const e=new Event("context-request",{bubbles:!0,composed:!0});Object.assign(e,{context:Ps,contextTarget:this,subscribe:!0,callback:(e,t)=>{t&&t!==this._unsubscribeUpstream&&(this._unsubscribeUpstream?.(),this._unsubscribeUpstream=t),this._upstream=e&&"object"==typeof e?{...e}:void 0,this._contextValue=void 0,this._notify()}}),this.dispatchEvent(e)}disconnectedCallback(){super.disconnectedCallback(),this.removeEventListener("context-request",this._onContextRequest),this._unsubscribeUpstream?.(),this._unsubscribeUpstream=void 0,this._consumers.clear()}_notify(){const e=this._connectionValue();if(e)for(const t of this._consumers)t(e,()=>this._consumers.delete(t))}_testConnection(){const e=this._upstream?.connection??this.hass?.connection;if(e)return this._test?.real!==e&&(this._test={real:e,connection:Es(e,()=>({va:this._va.status,variables:zs(this._validRows(),this._va.status)}))},this._contextValue=void 0),this._test.connection}_connectionValue(){const e=this._testConnection();if(e)return this._contextValue??={connected:this.hass?.connected??!0,debugConnection:!1,...this._upstream,connection:e},this._contextValue}_formHass(){const e=this._testConnection();return this.hass&&e&&this._test?(this._test.source!==this.hass&&(this._test.source=this.hass,this._test.hass={...this.hass,connection:e}),this._test.hass):this.hass}willUpdate(e){e.has("variables")&&JSON.stringify(this.variables??{})!==this._saved&&(this._rows=Object.entries(this.variables??{}).map(([e,t])=>({name:e,value:t})),this._saved=JSON.stringify(this.variables??{})),e.has("hass")&&this._test&&this._test.real!==this.hass?.connection&&(this._upstream||this._notify())}_validRows(){return Object.fromEntries(this._rows.filter((e,t)=>!this._error(t)).map(e=>[e.name,e.value]))}_error(e){const{name:t}=this._rows[e];return Cs.test(t)?this._rows.findIndex(e=>e.name===t)!==e?this._t("duplicate"):void 0:this._t("invalid_name")}render(){return this.hass?F`
      <div class="group" id="group-variables">
        <div class="group-title">${this._t("title")}</div>
        <div class="group-help">${this._t("help")}</div>
        ${this._rows.length?B:F`<div class="empty">${this._t("none")}</div>`}
        ${this._rows.map((e,t)=>this._renderRow(e,t))}
        <ha-button class="add-variable" @click=${this._add}>
          <ha-svg-icon slot="start" .path=${gt}></ha-svg-icon>
          ${this._t("add")}
        </ha-button>
      </div>
      <va-card-confirm-dialog></va-card-confirm-dialog>
    `:B}_renderRow(e,t){const i=this._error(t);return F`
      <div class="variable">
        <div class="variable-header">
          <span class="variable-name">{var:${e.name}}</span>
          <ha-icon-button
            class="remove"
            .label=${this._t("remove")}
            .path=${ct}
            @click=${()=>{this._remove(t)}}
          ></ha-icon-button>
        </div>
        <ha-form
          .hass=${this._formHass()}
          .data=${{name:e.name,value:String(e.value)}}
          .schema=${Ns}
          .computeLabel=${e=>this._t(`fields.${e.name}`)}
          .computeHelper=${e=>this._t(`helpers.${e.name}`)}
          @value-changed=${e=>this._changed(t,e)}
        ></ha-form>
        ${i?F`<ha-alert alert-type="error">${i}</ha-alert>`:B}
      </div>
    `}_changed(e,t){t.stopPropagation();const i=this._rows[e],{name:o="",value:s=""}=t.detail.value,a={name:o.trim(),value:s===String(i.value)?i.value:s};this._rows=this._rows.map((t,i)=>i===e?a:t),this._save()}async _remove(e){await(this._confirm?.ask({title:this._t("remove_title",{name:this._rows[e].name}),message:this._t("remove_message"),confirm:ao(this.hass,"editor.confirm.remove"),cancel:ao(this.hass,"editor.confirm.cancel")}))&&(this._rows=this._rows.filter((t,i)=>i!==e),this._save())}_save(){if(this._rows.some((e,t)=>this._error(t)))return;const e=Object.fromEntries(this._rows.map(e=>[e.name,e.value]));this._saved=JSON.stringify(e),Eo(this,"variables-changed",{variables:this._rows.length?e:void 0})}static{this.styles=[fs,gs,r`
      .variable {
        border: 1px solid var(--divider-color);
        border-radius: 8px;
        padding: 8px 12px 12px;
        margin-bottom: 12px;
      }
      .variable-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .variable-name {
        font-family: var(--ha-font-family-code, monospace);
        color: var(--secondary-text-color);
        overflow-wrap: anywhere;
      }
      .variable ha-alert {
        display: block;
        margin-top: 8px;
      }
      .empty {
        color: var(--secondary-text-color);
        margin-bottom: 12px;
      }
    `]}}e([ve({attribute:!1})],Rs.prototype,"hass",void 0),e([ve({attribute:!1})],Rs.prototype,"variables",void 0),e([fe()],Rs.prototype,"_rows",void 0),e([we("va-card-confirm-dialog")],Rs.prototype,"_confirm",void 0),je("va-card-variables-editor",Rs);const Os=["left","center","right"],Ds={left:"M3,3H21V5H3V3M3,7H15V9H3V7M3,11H21V13H3V11M3,15H15V17H3V15M3,19H21V21H3V19Z",center:"M3,3H21V5H3V3M7,7H17V9H7V7M3,11H21V13H3V11M7,15H17V17H7V15M3,19H21V21H3V19Z",right:"M3,3H21V5H3V3M9,7H21V9H9V7M3,11H21V13H3V11M9,15H21V17H9V15M3,19H21V21H3V19Z"},js={left:"flex-start",center:"center",right:"flex-end"},Zs=e=>Os.includes(e);function Is(e){return ti("align",Os.map(t=>({value:t,label:e(`align.${t}`),icon:Ds[t]})))}function Fs(e,t){if(void 0!==e&&!Zs(e))throw new Error(`${t}: align must be one of ${Os.join(", ")}`)}const Us=["full","panel"],Ws=["header_font_size","text_font_size"],Bs=["header_font_weight","text_font_weight"],Qs="mdi:alert-circle-outline",Xs=["icon_color","header_color","lines_color"],Gs=e=>"panel"===e?"center":"left",Js=e=>"panel"===e.layout?"panel":"full";function Ks(e){return(Array.isArray(e)?e:[e]).filter(e=>null!=e&&""!==e).map(Bo)}function Ys(e){if(null!=e)return Bo(e).trim()||void 0}function ea(e,t){const i=.6*t*1.25;return e?t?Math.round(100*(1.45+i))/100:1.2:t?Math.round(100*i)/100:1.2}class ta extends ns{_content(){const e=this.config,t={icon:e.icon??Qs,header:e.header,lines:e.lines};for(const i of Xs)t[i]=e[i];let i=t;Object.values(t).some(Wo)&&(i=Xo(t,{va:this.va}).config,"icon"in i||(i.icon=Qs));const o={};for(const e of Xs){const t=i[e],s="string"==typeof t?t.trim():"";Wt(s)&&(o[e]=s)}const{icon:s}=i;return{icon:"string"==typeof s&&s.trim()?s.trim():void 0,colors:o,header:Ys(i.header),lines:Ks(i.lines)}}willUpdate(){this.dataset.layout=Js(this.config)}render(){const e=this.config,t=Js(e),{icon:i,colors:o,header:s,lines:a}=this._content(),r=Zs(e.align)?e.align:Gs(t),n=void 0===s&&!a.length;return F`
      <div
        class="alert surface ${t} ${i?"has-icon":""} ${pi(e.transparency)?"solid":""}"
        style=${ze({"--surface-background":hi(e.transparency),"--alert-icon-color":o.icon_color,"--alert-header-color":o.header_color,"--alert-lines-color":o.lines_color,"--alert-text-em":String(ea(void 0!==s,a.length)),"--alert-align":js[r],"--alert-text-align":r,"--alert-header-size":Ut(e.header_font_size),"--alert-text-size":Ut(e.text_font_size),"--alert-header-weight":Xt(e.header_font_weight),"--alert-text-weight":Xt(e.text_font_weight)})}
      >
        ${i?F`<div class="icon"><ha-icon .icon=${i}></ha-icon></div>`:B}
        ${i&&e.show_divider?F`<div class="divider"></div>`:B}
        <div class="text">
          ${n?this.preview?F`<div class="line hint">${ao(this.hass,"widgets.alert.empty")}</div>`:B:F`${void 0===s?B:F`<div class="header" role="heading" aria-level="2">${s}</div>`}
                ${a.map(e=>F`<div class="line">${e}</div>`)}`}
        </div>
      </div>
    `}static{this.styles=[ns.styles,gi,r`
      /*
       * Sized to its box (a size container) both ways. Without a given height (masonry, editor
       * preview) the host takes a ratio, capped at the height available.
       */
      :host {
        container-type: size;
        width: 100%;
        aspect-ratio: var(--va-alert-aspect-ratio, 16 / 9);
        max-height: 100%;
      }
      :host([data-layout='panel']) {
        aspect-ratio: var(--va-alert-aspect-ratio, 3 / 4);
      }
      /*
       * The same space (--alert-pad) between the box's edge and the icon, either side of the
       * divider and round the text. On the surface (--surface-background, from transparency).
       */
      .alert {
        --alert-pad: var(--va-alert-padding, min(4cqw, 8cqh));
        box-sizing: border-box;
        height: var(--va-item-height, 100%);
        max-height: var(--va-item-max-height, 100%);
        flex: none;
        overflow: var(--va-item-overflow, hidden);
        display: flex;
        gap: var(--alert-pad);
        padding: var(--alert-pad);
        background: var(--va-alert-background-color, var(--surface-background));
        color: var(--va-alert-text-color, var(--primary-text-color));
      }
      .icon {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--alert-icon-color, var(--va-alert-icon-color, currentColor));
      }
      ha-icon {
        display: flex;
        --mdc-icon-size: var(--alert-icon-size);
      }
      .divider {
        flex: none;
        border-radius: 1px;
        background: var(
          --va-alert-divider-color,
          color-mix(in srgb, currentColor 40%, transparent)
        );
      }
      .text {
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: var(--alert-align);
        text-align: var(--alert-text-align);
      }
      /*
       * Auto sizes: the header as large as fits the text's height (--alert-text-em lines, see
       * alertTextHeightEm()) and a share of the width, capped so one short line isn't huge; the
       * other lines TEXT_SCALE (0.6) of it. A set header size scales the lines too.
       */
      .header,
      .line {
        max-width: 100%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .header {
        font-size: var(--alert-header-size, var(--alert-auto-size));
        font-weight: var(
          --alert-header-weight,
          var(--va-alert-header-font-weight, var(--ha-font-weight-bold, 700))
        );
        line-height: 1.2;
        color: var(--alert-header-color, var(--va-alert-text-color, var(--primary-text-color)));
      }
      .line {
        font-size: var(
          --alert-text-size,
          calc(var(--alert-header-size, var(--alert-auto-size)) * 0.6)
        );
        font-weight: var(--alert-text-weight, var(--va-alert-text-font-weight, normal));
        line-height: 1.25;
        min-height: 1.25em;
        color: var(
          --alert-lines-color,
          var(--va-alert-secondary-text-color, var(--secondary-text-color))
        );
      }
      .header + .line {
        margin-top: calc(var(--alert-header-size, var(--alert-auto-size)) * 0.25);
      }
      .hint {
        font-size: max(14px, 4cqmin);
        font-style: italic;
      }

      /*
       * Full: a row. The icon fills the left 30% (less the space to the edge and to the divider);
       * the text gets the height inside the padding (budget ~84cqh) and ~60cqw.
       */
      .full {
        flex-direction: row;
        --alert-icon-size: min(30cqw - 2 * var(--alert-pad), 100cqh - 2 * var(--alert-pad));
        --alert-auto-size: max(
          16px,
          min(var(--va-alert-header-font-size, 7cqw), 84cqh / var(--alert-text-em), 30cqh)
        );
      }
      .full .icon {
        width: calc(30cqw - 2 * var(--alert-pad));
      }
      .full .divider {
        width: var(--va-alert-divider-width, max(2px, 0.4cqw));
        align-self: stretch;
      }

      /*
       * Panel: stacked for a narrow column. Icon across the top (30% of the height), a horizontal
       * divider, the text below (budget ~55cqh of height, the full width).
       */
      .panel {
        flex-direction: column;
        --alert-icon-size: min(100cqw - 2 * var(--alert-pad), 30cqh - var(--alert-pad));
        --alert-auto-size: max(
          16px,
          min(var(--va-alert-header-font-size, 11cqw), 55cqh / var(--alert-text-em), 14cqh)
        );
      }
      .panel .icon {
        height: calc(30cqh - var(--alert-pad));
      }
      .panel .divider {
        height: var(--va-alert-divider-width, max(2px, 0.4cqh));
        align-self: stretch;
      }
    `]}}const ia=ls({type:"alert",element:"va-card-widget-alert",icon:"M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3M11,15H13V17H11V15M11,7H13V13H11V7",defaults:{layout:"full",show_divider:!0,transparency:0},stub:{type:"alert"},describe:(e,t)=>[(Ys(t.header)??Ks(t.lines)[0])||e("name"),e(`options.layout.${Js(t)}`)].join(" · "),normalize(e){const t={...e};return t.align===Gs(t.layout)&&delete t.align,t.icon===Qs&&delete t.icon,Array.isArray(t.lines)&&0===t.lines.length&&delete t.lines,t},validate(e){if(void 0!==e.layout&&!Us.includes(e.layout))throw new Error(`alert: layout must be one of ${Us.join(", ")}`);if(void 0!==e.icon&&"string"!=typeof e.icon)throw new Error("alert: icon must be text, e.g. mdi:alert");for(const t of Xs){const i=e[t];if(void 0!==i&&""!==i&&!Wo(i)&&!Wt(i))throw new Error(`alert: ${t} must be a CSS colour, e.g. red, #ff0000 or rgb(255, 0, 0)`)}if(void 0!==e.show_divider&&"boolean"!=typeof e.show_divider)throw new Error("alert: show_divider must be true or false");const t=e=>"string"==typeof e||"number"==typeof e||"boolean"==typeof e;if(void 0!==e.header&&!t(e.header))throw new Error("alert: header must be text");const i=e.lines;if(!(void 0===i||t(i)||Array.isArray(i)&&i.every(t)))throw new Error("alert: lines must be a list of text");Fs(e.align,"alert"),ui("alert",e.transparency);for(const t of Ws){const i=e[t];if(void 0!==i&&""!==i&&!Ft(i))throw new Error(`alert: ${t} must be a number (px) or a size such as 2rem or 8cqi`)}for(const t of Bs){const i=e[t];if(void 0!==i&&""!==i&&!Qt(i))throw new Error(`alert: ${t} must be one of thin, light, regular, medium, bold, ...`)}},schema:(e,t,i,o)=>{const s={icon:{placeholder:Qs}};return[Jt("layout",[{...Is(i),default:Gs(t.layout)}]),Jt("style",[li("layout",Us.map(t=>({value:t,label:e(`options.layout.${t}`)}))),{name:"transparency",selector:mi},{name:"",type:"grid",schema:[{name:"header_font_size",selector:{text:{}}},{name:"header_font_weight",selector:Gt(i)}]},{name:"",type:"grid",schema:[{name:"text_font_size",selector:{text:{}}},{name:"text_font_weight",selector:Gt(i)}]}]),Jt("settings",[si(o)?ai("icon",{builtin:s,placeholder:{text:{}}},{active:(a=t.icon,Wo(a)||Uo(a)?"placeholder":"builtin"),translationKey:"selector.icon"}):{name:"icon",selector:s},{name:"icon_color",selector:{text:{}}},{name:"show_divider",selector:{boolean:{}}},{name:"header",selector:{text:{}}},{name:"header_color",selector:{text:{}}},{name:"lines",selector:{text:{multiple:!0}}},{name:"lines_color",selector:{text:{}}}])];var a}},ta),oa="card_grid",sa=["top","middle","bottom"],aa={top:"M8,11H11V21H13V11H16L12,7L8,11M4,3V5H20V3H4Z",middle:"M8,19H11V23H13V19H16L12,15L8,19M16,5H13V1H11V5H8L12,9L16,5M4,11V13H20V11H4Z",bottom:"M16,13H13V3H11V13H8L12,17L16,13M4,19V21H20V19H4Z"},ra={1:{tracks:4,span:2},2:{tracks:10,span:4}},na=e=>!!e&&"object"==typeof e&&!Array.isArray(e)&&"string"==typeof e.type;class la extends ns{constructor(){super(...arguments),this._items=[]}connectedCallback(){super.connectedCallback(),"undefined"!=typeof ResizeObserver&&(this._resizeObserver??=new ResizeObserver(([e])=>{e&&this._setShape(e.contentRect.width,e.contentRect.height)}),this._resizeObserver.observe(this),this._fitObserver??=new ResizeObserver(()=>this._fit()),this._fitObserver.observe(this),this._observedGrid&&this._fitObserver.observe(this._observedGrid))}disconnectedCallback(){super.disconnectedCallback(),this._resizeObserver?.disconnect(),this._fitObserver?.disconnect()}updated(e){super.updated(e);const t=this.renderRoot.querySelector(".grid")??void 0;t!==this._observedGrid&&(this._observedGrid&&this._fitObserver?.unobserve(this._observedGrid),t&&this._fitObserver?.observe(t),this._observedGrid=t),(e.has("config")||e.has("va")||e.has("_shape"))&&this._fit()}_fit(){const e=this._observedGrid,t=e?.parentElement;if(!e||!t)return;e.style.removeProperty("width");const i=t.clientHeight-8,o=e.offsetHeight;if(i<=0||o<=i)return;const s=t=>(e.style.width=`${t}%`,e.offsetHeight),a=s(20);if(a>=o)return void e.style.removeProperty("width");if(a>i)return;let r=20,n=100;for(let e=0;e<7;e++){const e=Math.round((r+n)/2*10)/10;if(e<=r||e>=n)break;s(e)<=i?r=e:n=e}e.style.width=`${r}%`}_setShape(e,t){if(!e)return;const i=function(e,t){return{maxColumns:Math.max(1,Math.min(6,Math.floor((e+8)/188))),portrait:t>e}}(e,t);i.maxColumns===this._shape?.maxColumns&&i.portrait===this._shape?.portrait||(this._shape=i)}shouldUpdate(){return!!this.config}get _fromVa(){return"string"==typeof(e=this.config.cards)&&Ro.test(e);var e}get _fromVars(){return Zo(this.config.cards)&&!this._fromVa}get _waitingForVa(){return this._fromVars?!!this.variables?.pending:this._fromVa&&!this.va&&!this.preview&&as()}willUpdate(e){if(!this._shape&&this.isConnected){const{width:e,height:t}=this.getBoundingClientRect();this._setShape(e,t)}if(e.has("config")||e.has("va")&&this._fromVa||e.has("variables")&&this._fromVars){const e=this.config.card_transparency||void 0;this._items=function(e,t,i={}){if(Array.isArray(e))return e;if(!Zo(e))return[];const o=function(e,t){const i=Do.exec(e);if(!i)return;const o=Io(i[1],i[2],t);return null===o?void 0:o}(e,{va:t,vars:i});return(Array.isArray(o)?o:void 0===o?[]:[o]).filter(na)}(this.config.cards,this.va,this.variables?.values).map((t,i)=>{const o=this._items[i];return o&&o.transparency===e&&JSON.stringify(o.card)===JSON.stringify(t)?o:{type:cs,card:t,transparency:e}})}}render(){const e=this.config.transparency??ci,t=e<ci,i=sa.includes(this.config.card_vertical_align)?this.config.card_vertical_align:"middle",o=Zs(this.config.align)?this.config.align:"center",{tracks:s,span:a,rows:r}=function(e,t={maxColumns:6,portrait:!1},i=!0){const o=e=>i&&t.maxColumns>=3&&ra[e]||{tracks:2*e,span:2};if(e<1)return{columns:1,rows:[],...o(1)};const s=Math.ceil(Math.sqrt(e));let a=e%s&&e%(s+1)===0?s+1:s;t.portrait&&(a=Math.ceil(e/a)),a=Math.max(1,Math.min(a,t.maxColumns,6));const r=Math.ceil(e/a),n=Math.floor(e/r),l=e%r,c=new Set;if((r-l)%2==0)for(let e=0;e<l;e++)c.add((r-l)/2+e);else if(l%2==0)for(let e=0;e<l/2;e++)c.add(e).add(r-1-e);else for(let e=0;e<l;e++)c.add(e);const d=Array.from({length:r},(e,t)=>c.has(t)?n+1:n),h=Math.max(...d);return{columns:h,rows:d,...o(h)}}(this._items.length,this._shape,!this.config.max_size),n=[];return r.forEach((e,t)=>{const i=s-e*a,r="left"===o?0:"right"===o?i:i/2;for(let i=0;i<e;i++)n.push({column:r+a*i+1,row:t+1})}),F`
      <div
        class=${ue({cards:!0,surface:t,solid:t&&pi(e)})}
        style=${ze({"--surface-background":t?hi(e):void 0})}
      >
        <div class="scroller ${i}">
          ${this._items.length?F`<div
                  class="grid"
                  style=${ze({gridTemplateColumns:`repeat(${s}, minmax(0, 1fr))`,marginLeft:"left"===o?void 0:"auto",marginRight:"right"===o?void 0:"auto"})}
                >
                  ${this._items.map((e,t)=>F`
                      <va-card-widget-card
                        style=${ze({gridColumn:`${n[t].column} / span ${a}`,gridRow:String(n[t].row)})}
                        .hass=${this.hass}
                        .va=${this.va}
                        .variables=${this.variables}
                        .preview=${this.preview}
                        .config=${e}
                      ></va-card-widget-card>
                    `)}
                </div>`:this._waitingForVa?B:this._renderEmpty()}
        </div>
      </div>
    `}_renderEmpty(){return F`
      <div class="empty" role="status">
        <ha-svg-icon .path=${yt}></ha-svg-icon>
        <div>${ao(this.hass,"widgets.card_grid.empty")}</div>
        ${this.preview?F`<div class="hint">${ao(this.hass,"widgets.card_grid.empty_hint")}</div>`:B}
      </div>
    `}static{this.styles=[ns.styles,gi,r`
      :host {
        width: 100%;
      }
      /* Fills its grid box (or, anchored there, is as tall as its cards). */
      .cards {
        height: var(--va-item-height, 100%);
        max-height: var(--va-item-max-height, 100%);
        flex: none;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        min-height: 0;
      }
      .surface {
        padding: var(--va-card-grid-padding, clamp(8px, 1.5cqi, 24px));
      }
      /* More cards than fit scroll inside the widget, so the card header stays put. */
      .scroller {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: var(--va-item-overflow, auto);
        /*
         * The grid layout's vertical alignment places the widget. Filling its box (the default),
         * card_vertical_align puts the cards at its top, middle or bottom (safe: overflowing
         * cards scroll from the top). Anchored, the widget is only as tall as its cards.
         */
        justify-content: safe center;
        /* Room for the cards' shadows at the edges. */
        padding: 4px;
        margin: -4px;
      }
      .scroller.top {
        justify-content: flex-start;
      }
      .scroller.bottom {
        justify-content: safe flex-end;
      }
      /*
       * Tracks from cardGridLayout(), each card placed inline: two half-columns per card, so
       * shorter rows can sit centred under longer ones (or a capped width in 1-2 columns).
       */
      .grid {
        flex: none;
        /* Explicit, as the auto margins (for _fit()'s narrowing) stop the flex stretch. */
        width: 100%;
        display: grid;
        align-items: start;
        column-gap: var(--va-card-grid-gap, 8px);
        row-gap: var(--va-card-grid-gap, 8px);
      }
      .grid > va-card-widget-card {
        min-width: 0;
        /* Each card at its own height, whatever the grid box around this widget sets. */
        --va-item-height: auto;
        --va-item-max-height: none;
        --va-item-align: flex-start;
        --va-item-card-overflow: visible;
      }
      /* Centred where the cards would be, sized with the card like other widgets' messages. */
      .empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.4em;
        padding: 1em;
        text-align: center;
        color: var(--secondary-text-color);
        font-size: clamp(16px, 2.4cqi, 32px);
      }
      .empty ha-svg-icon {
        --mdc-icon-size: 2.4em;
        width: 2.4em;
        height: 2.4em;
        opacity: 0.6;
      }
      .hint {
        font-size: 0.75em;
      }
    `]}}e([fe()],la.prototype,"_shape",void 0);const ca=ls({type:oa,element:"va-card-widget-card-grid",icon:"M3 21H11V13H3M5 15H9V19H5M3 11H11V3H3M5 5H9V9H5M13 3V11H21V3M19 9H15V5H19M18 16H21V18H18V21H16V18H13V16H16V13H18Z",defaults:{align:"center",card_vertical_align:"middle",transparency:ci,card_transparency:0,max_size:!1},stub:{type:oa},editorElement:"va-card-card-grid-editor",describe:(e,t)=>Zo(t.cards)?e("summary_va",{value:t.cards}):e("summary",{count:Array.isArray(t.cards)?t.cards.length:0}),validate(e){if(Fs(e.align,"card_grid"),void 0!==e.card_vertical_align&&!sa.includes(e.card_vertical_align))throw new Error(`card_grid: card_vertical_align must be one of ${sa.join(", ")}`);if(ui("card_grid",e.transparency),void 0!==e.max_size&&"boolean"!=typeof e.max_size)throw new Error("card_grid: max_size must be true or false");if(void 0!==e.card_transparency&&("number"!=typeof e.card_transparency||e.card_transparency<0||e.card_transparency>ci))throw new Error("card_grid: card_transparency must be a number from 0 to 100");const t=e.cards;if(void 0!==t){if(Zo(t))return;if(!Array.isArray(t))throw new Error("card_grid: cards must be a list of cards, or a {va:...} or {var:...} value");t.forEach((e,t)=>{if(!na(e))throw new Error(`card_grid: cards[${t}] must be a card configuration with a type`)})}},normalize(e){const t={...e};return delete t.layout,delete t.title,delete t.show_background,delete t.columns,Array.isArray(t.cards)&&!t.cards.length&&delete t.cards,t},schema:(e,t,i)=>[Jt("layout",[Is(i)]),Jt("style",[ti("card_vertical_align",sa.map(t=>({value:t,label:e(`options.card_vertical_align.${t}`),icon:aa[t]}))),{name:"max_size",selector:{boolean:{}}},{name:"transparency",selector:mi},{name:"card_transparency",selector:mi}])]},la);class da{constructor(e,t){this._host=e,this._seconds=t,this.now=new Date,e.addController(this)}hostConnected(){this.restart()}hostDisconnected(){window.clearTimeout(this._timer),this._timer=void 0}restart(){window.clearTimeout(this._timer),this.now=new Date,this._host.requestUpdate();const e=this._seconds()?1e3:6e4;this._timer=window.setTimeout(()=>this.restart(),e-Date.now()%e)}}function ha(e){return e.filter((t,i)=>"dayPeriod"!==t.type&&!((e=>"literal"===e?.type&&""===e.value.trim())(t)&&("dayPeriod"===e[i-1]?.type||"dayPeriod"===e[i+1]?.type)))}const pa=["auto","12","24"];function ua(...e){for(const t of e)if(t)try{if(Intl.DateTimeFormat.supportedLocalesOf(t).length)return t}catch{}}function ma(e){const{hourCycle:t}=new Intl.DateTimeFormat(e,{hour:"numeric"}).resolvedOptions();return"h11"===t||"h12"===t}function ga(e,t,i,o){if("12"===e)return"h12";if("24"===e)return"h23";if("hour_12"===o)return"h12";if("hour_24"===o)return"h23";switch(t?.locale?.time_format){case"12":return"h12";case"24":return"h23";case"system":return ma(void 0)?"h12":"h23";default:return ma(i)?"h12":"h23"}}function va(e){return"server"===e?.locale?.time_zone?e.config?.time_zone:void 0}const fa=new Map;function wa(e,t){const i=`${e??""}|${JSON.stringify(t)}`;let o=fa.get(i);return o||(o=new Intl.DateTimeFormat(e,t),fa.set(i,o)),o}function ba(e,t,i={}){const o=ua(i.language,t?.locale?.language,t?.language),s=ga(i.format,t,o,i.deviceFormat),a=i.leadingZero??"h12"!==s,r=wa(o,{timeZone:va(t),hourCycle:s,hour:a?"2-digit":"numeric",minute:"2-digit",second:i.seconds?"2-digit":void 0}).formatToParts(e);return a?r:ya(r)}function ya(e){return e.map(e=>"hour"===e.type&&/^0\d$/.test(e.value)?{...e,value:e.value.slice(1)}:e)}function _a(e,t){return wa("en-CA",{timeZone:t,year:"numeric",month:"2-digit",day:"2-digit"}).format(e)}const xa=["short","medium","long","full"],Aa={short:"M19 3H18V1H16V3H8V1H6V3H5C3.89 3 3 3.9 3 5V19C3 20.11 3.9 21 5 21H19C20.11 21 21 20.11 21 19V5C21 3.9 20.11 3 19 3M19 19H5V9H19V19M19 7H5V5H19V7Z",medium:"M7 11H9V13H7V11M21 5V19C21 20.11 20.11 21 19 21H5C3.89 21 3 20.1 3 19V5C3 3.9 3.9 3 5 3H6V1H8V3H16V1H18V3H19C20.11 3 21 3.9 21 5M5 7H19V5H5V7M19 19V9H5V19H19M15 13V11H17V13H15M11 13V11H13V13H11M7 15H9V17H7V15M15 17V15H17V17H15M11 17V15H13V17H11Z",long:"M19 3H18V1H16V3H8V1H6V3H5C3.9 3 3 3.9 3 5V19C3 20.11 3.9 21 5 21H19C20.11 21 21 20.11 21 19V5C21 3.9 20.11 3 19 3M19 19H5V9H19V19M5 7V5H19V7H5M7 11H17V13H7V11M7 15H14V17H7V15Z",full:"M5 3H6V1H8V3H16V1H18V3H19C20.11 3 21 3.89 21 5V19C21 20.1 20.11 21 19 21H5C3.9 21 3 20.11 3 19V5C3 3.89 3.9 3 5 3M5 19H19V9H5V19M5 7H19V5H5V7M17 11V13H7V11H17"},$a={auto:"M19,18H5V6H19M21,4H3C1.89,4 1,4.89 1,6V18A2,2 0 0,0 3,20H21A2,2 0 0,0 23,18V6C23,4.89 22.1,4 21,4M7,8H13V13H7V8M14,8H17V10H14V8M17,11V16H14V11H17M7,14H13V16H7V14Z",12:"M13 2V4C17 4.5 20 7.8 20 11.9C20 15.1 18.1 17.9 15.3 19.2L13 17V22H18L16.8 20.8C19.9 19.1 22 15.8 22 12C22 6.8 18 2.5 13 2M11 2C9.1 2.2 7.2 3 5.7 4.2L7.1 5.6C8.2 4.8 9.6 4.2 11 4V2M4.2 5.7C3 7.2 2.2 9.1 2 11H4C4.2 9.6 4.8 8.2 5.6 7.1L4.2 5.7M2 13C2.2 14.9 3 16.8 4.2 18.3L5.6 16.9C4.8 15.8 4.2 14.4 4 13H2M7.1 18.4L5.7 19.8C7.2 21 9.1 21.8 11 22V20C9.6 19.8 8.2 19.2 7.1 18.4M12 8V10H15V11H14C12.9 11 12 11.9 12 13V16H17V14H14V13H15C16.1 13 17 12.1 17 11V10C17 8.9 16.1 8 15 8H12M7 8V10H8V16H10V8H7Z",24:"M13 2.05V4.07C16.95 4.56 20 7.92 20 12C20 15.21 18.08 18 15.28 19.28L13 17V22H18L16.78 20.78C19.91 19.07 22 15.76 22 12C22 6.82 18.05 2.55 13 2.05M11 2C9.05 2.2 7.2 2.96 5.68 4.21L7.1 5.63C8.23 4.75 9.58 4.2 11 4V2M4.2 5.68C2.96 7.2 2.2 9.05 2 11H4C4.19 9.58 4.75 8.23 5.63 7.1L4.2 5.68M6 8V10H9V11H8C6.9 11 6 11.9 6 13V16H11V14H8V13H9C10.11 13 11 12.11 11 11V10C11 8.9 10.11 8 9 8H6M12 8V13H15V16H17V13H18V11H17V8H15V11H14V8H12M2 13C2.2 14.95 2.97 16.8 4.22 18.32L5.64 16.9C4.76 15.77 4.2 14.42 4 13H2M7.11 18.37L5.68 19.79C7.2 21.03 9.05 21.8 11 22V20C9.58 19.81 8.24 19.25 7.11 18.37Z"},ka=["h:mm","hh:mm","h:mm a","hh:mm a"],Ca={"h:mm":"M2,6A2,2 0 0,0 0,8V16A2,2 0 0,0 2,18H22A2,2 0 0,0 24,16V8A2,2 0 0,0 22,6M2,8H22V16H2M3,9V10.5H6.25L3,15H4.75L8,10.5V9M9.25,9V10.5H10.75V9M12,9V10.5H13.5V15H15V9M17,9A1,1 0 0,0 16,10V14A1,1 0 0,0 17,15H20A1,1 0 0,0 21,14V10A1,1 0 0,0 20,9M17.5,10.5H19.5V13.5H17.5M9.25,13.5V15H10.75V13.5","hh:mm":"M19,19V5H5V19H19M19,3A2,2 0 0,1 21,5V19A2,2 0 0,1 19,21H5A2,2 0 0,1 3,19V5A2,2 0 0,1 5,3H19M11,7H13A2,2 0 0,1 15,9V15A2,2 0 0,1 13,17H11A2,2 0 0,1 9,15V9A2,2 0 0,1 11,7M11,9V15H13V9H11Z","h:mm a":tt,"hh:mm a":tt},Ha=e=>e.endsWith(" a");function Va(e){const t=String(e.time_format??"auto");return pa.includes(t)?t:"auto"}function Ma(e,t){const i=wa(t,{timeZone:"UTC",hourCycle:Ha(e)?"h12":"h23",hour:e.startsWith("hh")?"2-digit":"numeric",minute:"2-digit"}).formatToParts(new Date(Date.UTC(2026,0,1,9,5))),o=e.startsWith("hh")?i:ya(i);return(Ha(e)?o:ha(o)).map(e=>e.value).join("")}const La=Os,za=["auto","manual"],Sa={auto:it,manual:"M2 4V7H7V19H10V7H15V4H2M21 9H12V12H15V19H18V12H21V9Z"};function Ea(e){return"auto"===e.size_mode||"manual"===e.size_mode?e.size_mode:[...Ra,...Oa].some(t=>void 0!==e[t]&&""!==e[t])?"manual":"auto"}function qa(e){let t=0;for(const i of e.match(/\d+|\D/g)??[])/^\d/.test(i)?t+=.57*Math.max(i.length,2):/[:.,'’;|!il]/.test(i)?t+=.27:/[\s\u00a0\u202f]/.test(i)?t+=.25:/[A-Z]/.test(i)?t+=.66:/[mwMW]/.test(i)?t+=.82:t+=.54;return t}const Ta=e=>Math.round(100*e)/100;function Pa(e,t,i,o=new Date){if(i)return Na(o,e,ua(t.language,i.locale?.language,i.language),va(i))}function Na(e,t,i,o){return"short"===t?wa(i,{timeZone:o,weekday:"short",month:"short",day:"numeric"}).format(e):wa(i,{timeZone:o,dateStyle:t}).format(e)}const Ra=["time_font_size","date_font_size"],Oa=["time_font_weight","date_font_weight"];class Da extends ns{constructor(){super(...arguments),this._clock=new da(this,()=>!!this.config?.show_seconds)}willUpdate(e){const t=e.get("config");t&&t.show_seconds!==this.config.show_seconds&&this._clock.restart()}render(){const e=this.config,t=this._clock.now,i=ka.includes(e.time_style)?e.time_style:void 0,o=ba(t,this.hass,{format:Va(e),seconds:e.show_seconds,language:e.language,deviceFormat:this.va?.config?.dashboard?.display_settings?.time_format,leadingZero:i?i.startsWith("hh"):void 0}),s=i&&Ha(i)?o:ha(o),{time:a,period:r,periodFirst:n}=function(e){const t=e.findIndex(e=>"dayPeriod"===e.type);if(t<0)return{time:e.map(e=>e.value).join(""),periodFirst:!1};const i=ha(e).map(e=>e.value).join("").trim(),o=e.slice(0,t).every(e=>""===e.value.trim());return{time:i,period:e[t].value.trim(),periodFirst:o}}(s),l=e.show_date?Na(t,e.date_format,ua(e.language,this.hass?.locale?.language,this.hass?.language),va(this.hass)):void 0,c=La.includes(e.align)?e.align:"center",d=function(e){const t="number"==typeof e&&Number.isFinite(e)?Math.max(0,Math.min(5,e)):2;return Math.round(100*(.8+.1*t))/100}(e.date_spacing),h="manual"===Ea(e),p=h?void 0:function(e,t,i,o,s){const a=i/100,r=Math.max(function(e,t){return void 0===t?qa(e):qa(e)+.6*qa(t)+.06}(e,s),void 0===t?0:qa(t)*a,.1),n=void 0===t?1:Math.max(1,o+a),l=e=>`min(${Ta(94*e/r)}cqw, ${Ta(94*e/n)}cqh)`;return{time:l(1),date:l(a)}}(a,l,(e=>"number"==typeof e.date_ratio&&Number.isFinite(e.date_ratio)?Math.min(Math.max(e.date_ratio,10),100):25)(e),d,r);return F`
      <div
        class="clock ${void 0===l?"no-date":""} ${p?"auto":""}"
        style=${ze({alignItems:js[c],textAlign:c,"--clock-auto-time-size":p?.time,"--clock-auto-date-size":p?.date})}
      >
        <div
          class="time"
          style=${ze({fontSize:h?Ut(e.time_font_size)??null:null,fontWeight:h?Xt(e.time_font_weight)??null:null,marginBottom:void 0===l?null:`${Ta(d-1)}em`})}
        >
          ${void 0===r?a:n?F`<span class="period first">${r}</span>${a}`:F`${a}<span class="period">${r}</span>`}
        </div>
        ${void 0===l?B:F`<div
                class="date"
                style=${ze({fontSize:h?Ut(e.date_font_size)??null:null,fontWeight:h?Xt(e.date_font_weight)??null:null})}
              >
                ${l}
              </div>`}
      </div>
    `}static{this.styles=[ns.styles,r`
      /*
       * Auto (size_mode, the default): inline sizes from autoFontSizes() in container units, so
       * the text fits the box. Manual: default sizes are a share of the screen height (time
       * 40vh, date 10vh); set font sizes are used as given. Without a given height (masonry, editor preview) the host takes a
       * ratio, capped at the height available. Both lines are only their font's height (line
       * height 1, no padding); date_spacing sets a margin between them (timeLineHeight() - 1
       * em of the time, negative to overlap the time's empty space under its digits).
       */
      :host {
        container-type: size;
        width: 100%;
        aspect-ratio: var(--va-clock-aspect-ratio, 10 / 3);
        max-height: 100%;
        color: var(--primary-text-color);
      }
      /* Anchored (grid alignment), the lines keep to that edge if they overflow. */
      .clock {
        height: var(--va-item-height, 100%);
        max-height: var(--va-item-max-height, 100%);
        flex: none;
        display: flex;
        flex-direction: column;
        justify-content: var(--va-item-align, center);
        overflow: var(--va-item-overflow, hidden);
      }
      .time {
        font-size: var(--va-clock-time-font-size, 40vh);
        font-weight: var(--va-clock-time-font-weight, var(--ha-font-weight-light, 300));
        line-height: 1;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      /*
       * AM/PM: smaller (PERIOD_SCALE), close beside the time (PERIOD_GAP_EM), its bottom on the
       * time's baseline, so the line stays the time's font height.
       */
      .period {
        font-size: 0.6em;
        margin-inline-start: 0.1em;
        vertical-align: baseline;
      }
      .period.first {
        margin-inline: 0 0.1em;
      }
      .date {
        max-width: 100%;
        font-size: var(--va-clock-date-font-size, 10vh);
        line-height: 1;
        white-space: nowrap;
        color: var(--secondary-text-color);
      }
      /* Auto size mode: fitted to the box (autoFontSizes()). */
      .auto .time {
        font-size: var(--clock-auto-time-size);
      }
      .auto .date {
        font-size: var(--clock-auto-date-size);
      }
    `]}}function ja(e,t,i){const o=Va(t),s=ua(t.language,i?.locale?.language,i?.language);return{...ti("time_style",ka.filter(e=>"24"!==o||!Ha(e)).map(t=>({value:t,label:i?Ma(t,s):e(`options.time_style.${t}`),icon:Ca[t]}))),default:(a=ga(o,i,s),"h12"===a?"h:mm":"hh:mm")};var a}const Za=ls({type:"clock",element:"va-card-widget-clock",icon:rt,defaults:{show_seconds:!1,show_date:!0,date_format:"full",time_format:"auto",align:"center",date_spacing:2,date_ratio:25},stub:{type:"clock"},normalize(e){const t={...e};if(void 0!==t.time_format&&(t.time_format=Va(t)),"24"===t.time_format&&t.time_style&&Ha(t.time_style)&&(t.time_style=t.time_style.replace(" a","")),!1!==t.show_date&&"number"==typeof t.date_spacing||delete t.date_spacing,"auto"===Ea(t)){delete t.size_mode;for(const e of[...Ra,...Oa])delete t[e]}else delete t.date_ratio;return!1===t.show_date&&delete t.date_ratio,t},schema:(e,t,i,o)=>[Jt("layout",[Is(i)]),Jt("style",[{...ti("size_mode",za.map(t=>({value:t,label:e(`options.size_mode.${t}`),icon:Sa[t]}))),default:Ea(t)},..."auto"===Ea(t)?t.show_date?[{name:"date_ratio",selector:{number:{min:10,max:100,step:5,mode:"slider",unit_of_measurement:"%"}}}]:[]:[{name:"",type:"grid",schema:[{name:"time_font_size",selector:{text:{}}},{name:"time_font_weight",selector:Gt(i)}]},...t.show_date?[{name:"",type:"grid",schema:[{name:"date_font_size",selector:{text:{}}},{name:"date_font_weight",selector:Gt(i)}]}]:[]],...t.show_date?[{name:"date_spacing",selector:{number:{min:0,max:5,step:1,mode:"slider"}}}]:[]]),Jt("settings",[{name:"",type:"grid",column_min_width:"100%",schema:[{name:"show_seconds",selector:{boolean:{}}},{name:"show_date",selector:{boolean:{}}}]},ti("time_format",pa.map(t=>({value:t,label:e(`options.time_format.${t}`),icon:$a[t]}))),ja(e,t,o),...t.show_date?[ti("date_format",xa.map(i=>({value:i,label:Pa(i,t,o)??e(`options.date_format.${i}`),icon:Aa[i]})))]:[]])],validate(e){if(Fs(e.align,"clock"),void 0!==e.time_format&&!pa.includes(String(e.time_format)))throw new Error(`clock: time_format must be one of ${pa.join(", ")}`);if(void 0!==e.time_style&&!ka.includes(e.time_style))throw new Error(`clock: time_style must be one of ${ka.join(", ")}`);if(void 0!==e.size_mode&&!za.includes(e.size_mode))throw new Error(`clock: size_mode must be one of ${za.join(", ")}`);const t=e.date_ratio;if(void 0!==t&&!("number"==typeof t&&t>=10&&t<=100))throw new Error("clock: date_ratio must be a number from 10 to 100");if(void 0!==e.date_format&&!xa.includes(e.date_format))throw new Error(`clock: date_format must be one of ${xa.join(", ")}`);for(const t of Ra){const i=e[t];if(void 0!==i&&""!==i&&!Ft(i))throw new Error(`clock: ${t} must be a number (px) or a size such as 6rem or 20cqi`)}const i=e.date_spacing;if("number"==typeof i&&!(Number.isFinite(i)&&i>=0&&i<=5))throw new Error("clock: date_spacing must be a number from 0 to 5");for(const t of Oa){const i=e[t];if(void 0!==i&&""!==i&&!Qt(i))throw new Error(`clock: ${t} must be one of thin, light, regular, medium, bold, ...`)}},describe:(e,t)=>[!1!==t.show_date?e("fields.show_date"):void 0,t.language].filter(Boolean).join(" · ")||e("name")},Da),Ia=(e,t)=>{const i=e._$AN;if(void 0===i)return!1;for(const e of i)e._$AO?.(t,!1),Ia(e,t);return!0},Fa=e=>{let t,i;do{if(void 0===(t=e._$AM))break;i=t._$AN,i.delete(e),e=t}while(0===i?.size)},Ua=e=>{for(let t;t=e._$AM;e=t){let i=t._$AN;if(void 0===i)t._$AN=i=new Set;else if(i.has(e))break;i.add(e),Qa(t)}};function Wa(e){void 0!==this._$AN?(Fa(this),this._$AM=e,Ua(this)):this._$AM=e}function Ba(e,t=!1,i=0){const o=this._$AH,s=this._$AN;if(void 0!==s&&0!==s.size)if(t)if(Array.isArray(o))for(let e=i;e<o.length;e++)Ia(o[e],!1),Fa(o[e]);else null!=o&&(Ia(o,!1),Fa(o));else Ia(this,e)}const Qa=e=>{2==e.type&&(e._$AP??=Ba,e._$AQ??=Wa)};class Xa extends pe{constructor(){super(...arguments),this._$AN=void 0}_$AT(e,t,i){super._$AT(e,t,i),Ua(this),this.isConnected=e._$AU}_$AO(e,t=!0){e!==this.isConnected&&(this.isConnected=e,e?this.reconnected?.():this.disconnected?.()),t&&(Ia(this,e),Fa(this))}setValue(e){if((()=>void 0===this._$Ct.strings)())this._$Ct._$AI(e,this);else{const t=[...this._$Ct._$AH];t[this._$Ci]=e,this._$Ct._$AI(t,this,0)}}disconnected(){}reconnected(){}}const Ga=()=>new Ja;class Ja{}const Ka=new WeakMap,Ya=he(class extends Xa{render(e){return B}update(e,[t]){const i=t!==this.G;return i&&this.rt(void 0),(i||this.lt!==this.ct)&&(this.G=t,this.ht=e.options?.host,this.rt(this.ct=e.element)),B}rt(e){if(void 0!==this.G)if(this.isConnected||(e=void 0),"function"==typeof this.G){const t=this.ht??globalThis;let i=Ka.get(t);void 0===i&&(i=new WeakMap,Ka.set(t,i)),void 0!==i.get(this.G)&&this.G.call(this.ht,void 0),i.set(this.G,e),void 0!==e&&this.G.call(this.ht,e)}else this.G.value=e}get lt(){return"function"==typeof this.G?Ka.get(this.ht??globalThis)?.get(this.G):this.G?.value}disconnected(){this.lt===this.ct&&this.rt(void 0)}reconnected(){this.rt(this.ct)}}),er=new Set(["script","iframe","frame","frameset","object","embed","applet","base","link","meta","noscript","template"]),tr=new Set(["href","xlink:href","src","srcset","action","formaction","poster","background","ping"]),ir=new Set(["animate","set","animatemotion","animatetransform"]);function or(e,t=!1){const i=e.replace(/[\u0000-\u0020\u007f-\u009f]/g,"").toLowerCase();return!!(t?/(?:java|vb)script:/.test(i):/^(?:java|vb)script:/.test(i))||(t?/data:(?!image\/)/.test(i):i.startsWith("data:")&&!i.startsWith("data:image/"))}function sr(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}class ar{constructor(e,t){this._target=t,this._dragging=!1,this._samples=[],this._onScroll=()=>this.updateFades(),this._down=e=>{if(this._stopFling(),"touch"===e.pointerType||0!==e.button||void 0!==this._pointer)return;const t=this._element;this._pointer=e.pointerId,this._start={x:e.clientX,y:e.clientY,left:t.scrollLeft,top:t.scrollTop},this._dragging=!1,this._samples=[{x:e.clientX,y:e.clientY,time:performance.now()}]},this._move=e=>{if(e.pointerId!==this._pointer||!this._start)return;const t=this._element,i=e.clientX-this._start.x,o=e.clientY-this._start.y;if(!this._dragging){if(Math.hypot(i,o)<6)return;this._dragging=!0,t.classList.add("dragging"),t.setPointerCapture?.(e.pointerId)}e.preventDefault(),t.scrollLeft=this._start.left-i,t.scrollTop=this._start.top-o;const s=performance.now();this._samples.push({x:e.clientX,y:e.clientY,time:s}),this._samples=this._samples.filter(e=>s-e.time<=100)},this._up=e=>{if(e.pointerId!==this._pointer)return;const t=this._element;this._pointer=void 0,this._start=void 0,this._dragging&&(this._dragging=!1,t.classList.remove("dragging"),t.releasePointerCapture?.(e.pointerId),t.addEventListener("click",this._swallowClick,!0),setTimeout(()=>t.removeEventListener("click",this._swallowClick,!0),0),"pointerup"===e.type&&this._fling(performance.now()))},this._swallowClick=e=>{e.preventDefault(),e.stopPropagation(),this._element?.removeEventListener("click",this._swallowClick,!0)},e.addController(this)}hostUpdated(){const e=this._target();e!==this._element?this._attach(e):this._observeContent(),this.updateFades()}hostDisconnected(){this._attach(void 0)}updateFades(){const e=this._element;if(!e)return;const{scrollTop:t,scrollHeight:i,clientHeight:o}=e;e.classList.toggle("fade-top",t>1),e.classList.toggle("fade-bottom",t+o<i-1)}_attach(e){const t=this._element;t&&(t.removeEventListener("pointerdown",this._down),t.removeEventListener("pointermove",this._move),t.removeEventListener("pointerup",this._up),t.removeEventListener("pointercancel",this._up),t.removeEventListener("scroll",this._onScroll),t.removeEventListener("click",this._swallowClick,!0)),this._resize?.disconnect(),this._resize=void 0,this._stopFling(),this._pointer=void 0,this._dragging=!1,this._element=e,e&&(e.addEventListener("pointerdown",this._down),e.addEventListener("pointermove",this._move),e.addEventListener("pointerup",this._up),e.addEventListener("pointercancel",this._up),e.addEventListener("scroll",this._onScroll,{passive:!0}),"undefined"!=typeof ResizeObserver&&(this._resize=new ResizeObserver(()=>this.updateFades()),this._resize.observe(e),this._observeContent()))}_observeContent(){const e=this._element?.firstElementChild;e&&this._resize?.observe(e)}_fling(e){const t=this._samples.filter(t=>e-t.time<=100);if(this._samples=[],t.length<2||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return;const i=t[0],o=t[t.length-1],s=Math.max(o.time-i.time,1);let a=-(o.x-i.x)/s,r=-(o.y-i.y)/s,n=e;const l=e=>{const t=this._element;if(!t)return;const i=Math.max(e-n,0);n=e;const o=.995**i;a*=o,r*=o,Math.hypot(a,r)<.02?this._frame=void 0:(t.scrollLeft+=a*i,t.scrollTop+=r*i,this._frame=requestAnimationFrame(l))};this._frame=requestAnimationFrame(l)}_stopFling(){void 0!==this._frame&&cancelAnimationFrame(this._frame),this._frame=void 0}}const rr=r`
  .touch-scroll-area {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .touch-scroll-area > .touch-scroll {
    flex: 1 1 auto;
    min-height: 0;
  }
  .touch-scroll {
    --touch-scroll-fade: var(--va-scroll-fade-size, min(15%, 48px));
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
  }
  .touch-scroll::-webkit-scrollbar {
    display: none;
  }
  .touch-scroll.dragging {
    cursor: grabbing;
  }
  .touch-scroll.fade-top {
    -webkit-mask-image: linear-gradient(to bottom, transparent, #000 var(--touch-scroll-fade));
    mask-image: linear-gradient(to bottom, transparent, #000 var(--touch-scroll-fade));
  }
  .touch-scroll.fade-bottom {
    -webkit-mask-image: linear-gradient(to top, transparent, #000 var(--touch-scroll-fade));
    mask-image: linear-gradient(to top, transparent, #000 var(--touch-scroll-fade));
  }
  .touch-scroll.fade-top.fade-bottom {
    -webkit-mask-image: linear-gradient(
      to bottom,
      transparent,
      #000 var(--touch-scroll-fade),
      #000 calc(100% - var(--touch-scroll-fade)),
      transparent
    );
    mask-image: linear-gradient(
      to bottom,
      transparent,
      #000 var(--touch-scroll-fade),
      #000 calc(100% - var(--touch-scroll-fade)),
      transparent
    );
  }
  /*
   * The arrows: bare theme-coloured chevrons (no background, so they don't read as buttons) at
   * the box's top / bottom right corner, shown only while their edge has more content. Never
   * tappable (touches go to the content). Sized to the box, so they read across a room.
   */
  .scroll-hint {
    --scroll-hint-size: var(--va-scroll-hint-size, clamp(28px, 7cqmin, 48px));
    position: absolute;
    right: 4px;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--scroll-hint-size);
    height: var(--scroll-hint-size);
    color: var(--va-scroll-hint-color, var(--primary-text-color));
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s ease;
    --mdc-icon-size: var(--scroll-hint-size);
  }
  .scroll-hint.up {
    top: 4px;
  }
  .scroll-hint.down {
    bottom: 4px;
  }
  .touch-scroll.fade-top ~ .scroll-hint.up,
  .touch-scroll.fade-bottom ~ .scroll-hint.down {
    opacity: 1;
  }
  /* A few gentle nudges when the "more below" arrow appears, then it stays still. */
  .touch-scroll.fade-bottom ~ .scroll-hint.down {
    animation: va-scroll-hint-nudge 1.4s ease-in-out 0.6s 3;
  }
  @keyframes va-scroll-hint-nudge {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(20%);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .touch-scroll.fade-bottom ~ .scroll-hint.down {
      animation: none;
    }
    .scroll-hint {
      transition: none;
    }
  }
`,nr=["full","panel"],lr=e=>"panel"===e.layout?"panel":"full";class cr extends ns{constructor(){super(...arguments),this._mount=Ga(),this._scroller=Ga(),this._touchScroll=new ar(this,()=>this._scroller.value)}_fill(){const e="string"==typeof this.config.html?this.config.html:"",t=Uo(e);if(!t||!this.variables?.pending)return function(e,t,i=e=>e){return e.includes("{va")?e.replace(Oo,(e,o,s)=>("var"===o?t.vars:"va"in t)?i(Bo(Io(o,s,t))):e):e}(e,{...Wo(e)?{va:this.va}:{},...t?{vars:this.variables?.values??{}}:{}},sr)}shouldUpdate(e){return!!(e.has("variables")&&this.config&&Uo(this.config.html))||super.shouldUpdate(e)}willUpdate(){this.dataset.layout=lr(this.config);const e=this._fill();void 0!==e&&e!==this._filled&&(this._filled=e,this._pendingContent=function(e){const t=document.createElement("template");t.innerHTML=e;for(const e of[...t.content.querySelectorAll("*")]){const t=e.localName.toLowerCase();if(er.has(t))e.remove();else{if(ir.has(t)&&(e.getAttribute("attributeName")??"").toLowerCase().endsWith("href")){e.remove();continue}for(const{name:t,value:i}of[...e.attributes]){const o=t.toLowerCase();(o.startsWith("on")||"srcdoc"===o||tr.has(o)&&or(i,"srcset"===o))&&e.removeAttribute(t)}}}return t.content}(e))}render(){const e=this.config,t=lr(e),i="panel"===t,o=i||!!e.show_background,s=i?e.title?.trim():void 0,a=Zs(e.align)?e.align:"left",r=!("string"==typeof e.html&&e.html.trim());return F`
      <div
        class="html ${t} ${o?"surface":""} ${o&&pi(e.transparency)?"solid":""}"
        style=${ze({"--surface-background":o?hi(e.transparency):void 0,"--html-align":a})}
      >
        ${s?F`<div class="title" role="heading" aria-level="2">${s}</div>`:B}
        ${r&&this.preview?F`<div class="hint">${ao(this.hass,"widgets.html.empty")}</div>`:B}
        <div class="touch-scroll-area">
          <div class="scroller touch-scroll" ${Ya(this._scroller)}>
            <div class="content" ${Ya(this._mount)}></div>
          </div>
          ${F`
    <span class="scroll-hint up" aria-hidden="true">
      <ha-svg-icon .path=${"M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z"}></ha-svg-icon>
    </span>
    <span class="scroll-hint down" aria-hidden="true">
      <ha-svg-icon .path=${"M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z"}></ha-svg-icon>
    </span>
  `}
        </div>
      </div>
    `}updated(){const e=this._mount.value,t=this._pendingContent;if(!e||!t)return;this._pendingContent=void 0;const i=e.shadowRoot??e.attachShadow({mode:"open"}),o=document.createElement("style");o.textContent=":host{display:block}img,video,svg,canvas{max-width:100%;height:auto}:host>:first-child{margin-top:0}:host>:last-child{margin-bottom:0}",i.replaceChildren(o,t),this._touchScroll.updateFades()}static{this.styles=[ns.styles,gi,rr,r`
      /*
       * Sized to its box (a size container) both ways. Without a given height (masonry, editor
       * preview) the host takes a ratio, capped at the height available.
       */
      :host {
        container-type: size;
        width: 100%;
        aspect-ratio: var(--va-html-aspect-ratio, 16 / 9);
        max-height: 100%;
      }
      :host([data-layout='panel']) {
        aspect-ratio: var(--va-html-aspect-ratio, 3 / 4);
      }
      .html {
        box-sizing: border-box;
        height: var(--va-item-height, 100%);
        max-height: var(--va-item-max-height, 100%);
        flex: none;
        overflow: var(--va-item-overflow, hidden);
        display: flex;
        flex-direction: column;
        color: var(--primary-text-color);
        text-align: var(--html-align, left);
        line-height: 1.4;
      }
      /*
       * Content longer than the box scrolls inside it (by swiping, with arrows at the right
       * showing there is more; see touchScrollStyles), so the card header stays put.
       */
      .touch-scroll-area {
        flex: 1 1 auto;
      }
      .hint {
        color: var(--secondary-text-color);
        font-size: max(14px, min(3cqw, 6cqh));
      }

      /* ---- Full layout: the content over the whole box ---- */
      .full .content {
        font-size: var(--va-html-font-size, max(14px, min(3cqw, 6cqh)));
      }
      .full.surface {
        padding: var(--va-html-padding, max(12px, min(3cqw, 4cqh)));
      }

      /* ---- Panel layout: a third-width column, titled, on a surface ---- */
      /* Height budget, roughly: padding 6 + title 8 (with its gap) + content (cqh). */
      .panel {
        gap: max(8px, min(3cqw, 2cqh));
        padding: var(--va-html-padding, max(12px, min(5cqw, 3cqh)));
      }
      .title {
        flex: none;
        font-size: var(--va-html-title-font-size, max(16px, min(8cqw, 5cqh)));
        font-weight: var(--ha-font-weight-medium, 500);
        line-height: 1.2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .panel .content {
        font-size: var(--va-html-font-size, max(13px, min(5.5cqw, 3.5cqh)));
      }
    `]}}const dr=ls({type:"html",element:"va-card-widget-html",icon:"M12,17.56L16.07,16.43L16.62,10.33H9.38L9.2,8.3H16.8L17,6.31H7L7.56,12.32H14.45L14.22,14.9L12,15.5L9.78,14.9L9.64,13.24H7.64L7.93,16.43L12,17.56M4.07,3H19.93L18.5,19.2L12,21L5.5,19.2L4.07,3Z",defaults:{layout:"full",align:"left",show_background:!1,transparency:0},stub:{type:"html",html:'<div><span><ha-icon icon="mdi:star"/></span> Make something marvelous here!</div>'},describe:(e,t)=>[("panel"===t.layout?t.title?.trim():void 0)||e("name"),e(`options.layout.${lr(t)}`)].join(" · "),normalize(e){const t={...e};return delete t.font_size,"panel"===t.layout?delete t.show_background:(delete t.title,t.show_background||delete t.transparency),t},validate(e){if(void 0!==e.layout&&!nr.includes(e.layout))throw new Error(`html: layout must be one of ${nr.join(", ")}`);if(void 0!==e.html&&"string"!=typeof e.html)throw new Error("html: html must be text");if(void 0!==e.title&&"string"!=typeof e.title)throw new Error("html: title must be text");if(void 0!==e.show_background&&"boolean"!=typeof e.show_background)throw new Error("html: show_background must be true or false");Fs(e.align,"html"),ui("html",e.transparency)},schema:(e,t,i)=>{const o="panel"===t.layout;return[Jt("layout",[Is(i)]),Jt("style",[li("layout",nr.map(t=>({value:t,label:e(`options.layout.${t}`)}))),...o?[]:[{name:"show_background",selector:{boolean:{}}}],...o||t.show_background?[{name:"transparency",selector:mi}]:[]]),Jt("settings",[...o?[{name:"title",selector:{text:{}}}]:[],{name:"html",selector:{template:{preview:!1}}}])]}},cr);function hr(e,t){var i;(i=t.tap_action)&&"none"!==i.action&&Eo(e,"hass-action",{config:t,action:"tap"})}function pr(e){return t=>{"Enter"!==t.key&&" "!==t.key||(t.preventDefault(),e())}}const ur=new Set(["running","snoozed","sounding"]),mr={timer:"mdi:timer-outline",alarm:"mdi:alarm",reminder:"mdi:bell-outline",command:"mdi:timer-cog-outline"};function gr(e){const t=e.timer_info?.expires_at,i=t?Date.parse(t):NaN;return Number.isNaN(i)?1/0:i}const vr=new Set([...ur,"expired"]),fr=e=>"sounding"===e.status||"expired"===e.status;function wr(e){return(e??[]).filter(e=>ur.has(e.status)&&gr(e)!==1/0)}function br(e){const t=wr(e),i=e=>e.reduce((e,t)=>!e||gr(t)<gr(e)?t:e,void 0);return i(t.filter(_r))??i(t)}function yr(e){return"timer"===e.timer_class||"command"===e.timer_class}function _r(e){return e.timer_type?"interval"===e.timer_type:void 0!==e.timer_info?.is_interval?!!e.timer_info.is_interval:yr(e)}function xr(e){const t=Math.max(0,Math.ceil(e/1e3)),i=Math.floor(t/3600),o=Math.floor(t%3600/60),s=t%60,a=e=>String(e).padStart(2,"0");return i?`${i}:${a(o)}:${a(s)}`:`${o}:${a(s)}`}const Ar=864e5,$r=["full","panel"],kr={timer:wt,alarm:"M12,20A7,7 0 0,1 5,13A7,7 0 0,1 12,6A7,7 0 0,1 19,13A7,7 0 0,1 12,20M12,4A9,9 0 0,0 3,13A9,9 0 0,0 12,22A9,9 0 0,0 21,13A9,9 0 0,0 12,4M12.5,8H11V14L15.75,16.85L16.5,15.62L12.5,13.25V8M7.88,3.39L6.6,1.86L2,5.71L3.29,7.24L7.88,3.39M22,5.72L17.4,1.86L16.11,3.39L20.71,7.25L22,5.72Z",reminder:"M10 21H14C14 22.1 13.1 23 12 23S10 22.1 10 21M21 19V20H3V19L5 17V11C5 7.9 7 5.2 10 4.3V4C10 2.9 10.9 2 12 2S14 2.9 14 4V4.3C17 5.2 19 7.9 19 11V17L21 19M17 11C17 8.2 14.8 6 12 6S7 8.2 7 11V18H17V11Z",command:"M22.8 19.4C22.9 19.4 22.9 19.5 22.8 19.6L21.8 21.3C21.7 21.4 21.6 21.4 21.5 21.4L20.3 21C20 21.2 19.8 21.3 19.5 21.5L19.3 22.8C19.3 22.9 19.2 23 19.1 23H17.1C17 23 16.9 22.9 16.8 22.8L16.6 21.5C16.3 21.4 16 21.2 15.8 21L14.6 21.5C14.5 21.5 14.4 21.5 14.3 21.4L13.3 19.7C13.2 19.6 13.3 19.5 13.4 19.4L14.5 18.6V17.6L13.4 16.8C13.3 16.7 13.3 16.6 13.3 16.5L14.3 14.8C14.4 14.7 14.5 14.7 14.6 14.7L15.8 15.2C16.1 15 16.3 14.9 16.6 14.7L16.8 13.4C16.8 13.3 16.9 13.2 17.1 13.2H19.1C19.2 13.2 19.3 13.3 19.3 13.4L19.5 14.7C19.8 14.8 20.1 15 20.4 15.2L21.6 14.7C21.7 14.7 21.9 14.7 21.9 14.8L22.9 16.5C23 16.6 22.9 16.7 22.8 16.8L21.7 17.6V18.6L22.8 19.4M19.5 18C19.5 17.2 18.8 16.5 18 16.5S16.5 17.2 16.5 18 17.2 19.5 18 19.5 19.5 18.8 19.5 18M13 14V8H11V14M15 1H9V3H15V1M11.3 20C7.8 19.6 5 16.6 5 13C5 9.1 8.1 6 12 6C15.2 6 17.9 8.1 18.7 11C19.5 11.1 20.2 11.3 20.9 11.6C20.6 10 20 8.6 19 7.4L20.5 6C20 5.5 19.5 5 19 4.6L17.6 6C16.1 4.7 14.1 4 12 4C7 4 3 8 3 13S7 22 12 22H12.3C11.8 21.4 11.5 20.7 11.3 20Z"};class Cr extends ns{constructor(){super(...arguments),this._cancelling=new Set,this._tick=0}get _layout(){return"panel"===this.config?.layout?"panel":"full"}get entities(){return[]}disconnectedCallback(){super.disconnectedCallback(),this._stopTicker()}willUpdate(e){if(super.willUpdate(e),this.dataset.layout!==this._layout&&(this.dataset.layout=this._layout),e.has("va")&&this._cancelling.size){const e=new Set((this.va?.timers??[]).map(e=>e.id)),t=[...this._cancelling].filter(t=>e.has(t));t.length!==this._cancelling.size&&(this._cancelling=new Set(t))}}updated(e){super.updated(e);const t=this._timers().filter(e=>!fr(e));t.some(_r)?this._startTicker(1e3):t.length?this._startTicker(6e4):this._stopTicker()}_timers(){return e=this.va?.timers,function(e){return e.sort((e,t)=>Number(fr(t))-Number(fr(e))||gr(e)-gr(t))}((e??[]).filter(e=>vr.has(e.status)&&gr(e)!==1/0));var e}_startTicker(e){if(void 0!==this._ticker&&this._tickPeriod===e)return;this._stopTicker(),this._tickPeriod=e;const t=()=>{const t=Date.now()+rs();this._ticker=window.setTimeout(i,e-t%e||e)},i=()=>{this._tick+=1,t()};t()}_stopTicker(){window.clearTimeout(this._ticker),this._ticker=void 0,this._tickPeriod=void 0}render(){const e=this._timers(),t=Date.now()+rs(),i="panel"===this._layout,o=i||!!this.config.show_background,s=i?this.config.title?.trim()||ao(this.hass,"widgets.timers.title"):void 0;return F`
      <div
        class=${ue({timers:!0,[this._layout]:!0,surface:o,solid:o&&pi(this.config.transparency)})}
        style=${ze({"--surface-background":o?hi(this.config.transparency):void 0})}
      >
        ${s?F`<div class="title" role="heading" aria-level="2">${s}</div>`:B}
        <div class="scroller">
          ${e.length?F`<div
                  class=${ue({list:!0,single:!i&&1===e.length})}
                  role="list"
                  aria-label=${s??B}
                >
                  ${Ve(e,e=>e.id,e=>this._renderTimer(e,t))}
                </div>`:this._renderEmpty()}
        </div>
      </div>
    `}_renderEmpty(){return F`
      <div class="empty-state">
        <ha-svg-icon .path=${"M12,20A7,7 0 0,1 5,13C5,11.72 5.35,10.5 5.95,9.5L15.5,19.04C14.5,19.65 13.28,20 12,20M3,4L1.75,5.27L4.5,8.03C3.55,9.45 3,11.16 3,13A9,9 0 0,0 12,22C13.84,22 15.55,21.45 17,20.5L19.5,23L20.75,21.73L13.04,14L3,4M11,9.44L13,11.44V8H11M15,1H9V3H15M19.04,4.55L17.62,5.97C16.07,4.74 14.12,4 12,4C10.17,4 8.47,4.55 7.05,5.5L8.5,6.94C9.53,6.35 10.73,6 12,6A7,7 0 0,1 19,13C19,14.27 18.65,15.47 18.06,16.5L19.5,17.94C20.45,16.53 21,14.83 21,13C21,10.88 20.26,8.93 19.03,7.39L20.45,5.97L19.04,4.55Z"}></ha-svg-icon>
        <div>${ao(this.hass,"widgets.timers.empty")}</div>
      </div>
    `}_renderTimer(e,t){const i=(e,t)=>ao(this.hass,`widgets.timers.${e}`,t),o=fr(e),s="snoozed"===e.status,a=this._cancelling.has(e.id),r=i(`classes.${e.timer_class}`),n=gr(e),l=i(o?"dismiss":"cancel"),c=_r(e),d=c?function(e){return e.name?.trim()||("interval"===e.timer_type?e.timer_info?.normalised_sentence?.trim():void 0)||void 0}(e)??this._duration(e)??r:e.name?.trim()||void 0,h=d??`${r} ${this._time(n)}`,p=s?F`<span class="chip">${i("snoozed")}</span>`:B;return F`
      <div
        class=${ue({timer:!0,[`class-${e.timer_class}`]:!0,ringing:o,snoozed:s,cancelling:a})}
        role="listitem"
      >
        <div class="badge" role="img" aria-label=${r} title=${r}>
          <ha-svg-icon
            .path=${o?"M21,19V20H3V19L5,17V11C5,7.9 7.03,5.17 10,4.29C10,4.19 10,4.1 10,4A2,2 0 0,1 12,2A2,2 0 0,1 14,4C14,4.1 14,4.19 14,4.29C16.97,5.17 19,7.9 19,11V17L21,19M14,21A2,2 0 0,1 12,23A2,2 0 0,1 10,21M19.75,3.19L18.33,4.61C20.04,6.3 21,8.6 21,11H23C23,8.07 21.84,5.25 19.75,3.19M1,11H3C3,8.6 3.96,6.3 5.67,4.61L4.25,3.19C2.16,5.25 1,8.07 1,11Z":s?"M7.88,3.39L6.6,1.86L2,5.71L3.29,7.24L7.88,3.39M22,5.72L17.4,1.86L16.11,3.39L20.71,7.25L22,5.72M12,4A9,9 0 0,0 3,13A9,9 0 0,0 12,22A9,9 0 0,0 21,13A9,9 0 0,0 12,4M12,20A7,7 0 0,1 5,13A7,7 0 0,1 12,6A7,7 0 0,1 19,13A7,7 0 0,1 12,20M9,11H12.63L9,15.2V17H15V15H11.37L15,10.8V9H9V11Z":kr[e.timer_class]??wt}
          ></ha-svg-icon>
        </div>
        <div class="info">
          ${d?F`<div class="name">${d}</div>`:B}
          ${o?F`<div class="main sounding" role="status">${i("sounding")}</div>`:c?F`<div class="main" role="timer">${this._countdown(n-t)}</div>
                    ${s?F`<div class="sub">${p}</div>`:B}`:F`<div class="main">${this._time(n)}</div>
                    <div class="sub"><span>${this._day(n,t)}</span>${p}</div>`}
        </div>
        <button
          class="cancel"
          aria-label=${`${l}: ${h}`}
          title=${l}
          ?disabled=${a}
          @click=${()=>this._cancel(e)}
        >
          <ha-svg-icon .path=${o?"M20.84,22.73L18.11,20H3V19L5,17V11C5,9.86 5.29,8.73 5.83,7.72L1.11,3L2.39,1.73L22.11,21.46L20.84,22.73M19,15.8V11C19,7.9 16.97,5.17 14,4.29C14,4.19 14,4.1 14,4A2,2 0 0,0 12,2A2,2 0 0,0 10,4C10,4.1 10,4.19 10,4.29C9.39,4.47 8.8,4.74 8.26,5.09L19,15.8M12,23A2,2 0 0,0 14,21H10A2,2 0 0,0 12,23Z":nt}></ha-svg-icon>
        </button>
      </div>
    `}_countdown(e){const t=Math.floor(Math.max(e,0)/Ar),i=xr(e-t*Ar);return t?`${ao(this.hass,"widgets.timers.days",{days:String(t)})} ${i}`:i}_duration(e){const t=e.timer_info,i=this._language,o=[["day",t?.days],["hour",t?.hours],["minute",t?.minutes],["second",t?.seconds]].filter(([,e])=>"number"==typeof e&&e>0).map(([e,t])=>new Intl.NumberFormat(i,{style:"unit",unit:e,unitDisplay:"long"}).format(t));return o.length?o.join(" "):void 0}get _language(){return ua(this.hass?.locale?.language,this.hass?.language)}_time(e){const t=this._language;return wa(t,{timeZone:va(this.hass),hour:"numeric",minute:"2-digit",hourCycle:ga("auto",this.hass,t,this.va?.config?.dashboard?.display_settings?.time_format)}).format(e)}_day(e,t){const i=this._language,o=va(this.hass),s=_a(new Date(e),o),a=s===_a(new Date(t),o)?0:s===_a(new Date(t+Ar),o)?1:2;if(a<2){const e=new Intl.RelativeTimeFormat(i,{numeric:"auto"}).format(a,"day");return e.charAt(0).toLocaleUpperCase(i)+e.slice(1)}return wa(i,e-t<5184e5?{timeZone:o,weekday:"long"}:{timeZone:o,weekday:"short",day:"numeric",month:"short"}).format(e)}_cancel(e){this.preview||(hr(this,{tap_action:{action:"perform-action",perform_action:"view_assist.cancel_timer",data:{timer_id:e.id},...this.config.confirm_cancel?{confirmation:!0}:{}}}),this.config.confirm_cancel||(this._cancelling=new Set([...this._cancelling,e.id])))}static{this.styles=[ns.styles,gi,r`
      /*
       * Like the weather widget, the host is a size container (stretched to its grid box, or a
       * ratio capped at the available height elsewhere), so everything sizes against both
       * dimensions. The scroller scrolls when the timers don't fit, leaving the card header (and
       * the panel title) in place.
       */
      :host {
        container-type: size;
        width: 100%;
        aspect-ratio: var(--va-timers-aspect-ratio, 16 / 9);
        max-height: 100%;
        color: var(--primary-text-color);
        --timers-ringing-color: var(--va-timers-sounding-color, var(--error-color, #db4437));
      }
      /* A panel is portrait-shaped where nothing gives it a height. */
      :host([data-layout='panel']) {
        aspect-ratio: var(--va-timers-aspect-ratio, 3 / 4);
      }
      .timers {
        height: var(--va-item-height, 100%);
        max-height: var(--va-item-max-height, 100%);
        flex: none;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: var(--timers-gap);
        overflow: var(--va-item-overflow, hidden);
      }
      .scroller {
        flex: 1;
        min-height: 0;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        overflow-y: auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
      }

      /* ---- Full layout ---- */
      .full {
        --timers-gap: min(2cqw, 2.5cqh);
      }
      .full .scroller {
        padding-block: var(--va-card-padding, min(3cqw, 3cqh));
        padding-inline: var(--va-timers-padding-inline, max(24px, min(5cqw, 8cqh)));
      }
      /* Two wide, rows as needed; tiles keep their own height rather than filling the page. */
      .full .list {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--timers-gap);
        align-content: start;
        /*
         * Centred vertically while the timers fit. Auto margins (not justify-content: center) fall
         * back to 0 when the list overflows, so it then starts at the top and scrolls normally
         * instead of being pushed out of reach above the scroll area.
         */
        margin-block: auto;
        --name-size: max(14px, min(2.4cqw, 4.5cqh));
        --main-size: max(26px, min(6cqw, 11cqh));
        --sub-size: max(12px, min(2.2cqw, 4cqh));
        --badge-size: max(40px, min(7cqw, 12cqh));
        --button-size: max(48px, min(7cqw, 12cqh));
      }
      .full .timer {
        gap: min(2.5cqw, 3cqh);
        padding: min(2cqw, 2.5cqh) min(2.5cqw, 3cqh);
        max-height: var(--va-timers-tile-max-height, max(96px, 30cqh));
      }
      /*
       * A single timer: one larger tile in the centre of the screen. Text and icon grow; the
       * cancel button keeps its usual size.
       */
      .full .list.single {
        grid-template-columns: minmax(0, var(--va-timers-single-width, max(360px, 60cqw)));
        justify-content: center;
        --name-size: max(18px, min(4cqw, 7cqh));
        --main-size: max(40px, min(12cqw, 22cqh));
        --sub-size: max(14px, min(3.4cqw, 6cqh));
        --badge-size: max(56px, min(11cqw, 20cqh));
      }
      .full .single .timer {
        max-height: var(--va-timers-single-max-height, max(160px, 55cqh));
        gap: min(3.5cqw, 4.5cqh);
        padding: min(3cqw, 4cqh) min(3.5cqw, 4.5cqh);
      }
      .full .empty-state {
        font-size: max(16px, min(4cqw, 7cqh));
        --empty-icon-size: max(48px, min(14cqw, 26cqh));
      }
      /* Narrow cards: one column. */
      @container (max-width: 600px) {
        .full .list {
          grid-template-columns: minmax(0, 1fr);
        }
      }

      /* ---- Panel layout ---- */
      /* Height budget, roughly: padding 6 + title 8 + rows of ~14 each (cqh). */
      .panel {
        --timers-gap: max(8px, min(2.5cqw, 1.8cqh));
        --panel-inline: var(--va-timers-padding-inline, max(12px, min(4cqw, 3cqh)));
        padding-block: var(--va-card-padding, max(12px, min(4cqw, 3cqh)));
      }
      .title {
        flex: none;
        padding-inline: var(--panel-inline);
        font-size: var(--va-timers-title-font-size, max(16px, min(6cqw, 4.5cqh)));
        font-weight: var(--ha-font-weight-medium, 500);
        line-height: 1.2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .panel .scroller {
        padding-inline: var(--panel-inline);
      }
      /* One timer per row, from the top; rows keep their own height rather than filling the panel. */
      .panel .list {
        display: flex;
        flex-direction: column;
        gap: var(--timers-gap);
        --name-size: max(14px, min(4.5cqw, 3.4cqh));
        --main-size: max(24px, min(9cqw, 6.5cqh));
        --sub-size: max(12px, min(3.8cqw, 2.8cqh));
        --badge-size: max(40px, min(12cqw, 9cqh));
        --button-size: 48px;
      }
      .panel .timer {
        flex: none;
        gap: max(10px, min(3cqw, 2.2cqh));
        padding: max(8px, min(2.5cqw, 1.8cqh)) max(10px, min(3cqw, 2.2cqh));
      }
      .panel .empty-state {
        font-size: max(16px, min(5cqw, 4cqh));
        --empty-icon-size: max(48px, min(18cqw, 14cqh));
      }

      /* ---- Tile ---- */
      .timer {
        position: relative;
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        box-sizing: border-box;
        border-radius: var(--ha-border-radius-xl, 16px);
        background: var(
          --va-timers-tile-background,
          rgba(var(--rgb-primary-text-color, 255, 255, 255), 0.08)
        );
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        overflow: hidden;
        transition: opacity 0.3s;
        --class-color: var(--va-timers-timer-color, var(--blue-color, #2196f3));
      }
      .class-alarm {
        --class-color: var(--va-timers-alarm-color, var(--orange-color, #ff9800));
      }
      .class-reminder {
        --class-color: var(--va-timers-reminder-color, var(--purple-color, #926bc7));
      }
      .class-command {
        --class-color: var(--va-timers-command-color, var(--teal-color, #009688));
      }
      .timer > * {
        position: relative;
      }
      .badge {
        display: flex;
        align-items: center;
        justify-content: center;
        width: var(--badge-size);
        height: var(--badge-size);
        border-radius: 50%;
        color: var(--class-color);
        background: color-mix(in srgb, var(--class-color) 20%, transparent);
      }
      .badge ha-svg-icon {
        --mdc-icon-size: calc(var(--badge-size) * 0.55);
      }
      .info {
        min-width: 0;
      }
      .name {
        font-size: var(--name-size);
        font-weight: var(--ha-font-weight-medium, 500);
        line-height: 1.2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .main {
        font-size: var(--main-size);
        font-weight: var(--ha-font-weight-light, 300);
        line-height: 1.1;
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.02em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .sub {
        font-size: var(--sub-size);
        color: var(--secondary-text-color);
        line-height: 1.2;
        display: flex;
        gap: 0.8em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .chip {
        color: var(--class-color);
        font-weight: var(--ha-font-weight-medium, 500);
      }

      /* ---- Cancel / dismiss ---- */
      .cancel {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: var(--button-size);
        height: var(--button-size);
        padding: 0;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        color: var(--timers-ringing-color);
        background: color-mix(in srgb, var(--timers-ringing-color) 18%, transparent);
        -webkit-tap-highlight-color: transparent;
      }
      .cancel ha-svg-icon {
        --mdc-icon-size: calc(var(--button-size) * 0.5);
      }
      .cancel:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 2px;
      }
      .cancel:active {
        transform: scale(0.95);
      }
      .cancel:disabled {
        cursor: default;
      }

      /* ---- Ringing ---- */
      .ringing {
        box-shadow: inset 0 0 0 2px var(--timers-ringing-color);
      }
      /* Pulse an overlay's opacity (compositor-only, cheap on slow tablets). */
      .ringing::before {
        content: '';
        position: absolute;
        inset: 0;
        background: var(--timers-ringing-color);
        opacity: 0;
        animation: pulse 1.6s ease-in-out infinite;
        pointer-events: none;
      }
      .ringing .badge {
        color: var(--timers-ringing-color);
        background: color-mix(in srgb, var(--timers-ringing-color) 25%, transparent);
      }
      .ringing .badge ha-svg-icon {
        animation: ring 1.6s ease-in-out infinite;
      }
      .main.sounding {
        color: var(--timers-ringing-color);
        font-weight: var(--ha-font-weight-medium, 500);
      }
      .ringing .cancel {
        color: var(--text-primary-color, #fff);
        background: var(--timers-ringing-color);
      }
      .cancelling {
        opacity: 0.4;
      }
      @keyframes pulse {
        50% {
          opacity: 0.18;
        }
      }
      @keyframes ring {
        0%,
        50%,
        100% {
          transform: rotate(0);
        }
        10%,
        30% {
          transform: rotate(-14deg);
        }
        20%,
        40% {
          transform: rotate(14deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .ringing::before,
        .ringing .badge ha-svg-icon {
          animation: none;
        }
        .ringing::before {
          opacity: 0.12;
        }
      }

      /* ---- Empty ---- */
      .empty-state {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: min(2cqw, 3cqh);
        color: var(--secondary-text-color);
      }
      .empty-state ha-svg-icon {
        --mdc-icon-size: var(--empty-icon-size);
        width: var(--mdc-icon-size);
        height: var(--mdc-icon-size);
        opacity: 0.6;
      }
    `]}}e([fe()],Cr.prototype,"_cancelling",void 0),e([fe()],Cr.prototype,"_tick",void 0);const Hr=ls({type:"timers",element:"va-card-widget-timers",icon:wt,defaults:{layout:"full",show_background:!1,transparency:0,confirm_cancel:!1},stub:{type:"timers"},describe:(e,t)=>"panel"===t.layout?[t.title?.trim()||e("title"),e("options.layout.panel")].join(" · "):e("options.layout.full"),validate(e){if(void 0!==e.layout&&!$r.includes(e.layout))throw new Error(`timers: layout must be one of ${$r.join(", ")}`);if(void 0!==e.title&&"string"!=typeof e.title)throw new Error("timers: title must be text");ui("timers",e.transparency)},normalize(e){const t={...e};return"panel"===t.layout?delete t.show_background:(delete t.title,t.show_background||delete t.transparency),t},schema:(e,t)=>{const i="panel"===t.layout;return[Jt("style",[li("layout",$r.map(t=>({value:t,label:e(`options.layout.${t}`)}))),{name:"",type:"grid",schema:[...i?[]:[{name:"show_background",selector:{boolean:{}}}],...i||t.show_background?[{name:"transparency",selector:mi}]:[]]}]),Jt("settings",[...i?[{name:"title",selector:{text:{}}}]:[],{name:"confirm_cancel",selector:{boolean:{}}}])]}},Cr),Vr="VA Patrick Hand";let Mr=!1;const Lr=new Map;function zr(e,t,i){const o=Math.max(1,Math.floor(t)),s=Math.max(1,Math.min(3,Math.floor(i)));if(e<=o)return{columns:1,rows:o,perPage:o,pages:1,fill:e===o};if(e<=o*s){const t=Math.ceil(e/o);return{columns:t,rows:o,perPage:o*t,pages:1,fill:!0}}const a=Math.max(1,o*s-1);return{columns:s,rows:o,perPage:a,pages:Math.ceil(e/a),fill:!0}}const Sr=["full","panel"],Er={full:3,panel:2},qr=["default","notepaper"],Tr="view-assist-card:todo-list",Pr=e=>!!e&&"unavailable"!==e.state;class Nr extends ns{constructor(){super(...arguments),this._pending=new Map,this._page=0,this._chosen=function(){try{return localStorage.getItem(Tr)||void 0}catch{return}}()}get _layout(){return"panel"===this.config?.layout?"panel":"full"}get _deviceList(){return this._deviceListValue}_currentDeviceList(){const e=(ts()??this.va)?.list;return"string"==typeof e&&e?e:void 0}shouldUpdate(e){return!(!this.config||this._currentDeviceList()===this._deviceListValue)||super.shouldUpdate(e)}get _entityId(){const e=this._deviceList;if(e)return e;const t=this._chosen;if(t&&Pr(this.hass?.states[t]))return t;const i=this._availableListIds();return 1===i.length?i[0]:void 0}_availableListIds(){const e=this.hass?.states??{};return Object.keys(e).filter(t=>t.startsWith("todo.")&&Pr(e[t]))}_lists(){const e=e=>String(e.attributes.friendly_name??e.entity_id);return Object.values(this.hass?.states??{}).filter(e=>e.entity_id.startsWith("todo.")).sort((t,i)=>e(t).localeCompare(e(i),this.hass?.locale?.language))}get entities(){const e=this._entityId;return e?[e]:this._lists().map(e=>e.entity_id)}connectedCallback(){super.connectedCallback(),this.hasUpdated&&this.requestUpdate(),"undefined"!=typeof ResizeObserver&&(this._resizeObserver??=new ResizeObserver(()=>this._measure()),this._resizeObserver.observe(this))}disconnectedCallback(){super.disconnectedCallback(),this._unsubscribeItems(),this._resizeObserver?.disconnect()}get _subscriptionKey(){return this._entityId&&this.hass?this._entityId:void 0}willUpdate(e){super.willUpdate(e),this._deviceListValue=this._currentDeviceList(),this.dataset.layout!==this._layout&&(this.dataset.layout=this._layout),"notepaper"===this.config.style&&function(){if(Mr)return;if(Mr=!0,"undefined"==typeof FontFace||!document.fonts)return;if([...document.fonts].some(e=>e.family.replace(/^["']|["']$/g,"")===Vr))return;
/*! Patrick Hand font: Copyright (c) 2010-2012 Patrick Wagesreiter. SIL Open Font License 1.1 (https://openfontlicense.org) */const e=new FontFace(Vr,"url(data:font/woff2;base64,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) format('woff2')",{weight:"400",style:"normal",display:"block"});document.fonts.add(e),e.load().catch(()=>{})}();const t=this._subscriptionKey;var i;t!==this._seededFor&&(this._seededFor=t,this._items=t?(i=t,Lr.get(i)):void 0,this._pending=new Map,this._page=0)}updated(e){super.updated(e),this._subscriptionKey!==this._subscribedTo&&this._subscribe(),this._measure()}_subscribe(){this._unsubscribeItems();const e=this._subscriptionKey;this._subscribedTo=e,e&&(this._unsubscribe=function(e,t,i){return e.connection.subscribeMessage(e=>{const o=e.items??[];Lr.set(t,o),i(o)},{type:"todo/item/subscribe",entity_id:t})}(this.hass,e,t=>{if(this._subscribedTo===e&&(this._items=t,this._pending.size)){const e=new Map(t.map(e=>[e.uid,e.status])),i=[...this._pending].filter(([t,i])=>e.has(t)&&e.get(t)!==i);i.length!==this._pending.size&&(this._pending=new Map(i))}}).catch(()=>{}))}_unsubscribeItems(){this._unsubscribe?.then(e=>e?.()),this._unsubscribe=void 0,this._subscribedTo=void 0}_measure(){const e=this.shadowRoot?.querySelector(".area");if(!e)return;const t=e.closest(".todo"),i=t?Math.max(0,this.clientHeight-t.offsetHeight):0,o=e.clientHeight+i;if(!o)return;const s=parseFloat(getComputedStyle(e).fontSize)||16,a={rows:Math.floor(o/(2.3*s)),maxColumns:Math.max(1,Math.min(Er[this._layout],Math.floor(e.clientWidth/(11*s))))};a.rows===this._fit?.rows&&a.maxColumns===this._fit?.maxColumns||(this._fit=a)}_visibleItems(){const e=(this._items??[]).map(e=>{const t=this._pending.get(e.uid);return{...e,status:t??e.status,pending:void 0!==t,was:e}}),t=e.filter(e=>"completed"!==e.was.status);return this.config.show_completed?[...t,...e.filter(e=>"completed"===e.was.status)]:t}render(){const e=(e,t)=>ao(this.hass,`widgets.todo.${e}`,t);if(!this.hass)return B;const t=this._entityId,i=t?this.hass.states[t]:void 0;if(!t)return this._renderFrame(e("choose_title"),this._renderPicker());if(!Pr(i))return F`
        <div class="message">
          <ha-alert alert-type="warning">${e("entity_not_found",{entity:t})}</ha-alert>
        </div>
      `;const o=this.config.title?.trim()||i.attributes.friendly_name||e("title");return this._renderFrame(o,void 0===this._items?B:this._renderList(o,i.attributes),!this._deviceList&&this._availableListIds().length>1)}_renderFrame(e,t,i=!1){const o=e=>ao(this.hass,`widgets.todo.${e}`),s=this._layout,a="notepaper"===this.config.style,r=!(a||"panel"!==s&&!this.config.show_background),n=this.config.transparency;return F`
      <div
        class=${ue({todo:!0,[s]:!0,notepaper:a,surface:r,solid:r&&pi(n)})}
        style=${ze({"--surface-background":r?hi(n):void 0,"--todo-scale":String((this.config.scale??100)/100)})}
      >
        <div class="header">
          <div class="title" role="heading" aria-level="2">${e}</div>
          ${i?F`<button
                  class="change"
                  aria-label=${o("change_list")}
                  title=${o("change_list")}
                  @click=${()=>this._choose(void 0)}
                >
                  <ha-svg-icon .path=${vt}></ha-svg-icon>
                </button>`:B}
        </div>
        <div class="area">${t}</div>
      </div>
    `}_emptyState(e,t){return F`
      <div class="empty-state">
        <ha-svg-icon .path=${e}></ha-svg-icon>
        <div>${t}</div>
      </div>
    `}_renderList(e,t){const i=this._visibleItems();if(!i.length)return this._emptyState("M19,3H14.82C14.4,1.84 13.3,1 12,1C10.7,1 9.6,1.84 9.18,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3M12,3A1,1 0 0,1 13,4A1,1 0 0,1 12,5A1,1 0 0,1 11,4A1,1 0 0,1 12,3M7,7H17V5H19V19H5V5H7V7M7.5,13.5L9,12L11,14L15.5,9.5L17,11L11,17L7.5,13.5Z",ao(this.hass,"widgets.todo.empty"));const o=(s=t.supported_features,!!(4&Number(s??0)));var s;return this._renderPaged(i,e=>e.uid,e=>this._renderItem(e,o),e)}_renderPicker(){const e=e=>ao(this.hass,`widgets.todo.${e}`),t=this._lists();return t.length?this._renderPaged(t,e=>e.entity_id,e=>this._renderChoice(e),e("choose_title")):this._emptyState(dt,e("no_lists"))}_renderChoice(e){const t=Pr(e),i=String(e.attributes.friendly_name??e.entity_id);return F`
      <div class="item" role="listitem">
        <button
          class="choice"
          ?disabled=${!t}
          @click=${()=>this._choose(e.entity_id)}
        >
          <span class="check"><ha-svg-icon .path=${dt}></ha-svg-icon></span>
          <span class="summary">${i}</span>
          <span class="count">${this.hass.formatEntityState(e)}</span>
        </button>
      </div>
    `}_choose(e){this._chosen=e,function(e){try{e?localStorage.setItem(Tr,e):localStorage.removeItem(Tr)}catch{}}(e)}_renderPaged(e,t,i,o){const s=(e,t)=>ao(this.hass,`widgets.todo.${e}`,t),a=this._fit?zr(e.length,this._fit.rows,this._fit.maxColumns):zr(e.length,e.length,1),r=Math.min(this._page,a.pages-1),n=e.slice(r*a.perPage,(r+1)*a.perPage);return F`
      <div
        class=${ue({list:!0,fill:a.fill})}
        role="list"
        aria-label=${o}
        style=${ze({"grid-template-columns":`repeat(${a.columns}, minmax(0, 1fr))`,"grid-template-rows":`repeat(${a.rows}, ${a.fill?"1fr":"var(--todo-row-height)"})`,"--todo-rows":String(a.rows)})}
      >
        ${Ve(n,t,i)}
      </div>
      ${a.pages>1?F`
              <div
                class="pager"
                style=${ze({height:100/a.rows+"%",width:`calc((100% - ${a.columns-1} * var(--todo-column-gap)) / ${a.columns})`})}
              >
                <button
                  aria-label=${s("previous")}
                  title=${s("previous")}
                  ?disabled=${0===r}
                  @click=${()=>this._page=r-1}
                >
                  <ha-svg-icon .path=${"M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z"}></ha-svg-icon>
                </button>
                <span class="page">
                  ${s("page",{page:String(r+1),pages:String(a.pages)})}
                </span>
                <button
                  aria-label=${s("next")}
                  title=${s("next")}
                  ?disabled=${r>=a.pages-1}
                  @click=${()=>this._page=r+1}
                >
                  <ha-svg-icon .path=${at}></ha-svg-icon>
                </button>
              </div>
            `:B}
    `}_renderItem(e,t){const i="completed"===e.status,o=i?"M12 2C6.5 2 2 6.5 2 12S6.5 22 12 22 22 17.5 22 12 17.5 2 12 2M10 17L5 12L6.41 10.59L10 14.17L17.59 6.58L19 8L10 17Z":"M12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2Z";return F`
      <div class=${ue({item:!0,done:i,pending:e.pending})} role="listitem">
        ${t?F`<button
                class="check"
                role="checkbox"
                aria-checked=${i?"true":"false"}
                aria-label=${e.summary}
                @click=${()=>this._toggle(e)}
              >
                <ha-svg-icon .path=${o}></ha-svg-icon>
              </button>`:F`<span class="check"><ha-svg-icon .path=${o}></ha-svg-icon></span>`}
        <span class="summary">${e.summary}</span>
      </div>
    `}_toggle(e){const t=this._entityId;if(this.preview||!t)return;const i="completed"===e.status?"needs_action":"completed";hr(this,{tap_action:{action:"perform-action",perform_action:"todo.update_item",target:{entity_id:t},data:{item:e.uid,status:i}}}),this._pending=new Map([...this._pending,[e.uid,i]])}static{this.styles=[ns.styles,gi,r`
      /*
       * A size container like the other full-space widgets: stretched to its grid box, or a ratio
       * (landscape full, portrait panel) capped at the available height elsewhere, so the list
       * never runs off the screen. Height budget, roughly: padding 6 + title 8-10 + rows (cqh).
       */
      :host {
        container-type: size;
        width: 100%;
        aspect-ratio: var(--va-todo-aspect-ratio, 16 / 9);
        max-height: 100%;
        color: var(--primary-text-color);
      }
      :host([data-layout='panel']) {
        aspect-ratio: var(--va-todo-aspect-ratio, 3 / 4);
      }
      .message {
        padding: 16px;
      }
      .todo {
        height: var(--va-item-height, 100%);
        max-height: var(--va-item-max-height, 100%);
        flex: none;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        overflow: var(--va-item-overflow, hidden);
        /*
         * The item text size: scales with the widget (cq units) and the scale option. The title
         * is a step larger and follows it.
         */
        --todo-font-size: calc(
          var(--va-todo-font-size, var(--todo-base-size)) * var(--todo-scale, 1)
        );
      }
      /* Full: wide margins, text sized for reading across the room (~3 columns on a wall display). */
      .full {
        gap: max(10px, min(2cqw, 3cqh));
        padding: var(--va-card-padding, max(16px, min(3cqw, 4cqh)))
          var(--va-todo-padding-inline, max(24px, min(5cqw, 8cqh)));
        --todo-base-size: max(19px, min(2.6cqw, 4.4cqh));
      }
      /* Panel: a narrow column (about a third of the screen), sized by its width. */
      .panel {
        gap: max(8px, min(2.5cqw, 1.8cqh));
        padding: var(--va-card-padding, max(12px, min(4cqw, 3cqh)))
          var(--va-todo-padding-inline, max(12px, min(4cqw, 3cqh)));
        --todo-base-size: max(19px, min(5.6cqw, 4.25cqh));
      }
      .header {
        flex: none;
        display: flex;
        align-items: center;
        gap: 0.5em;
        min-width: 0;
      }
      .title {
        flex: 1;
        min-width: 0;
        font-size: var(--va-todo-title-font-size, calc(var(--todo-font-size) * 1.35));
        font-weight: var(--ha-font-weight-medium, 500);
        line-height: 1.2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* The space the rows are measured against (see ROW_EM). */
      .area {
        position: relative;
        flex: 1;
        min-height: 0;
        overflow: hidden;
        /* The scale option is part of the measured font size, so the rows that fit follow it. */
        font-size: var(--todo-font-size);
        /* The tick circle is 2em, leaving 0.3em between items. */
        --todo-row-height: 2.3em;
        --todo-column-gap: 1.5em;
      }
      /* Columns fill top to bottom, each after the one before. */
      .list {
        display: grid;
        grid-auto-flow: column;
        column-gap: var(--todo-column-gap);
      }
      .list.fill {
        height: 100%;
      }
      .item {
        display: flex;
        align-items: center;
        gap: 0.5em;
        min-width: 0;
        box-sizing: border-box;
        transition: opacity 0.3s;
      }
      .check {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2em;
        height: 2em;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: none;
        color: var(--va-todo-check-color, var(--primary-color));
        -webkit-tap-highlight-color: transparent;
      }
      button.check {
        cursor: pointer;
      }
      .check ha-svg-icon {
        --mdc-icon-size: 1.4em;
      }
      /* Back to the list picker; sized like the page buttons. */
      .change {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: var(--todo-font-size);
        width: 2.2em;
        height: 2.2em;
        padding: 0;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        color: var(--secondary-text-color);
        background: none;
        -webkit-tap-highlight-color: transparent;
      }
      .change ha-svg-icon {
        --mdc-icon-size: 1.3em;
      }
      /* A list in the picker: the whole row is the button. */
      .choice {
        flex: 1;
        min-width: 0;
        height: 100%;
        display: flex;
        align-items: center;
        gap: 0.5em;
        padding: 0;
        border: none;
        border-radius: var(--ha-border-radius-md, 8px);
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
      }
      .choice:disabled {
        cursor: default;
        opacity: 0.5;
      }
      .count {
        margin-inline-start: auto;
        padding-inline-end: 0.25em;
        color: var(--secondary-text-color);
        font-variant-numeric: tabular-nums;
      }
      .change:focus-visible,
      .choice:focus-visible,
      .check:focus-visible,
      .pager button:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 2px;
      }
      .summary {
        min-width: 0;
        line-height: 1.2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .done .summary {
        color: var(--secondary-text-color);
        text-decoration: line-through;
      }
      .done .check {
        color: var(--va-todo-done-color, var(--secondary-text-color));
      }
      .pending {
        opacity: 0.6;
      }
      /* Exactly the last cell of the last column, which a paged list leaves free (sized inline). */
      .pager {
        position: absolute;
        right: 0;
        bottom: 0;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.25em;
        color: var(--secondary-text-color);
      }
      .page {
        font-size: 0.8em;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .pager button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.2em;
        height: 2.2em;
        padding: 0;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        color: var(--primary-text-color);
        background: rgba(var(--rgb-primary-text-color, 255, 255, 255), 0.08);
        -webkit-tap-highlight-color: transparent;
      }
      .pager button ha-svg-icon {
        --mdc-icon-size: 1.4em;
      }
      .pager button:disabled {
        cursor: default;
        opacity: 0.35;
      }
      .empty-state {
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 0.5em;
        color: var(--secondary-text-color);
      }
      /*
       * Notepaper: a handwritten list on lined paper. Paper, ink and line colours are fixed (it's
       * paper, whatever the theme) but themable. Rules are drawn per row on the list, so they line
       * up with the rows however they are stretched; the red margin is on the paper itself.
       */
      .todo.notepaper {
        --paper-color: var(--va-todo-paper-color, #fdf7dc);
        --paper-ink: var(--va-todo-paper-ink-color, #22386b);
        --paper-line: var(--va-todo-paper-line-color, rgba(66, 125, 196, 0.38));
        --paper-margin: var(--va-todo-paper-margin-color, rgba(214, 70, 70, 0.6));
        --paper-margin-x: calc(var(--todo-font-size) * 1.5);
        /* Handwriting fonts read small, so a little larger (the measured rows follow). */
        --todo-font-size: calc(
          var(--va-todo-font-size, var(--todo-base-size)) * var(--todo-scale, 1) * 1.1
        );
        --primary-text-color: var(--paper-ink);
        --secondary-text-color: color-mix(in srgb, var(--paper-ink) 65%, transparent);
        --va-todo-check-color: var(--paper-ink);
        --va-todo-done-color: color-mix(in srgb, var(--paper-ink) 55%, transparent);
        color: var(--paper-ink);
        text-shadow: none;
        /*
         * The embedded Patrick Hand (utils/fonts.ts), so every device looks the same. Fallbacks
         * while it loads or if it fails: readable print-style handwriting the device has (Android
         * Coming Soon via "casual", Chalkboard SE, Segoe Print), never the generic cursive, which
         * is a joined-up script on Android; the theme font last.
         */
        font-family: var(
          --va-todo-handwriting-font,
          'VA Patrick Hand',
          casual,
          'Chalkboard SE',
          'Segoe Print',
          'Comic Sans MS',
          'Comic Neue',
          'Bradley Hand',
          var(--ha-font-family-body, Roboto, sans-serif)
        );
        padding-inline-start: calc(var(--paper-margin-x) + var(--todo-font-size) * 0.6);
        border-radius: var(--va-todo-paper-radius, 3px);
        background:
          linear-gradient(
            to right,
            transparent var(--paper-margin-x),
            var(--paper-margin) var(--paper-margin-x),
            var(--paper-margin) calc(var(--paper-margin-x) + 2px),
            transparent calc(var(--paper-margin-x) + 2px)
          ),
          var(--paper-color);
        box-shadow: var(--va-todo-paper-shadow, 0 2px 10px rgba(0, 0, 0, 0.3));
      }
      /* The heading sits above a double rule, as on a notepad. */
      .notepaper .header {
        padding-bottom: 0.15em;
        border-bottom: 3px double var(--paper-margin);
      }
      /* Patrick Hand has one weight; a synthesised bold would smudge it. */
      .notepaper .title {
        font-weight: 400;
      }
      .notepaper .list {
        background-image: linear-gradient(
          to bottom,
          transparent calc(100% - 1px),
          var(--paper-line) calc(100% - 1px)
        );
        background-size: 100% calc(100% / var(--todo-rows, 1));
      }
      .notepaper .done .summary {
        text-decoration-thickness: 0.12em;
      }
      .notepaper .pager button {
        background: color-mix(in srgb, var(--paper-ink) 10%, transparent);
      }
      .empty-state ha-svg-icon {
        --mdc-icon-size: 3em;
        width: 3em;
        height: 3em;
        opacity: 0.6;
      }
    `]}}e([fe()],Nr.prototype,"_items",void 0),e([fe()],Nr.prototype,"_pending",void 0),e([fe()],Nr.prototype,"_page",void 0),e([fe()],Nr.prototype,"_fit",void 0),e([fe()],Nr.prototype,"_chosen",void 0);const Rr=ls({type:"todo",element:"va-card-widget-todo",icon:dt,defaults:{layout:"full",style:"default",show_completed:!1,show_background:!1,transparency:0,scale:100},stub:{type:"todo"},describe:(e,t)=>[t.title?.trim()||e("device_list"),e("options.layout."+("panel"===t.layout?"panel":"full"))].join(" · "),normalize(e){const t={...e};return delete t.entity,"notepaper"===t.style?(delete t.show_background,delete t.transparency):"panel"===t.layout?delete t.show_background:t.show_background||delete t.transparency,t},validate(e){if(void 0!==e.layout&&!Sr.includes(e.layout))throw new Error(`todo: layout must be one of ${Sr.join(", ")}`);if(void 0!==e.style&&!qr.includes(e.style))throw new Error(`todo: style must be one of ${qr.join(", ")}`);if(void 0!==e.show_background&&"boolean"!=typeof e.show_background)throw new Error("todo: show_background must be true or false");if(void 0!==e.title&&"string"!=typeof e.title)throw new Error("todo: title must be text");if(void 0!==e.show_completed&&"boolean"!=typeof e.show_completed)throw new Error("todo: show_completed must be true or false");ui("todo",e.transparency);const t=e.scale;if(void 0!==t&&("number"!=typeof t||!(t>=50&&t<=200)))throw new Error("todo: scale must be a percentage from 50 to 200")},schema:(e,t)=>{const i="panel"===t.layout,o="notepaper"===t.style;return[Jt("style",[li("layout",Sr.map(t=>({value:t,label:e(`options.layout.${t}`)}))),(s="style",a=qr,{name:s,selector:{select:{mode:"list",options:a.map(t=>({value:t,label:e(`options.${s}.${t}`)}))}}}),{name:"",type:"grid",schema:[...i||o?[]:[{name:"show_background",selector:{boolean:{}}}],...o||!i&&!t.show_background?[]:[{name:"transparency",selector:mi}]]},{name:"scale",selector:{number:{min:50,max:200,step:5,mode:"slider",unit_of_measurement:"%"}}}]),Jt("settings",[{name:"title",selector:{text:{}}},{name:"show_completed",selector:{boolean:{}}}])];var s,a}},Nr),Or={"clear-night":xt,cloudy:_t,exceptional:et,fog:"M3,15H13A1,1 0 0,1 14,16A1,1 0 0,1 13,17H3A1,1 0 0,1 2,16A1,1 0 0,1 3,15M16,15H21A1,1 0 0,1 22,16A1,1 0 0,1 21,17H16A1,1 0 0,1 15,16A1,1 0 0,1 16,15M1,12A5,5 0 0,1 6,7C7,4.65 9.3,3 12,3C15.43,3 18.24,5.66 18.5,9.03L19,9C21.19,9 22.97,10.76 23,13H21A2,2 0 0,0 19,11H17V10A5,5 0 0,0 12,5C9.5,5 7.45,6.82 7.06,9.19C6.73,9.07 6.37,9 6,9A3,3 0 0,0 3,12C3,12.35 3.06,12.69 3.17,13H1.1L1,12M3,19H5A1,1 0 0,1 6,20A1,1 0 0,1 5,21H3A1,1 0 0,1 2,20A1,1 0 0,1 3,19M8,19H21A1,1 0 0,1 22,20A1,1 0 0,1 21,21H8A1,1 0 0,1 7,20A1,1 0 0,1 8,19Z",hail:"M6,14A1,1 0 0,1 7,15A1,1 0 0,1 6,16A5,5 0 0,1 1,11A5,5 0 0,1 6,6C7,3.65 9.3,2 12,2C15.43,2 18.24,4.66 18.5,8.03L19,8A4,4 0 0,1 23,12A4,4 0 0,1 19,16H18A1,1 0 0,1 17,15A1,1 0 0,1 18,14H19A2,2 0 0,0 21,12A2,2 0 0,0 19,10H17V9A5,5 0 0,0 12,4C9.5,4 7.45,5.82 7.06,8.19C6.73,8.07 6.37,8 6,8A3,3 0 0,0 3,11A3,3 0 0,0 6,14M10,18A2,2 0 0,1 12,20A2,2 0 0,1 10,22A2,2 0 0,1 8,20A2,2 0 0,1 10,18M14.5,16A1.5,1.5 0 0,1 16,17.5A1.5,1.5 0 0,1 14.5,19A1.5,1.5 0 0,1 13,17.5A1.5,1.5 0 0,1 14.5,16M10.5,12A1.5,1.5 0 0,1 12,13.5A1.5,1.5 0 0,1 10.5,15A1.5,1.5 0 0,1 9,13.5A1.5,1.5 0 0,1 10.5,12Z",lightning:"M6,16A5,5 0 0,1 1,11A5,5 0 0,1 6,6C7,3.65 9.3,2 12,2C15.43,2 18.24,4.66 18.5,8.03L19,8A4,4 0 0,1 23,12A4,4 0 0,1 19,16H18A1,1 0 0,1 17,15A1,1 0 0,1 18,14H19A2,2 0 0,0 21,12A2,2 0 0,0 19,10H17V9A5,5 0 0,0 12,4C9.5,4 7.45,5.82 7.06,8.19C6.73,8.07 6.37,8 6,8A3,3 0 0,0 3,11A3,3 0 0,0 6,14H7A1,1 0 0,1 8,15A1,1 0 0,1 7,16H6M12,11H15L13,15H15L11.25,22L12,17H9.5L12,11Z","lightning-rainy":"M4.5,13.59C5,13.87 5.14,14.5 4.87,14.96C4.59,15.44 4,15.6 3.5,15.33V15.33C2,14.47 1,12.85 1,11A5,5 0 0,1 6,6C7,3.65 9.3,2 12,2C15.43,2 18.24,4.66 18.5,8.03L19,8A4,4 0 0,1 23,12A4,4 0 0,1 19,16A1,1 0 0,1 18,15A1,1 0 0,1 19,14A2,2 0 0,0 21,12A2,2 0 0,0 19,10H17V9A5,5 0 0,0 12,4C9.5,4 7.45,5.82 7.06,8.19C6.73,8.07 6.37,8 6,8A3,3 0 0,0 3,11C3,12.11 3.6,13.08 4.5,13.6V13.59M9.5,11H12.5L10.5,15H12.5L8.75,22L9.5,17H7L9.5,11M17.5,18.67C17.5,19.96 16.5,21 15.25,21C14,21 13,19.96 13,18.67C13,17.12 15.25,14.5 15.25,14.5C15.25,14.5 17.5,17.12 17.5,18.67Z",partlycloudy:At,pouring:"M9,12C9.53,12.14 9.85,12.69 9.71,13.22L8.41,18.05C8.27,18.59 7.72,18.9 7.19,18.76C6.65,18.62 6.34,18.07 6.5,17.54L7.78,12.71C7.92,12.17 8.47,11.86 9,12M13,12C13.53,12.14 13.85,12.69 13.71,13.22L11.64,20.95C11.5,21.5 10.95,21.8 10.41,21.66C9.88,21.5 9.56,20.97 9.7,20.43L11.78,12.71C11.92,12.17 12.47,11.86 13,12M17,12C17.53,12.14 17.85,12.69 17.71,13.22L16.41,18.05C16.27,18.59 15.72,18.9 15.19,18.76C14.65,18.62 14.34,18.07 14.5,17.54L15.78,12.71C15.92,12.17 16.47,11.86 17,12M17,10V9A5,5 0 0,0 12,4C9.5,4 7.45,5.82 7.06,8.19C6.73,8.07 6.37,8 6,8A3,3 0 0,0 3,11C3,12.11 3.6,13.08 4.5,13.6V13.59C5,13.87 5.14,14.5 4.87,14.96C4.59,15.43 4,15.6 3.5,15.32V15.33C2,14.47 1,12.85 1,11A5,5 0 0,1 6,6C7,3.65 9.3,2 12,2C15.43,2 18.24,4.66 18.5,8.03L19,8A4,4 0 0,1 23,12C23,13.5 22.2,14.77 21,15.46V15.46C20.5,15.73 19.91,15.57 19.63,15.09C19.36,14.61 19.5,14 20,13.72V13.73C20.6,13.39 21,12.74 21,12A2,2 0 0,0 19,10H17Z",rainy:"M6,14.03A1,1 0 0,1 7,15.03C7,15.58 6.55,16.03 6,16.03C3.24,16.03 1,13.79 1,11.03C1,8.27 3.24,6.03 6,6.03C7,3.68 9.3,2.03 12,2.03C15.43,2.03 18.24,4.69 18.5,8.06L19,8.03A4,4 0 0,1 23,12.03C23,14.23 21.21,16.03 19,16.03H18C17.45,16.03 17,15.58 17,15.03C17,14.47 17.45,14.03 18,14.03H19A2,2 0 0,0 21,12.03A2,2 0 0,0 19,10.03H17V9.03C17,6.27 14.76,4.03 12,4.03C9.5,4.03 7.45,5.84 7.06,8.21C6.73,8.09 6.37,8.03 6,8.03A3,3 0 0,0 3,11.03A3,3 0 0,0 6,14.03M12,14.15C12.18,14.39 12.37,14.66 12.56,14.94C13,15.56 14,17.03 14,18C14,19.11 13.1,20 12,20A2,2 0 0,1 10,18C10,17.03 11,15.56 11.44,14.94C11.63,14.66 11.82,14.4 12,14.15M12,11.03L11.5,11.59C11.5,11.59 10.65,12.55 9.79,13.81C8.93,15.06 8,16.56 8,18A4,4 0 0,0 12,22A4,4 0 0,0 16,18C16,16.56 15.07,15.06 14.21,13.81C13.35,12.55 12.5,11.59 12.5,11.59",snowy:"M6,14A1,1 0 0,1 7,15A1,1 0 0,1 6,16A5,5 0 0,1 1,11A5,5 0 0,1 6,6C7,3.65 9.3,2 12,2C15.43,2 18.24,4.66 18.5,8.03L19,8A4,4 0 0,1 23,12A4,4 0 0,1 19,16H18A1,1 0 0,1 17,15A1,1 0 0,1 18,14H19A2,2 0 0,0 21,12A2,2 0 0,0 19,10H17V9A5,5 0 0,0 12,4C9.5,4 7.45,5.82 7.06,8.19C6.73,8.07 6.37,8 6,8A3,3 0 0,0 3,11A3,3 0 0,0 6,14M7.88,18.07L10.07,17.5L8.46,15.88C8.07,15.5 8.07,14.86 8.46,14.46C8.85,14.07 9.5,14.07 9.88,14.46L11.5,16.07L12.07,13.88C12.21,13.34 12.76,13.03 13.29,13.17C13.83,13.31 14.14,13.86 14,14.4L13.41,16.59L15.6,16C16.14,15.86 16.69,16.17 16.83,16.71C16.97,17.24 16.66,17.79 16.12,17.93L13.93,18.5L15.54,20.12C15.93,20.5 15.93,21.15 15.54,21.54C15.15,21.93 14.5,21.93 14.12,21.54L12.5,19.93L11.93,22.12C11.79,22.66 11.24,22.97 10.71,22.83C10.17,22.69 9.86,22.14 10,21.6L10.59,19.41L8.4,20C7.86,20.14 7.31,19.83 7.17,19.29C7.03,18.76 7.34,18.21 7.88,18.07Z","snowy-rainy":"M18.5,18.67C18.5,19.96 17.5,21 16.25,21C15,21 14,19.96 14,18.67C14,17.12 16.25,14.5 16.25,14.5C16.25,14.5 18.5,17.12 18.5,18.67M4,17.36C3.86,16.82 4.18,16.25 4.73,16.11L7,15.5L5.33,13.86C4.93,13.46 4.93,12.81 5.33,12.4C5.73,12 6.4,12 6.79,12.4L8.45,14.05L9.04,11.8C9.18,11.24 9.75,10.92 10.29,11.07C10.85,11.21 11.17,11.78 11,12.33L10.42,14.58L12.67,14C13.22,13.83 13.79,14.15 13.93,14.71C14.08,15.25 13.76,15.82 13.2,15.96L10.95,16.55L12.6,18.21C13,18.6 13,19.27 12.6,19.67C12.2,20.07 11.54,20.07 11.15,19.67L9.5,18L8.89,20.27C8.75,20.83 8.18,21.14 7.64,21C7.08,20.86 6.77,20.29 6.91,19.74L7.5,17.5L5.26,18.09C4.71,18.23 4.14,17.92 4,17.36M1,11A5,5 0 0,1 6,6C7,3.65 9.3,2 12,2C15.43,2 18.24,4.66 18.5,8.03L19,8A4,4 0 0,1 23,12A4,4 0 0,1 19,16A1,1 0 0,1 18,15A1,1 0 0,1 19,14A2,2 0 0,0 21,12A2,2 0 0,0 19,10H17V9A5,5 0 0,0 12,4C9.5,4 7.45,5.82 7.06,8.19C6.73,8.07 6.37,8 6,8A3,3 0 0,0 3,11C3,11.85 3.35,12.61 3.91,13.16C4.27,13.55 4.26,14.16 3.88,14.54C3.5,14.93 2.85,14.93 2.47,14.54C1.56,13.63 1,12.38 1,11Z",sunny:"M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M3.36,17L5.12,13.23C5.26,14 5.53,14.78 5.95,15.5C6.37,16.24 6.91,16.86 7.5,17.37L3.36,17M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M20.64,17L16.5,17.36C17.09,16.85 17.62,16.22 18.04,15.5C18.46,14.77 18.73,14 18.87,13.21L20.64,17M12,22L9.59,18.56C10.33,18.83 11.14,19 12,19C12.82,19 13.63,18.83 14.37,18.56L12,22Z",windy:$t,"windy-variant":"M6,6L6.69,6.06C7.32,3.72 9.46,2 12,2A5.5,5.5 0 0,1 17.5,7.5L17.42,8.45C17.88,8.16 18.42,8 19,8A3,3 0 0,1 22,11A3,3 0 0,1 19,14H6A4,4 0 0,1 2,10A4,4 0 0,1 6,6M6,8A2,2 0 0,0 4,10A2,2 0 0,0 6,12H19A1,1 0 0,0 20,11A1,1 0 0,0 19,10H15.5V7.5A3.5,3.5 0 0,0 12,4A3.5,3.5 0 0,0 8.5,7.5V8H6M18,18H4A1,1 0 0,1 3,17A1,1 0 0,1 4,16H18A3,3 0 0,1 21,19A3,3 0 0,1 18,22C17.17,22 16.42,21.66 15.88,21.12C15.5,20.73 15.5,20.1 15.88,19.71C16.27,19.32 16.9,19.32 17.29,19.71C17.47,19.89 17.72,20 18,20A1,1 0 0,0 19,19A1,1 0 0,0 18,18Z"};function Dr(e,t=!1){return t&&"partlycloudy"===e?"M22,10.28C21.74,10.3 21.5,10.31 21.26,10.31C19.32,10.31 17.39,9.57 15.91,8.09C14.25,6.44 13.5,4.19 13.72,2C13.77,1.53 13.22,1 12.71,1C12.57,1 12.44,1.04 12.32,1.12C12,1.36 11.66,1.64 11.36,1.94C9.05,4.24 8.55,7.66 9.84,10.46C8.31,11.11 7.13,12.43 6.69,14.06L6,14A4,4 0 0,0 2,18A4,4 0 0,0 6,22H19A3,3 0 0,0 22,19A3,3 0 0,0 19,16C18.42,16 17.88,16.16 17.42,16.45L17.5,15.5C17.5,15.28 17.5,15.05 17.46,14.83C19.14,14.67 20.77,13.94 22.06,12.64C22.38,12.34 22.64,12 22.88,11.68C23.27,11.13 22.65,10.28 22.04,10.28M19,18A1,1 0 0,1 20,19A1,1 0 0,1 19,20H6A2,2 0 0,1 4,18A2,2 0 0,1 6,16H8.5V15.5C8.5,13.94 9.53,12.64 10.94,12.18C11.1,12.13 11.26,12.09 11.43,12.06C11.61,12.03 11.8,12 12,12C12.23,12 12.45,12.03 12.66,12.07C12.73,12.08 12.8,12.1 12.87,12.13C13,12.16 13.15,12.2 13.28,12.25C13.36,12.28 13.44,12.32 13.5,12.36C13.63,12.41 13.74,12.47 13.84,12.54C13.92,12.59 14,12.64 14.07,12.7C14.17,12.77 14.25,12.84 14.34,12.92C14.41,13 14.5,13.05 14.55,13.12C14.63,13.2 14.69,13.29 14.76,13.37C14.82,13.45 14.89,13.53 14.94,13.62C15,13.71 15.04,13.8 15.09,13.9C15.14,14 15.2,14.08 15.24,14.18C15.41,14.59 15.5,15.03 15.5,15.5V18M16.83,12.86C15.9,11.16 14.08,10 12,10H11.87C11.41,9.19 11.14,8.26 11.14,7.29C11.14,6.31 11.39,5.37 11.86,4.55C12.21,6.41 13.12,8.14 14.5,9.5C15.86,10.88 17.58,11.79 19.45,12.14C18.66,12.6 17.76,12.84 16.83,12.86Z":t&&"sunny"===e?xt:Or[e??""]??_t}const jr=e=>{const t=e.filter(e=>"number"==typeof e);return t.length?Math.max(...t):void 0},Zr=e=>{const t=e.filter(e=>"number"==typeof e);return t.length?Math.min(...t):void 0};function Ir(e,t,i){const o=new Map;for(const t of e){const e=new Date(t.datetime);if(Number.isNaN(e.getTime()))continue;const s=_a(e,i);o.set(s,[...o.get(s)??[],t])}return[...o.entries()].map(([e,i])=>{const o=i.map(e=>e.temperature),s=i.map(e=>e.templow??("daily"===t?void 0:e.temperature)),a="daily"===t?i[0]:i.find(e=>e.is_daytime)??i[Math.floor(i.length/2)];return{date:new Date(i[0].datetime),key:e,condition:a.condition,high:jr(o),low:"daily"===t?i[0].templow:Zr(s),precipitation:jr(i.map(e=>e.precipitation_probability))}})}const Fr=new Map,Ur=(e,t)=>`${e}|${t}`;function Wr(e,t){return Fr.get(Ur(e,t))}function Br(e){return!!(2&Number(e?.attributes.supported_features??0))}const Qr=["home","weather","camera","music"],Xr={tap_action:{action:"none"}},Gr=(e,t={})=>({tap_action:{action:"perform-action",perform_action:e,data:t}}),Jr=(e,t)=>Gr("view_assist.navigate",{device:e,path:t});function Kr(e,t){if(e&&t?.trim())return Jr(e,t)}const Yr=(e,t)=>Jr(e.entityId,t),en=(e,t)=>Kr(e.entityId,e.status.config?.dashboard?.[t])??Xr;function tn(e){const t=(e=>e.hass?.states[e.entityId]?.attributes.mute_switch)(e),i=Array.isArray(t)?t[0]:t;return"string"==typeof i&&i?i:void 0}function on(e){const t=e.status.config?.core?.mic_device;if(!t?.startsWith("assist_satellite."))return;const i=`${t.replace("assist_satellite.","button.")}_wake`;return e.hass?.states[i]?i:void 0}const sn={mediaplayer:{icon:"mdi:volume-off",action:e=>Gr("media_player.volume_mute",{entity_id:e.status.config?.core?.mediaplayer_device,is_volume_muted:!1})},mic:{icon:"mdi:microphone-off",action:e=>Gr("homeassistant.turn_off",{entity_id:tn(e)})},hold:{icon:"mdi:hand-back-left",action:e=>Gr("view_assist.set_state",{entity_id:e.entityId,mode:"normal"})},cycle:{icon:"mdi:sync",action:e=>Gr("view_assist.set_state",{entity_id:e.entityId,mode:"normal"})},dnd:{icon:"mdi:minus-circle",action:e=>Gr("view_assist.set_state",{entity_id:e.entityId,do_not_disturb:!1})},weather:{icon:"mdi:weather-sunny",action:e=>en(e,"weather")},home:{icon:"mdi:home",action:e=>Yr(e,"home")},camera:{icon:"mdi:cctv",action:e=>en(e,"camera")},music:{icon:"mdi:music",action:e=>en(e,"music")},wake:{icon:"mdi:button-pointer",action:e=>Gr("button.press",{entity_id:on(e)})}},an=e=>e?.split(/[?#]/)[0].replace(/\/+$/,"").split("/").pop()||void 0;function rn(e,t,i){if(!i)return!1;if(!e.includes(":"))return e===i||(e=>Qr.includes(e))(e)&&an(t.status.config?.dashboard?.[e])===i;const[o,s=""]=e.split("|")[0].split(":");return"view"===o&&an(s)===i}function nn(e,t){if(e.includes(":"))return function(e,t){const[i,o]=e.split("|"),s=i.indexOf(":"),a=i.slice(0,s),r=i.slice(s+1),n=(o??"").split(",").filter(Boolean);switch(a){case"view":return{key:e,icon:`mdi:${n[0]??"view-dashboard"}`,label:r,action:r.startsWith("/")?Yr(t,r):t.dashboard?Yr(t,`${t.dashboard}/${r}`):Xr};case"entity":{const i=t.hass?.states[r]?.state;return{key:e,icon:`mdi:${"off"===i&&n[1]?n[1]:n[0]??"help-circle"}`,label:String(t.hass?.states[r]?.attributes.friendly_name??r),action:{entity:r,tap_action:{action:"toggle"}}}}case"service":return{key:e,icon:`mdi:${n[0]??"cog"}`,label:r,action:Gr(r)};default:return}}(e,t);const i=sn[e];return i?{key:e,icon:i.icon,label:e,action:i.action(t)}:{key:e,icon:"mdi:alert-circle-outline",label:e,action:Xr,unknown:!0}}function ln(e){return e.replace(/[\s\u00a0\u202f]*°?[A-Za-z]*$/,"")}function cn(e){if("number"!=typeof e||!Number.isFinite(e)||0===e)return null;const t=Math.min(Math.max(e,-50),50);return String(1+t/100)}class dn extends ce{constructor(){super(...arguments),this.preview=!1,this._tap=()=>{const e=this._action;!this.preview&&e&&hr(this,e)}}shouldUpdate(e){return Ri(e,this.hass,[this.entity])}render(){const e=this.entity?this.hass?.states[this.entity]:void 0;if(!this.hass||!e)return B;const t=e.attributes.temperature,i=!!this._action&&!this.preview;return F`
      <div
        class="weather"
        style=${ze({"--va-header-weather-icon-scale":cn(this.config.icon_size),"--va-header-weather-text-scale":cn(this.config.text_size)})}
        role=${i?"button":B}
        tabindex=${i?"0":B}
        @click=${this._tap}
        @keydown=${pr(this._tap)}
      >
        <ha-state-icon .hass=${this.hass} .stateObj=${e}></ha-state-icon>
        ${null!=t?F`<span class="temperature">
                ${o=this.hass.formatEntityAttributeValue(e,"temperature"),s=this.config.unit,"none"===s?ln(o):"degree"===s?`${ln(o)}°`:o}
              </span>`:B}
      </div>
    `;var o,s}get _action(){return Kr(this.device,this.weatherPath)}static{this.styles=r`
    :host {
      display: block;
    }
    .weather {
      display: flex;
      align-items: center;
      gap: var(--va-header-weather-gap, 0.3em);
      white-space: nowrap;
    }
    .weather[role='button'] {
      cursor: pointer;
    }
    /*
     * Both boxes are only as tall as what they show, so centring lines them up: the icon's
     * inline wrappers would otherwise sit on a text line (the header font's line height, with
     * room for descenders below the icon), and the temperature's line adds leading above it.
     */
    ha-state-icon {
      --mdc-icon-size: calc(var(--va-header-icon-size) * var(--va-header-weather-icon-scale, 1));
      --ha-icon-display: block;
      display: flex;
      line-height: 0;
    }
    .temperature {
      line-height: 1;
      font-size: calc(1em * var(--va-header-weather-text-scale, 1));
    }
  `}}e([ve({attribute:!1})],dn.prototype,"hass",void 0),e([ve({attribute:!1})],dn.prototype,"config",void 0),e([ve({attribute:!1})],dn.prototype,"entity",void 0),e([ve({attribute:!1})],dn.prototype,"device",void 0),e([ve({attribute:!1})],dn.prototype,"weatherPath",void 0),e([ve({type:Boolean})],dn.prototype,"preview",void 0),je("va-card-header-weather",dn);const hn=["full","panel","element"],pn=e=>"panel"===e||"element"===e?"center":"left";function un(e){return Zs(e)?{"--weather-align":js[e],"--weather-text-align":e}:{}}const mn={key:"",date:new Date(0)},gn={datetime:"",date:new Date(0)},vn=(e,t)=>Array.from({length:e},()=>t);class fn extends ns{constructor(){super(...arguments),this._unsubscribes=[]}get _layout(){const e=this.config?.layout;return"panel"===e||"element"===e?e:"full"}get _entityId(){return this.va?.config?.default?.weather_entity||void 0}get entities(){const e=this._entityId;return e?[e,"sun.sun"]:["sun.sun"]}connectedCallback(){super.connectedCallback(),this.hasUpdated&&this._subscribe()}disconnectedCallback(){super.disconnectedCallback(),this._unsubscribeForecast()}get _subscriptionKey(){const e=this._entityId;if("element"!==this._layout)return e&&this.hass?`${e}|${this._wantsHourly}`:void 0}get _wantsHourly(){return!!this.config.show_hourly&&"full"===this._layout}willUpdate(e){super.willUpdate(e),this.dataset.layout!==this._layout&&(this.dataset.layout=this._layout),this._seed()}updated(e){super.updated(e),this._subscriptionKey!==this._subscribedTo&&this._subscribe()}_plan(){const e=this._entityId,t=e?this.hass?.states[e]:void 0,i=function(e){const t=Number(e?.attributes.supported_features??0);return 1&t?"daily":4&t?"twice_daily":2&t?"hourly":void 0}(t);if(this.hass&&e&&i&&"element"!==this._layout)return{entityId:e,dayType:i,wantHourly:this._wantsHourly&&Br(t),timeZone:va(this.hass)}}_seed(){const e=this._subscriptionKey;if(e===this._seededFor)return;this._seededFor=e;const t=this._plan(),i=t&&Wr(t.entityId,t.dayType);this._days=i&&t?Ir(i,t.dayType,t.timeZone):void 0,this._hourly=t?.wantHourly?Wr(t.entityId,"hourly"):void 0}_subscribe(){this._unsubscribeForecast(),this._seed(),this._subscribedTo=this._subscriptionKey;const e=this._plan();if(!e)return;const{entityId:t,dayType:i,wantHourly:o,timeZone:s}=e,a=(e,i)=>this._unsubscribes.push(async function(e,t,i,o){return e.connection.subscribeMessage(e=>{const s=e.forecast??[];Fr.set(Ur(t,i),s),o(s)},{type:"weather/subscribe_forecast",forecast_type:i,entity_id:t})}(this.hass,t,e,i).catch(()=>{}));a(i,e=>{this._days=Ir(e,i,s),o&&"hourly"===i&&(this._hourly=e)}),o&&"hourly"!==i&&a("hourly",e=>this._hourly=e)}_unsubscribeForecast(){for(const e of this._unsubscribes)e.then(e=>e?.());this._unsubscribes=[],this._subscribedTo=void 0}render(){const e=this._entityId,t=e?this.hass?.states[e]:void 0;if(!this.hass||!t)return F`
        <div class="message">
          <ha-alert alert-type="warning">
            ${e?ao(this.hass,"widgets.weather.entity_not_found",{entity:e}):ao(this.hass,"widgets.weather.no_entity")}
          </ha-alert>
        </div>
      `;if("element"===this._layout)return this._renderElement(e);const i=this._plan(),o=Math.min(Math.max(Math.round(this.config.days??5),3),7),{today:s,days:a}=this._forecastDays(o),r=Math.min(Math.max(Math.round(this.config.hours??6),3),12),n=i?.wantHourly?function(e,t,i){const o=t.getTime()-t.getTime()%36e5;return e.map(e=>({...e,date:new Date(e.datetime)})).filter(e=>e.date.getTime()>=o).slice(0,i)}(this._hourly??[],new Date,r):[],l=!a.length&&!!i,c=!n.length&&!!i?.wantHourly,d=c?vn(r,gn):n,h=l?vn(o,mn):a,p="panel"===this._layout,u=this.config.show_background;return F`
      <div
        class=${ue({weather:!0,panel:p,"with-hourly":d.length>0,surface:!!u,solid:!!u&&pi(this.config.transparency)})}
        style=${ze({"--surface-background":u?hi(this.config.transparency):void 0,...un(this.config.align)})}
      >
        ${p?F`
                ${this._renderCurrent(t,s)}
                ${h.length?this._renderDayList(h,l):B}
              `:F`
                <div class="now">
                  ${this._renderCurrent(t,s)}
                  ${d.length?this._renderHourly(d,c):B}
                </div>
                ${h.length?this._renderForecast(h,l):B}
              `}
      </div>
    `}_renderElement(e){const t=this.config.show_background,i={type:"weather",unit:this.config.unit};return F`
      <div
        class=${ue({weather:!0,element:!0,surface:!!t,solid:!!t&&pi(this.config.transparency)})}
        style=${ze({"--surface-background":t?hi(this.config.transparency):void 0,...un(this.config.align),"--va-header-icon-size":Ut(this.config.icon_font_size),fontSize:Ut(this.config.temperature_font_size),fontWeight:Xt(this.config.temperature_font_weight)})}
      >
        <va-card-header-weather
          .hass=${this.hass}
          .config=${i}
          .entity=${e}
        ></va-card-header-weather>
      </div>
    `}_renderCurrent(e,t){const i=e.attributes,o="below_horizon"===this.hass.states["sun.sun"]?.state,s=e.state,a=e=>ao(this.hass,`widgets.weather.${e}`),r=t&&t.key===_a(new Date,va(this.hass))?t:void 0,n=this.config.show_details?[void 0!==i.apparent_temperature?{icon:"M15 13V5A3 3 0 0 0 9 5V13A5 5 0 1 0 15 13M12 4A1 1 0 0 1 13 5V8H11V5A1 1 0 0 1 12 4Z",label:a("feels_like"),value:this._temp(i.apparent_temperature)}:void 0,void 0!==i.humidity?{icon:"M12,3.25C12,3.25 6,10 6,14C6,17.32 8.69,20 12,20A6,6 0 0,0 18,14C18,10 12,3.25 12,3.25M14.47,9.97L15.53,11.03L9.53,17.03L8.47,15.97M9.75,10A1.25,1.25 0 0,1 11,11.25A1.25,1.25 0 0,1 9.75,12.5A1.25,1.25 0 0,1 8.5,11.25A1.25,1.25 0 0,1 9.75,10M14.25,14.5A1.25,1.25 0 0,1 15.5,15.75A1.25,1.25 0 0,1 14.25,17A1.25,1.25 0 0,1 13,15.75A1.25,1.25 0 0,1 14.25,14.5Z",label:a("humidity"),value:this.hass.formatEntityAttributeValue(e,"humidity")}:void 0,void 0!==i.wind_speed?{icon:$t,label:a("wind"),value:this.hass.formatEntityAttributeValue(e,"wind_speed")}:void 0].filter(e=>void 0!==e):[];return F`
      <div class="current">
        <div class="hero">
          <ha-svg-icon
            class="hero-icon cond-${s}"
            .path=${Dr(s,o)}
          ></ha-svg-icon>
          <div class="temperature">
            ${this._number(i.temperature)}<span class="unit"
              >${i.temperature_unit??"°"}</span
            >
          </div>
        </div>
        <div class="hero-text">
          <div class="condition">${this.hass.formatEntityState(e)}</div>
          <div class="meta">
            ${i.friendly_name??""}
            ${void 0!==r?.high?F`<span class="hilo">
                    ${a("high")} ${this._temp(r.high)} · ${a("low")} ${this._temp(r.low)}
                  </span>`:B}
          </div>
          ${n.length?F`<div class="details">
                  ${n.map(e=>F`<span class="detail" title=${e.label}>
                        <ha-svg-icon .path=${e.icon}></ha-svg-icon>${e.value}
                      </span>`)}
                </div>`:B}
        </div>
      </div>
    `}_renderTemps(e){return F`
      <div class="temps">
        <span class="high">${this._temp(e.high)}</span>
        <span class="low">${this._temp(e.low)}</span>
      </div>
    `}_renderPrecip(e){return F`
      <div class=${ue({precip:!0,hidden:!e})}>
        <ha-svg-icon .path=${"M12,3.77L11.25,4.61C11.25,4.61 9.97,6.06 8.68,7.94C7.39,9.82 6,12.07 6,14.23A6,6 0 0,0 12,20.23A6,6 0 0,0 18,14.23C18,12.07 16.61,9.82 15.32,7.94C14.03,6.06 12.75,4.61 12.75,4.61L12,3.77M12,6.9C12.44,7.42 12.84,7.85 13.68,9.07C14.89,10.83 16,13.07 16,14.23C16,16.45 14.22,18.23 12,18.23C9.78,18.23 8,16.45 8,14.23C8,13.07 9.11,10.83 10.32,9.07C11.16,7.85 11.56,7.42 12,6.9Z"}></ha-svg-icon>${Math.round(e??0)}%
      </div>
    `}_renderForecast(e,t=!1){return F`
      <div
        class=${ue({forecast:!0,placeholder:t})}
        style=${ze({"--days":String(e.length)})}
        aria-busy=${t?"true":B}
      >
        ${e.map(e=>F`
            <div class="day">
              <div class="day-name">${this._dayName(e)}</div>
              <ha-svg-icon
                class="day-icon cond-${e.condition??"unknown"}"
                .path=${Dr(e.condition)}
              ></ha-svg-icon>
              ${this._renderTemps(e)} ${this._renderPrecip(e.precipitation)}
            </div>
          `)}
      </div>
    `}_renderDayList(e,t=!1){return F`
      <div
        class=${ue({"day-list":!0,placeholder:t})}
        style=${ze({"--days":String(e.length)})}
        aria-busy=${t?"true":B}
      >
        ${e.map(e=>F`
            <div class="day-row">
              <div class="day-name">${this._dayName(e)}</div>
              <ha-svg-icon
                class="day-icon cond-${e.condition??"unknown"}"
                .path=${Dr(e.condition)}
              ></ha-svg-icon>
              ${this._renderPrecip(e.precipitation)} ${this._renderTemps(e)}
            </div>
          `)}
      </div>
    `}_renderHourly(e,t=!1){const i=ga(void 0,this.hass,this._locale,this.va?.config?.dashboard?.display_settings?.time_format),o=e.length>6?2:1,s=wa(this._locale,{timeZone:va(this.hass),hourCycle:i,hour:"h12"===i?"numeric":"2-digit",minute:"h12"===i?void 0:"2-digit"});return F`
      <div
        class=${ue({hourly:!0,placeholder:t})}
        aria-busy=${t?"true":B}
        style=${ze({"--columns":String(o),"--rows":String(Math.ceil(e.length/o))})}
      >
        ${e.map(e=>F`
            <div class="hour">
              <div class="hour-time">${s.format(e.date)}</div>
              <ha-svg-icon
                class="hour-icon cond-${e.condition??"unknown"}"
                .path=${Dr(e.condition,!1===e.is_daytime)}
              ></ha-svg-icon>
              <div class="hour-temp">${this._temp(e.temperature)}</div>
              ${this._renderPrecip(e.precipitation_probability)}
            </div>
          `)}
      </div>
    `}_forecastDays(e){const t=_a(new Date,va(this.hass)),i=this._days??[];return{today:i.find(e=>e.key===t),days:i.filter(e=>e.key>t).slice(0,e)}}get _locale(){return ua(this.hass?.locale?.language,this.hass?.language)}_number(e){const t=Number(e);return null==e||Number.isNaN(t)?"–":new Intl.NumberFormat(this._locale,{maximumFractionDigits:0}).format(t)}_temp(e){return null==e?"–":`${this._number(e)}°`}_dayName(e){return wa(this._locale,{weekday:"short",timeZone:va(this.hass)}).format(e.date)}static{this.styles=[ns.styles,gi,r`
      /*
       * The host is a size container: every size below is the smaller of a width share (cqw) and
       * a height share (cqh), so the widget fits its grid box (or the space under the header) on
       * any screen shape. Height budget, roughly: padding 6 (on a surface) + current conditions ~46 + gap 2 +
       * forecast ~44 (cqh).
       */
      :host {
        container-type: size;
        /*
         * Without a given height (masonry, editor preview) use a ratio, capped at the
         * height available. The explicit width matters: with a definite height and auto width,
         * aspect-ratio would derive the width from the height and leave it narrower than its box.
         * In a grid box the layout stretches it to the box instead.
         */
        width: 100%;
        aspect-ratio: var(--va-weather-aspect-ratio, 16 / 9);
        max-height: 100%;
        --weather-gap: min(2cqw, 2cqh);
        color: var(--primary-text-color);
      }
      /* A panel is portrait-shaped where nothing gives it a height. */
      :host([data-layout='panel']) {
        aspect-ratio: var(--va-weather-aspect-ratio, 3 / 4);
      }
      /* An element is wide and short, like the header it comes from. */
      /*
       * Not a size container in element mode: its sizes are cqi of the card (ha-card is the next
       * container), so the icon and temperature are the same size in any grid box, like the
       * header's.
       */
      :host([data-layout='element']) {
        aspect-ratio: var(--va-weather-aspect-ratio, 2 / 1);
        container-type: normal;
      }
      /*
       * The header weather element at the box's size: the header's icon / text ratio (0.7),
       * sized so icon + temperature (about 0.3 + 2.6 em of text) fit the width even at +50%.
       * Height budget: icon up to 60cqh (90 at +50%) inside the padding.
       */
      .weather.element {
        align-items: var(--weather-align, center);
        justify-content: center;
        /* Defaults (the options set them inline): the header's icon / text ratio, 0.7. */
        --va-header-icon-size: var(--va-weather-element-icon-size, 10cqi);
        font-size: var(--va-weather-element-font-size, 7cqi);
        /*
         * The header's gap (0.3em) is sized for header text; at this size it leaves a wide hole,
         * on top of the icon glyph's own side bearing (about 1/12 of the icon). A small gap
         * looks like one unit, as in the header.
         */
        --va-header-weather-gap: var(--va-weather-element-gap, 0.08em);
      }
      .weather {
        height: var(--va-item-height, 100%);
        max-height: var(--va-item-max-height, 100%);
        flex: none;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: var(--weather-gap);
        /*
         * Text lines are only as tall as their font, and there is no padding, so the content is
         * as tall as what it shows (an anchored item, or several in one box, then sit tight).
         */
        line-height: 1;
        overflow: var(--va-item-overflow, hidden);
      }
      /* On the background surface, room inside its edge. */
      .weather.surface {
        padding-block: var(--va-card-padding, min(3cqw, 3cqh));
        padding-inline: var(--va-weather-padding-inline, max(24px, min(5cqw, 8cqh)));
      }
      .weather.panel.surface {
        padding-inline: var(--va-weather-padding-inline, max(16px, min(6cqw, 4cqh)));
      }
      .weather.element.surface {
        padding-inline: var(--va-card-padding, min(3cqw, 3cqh));
      }
      .message {
        padding: 16px;
      }

      /* ---- Current conditions ---- */
      .now {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--weather-gap);
        min-height: 0;
        overflow: hidden;
      }
      /* Icon and temperature on top, the condition and details underneath. */
      .current {
        display: flex;
        flex-direction: column;
        align-items: var(--weather-align, flex-start);
        text-align: var(--weather-text-align, start);
        min-width: 0;
      }
      /* Without the hourly panel beside it, the current weather moves across the row. */
      .weather:not(.with-hourly) .now {
        justify-content: var(--weather-align, space-between);
      }
      .hero {
        display: flex;
        align-items: center;
        gap: min(2cqw, 3cqh);
      }
      .hero-icon {
        --mdc-icon-size: var(--va-weather-icon-size, min(16cqw, 24cqh));
        width: var(--mdc-icon-size);
        height: var(--mdc-icon-size);
        flex: none;
        filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.25));
      }
      .hero-text {
        min-width: 0;
        max-width: 100%;
      }
      .temperature {
        font-size: var(--va-weather-temp-font-size, max(24px, min(16cqw, 22cqh)));
        font-weight: var(--ha-font-weight-light, 300);
        line-height: 1;
        letter-spacing: -0.03em;
      }
      .unit {
        font-size: 0.35em;
        vertical-align: top;
        margin-inline-start: 0.1em;
        color: var(--secondary-text-color);
        letter-spacing: 0;
      }
      .condition {
        font-size: max(14px, min(4.5cqw, 6cqh));
        font-weight: var(--ha-font-weight-medium, 500);
        margin-top: 0.2em;
        white-space: nowrap;
        overflow: hidden;
        /* Cut off sideways only: descenders reach below a line height of 1. */
        overflow: clip visible;
        text-overflow: ellipsis;
      }
      .meta,
      .details {
        justify-content: var(--weather-align, flex-start);
        font-size: max(11px, min(2.6cqw, 4cqh));
        color: var(--secondary-text-color);
        margin-top: 0.3em;
        display: flex;
        flex-wrap: wrap;
        gap: 0.3em 1em;
      }
      .detail {
        display: inline-flex;
        align-items: center;
        gap: 0.25em;
        white-space: nowrap;
      }
      .detail ha-svg-icon {
        --mdc-icon-size: 1.1em;
      }

      /* ---- Hourly ---- */
      /* Beside the hourly panel the current conditions give up some width. */
      .with-hourly .hero-icon {
        --mdc-icon-size: var(--va-weather-icon-size, min(11cqw, 24cqh));
      }
      .with-hourly .temperature {
        font-size: var(--va-weather-temp-font-size, max(24px, min(10cqw, 22cqh)));
      }
      .with-hourly .current {
        flex: none;
        max-width: 45%;
      }
      /*
       * Hours run down one column, or two (first column first) when there are more than
       * MAX_SINGLE_COLUMN_HOURS; rows spread evenly over the height.
       */
      .hourly {
        flex: 1;
        align-self: stretch;
        min-width: 0;
        max-width: var(--va-weather-hourly-max-width, calc(var(--columns) * max(160px, 50cqh)));
        margin-inline-start: auto;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
        grid-template-rows: repeat(var(--rows), minmax(0, 1fr));
        grid-auto-flow: column;
        column-gap: min(3cqw, 4cqh);
        padding: min(1.5cqw, 2cqh) min(2.5cqw, 3cqh);
        border-radius: var(--ha-border-radius-xl, 16px);
        background: var(
          --va-weather-tile-background,
          rgba(var(--rgb-primary-text-color, 255, 255, 255), 0.08)
        );
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
      }
      .hour {
        display: flex;
        align-items: center;
        gap: min(1.2cqw, 1.8cqh);
        min-width: 0;
        min-height: 0;
        font-size: max(11px, min(2cqw, 4cqh));
        line-height: 1;
      }
      .hour-time {
        flex: none;
        min-width: 3.2em;
        color: var(--secondary-text-color);
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
      .hour-icon {
        --mdc-icon-size: max(16px, min(3.2cqw, 6cqh));
        width: var(--mdc-icon-size);
        height: var(--mdc-icon-size);
        flex: none;
      }
      .hour-temp {
        font-size: 1.15em;
        font-weight: var(--ha-font-weight-medium, 500);
        font-variant-numeric: tabular-nums;
      }
      .hour .precip {
        margin-inline-start: auto;
        font-size: 0.9em;
      }

      /* Space held for a forecast that hasn't arrived yet: empty tiles, no content. */
      .placeholder .day > *,
      .placeholder .hour > * {
        visibility: hidden;
      }

      /* ---- Forecast ---- */
      /*
       * Tiles share the full width equally, up to a maximum tied to the height so they stay
       * tile-shaped on very wide screens; the row is then centred.
       */
      .forecast {
        --tile-gap: min(1.5cqw, 1.5cqh);
        --tile-max: var(--va-weather-day-max-width, max(140px, 40cqh));
        flex: none;
        display: grid;
        grid-template-columns: repeat(var(--days), minmax(0, 1fr));
        gap: var(--tile-gap);
        width: min(100%, calc(var(--days) * var(--tile-max) + (var(--days) - 1) * var(--tile-gap)));
        align-self: center;
      }
      .day {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: min(1cqw, 1.2cqh);
        padding: min(2cqw, 2.2cqh) min(1cqw, 1.2cqh);
        border-radius: var(--ha-border-radius-xl, 16px);
        background: var(
          --va-weather-tile-background,
          rgba(var(--rgb-primary-text-color, 255, 255, 255), 0.08)
        );
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        min-width: 0;
      }
      .day-name {
        font-size: max(13px, min(3.4cqw, 6cqh));
        font-weight: var(--ha-font-weight-medium, 500);
        line-height: 1;
        white-space: nowrap;
        overflow: hidden;
        /* Cut off sideways only: descenders reach below a line height of 1. */
        overflow: clip visible;
        text-overflow: ellipsis;
        max-width: 100%;
      }
      .day-icon {
        --mdc-icon-size: max(24px, min(9cqw, 13cqh));
        width: var(--mdc-icon-size);
        height: var(--mdc-icon-size);
      }
      /*
       * The high stands out (primary text: white over the View Assist background); the low is
       * smaller and muted.
       */
      .temps {
        display: flex;
        align-items: baseline;
        gap: 0.4em;
        font-size: max(12px, min(2.8cqw, 5cqh));
        line-height: 1;
        font-variant-numeric: tabular-nums;
      }
      .high {
        font-size: 1.5em;
        font-weight: var(--ha-font-weight-medium, 500);
        color: var(--primary-text-color);
      }
      .low {
        color: var(--secondary-text-color);
        opacity: 0.8;
      }
      .precip {
        display: inline-flex;
        align-items: center;
        gap: 0.15em;
        font-size: max(10px, min(2cqw, 4cqh));
        line-height: 1;
        color: var(--va-weather-rain-color, #64b5f6);
      }
      .precip.hidden {
        visibility: hidden;
      }
      .precip ha-svg-icon {
        --mdc-icon-size: 1em;
      }

      /* ---- Condition colours ---- */
      .cond-sunny {
        color: var(--va-weather-sunny-color, #fdb813);
      }
      .cond-clear-night {
        color: var(--va-weather-night-color, #c5cae9);
      }
      .cond-partlycloudy {
        color: var(--va-weather-partlycloudy-color, #ffd54f);
      }
      .cond-cloudy {
        color: var(--va-weather-cloudy-color, #b0bec5);
      }
      .cond-fog {
        color: var(--va-weather-fog-color, #cfd8dc);
      }
      .cond-rainy,
      .cond-snowy-rainy {
        color: var(--va-weather-rainy-color, #64b5f6);
      }
      .cond-pouring {
        color: var(--va-weather-pouring-color, #42a5f5);
      }
      .cond-lightning,
      .cond-lightning-rainy {
        color: var(--va-weather-lightning-color, #ffca28);
      }
      .cond-snowy,
      .cond-hail {
        color: var(--va-weather-snowy-color, #e3f2fd);
      }
      .cond-windy,
      .cond-windy-variant {
        color: var(--va-weather-windy-color, #80cbc4);
      }
      .cond-exceptional {
        color: var(--va-weather-exceptional-color, var(--error-color, #ef5350));
      }

      /* ---- Panel layout ---- */
      /*
       * Height budget, roughly: padding 6 + icon/temperature 16 + condition 5 + meta and details
       * 8 + gap 2 + day list (the rest, rows up to 18cqw each) (cqh).
       */
      .panel .current {
        flex: none;
        align-items: var(--weather-align, center);
        text-align: var(--weather-text-align, center);
      }
      .panel .hero-icon {
        --mdc-icon-size: var(--va-weather-icon-size, min(24cqw, 16cqh));
      }
      .panel .temperature {
        font-size: var(--va-weather-temp-font-size, max(24px, min(20cqw, 14cqh)));
      }
      .panel .condition {
        font-size: max(14px, min(6cqw, 4.5cqh));
      }
      .panel .meta,
      .panel .details {
        justify-content: var(--weather-align, center);
        font-size: max(11px, min(3.8cqw, 2.8cqh));
      }
      /* Rows share the height evenly, up to a comfortable maximum; the list is then centred. */
      .day-list {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-rows: repeat(
          var(--days),
          minmax(0, var(--va-weather-row-max, max(40px, 18cqw)))
        );
        align-content: center;
      }
      .day-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(3.4em, 1fr) minmax(5em, auto);
        align-items: center;
        column-gap: min(3cqw, 2cqh);
        min-height: 0;
        overflow: hidden;
        font-size: max(13px, min(5cqw, 3.8cqh));
        line-height: 1;
        font-variant-numeric: tabular-nums;
        border-bottom: 1px solid rgba(var(--rgb-primary-text-color, 255, 255, 255), 0.12);
      }
      .day-row:last-child {
        border-bottom: none;
      }
      .day-row .day-name {
        font-size: 1.15em;
      }
      .day-row .day-icon {
        --mdc-icon-size: max(24px, min(11cqw, 8cqh));
      }
      .day-row .precip {
        font-size: 0.8em;
        justify-self: center;
      }
      .day-row .temps {
        font-size: 1em;
        justify-content: flex-end;
      }
      .placeholder .day-row > * {
        visibility: hidden;
      }

      /* Narrow: the hourly panel moves under the current conditions. */
      @container (max-width: 480px) {
        .now {
          flex-direction: column;
          align-items: flex-start;
        }
        .with-hourly .current {
          max-width: none;
        }
        .hourly {
          width: 100%;
          max-width: none;
          margin-inline-start: 0;
          align-self: auto;
        }
      }
    `]}}e([fe()],fn.prototype,"_days",void 0),e([fe()],fn.prototype,"_hourly",void 0);const wn=ls({type:"weather",element:"va-card-widget-weather",icon:At,defaults:{layout:"full",days:5,show_details:!0,show_hourly:!1,hours:6,unit:"full",show_background:!1,transparency:0},stub:{type:"weather"},describe:(e,t)=>e(`options.layout.${t.layout??"full"}`),validate(e){if(void 0!==e.layout&&!hn.includes(e.layout))throw new Error(`weather: layout must be one of ${hn.join(", ")}`);ui("weather",e.transparency),$i({unit:e.unit},"weather");for(const t of["icon_font_size","temperature_font_size"]){const i=e[t];if(void 0!==i&&""!==i&&!Ft(i))throw new Error(`weather: ${t} must be a number (px) or a size such as 6rem or 10cqi`)}const t=e.temperature_font_weight;if(void 0!==t&&""!==t&&!Qt(t))throw new Error("weather: temperature_font_weight must be one of thin, light, regular, medium, bold, ...");Fs(e.align,"weather")},normalize(e){const t={...e};return delete t.entity,delete t.icon_size,delete t.text_size,"element"===t.layout?(delete t.days,delete t.show_details,delete t.show_hourly,delete t.hours):(delete t.unit,delete t.icon_font_size,delete t.temperature_font_size,delete t.temperature_font_weight),"panel"===t.layout&&(delete t.show_hourly,delete t.hours),t.show_background||delete t.transparency,t.align===pn(t.layout)&&delete t.align,t},schema:(e,t,i,o)=>[Jt("layout",[{...Is(i),default:pn(t.layout)}]),Jt("style",[li("layout",hn.map(t=>({value:t,label:e(`options.layout.${t}`)}))),..."element"===t.layout?[Ai(e,o),{name:"icon_font_size",selector:{text:{}}},{name:"",type:"grid",schema:[{name:"temperature_font_size",selector:{text:{}}},{name:"temperature_font_weight",selector:Gt(i)}]}]:[],{name:"",type:"grid",schema:[{name:"show_background",selector:{boolean:{}}},...t.show_background?[{name:"transparency",selector:mi}]:[]]}]),Jt("settings","element"===t.layout?[]:[{name:"days",selector:{number:{min:3,max:7,step:1,mode:"slider"}}},{name:"show_details",selector:{boolean:{}}},..."panel"!==t.layout?[{name:"",type:"grid",schema:[{name:"show_hourly",selector:{boolean:{}}},...t.show_hourly?[{name:"hours",selector:{number:{min:3,max:12,step:1,mode:"slider"}}}]:[]]}]:[]])]},fn),bn=[Za,wn,Hr,Rr,ia,dr,ca,us],yn=new Map(bn.map(e=>[e.type,e])),_n=e=>yn.get(e);function xn(e,t){const i=_n(t.type);if(!i)return t.type;const o=ro(e,`widgets.${t.type}`);return ds(t)?i.describe?.(o,{...i.defaults,...t})??o("name"):o("name")}const An=(e,t,i)=>Math.min(Math.max(e,t),i);function $n(e,t){const i=t.reduce((e,t)=>e+t,0);let o=0;for(let s=0;s<t.length;s++)if(o+=t[s]/i,e<o)return s+1;return t.length}function kn(e,t,i,o,s){return{...e,row:An(t,1,o-e.rowSpan+1),column:An(i,1,s-e.columnSpan+1)}}function Cn(e,t,i,o,s,a){const r=e.row+e.rowSpan-1,n=e.column+e.columnSpan-1;switch(t){case"s":return{...e,rowSpan:An(i,e.row,s)-e.row+1};case"e":return{...e,columnSpan:An(o,e.column,a)-e.column+1};case"n":{const t=An(i,1,r);return{...e,row:t,rowSpan:r-t+1}}case"w":{const t=An(o,1,n);return{...e,column:t,columnSpan:n-t+1}}}}function Hn(e,t){const i={...t,row:e.row,column:e.column};return delete i.row_span,delete i.column_span,e.rowSpan>1&&(i.row_span=e.rowSpan),e.columnSpan>1&&(i.column_span=e.columnSpan),i}const Vn=(e,t)=>!!e&&!!t&&e.row===t.row&&e.column===t.column&&e.rowSpan===t.rowSpan&&e.columnSpan===t.columnSpan,Mn=["n","e","s","w"];class Ln extends ce{constructor(){super(...arguments),this.widgets=[],this.index=0}_size(){return Qi(this.layout??{})}get _placement(){return this.widgets[this.index]?.placement}_areas(){return Yi([...this.widgets].map(e=>e.placement),this.layout??{})}render(){if(!this.layout)return B;const e=(e,t)=>ao(this.hass,`layouts.grid.placement.${e}`,t),{columns:t,rows:i}=this._size(),o=Ji(this.layout.column_widths,t)??Xi(t),s=Ji(this.layout.row_heights,i)??Xi(i),a=e=>e.map(e=>`minmax(0, ${e}fr)`).join(" "),r=this._areas(),n=r.find(e=>e.index===this.index),l=this._preview??n,c=!this._placement||void 0===this._placement.row,d=this.widgets[this.index]?xn(this.hass,this.widgets[this.index]):"",h=e=>({gridRow:`${e.row} / span ${e.rowSpan}`,gridColumn:`${e.column} / span ${e.columnSpan}`});return F`
      <div
        class="frame"
        style=${ze({"--columns":a(o),"--rows":a(s)})}
      >
        ${Array.from({length:i},(i,o)=>Array.from({length:t},(t,i)=>F`<button
                class="cell"
                data-row=${o+1}
                data-column=${i+1}
                aria-label=${e("box_label",{row:o+1,column:i+1})}
                style=${ze({gridRow:String(o+1),gridColumn:String(i+1)})}
                @click=${()=>this._placeAt(o+1,i+1)}
              ></button>`))}
        ${r.filter(e=>e.index!==this.index).map(e=>F`<div class="other" style=${ze(h(e))}>
                <span>${xn(this.hass,this.widgets[e.index])}</span>
              </div>`)}
        ${l?F`<div
                class="current ${this._preview?"dragging":""}"
                role="group"
                tabindex="0"
                aria-label=${`${d}: ${this._describe(l,e)}`}
                style=${ze(h(l))}
                @pointerdown=${e=>this._startDrag(e)}
                @keydown=${this._onKeyDown}
              >
                <span class="name">${d}</span>
                ${Mn.map(e=>F`<span
                      class="handle ${e}"
                      data-edge=${e}
                      @pointerdown=${t=>this._startDrag(t,e)}
                    ></span>`)}
              </div>`:B}
      </div>
      <div class="status">
        <span class="secondary">
          ${l?c&&!this._preview?e("automatic_at",{position:this._describe(l,e)}):this._describe(l,e):e("no_room")}
        </span>
        ${c?B:F`<button class="automatic" @click=${this._makeAutomatic}>
                ${e("make_automatic")}
              </button>`}
      </div>
      <p class="secondary help">${e("grid_help")}</p>
    `}_describe(e,t){return t("area",{row:e.row,column:e.column,columns:e.columnSpan,rows:e.rowSpan})}_own(){return this._areas().find(e=>e.index===this.index)}_save(e){this._placement?.row&&Vn(e,this._own())||Eo(this,"placement-changed",{placement:Hn(e,this._placement)})}_placeAt(e,t){const{columns:i,rows:o}=this._size(),s=this._own()??{row:e,column:t,rowSpan:1,columnSpan:1};this._save(kn(s,e,t,o,i))}_makeAutomatic(){const e={...this._placement};delete e.row,delete e.column,delete e.row_span,delete e.column_span,Eo(this,"placement-changed",{placement:Object.keys(e).length?e:void 0})}_boxAt(e){const t=this._frame;if(!t?.width||!t.height||!this.layout)return;const{columns:i,rows:o}=this._size(),s=Ji(this.layout.column_widths,i)??Xi(i),a=Ji(this.layout.row_heights,o)??Xi(o);return{column:$n(An((e.clientX-t.left)/t.width,0,.9999),s),row:$n(An((e.clientY-t.top)/t.height,0,.9999),a)}}_startDrag(e,t){const i=this._own(),o=this.shadowRoot?.querySelector(".frame");if(!i||!o)return;e.preventDefault(),e.stopPropagation(),this._frame=o.getBoundingClientRect();const s=this._boxAt(e);if(!s)return;const a=s.row-i.row,r=s.column-i.column,{columns:n,rows:l}=this._size(),c=e.currentTarget;c.setPointerCapture?.(e.pointerId);const d=e=>{const o=this._boxAt(e);o&&(this._preview=t?Cn(i,t,o.row,o.column,l,n):kn(i,o.row-a,o.column-r,l,n))},h=()=>{c.removeEventListener("pointermove",d),c.removeEventListener("pointerup",h),c.removeEventListener("pointercancel",h);const e=this._preview;this._preview=void 0,e&&!Vn(e,i)&&this._save(e)};c.addEventListener("pointermove",d),c.addEventListener("pointerup",h),c.addEventListener("pointercancel",h)}_onKeyDown(e){const t=this._own(),i={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];if(!t||!i)return;e.preventDefault();const{columns:o,rows:s}=this._size(),a=e.shiftKey?i[0]?Cn(t,"s",t.row+t.rowSpan-1+i[0],t.column,s,o):Cn(t,"e",t.row,t.column+t.columnSpan-1+i[1],s,o):kn(t,t.row+i[0],t.column+i[1],s,o);Vn(a,t)||this._save(a)}static{this.styles=r`
    :host {
      display: block;
    }
    .secondary {
      color: var(--secondary-text-color);
      font-size: var(--ha-font-size-s, 12px);
    }
    /* The card is usually a landscape wall display. */
    .frame {
      position: relative;
      display: grid;
      grid-template-columns: var(--columns);
      grid-template-rows: var(--rows);
      aspect-ratio: 16 / 9;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      overflow: hidden;
      background: var(--secondary-background-color);
      user-select: none;
    }
    .cell {
      border: none;
      border-right: 1px dashed var(--divider-color);
      border-bottom: 1px dashed var(--divider-color);
      background: none;
      padding: 0;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    .cell:hover {
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.08);
    }
    .cell:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }
    .other,
    .current {
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 0;
      min-height: 0;
      margin: 4px;
      padding: 2px 8px;
      box-sizing: border-box;
      border-radius: 6px;
      overflow: hidden;
      font-size: var(--ha-font-size-s, 12px);
    }
    .other {
      background: rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.06);
      border: 1px solid var(--divider-color);
      color: var(--secondary-text-color);
      pointer-events: none;
    }
    .other span,
    .name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .current {
      position: relative;
      z-index: 1;
      background:
        linear-gradient(
          rgba(var(--rgb-primary-color, 3, 169, 244), 0.25),
          rgba(var(--rgb-primary-color, 3, 169, 244), 0.25)
        ),
        var(--card-background-color, #fff);
      border: 2px solid var(--primary-color);
      color: var(--primary-text-color);
      font-weight: var(--ha-font-weight-medium, 500);
      cursor: grab;
      touch-action: none;
      outline: none;
      transition: box-shadow 0.15s;
    }
    .current.dragging {
      cursor: grabbing;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
    }
    .current:focus-visible {
      box-shadow: 0 0 0 3px rgba(var(--rgb-primary-color, 3, 169, 244), 0.4);
    }
    /* Edge handles: a wide hit area, a short bar in the middle of each edge. */
    .handle {
      position: absolute;
      touch-action: none;
    }
    .handle::after {
      content: '';
      position: absolute;
      border-radius: 2px;
      background: var(--primary-color);
    }
    .handle.n,
    .handle.s {
      left: 0;
      right: 0;
      height: 14px;
      cursor: row-resize;
    }
    .handle.n {
      top: -2px;
    }
    .handle.s {
      bottom: -2px;
    }
    .handle.n::after,
    .handle.s::after {
      left: calc(50% - 12px);
      width: 24px;
      height: 4px;
    }
    .handle.n::after {
      top: 2px;
    }
    .handle.s::after {
      bottom: 2px;
    }
    .handle.e,
    .handle.w {
      top: 0;
      bottom: 0;
      width: 14px;
      cursor: col-resize;
    }
    .handle.e {
      right: -2px;
    }
    .handle.w {
      left: -2px;
    }
    .handle.e::after,
    .handle.w::after {
      top: calc(50% - 12px);
      width: 4px;
      height: 24px;
    }
    .handle.e::after {
      right: 2px;
    }
    .handle.w::after {
      left: 2px;
    }
    .status {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-height: 32px;
      margin-top: 8px;
    }
    .automatic {
      border: none;
      background: none;
      padding: 4px 8px;
      color: var(--primary-color);
      font: inherit;
      font-size: var(--ha-font-size-m, 14px);
      cursor: pointer;
      border-radius: 4px;
    }
    .automatic:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    .help {
      margin: 4px 0 0;
    }
  `}}e([ve({attribute:!1})],Ln.prototype,"hass",void 0),e([ve({attribute:!1})],Ln.prototype,"layout",void 0),e([ve({attribute:!1})],Ln.prototype,"widgets",void 0),e([ve({attribute:!1})],Ln.prototype,"index",void 0),e([fe()],Ln.prototype,"_preview",void 0),je("va-card-placement-grid",Ln);const zn=r`
  .placement + .placement-choice,
  .placement-choice + .placement-choice {
    margin-top: 16px;
  }
  .placement {
    display: block;
  }
`;function Sn(e,t,i,o,s,a,r){return t?.placement&&i?F`
    <div class="group" id="group-layout">
      <div class="group-title">${ao(e,"editor.sections.layout")}</div>
      ${function(e,t,i,o,s,a){const r=t?.placement;if(!r||!i)return B;const n=`layouts.${t.type}.placement`,l=ro(e,n),c=r.toForm(o.placement,i),d=e=>{const t={...o},a=r.fromForm({...c,...e},i);a?t.placement=a:delete t.placement,s(t)},h=r.editorElement?Pe`<${qe(r.editorElement)}
        class="placement"
        .hass=${e}
        .layout=${i}
        .widgets=${a?.widgets??[o]}
        .index=${a?.index??0}
        @placement-changed=${e=>{e.stopPropagation(),(e=>{const t={...o};e?t.placement=e:delete t.placement,s(t)})(e.detail.placement)}}
      ></${qe(r.editorElement)}>`:void 0;return F`
    ${h??F`<ha-form
        class="placement"
        .hass=${e}
        .data=${c}
        .schema=${r.schema(l,i,c)}
        .computeLabel=${t=>ao(e,`${n}.fields.${t.name}`)}
        .computeHelper=${t=>so(e,`${n}.helpers.${t.name}`)}
        @value-changed=${e=>{e.stopPropagation(),d(e.detail.value)}}
      ></ha-form>`}
    ${(r.iconChoices?.(l,i)??[]).map(t=>F`
        <va-card-icon-radio
          class="placement-choice"
          data-name=${t.name}
          .label=${ao(e,`${n}.fields.${t.name}`)}
          .options=${t.options}
          .value=${String(c[t.name]??"")}
          @icon-radio-changed=${e=>{e.stopPropagation(),d({[t.name]:e.detail.value})}}
        ></va-card-icon-radio>
      `)}
  `}(e,t,i,o,s,a)} ${r??B}
    </div>
  `:B}class En extends ce{constructor(){super(...arguments),this._open=!1,this._ready=!!customElements.get("hui-card-picker")}async open(){this._open=!0,this._ready||customElements.whenDefined("hui-card-picker").then(()=>this._ready=!0),await this.updateComplete;const e=this._dialog;e&&!e.open&&("function"==typeof e.showModal?e.showModal():e.setAttribute("open",""))}close(){const e=this._dialog;e?.open&&"function"==typeof e.close?e.close():e?.removeAttribute("open"),this._open=!1}render(){const e=e=>ao(this.hass,`widgets.card.${e}`);return F`
      <dialog
        aria-labelledby="title"
        @close=${()=>this._open=!1}
        @click=${this._backdropClick}
      >
        <div class="header">
          <span id="title" class="title">${e("add_title")}</span>
          <ha-icon-button
            class="close"
            .label=${ao(this.hass,"editor.close")}
            .path=${nt}
            @click=${this.close}
          ></ha-icon-button>
        </div>
        <div class="content">
          ${this._open?this._ready?F`<hui-card-picker
                    .hass=${this.hass}
                    .lovelace=${this.lovelace}
                    @config-changed=${this._picked}
                  ></hui-card-picker>`:F`<ha-alert alert-type="info">${e("loading")}</ha-alert>`:B}
        </div>
      </dialog>
    `}_backdropClick(e){if(e.target!==this._dialog)return;const t=this._dialog.getBoundingClientRect();e.clientX>=t.left&&e.clientX<=t.right&&e.clientY>=t.top&&e.clientY<=t.bottom||this.close()}_picked(e){e.stopPropagation();const t=e.detail?.config;t?.type&&(this.close(),Eo(this,"card-picked",{config:t}))}static{this.styles=r`
    dialog {
      width: min(92vw, 1100px);
      max-width: none;
      height: min(88vh, 900px);
      max-height: none;
      padding: 0;
      border: none;
      border-radius: var(--ha-dialog-border-radius, 24px);
      background: var(--ha-dialog-surface-background, var(--card-background-color, #fff));
      color: var(--primary-text-color);
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
      overflow: hidden;
    }
    dialog[open] {
      display: flex;
      flex-direction: column;
    }
    dialog::backdrop {
      background: var(--ha-dialog-scrim-color, rgba(0, 0, 0, 0.55));
    }
    .header {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 12px 12px 8px 24px;
      border-bottom: 1px solid var(--divider-color);
    }
    .title {
      font-size: var(--ha-font-size-xl, 20px);
      font-weight: var(--ha-font-weight-normal, 400);
    }
    .close {
      color: var(--secondary-text-color);
    }
    .content {
      flex: 1;
      min-height: 0;
      overflow: auto;
      padding: 16px 24px 24px;
    }
  `}}function qn(e,t,i,o){return F`
    <div class="sub-header">
      <ha-icon-button
        .label=${ao(t,"editor.back")}
        .path=${ot}
        @click=${()=>Eo(e,"go-back",void 0)}
      ></ha-icon-button>
      ${o.path?F`<ha-svg-icon .path=${o.path}></ha-svg-icon>`:F`<ha-icon .icon=${o.name}></ha-icon>`}
      <span class="sub-title">${i}</span>
    </div>
  `}e([ve({attribute:!1})],En.prototype,"hass",void 0),e([ve({attribute:!1})],En.prototype,"lovelace",void 0),e([fe()],En.prototype,"_open",void 0),e([fe()],En.prototype,"_ready",void 0),e([we("dialog")],En.prototype,"_dialog",void 0),je("va-card-picker-dialog",En);const Tn=r`
  .sub-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 16px;
  }
  .sub-header ha-svg-icon,
  .sub-header ha-icon {
    color: var(--secondary-text-color);
  }
  .sub-title {
    font-size: var(--ha-font-size-l, 16px);
    font-weight: var(--ha-font-weight-medium, 500);
  }
`;class Pn extends ce{constructor(){super(...arguments),this.slots=[],this.widgets=[],this.index=0,this._guiMode=!0,this._guiModeAvailable=!0,this._ready=!1,this._toggleMode=()=>{this._cardEditor?.toggleMode()},this._openPicker=()=>{this._pickerDialog?.open()}}connectedCallback(){super.connectedCallback();const e=["hui-card-element-editor"];this._ready=e.every(e=>customElements.get(e)),this._ready||Promise.all(e.map(e=>customElements.whenDefined(e))).then(()=>this._ready=!0)}_t(e){return ao(this.hass,`widgets.card.${e}`)}render(){if(!this.hass||!this.config)return B;const e=this.config.card,t=e?`${this._t("name")}: ${hs(e)}`:this._t("choose");return F`
      ${qn(this,this.hass,t,{path:us.icon})}
      ${Sn(this.hass,this.layoutDef,this.layout,this.config,e=>this._emit(e),{widgets:this.widgets,index:this.index})}
      <div class="group" id="group-style">
        <div class="group-title">${ao(this.hass,"editor.sections.style")}</div>
        <div class="group-help">${this._t("sections.style.help")}</div>
        ${this._renderOptions()}
      </div>
      <div class="group" id="group-settings">
        <div class="group-title">${ao(this.hass,"editor.sections.settings")}</div>
        <div class="group-help">${this._t("sections.settings.help")}</div>
        ${this._ready?e?this._renderCardEditor(e):F`<div class="choose">
                  <p class="secondary">${this._t("not_selected")}</p>
                  <ha-button class="choose-card" @click=${this._openPicker}>
                    <ha-svg-icon slot="start" .path=${"M11.5 16C12.37 16 13.19 15.74 13.88 15.3L16.32 17.74L17.74 16.32L15.3 13.89C15.74 13.19 16 12.38 16 11.5C16 9 14 7 11.5 7S7 9 7 11.5 9 16 11.5 16M11.5 9C12.88 9 14 10.12 14 11.5S12.88 14 11.5 14 9 12.88 9 11.5 10.12 9 11.5 9M20 4H4C2.9 4 2 4.9 2 6V18C2 19.1 2.9 20 4 20H20C21.1 20 22 19.1 22 18V6C22 4.9 21.1 4 20 4M20 18H4V6H20V18Z"}></ha-svg-icon>
                    ${this._t("choose")}
                  </ha-button>
                </div>`:F`<ha-alert alert-type="info">${this._t("loading")}</ha-alert>`}
      </div>
      <va-card-picker-dialog
        .hass=${this.hass}
        .lovelace=${this.lovelace}
        @card-picked=${this._cardPicked}
      ></va-card-picker-dialog>
    `}_renderOptions(){const e=[...this.slots.length>1?[{name:"slot",selector:{select:{mode:"dropdown",options:[...this.slots]}}}]:[],{name:"transparency",selector:{number:{min:0,max:ci,step:5,mode:"slider",unit_of_measurement:"%"}}},{name:"scale",selector:{number:{min:25,max:200,step:5,mode:"slider",unit_of_measurement:"%"}}},{name:"show_border",selector:{boolean:{}}}];return F`
      <ha-form
        .hass=${this.hass}
        .data=${{slot:this.config.slot??this.slots[0],transparency:this.config.transparency??0,scale:this.config.scale??100,show_border:this.config.show_border??!0}}
        .schema=${e}
        .computeLabel=${e=>"slot"===e.name?ao(this.hass,"editor.slot"):this._t(`fields.${e.name}`)}
        .computeHelper=${e=>so(this.hass,`widgets.card.helpers.${e.name}`)}
        @value-changed=${this._optionsChanged}
      ></ha-form>
    `}_optionsChanged(e){e.stopPropagation();const{slot:t,transparency:i,scale:o,show_border:s}=e.detail.value,a={...this.config,slot:t,transparency:i,scale:o,show_border:s};void 0!==o&&100!==o||delete a.scale,this.slots.length&&t!==this.slots[0]||delete a.slot,i||delete a.transparency,!1!==s&&delete a.show_border,this._emit(jt(a))}_renderCardEditor(e){return F`
      <div class="toolbar">
        <ha-button class="change-type" @click=${this._openPicker}>
          <ha-svg-icon slot="start" .path=${vt}></ha-svg-icon>
          ${this._t("change_type")}
        </ha-button>
        <ha-button .disabled=${!this._guiModeAvailable} @click=${this._toggleMode}>
          <ha-svg-icon
            slot="start"
            .path=${this._guiMode?lt:pt}
          ></ha-svg-icon>
          ${this._t(this._guiMode?"show_code":"show_visual")}
        </ha-button>
      </div>
      <hui-card-element-editor
        .hass=${this.hass}
        .lovelace=${this.lovelace}
        .value=${e}
        @config-changed=${this._cardChanged}
        @GUImode-changed=${this._guiModeChanged}
      ></hui-card-element-editor>
    `}_cardPicked(e){e.stopPropagation(),this._guiMode=!0,this._emit({...this.config,card:e.detail.config})}_cardChanged(e){e.stopPropagation(),void 0!==e.detail.guiModeAvailable&&(this._guiModeAvailable=e.detail.guiModeAvailable),this._emit({...this.config,card:e.detail.config})}_guiModeChanged(e){e.stopPropagation(),this._guiMode=e.detail.guiMode,this._guiModeAvailable=e.detail.guiModeAvailable}_emit(e){Eo(this,"widget-config-changed",{config:e})}static{this.styles=[fs,gs,zn,Tn,r`
      .choose {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        margin-top: 8px;
      }
      .choose p {
        margin: 0;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 12px;
      }
      ha-form {
        display: block;
        margin-bottom: 12px;
      }
    `]}}e([ve({attribute:!1})],Pn.prototype,"hass",void 0),e([ve({attribute:!1})],Pn.prototype,"lovelace",void 0),e([ve({attribute:!1})],Pn.prototype,"config",void 0),e([ve({attribute:!1})],Pn.prototype,"slots",void 0),e([ve({attribute:!1})],Pn.prototype,"layoutDef",void 0),e([ve({attribute:!1})],Pn.prototype,"layout",void 0),e([ve({attribute:!1})],Pn.prototype,"widgets",void 0),e([ve({attribute:!1})],Pn.prototype,"index",void 0),e([fe()],Pn.prototype,"_guiMode",void 0),e([fe()],Pn.prototype,"_guiModeAvailable",void 0),e([fe()],Pn.prototype,"_ready",void 0),e([we("hui-card-element-editor")],Pn.prototype,"_cardEditor",void 0),e([we("va-card-picker-dialog")],Pn.prototype,"_pickerDialog",void 0),je("va-card-card-item-editor",Pn);class Nn extends ce{constructor(){super(...arguments),this.items=[],this.emptyText="",this.fixed=!1}render(){if(!this.items.length)return this.emptyText?F`<p class="secondary empty">${this.emptyText}</p>`:B;const e=e=>ao(this.hass,`editor.${e}`),t=this.items.length-1;return F`
      <div class="items">
        ${this.items.map((i,o)=>F`
            <div class="item ${!1===i.shown?"off":""}">
              <button
                class="open"
                aria-label=${`${e("edit")}: ${i.name}`}
                ?disabled=${!1===i.editable}
                @click=${()=>Eo(this,"item-edit",{index:o})}
              >
                ${i.iconPath?F`<ha-svg-icon class="icon" .path=${i.iconPath}></ha-svg-icon>`:i.icon?F`<ha-icon class="icon" .icon=${i.icon}></ha-icon>`:B}
                <span class="info">
                  <span class="name">${i.name}</span>
                  ${i.description?F`<span class="secondary">${i.description}</span>`:B}
                </span>
              </button>
              ${void 0===i.shown?B:F`<ha-switch
                      .checked=${i.shown}
                      aria-label=${`${e("show")}: ${i.name}`}
                      @change=${e=>Eo(this,"item-toggled",{index:o,shown:e.target.checked})}
                    ></ha-switch>`}
              ${this.fixed?B:F`
                      <ha-icon-button
                        .label=${e("move_up")}
                        .path=${"M13,20H11V8L5.5,13.5L4.08,12.08L12,4.16L19.92,12.08L18.5,13.5L13,8V20Z"}
                        .disabled=${0===o}
                        @click=${()=>Eo(this,"item-moved",{from:o,to:o-1})}
                      ></ha-icon-button>
                      <ha-icon-button
                        .label=${e("move_down")}
                        .path=${"M11,4H13V16L18.5,10.5L19.92,11.92L12,19.84L4.08,11.92L5.5,10.5L11,16V4Z"}
                        .disabled=${o===t}
                        @click=${()=>Eo(this,"item-moved",{from:o,to:o+1})}
                      ></ha-icon-button>
                      <ha-icon-button
                        .label=${e("remove")}
                        .path=${ct}
                        @click=${()=>Eo(this,"item-removed",{index:o})}
                      ></ha-icon-button>
                    `}
              ${!1===i.editable?F`<span class="chevron-space"></span>`:F`<ha-svg-icon
                      class="chevron"
                      .path=${at}
                      @click=${()=>Eo(this,"item-edit",{index:o})}
                    ></ha-svg-icon>`}
            </div>
          `)}
      </div>
    `}static{this.styles=[fs,r`
      .empty {
        margin: 8px 0 12px;
      }
      .items {
        display: flex;
        flex-direction: column;
        margin: 0 -16px 12px;
      }
      /* Full-width rows with a line between them, as in HA's settings lists. */
      .item {
        display: flex;
        align-items: center;
        gap: 0;
        padding: 0 8px 0 0;
        border-bottom: 1px solid var(--divider-color);
      }
      .item:first-child {
        border-top: 1px solid var(--divider-color);
      }
      .open {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 10px 8px 10px 16px;
        border: none;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
      }
      .open:disabled {
        cursor: default;
      }
      .open:not(:disabled):hover {
        background: rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.04);
      }
      .open:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: -2px;
      }
      .icon {
        color: var(--secondary-text-color);
        flex: none;
      }
      .info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .info span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .name {
        color: var(--primary-text-color);
      }
      ha-icon-button {
        --mdc-icon-button-size: 36px;
        --mdc-icon-size: 20px;
        color: var(--secondary-text-color);
      }
      .chevron {
        flex: none;
        margin-left: 4px;
        color: var(--secondary-text-color);
        cursor: pointer;
      }
      ha-switch {
        flex: none;
        margin: 0 8px;
      }
      /* Turned off: still listed (and editable), muted. */
      .item.off .info,
      .item.off .icon {
        opacity: 0.5;
      }
      .chevron-space {
        flex: none;
        width: 28px;
      }
    `]}}function Rn(e,t,i){const o=[...e],[s]=o.splice(t,1);return o.splice(i,0,s),o}e([ve({attribute:!1})],Nn.prototype,"hass",void 0),e([ve({attribute:!1})],Nn.prototype,"items",void 0),e([ve()],Nn.prototype,"emptyText",void 0),e([ve({type:Boolean})],Nn.prototype,"fixed",void 0),je("va-card-item-list",Nn);class On extends ce{constructor(){super(...arguments),this._guiMode=!0,this._guiModeAvailable=!0,this._ready=!!customElements.get("hui-card-element-editor"),this._picking="add",this._useList=async()=>{await(this._confirm?.ask({title:this._t("use_list_title"),message:this._t("use_list_message"),confirm:this._t("use_list"),cancel:ao(this.hass,"editor.confirm.cancel")}))&&this._setCards([])}}connectedCallback(){super.connectedCallback(),this._ready||customElements.whenDefined("hui-card-element-editor").then(()=>this._ready=!0)}get _cards(){return Array.isArray(this.config?.cards)?this.config.cards:[]}_t(e,t){return ao(this.hass,`widgets.card_grid.editor.${e}`,t)}render(){if(!this.hass||!this.config)return B;const e=this.config.cards;if(Zo(e))return this._renderFromVa(e);const t=this._editing,i=void 0===t?void 0:this._cards[t];return F`
      ${i&&void 0!==t?this._renderCard(i,t):this._renderList()}
      <va-card-picker-dialog
        .hass=${this.hass}
        .lovelace=${this.lovelace}
        @card-picked=${this._cardPicked}
      ></va-card-picker-dialog>
      <va-card-confirm-dialog></va-card-confirm-dialog>
    `}_renderFromVa(e){return F`
      <ha-alert alert-type="info" class="from-va">
        ${this._t("from_va",{value:e})}
      </ha-alert>
      <ha-button class="use-list" @click=${this._useList}>${this._t("use_list")}</ha-button>
      <va-card-confirm-dialog></va-card-confirm-dialog>
    `}_renderList(){const e=this._cards.map((e,t)=>({name:hs(e)??this._t("card",{number:t+1}),description:this._t("card",{number:t+1}),iconPath:st}));return F`
      <va-card-item-list
        .hass=${this.hass}
        .items=${e}
        .emptyText=${this._t("no_cards")}
        @item-moved=${e=>{e.stopPropagation(),this._setCards(Rn(this._cards,e.detail.from,e.detail.to))}}
        @item-removed=${e=>{e.stopPropagation(),this._confirmRemove(e.detail.index)}}
        @item-edit=${e=>{e.stopPropagation(),this._open(e.detail.index)}}
      ></va-card-item-list>
      <ha-button class="add-card" @click=${()=>this._pick("add")}>
        <ha-svg-icon slot="start" .path=${gt}></ha-svg-icon>
        ${this._t("add")}
      </ha-button>
    `}_renderCard(e,t){const i=e=>ao(this.hass,`widgets.card.${e}`);return F`
      <div class="card-header">
        <ha-icon-button
          class="back"
          .label=${ao(this.hass,"editor.back")}
          .path=${ot}
          @click=${()=>this._editing=void 0}
        ></ha-icon-button>
        <span class="card-title">
          ${this._t("card",{number:t+1})}: ${hs(e)}
        </span>
      </div>
      ${this._ready?F`
              <div class="toolbar">
                <ha-button class="change-type" @click=${()=>this._pick("change")}>
                  <ha-svg-icon slot="start" .path=${vt}></ha-svg-icon>
                  ${i("change_type")}
                </ha-button>
                <ha-button
                  class="mode"
                  .disabled=${!this._guiModeAvailable}
                  @click=${()=>this._cardEditor?.toggleMode()}
                >
                  <ha-svg-icon
                    slot="start"
                    .path=${this._guiMode?lt:pt}
                  ></ha-svg-icon>
                  ${i(this._guiMode?"show_code":"show_visual")}
                </ha-button>
              </div>
              <hui-card-element-editor
                .hass=${this.hass}
                .lovelace=${this.lovelace}
                .value=${e}
                @config-changed=${this._cardChanged}
                @GUImode-changed=${this._guiModeChanged}
              ></hui-card-element-editor>
            `:F`<ha-alert alert-type="info">${i("loading")}</ha-alert>`}
    `}_open(e){this._guiMode=!0,this._guiModeAvailable=!0,this._editing=e}_pick(e){this._picking=e,this._picker?.open()}_cardPicked(e){e.stopPropagation();const t=e.detail.config;if("change"===this._picking&&void 0!==this._editing)return this._guiMode=!0,void this._setCards(this._cards.map((e,i)=>i===this._editing?t:e));const i=[...this._cards,t];this._setCards(i),this._open(i.length-1)}_cardChanged(e){e.stopPropagation();const t=this._editing;void 0!==t&&(void 0!==e.detail.guiModeAvailable&&(this._guiModeAvailable=e.detail.guiModeAvailable),this._setCards(this._cards.map((i,o)=>o===t?e.detail.config:i)))}_guiModeChanged(e){e.stopPropagation(),this._guiMode=e.detail.guiMode,this._guiModeAvailable=e.detail.guiModeAvailable}async _confirmRemove(e){this._cards[e]&&await(this._confirm?.ask({title:this._t("remove_title",{number:e+1}),message:this._t("remove"),confirm:ao(this.hass,"editor.confirm.remove"),cancel:ao(this.hass,"editor.confirm.cancel")}))&&this._setCards(this._cards.filter((t,i)=>i!==e))}_setCards(e){Eo(this,"widget-config-changed",{config:{...this.config,cards:e}})}static{this.styles=[fs,r`
      va-card-item-list {
        display: block;
      }
      .add-card,
      .use-list {
        margin-top: 8px;
      }
      .from-va {
        display: block;
      }
      .card-header {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-bottom: 8px;
      }
      .card-title {
        font-weight: var(--ha-font-weight-medium, 500);
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 12px;
      }
    `]}}e([ve({attribute:!1})],On.prototype,"hass",void 0),e([ve({attribute:!1})],On.prototype,"lovelace",void 0),e([ve({attribute:!1})],On.prototype,"config",void 0),e([fe()],On.prototype,"_editing",void 0),e([fe()],On.prototype,"_guiMode",void 0),e([fe()],On.prototype,"_guiModeAvailable",void 0),e([fe()],On.prototype,"_ready",void 0),e([we("hui-card-element-editor")],On.prototype,"_cardEditor",void 0),e([we("va-card-picker-dialog")],On.prototype,"_picker",void 0),e([we("va-card-confirm-dialog")],On.prototype,"_confirm",void 0),je("va-card-card-grid-editor",On);const Dn={small:"M11 7C9.9 7 9 7.9 9 9V11C9 12.11 9.9 13 11 13H13V15H9V17H13C14.11 17 15 16.11 15 15V13C15 11.9 14.11 11 13 11H11V9H15V7H11Z",default:"M9 7C7.9 7 7 7.9 7 9V17H9V9H11V16H13V9H15V17H17V9C17 7.9 16.11 7 15 7H9Z",large:"M9 7V17H15V15H11V7H9Z",x_large:"M6 7H8L9 9.5L10 7H12L10 12L12 17H10L9 14.5L8 17H6L8 12L6 7M13 7H15V15H19V17H13V7Z"};class jn extends ce{get _shown(){return!!this.header&&!1!==this.header.show}get _elements(){return zi(this.header)}_isShown(e){return!1!==(e.show??Vi(e.type)?.defaults.show)}render(){return this.hass?F`
      <div class="group" id="group-header">
        <div class="group-title">${this._t("sections.header")}</div>
        <div class="group-help">${this._t("sections.header_help")}</div>
        <ha-form
          .hass=${this.hass}
          .data=${{show:this._shown}}
          .schema=${[{name:"show",selector:{boolean:{}}}]}
          .computeLabel=${()=>this._t("fields.show_header")}
          @value-changed=${this._showChanged}
        ></ha-form>
      </div>
      ${this._shown?F`${this._renderOptions()} ${this._renderElements()}`:B}
    `:B}_renderOptions(){const e=this.header?.height??"default";return F`
      <div class="group" id="group-appearance">
        <div class="group-title">${this._t("sections.appearance")}</div>
        <va-card-icon-radio
          data-name="height"
          .label=${this._t("fields.height")}
          .options=${bi.map(e=>({value:e,label:this._t(`heights.${e}`),icon:Dn[e]}))}
          .value=${e}
          @icon-radio-changed=${e=>{e.stopPropagation(),this._setOptions({height:e.detail.value})}}
        ></va-card-icon-radio>
        <ha-form
          class="options"
          .hass=${this.hass}
          .data=${{overlay:this.header?.overlay??!1}}
          .schema=${[{name:"overlay",selector:{boolean:{}}}]}
          .computeLabel=${e=>this._t(`fields.${e.name}`)}
          .computeHelper=${e=>so(this.hass,`editor.header.helpers.${e.name}`)}
          @value-changed=${this._optionChanged}
        ></ha-form>
      </div>
    `}_renderElements(){return F`
      <div class="group" id="group-elements">
        <div class="group-title">${this._t("elements")}</div>
        <div class="group-help">${this._t("sections.elements_help")}</div>
        <va-card-item-list
          fixed
          .hass=${this.hass}
          .items=${this._elements.map(e=>this._toItem(e))}
          @item-toggled=${e=>this._toggleElement(e.detail.index,e.detail.shown)}
          @item-edit=${e=>Eo(this,"edit-header-element",{index:e.detail.index})}
        ></va-card-item-list>
      </div>
    `}_toItem(e){const t=Vi(e.type);if(!t)return{name:String(e.type),description:ao(this.hass,"card.unknown_widget",{type:String(e.type)}),editable:!1};const i=ro(this.hass,"editor.header"),o={...t.defaults,...e},s=[t.describe?.(i,o),i(`positions.${o.position??"left"}`)].filter(Boolean).join(" · ");return{name:i(`element_types.${e.type}`),description:s,iconPath:t.icon,shown:this._isShown(e)}}_t(e){return ao(this.hass,`editor.header.${e}`)}_optionChanged(e){e.stopPropagation(),this._setOptions(e.detail.value)}_setOptions(e){const t={...this.header,...e};t.height&&"default"!==t.height||delete t.height,t.overlay||delete t.overlay,this._emit(t)}_showChanged(e){if(e.stopPropagation(),e.detail.value.show)return void this._emit({...this.header,show:void 0});const t=this._elements.some(e=>this._isShown(e));this._emit(t?{...this.header,show:!1}:void 0)}_toggleElement(e,t){const i=this._elements[e];i&&this._emit(Si(this.header??{},{...i,show:t}))}_emit(e){e&&void 0===e.show&&delete e.show,Eo(this,"header-changed",{header:e})}static{this.styles=[fs,gs,r`
      va-card-item-list {
        display: block;
      }
    `]}}e([ve({attribute:!1})],jn.prototype,"hass",void 0),e([ve({attribute:!1})],jn.prototype,"header",void 0),je("va-card-header-editor",jn);const Zn={columns:"column_widths",rows:"row_heights"};class In extends ce{constructor(){super(...arguments),this.widgets=[],this._pointerDown=!1}willUpdate(e){e.has("config")&&this._dragging&&!this._pointerDown&&(this._dragging=void 0)}_sizes(e){if(this._dragging?.axis===e)return this._dragging.sizes;const t=Qi(this.config??{})[e];return Ji(this.config?.[Zn[e]],t)??Xi(t)}render(){if(!this.config)return B;const e=(e,t)=>ao(this.hass,`layouts.grid.sizer.${e}`,t),t=this._sizes("columns"),i=this._sizes("rows"),o=e=>e.map(e=>`minmax(0, ${e}fr)`).join(" "),s=void 0!==this.config.column_widths||void 0!==this.config.row_heights;return F`
      <div class="group">
        <div class="title-row">
          <span class="group-title">${e("title")}</span>
          ${s?F`<button class="reset" @click=${this._reset}>${e("reset")}</button>`:B}
        </div>
        <div class="group-help">${e("help",{min:5})}</div>
        <div
          class="sizer"
          style=${ze({"--columns":o(t),"--rows":o(i)})}
        >
          <div class="column-labels" aria-hidden="true">
            ${t.map(e=>F`<span>${Math.round(e)}%</span>`)}
          </div>
          <div class="row-labels" aria-hidden="true">
            ${i.map(e=>F`<span>${Math.round(e)}%</span>`)}
          </div>
          <div class="frame">
            <div class="cells">
              ${i.map((i,o)=>t.map((t,i)=>F`<div
                      class="cell"
                      style=${ze({gridRow:String(o+1),gridColumn:String(i+1)})}
                    >
                      ${e("box",{row:o+1,column:i+1})}
                    </div>`))}
              ${this._renderItems()}
            </div>
            ${this._renderDividers("columns",t,e)} ${this._renderDividers("rows",i,e)}
          </div>
        </div>
      </div>
    `}_renderItems(){const e=this.widgets.map(e=>e.placement);return Yi(e,this.config??{}).map(e=>{const t=xn(this.hass,this.widgets[e.index]);return F`<div
        class="item"
        title=${t}
        style=${ze({gridRow:`${e.row} / span ${e.rowSpan}`,gridColumn:`${e.column} / span ${e.columnSpan}`})}
      >
        <span>${t}</span>
      </div>`})}_renderDividers(e,t,i){const o=t.reduce((e,t)=>e+t,0);let s=0;return t.slice(0,-1).map((t,a)=>{s+=t;const r=s/o*100,n="columns"===e;return F`
        <div
          class="divider ${n?"vertical":"horizontal"}"
          role="separator"
          tabindex="0"
          aria-orientation=${n?"vertical":"horizontal"}
          aria-label=${i(n?"between_columns":"between_rows",{first:a+1,second:a+2})}
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow=${Math.round(r)}
          style=${ze(n?{left:`${r}%`}:{top:`${r}%`})}
          @pointerdown=${t=>this._startDrag(t,e,a)}
          @keydown=${t=>this._onKey(t,e,a)}
        ></div>
      `})}_startDrag(e,t,i){const o=this.shadowRoot?.querySelector(".frame");if(!o)return;e.preventDefault(),this._frame=o.getBoundingClientRect(),this._pointerDown=!0,this._dragging={axis:t,sizes:[...this._sizes(t)]};const s=e.currentTarget;s.setPointerCapture?.(e.pointerId);const a=e=>this._drag(e,t,i),r=()=>{s.removeEventListener("pointermove",a),s.removeEventListener("pointerup",r),s.removeEventListener("pointercancel",r),this._pointerDown=!1;const e=this._dragging;this._dragging=void 0,e&&this._save(t,e.sizes)};s.addEventListener("pointermove",a),s.addEventListener("pointerup",r),s.addEventListener("pointercancel",r)}_drag(e,t,i){const o=this._frame;if(!o||!this._dragging)return;const s="columns"===t?o.width:o.height;if(!s)return;const a="columns"===t?e.clientX-o.left:e.clientY-o.top,r=this._dragging.sizes,n=a/s*r.reduce((e,t)=>e+t,0)-r.slice(0,i).reduce((e,t)=>e+t,0);this._dragging={axis:t,sizes:Fn(r,i,n)}}_onKey(e,t,i){const o=e.shiftKey?5:1,s="columns"===t?"ArrowLeft":"ArrowUp",a="columns"===t?"ArrowRight":"ArrowDown",r=e.key===s?-o:e.key===a?o:0;if(!r)return;e.preventDefault();const n=this._sizes(t);this._save(t,Fn(n,i,n[i]+r))}_save(e,t){this.config&&Eo(this,"layout-changed",{config:{...this.config,[Zn[e]]:t}})}_reset(){if(!this.config)return;const e={...this.config};delete e.column_widths,delete e.row_heights,Eo(this,"layout-changed",{config:e})}static{this.styles=[fs,gs,r`
      :host {
        display: block;
      }
      /* A group like the editor's others, the reset link beside its title. */
      .title-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 28px;
      }
      .reset {
        border: none;
        background: none;
        padding: 4px 8px;
        color: var(--primary-color);
        font: inherit;
        font-size: var(--ha-font-size-m, 14px);
        cursor: pointer;
        border-radius: 4px;
      }
      .reset:focus-visible {
        outline: 2px solid var(--primary-color);
      }
      .sizer {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        grid-template-rows: auto auto;
        gap: 4px 8px;
        user-select: none;
      }
      .column-labels {
        grid-column: 2;
        display: grid;
        grid-template-columns: var(--columns);
      }
      .row-labels {
        grid-column: 1;
        grid-row: 2;
        display: grid;
        grid-template-rows: var(--rows);
        min-width: 3em;
      }
      .column-labels span,
      .row-labels span {
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--secondary-text-color);
        font-size: var(--ha-font-size-s, 12px);
        font-variant-numeric: tabular-nums;
      }
      .row-labels span {
        justify-content: flex-end;
      }
      /* The card is usually a landscape wall display. */
      .frame {
        grid-column: 2;
        grid-row: 2;
        position: relative;
        aspect-ratio: 16 / 9;
        border: 1px solid var(--divider-color);
        border-radius: 8px;
        overflow: hidden;
        background: var(--secondary-background-color);
      }
      .cells {
        display: grid;
        height: 100%;
        grid-template-columns: var(--columns);
        grid-template-rows: var(--rows);
      }
      .cell {
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 0;
        overflow: hidden;
        border-right: 1px dashed var(--divider-color);
        border-bottom: 1px dashed var(--divider-color);
        color: var(--disabled-text-color, var(--secondary-text-color));
        font-size: var(--ha-font-size-xs, 11px);
        white-space: nowrap;
      }
      /* A box in use: filled, with the item's name. Overlapping items both show. */
      .item {
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 0;
        min-height: 0;
        margin: 3px;
        padding: 2px 6px;
        box-sizing: border-box;
        border-radius: 6px;
        /* A tint over a solid base, so the box numbers underneath don't show through. */
        background:
          linear-gradient(
            rgba(var(--rgb-primary-color, 3, 169, 244), 0.22),
            rgba(var(--rgb-primary-color, 3, 169, 244), 0.22)
          ),
          var(--card-background-color, #fff);
        border: 1px solid rgba(var(--rgb-primary-color, 3, 169, 244), 0.6);
        color: var(--primary-text-color);
        font-size: var(--ha-font-size-s, 12px);
        font-weight: var(--ha-font-weight-medium, 500);
        overflow: hidden;
        pointer-events: none;
      }
      .item span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      /* A wide, invisible hit area around a visible line. */
      .divider {
        position: absolute;
        z-index: 1;
        touch-action: none;
        outline: none;
      }
      .divider::after {
        content: '';
        position: absolute;
        background: var(--primary-color);
        opacity: 0.6;
        border-radius: 2px;
        transition: opacity 0.15s;
      }
      .divider:hover::after,
      .divider:focus-visible::after,
      .divider:active::after {
        opacity: 1;
      }
      .divider.vertical {
        top: 0;
        bottom: 0;
        width: 20px;
        margin-left: -10px;
        cursor: col-resize;
      }
      .divider.vertical::after {
        top: 0;
        bottom: 0;
        left: 8px;
        width: 4px;
      }
      .divider.horizontal {
        left: 0;
        right: 0;
        height: 20px;
        margin-top: -10px;
        cursor: row-resize;
      }
      .divider.horizontal::after {
        left: 0;
        right: 0;
        top: 8px;
        height: 4px;
      }
      .divider:focus-visible::after {
        box-shadow: 0 0 0 2px var(--primary-color);
      }
    `]}}function Fn(e,t,i){const o=[...e],s=e[t]+e[t+1],a=Math.min(Math.max(Math.round(i),5),s-5);return a<5||s-a<5||(o[t]=a,o[t+1]=s-a),o}e([ve({attribute:!1})],In.prototype,"hass",void 0),e([ve({attribute:!1})],In.prototype,"config",void 0),e([ve({attribute:!1})],In.prototype,"widgets",void 0),e([fe()],In.prototype,"_dragging",void 0),je("va-card-grid-sizer",In);class Un extends ce{constructor(){super(...arguments),this._computeLabel=e=>ao(this.hass,`editor.header.fields.${e.name}`),this._computeHelper=e=>so(this.hass,`editor.header.helpers.${e.name}`)}render(){const e=this.config&&Vi(this.config.type);if(!this.hass||!e)return B;const t=ro(this.hass,"editor.header"),i={...e.defaults,...this.config},o={path:e.icon},s=function(e,t,i,o){return[...e.schema(t,i,o),ti("position",vi.map(e=>({value:e,label:t(`positions.${e}`),icon:Mi[e]}))),...e.tapAction?[{name:"tap_action",selector:{ui_action:{default_action:e.tapAction}}}]:[]]}(e,t,i,this.hass),a=e.schema(t,i,this.hass),r=s.slice(a.length),n=Yt(a),l=e=>F`
      <ha-form
        .hass=${this.hass}
        .data=${i}
        .schema=${e}
        .computeLabel=${this._computeLabel}
        .computeHelper=${this._computeHelper}
        @value-changed=${this._valueChanged}
      ></ha-form>
    `;return F`
      ${qn(this,this.hass,t(`element_types.${this.config.type}`),o)}
      ${n.map(e=>F`
          <div class="group" id="group-${e.name??"options"}">
            <div class="group-title">
              ${ao(this.hass,e.name?`editor.sections.${e.name}`:"editor.item_options")}
            </div>
            ${this._renderFields(e.schema,i,l)}
          </div>
        `)}
      <div class="group" id="group-placement">
        <div class="group-title">
          ${t(e.tapAction?"sections.position_action":"sections.position")}
        </div>
        ${this._renderFields(r,i,l)}
      </div>
    `}_renderFields(e,t,i){const o=[];let s=[];const a=()=>{s.length&&o.push(i(s)),s=[]};for(const i of e){const e=ii(i);e?(a(),o.push(F`
        <va-card-icon-radio
          data-name=${i.name}
          .label=${this._computeLabel(i)}
          .options=${e.map(e=>({...e,value:String(e.value)}))}
          .value=${String(t[i.name]??"")}
          @icon-radio-changed=${o=>{o.stopPropagation();const s=e.find(e=>String(e.value)===o.detail.value);s&&this._setValue({...t,[i.name]:s.value})}}
        ></va-card-icon-radio>
      `)):s.push(i)}return a(),o}_valueChanged(e){e.stopPropagation(),this._setValue(e.detail.value)}_setValue(e){const t=Vi(this.config.type);t&&Eo(this,"header-element-changed",{config:{...Zt(t.normalize?t.normalize(e):e,t.defaults),type:t.type}})}static{this.styles=[fs,gs,Tn]}}e([ve({attribute:!1})],Un.prototype,"hass",void 0),e([ve({attribute:!1})],Un.prototype,"config",void 0),je("va-card-header-element-editor",Un);class Wn extends ce{constructor(){super(...arguments),this.tabs=[],this.selected=""}render(){return F`
      <div class="tabs" role="tablist" @keydown=${this._onKeyDown}>
        ${this.tabs.map(e=>{const t=e.id===this.selected;return F`
            <div class="tab ${t?"active":""}" role="presentation">
              <button
                role="tab"
                id="tab-${e.id}"
                aria-selected=${t?"true":"false"}
                tabindex=${t?"0":"-1"}
                class=${t?"active":""}
                @click=${()=>this._select(e.id)}
              >
                ${e.icon?F`<ha-svg-icon .path=${e.icon}></ha-svg-icon>`:""}
                <span>${e.label}</span>
              </button>
              ${e.action?F`<button
                      class="action"
                      id="action-${e.id}"
                      title=${e.action.label}
                      aria-label=${e.action.label}
                      tabindex=${t?"0":"-1"}
                      @click=${()=>Eo(this,"tab-action",{id:e.id})}
                    >
                      <ha-svg-icon .path=${e.action.icon}></ha-svg-icon>
                    </button>`:""}
            </div>
          `})}
      </div>
    `}_select(e){e!==this.selected&&Eo(this,"tab-changed",{id:e})}_onKeyDown(e){const t=this.tabs.findIndex(e=>e.id===this.selected);if("Delete"===e.key&&this.tabs[t]?.action)return e.preventDefault(),void Eo(this,"tab-action",{id:this.selected});const i=this.tabs.length-1,o="ArrowRight"===e.key?t===i?0:t+1:"ArrowLeft"===e.key?t<=0?i:t-1:"Home"===e.key?0:"End"===e.key?i:void 0;if(void 0===o)return;e.preventDefault();const s=this.tabs[o].id;this._select(s),this.updateComplete.then(()=>this.shadowRoot?.querySelector(`#tab-${s}`)?.focus())}static{this.styles=r`
    :host {
      display: block;
      margin-bottom: 16px;
    }
    /*
     * Tabs are never narrower than their label (and action); too many scroll sideways, by swipe
     * or wheel, without a scroll bar. The divider is an inset shadow, under the tabs' own
     * underline, so nothing overflows vertically.
     */
    .tabs {
      display: flex;
      overflow-x: auto;
      overflow-y: hidden;
      scrollbar-width: none;
      box-shadow: inset 0 -1px var(--divider-color);
    }
    .tabs::-webkit-scrollbar {
      display: none;
    }
    .tab {
      flex: 1 0 auto;
      display: flex;
      align-items: stretch;
      border-bottom: 2px solid transparent;
    }
    .tab.active {
      border-bottom-color: var(--primary-color);
    }
    .tab:hover {
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.04);
    }
    button {
      background: none;
      border: none;
      color: var(--secondary-text-color);
      font: inherit;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }
    button[role='tab'] {
      flex: 1 0 auto;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 12px 16px;
      font-weight: var(--ha-font-weight-medium, 500);
    }
    button[role='tab'] span {
      white-space: nowrap;
    }
    /* Tucked against the label: the tab's own padding gives way to it. */
    .tab:has(.action) button[role='tab'] {
      padding-right: 0;
    }
    button.active {
      color: var(--primary-color);
    }
    .action {
      flex: none;
      display: flex;
      align-items: center;
      padding: 0 12px 0 6px;
    }
    .action:hover {
      color: var(--error-color, #db4437);
    }
    .action ha-svg-icon {
      --mdc-icon-size: 18px;
    }
    ha-svg-icon {
      --mdc-icon-size: 20px;
    }
  `}}e([ve({attribute:!1})],Wn.prototype,"tabs",void 0),e([ve()],Wn.prototype,"selected",void 0),je("va-card-editor-tabs",Wn);class Bn extends ce{constructor(){super(...arguments),this.slots=[],this.widgets=[],this.index=0,this._chosen={},this._chooseFields=new Map,this._computeLabel=e=>"slot"===e.name?ao(this.hass,"editor.slot"):ao(this.hass,`widgets.${this.config.type}.fields.${e.name}`),this._computeHelper=e=>so(this.hass,`widgets.${this.config.type}.helpers.${e.name}`),this._localizeValue=e=>so(this.hass,`widgets.${this.config.type}.${e}`)??e}willUpdate(e){const t=e.get("config");(e.has("index")||e.has("config")&&t&&t.type!==this.config?.type)&&(this._chosen={})}render(){const e=this.config&&_n(this.config.type);if(!this.hass||!e)return B;const t=ro(this.hass,`widgets.${e.type}`),i={...e.defaults,...this.config},o=e.schema(t,i,ro(this.hass,"common"),this.hass);this._chooseFields=new Map;for(const e of ei(o)){const t=ri(e);t&&this._chooseFields.set(e.name,this._chosen[e.name]??t)}const s={...i};for(const[e,t]of this._chooseFields){const i=s[e];s[e]={active_choice:t,...void 0===i?{}:{[t]:i}}}const a=Yt(o);if(this.slots.length>1){const e={name:"slot",selector:{select:{mode:"dropdown",options:[...this.slots]}}};a.length?a[0].schema.unshift(e):a.push({schema:[e]})}const r=e=>F`
      <ha-form
        .hass=${this.hass}
        .data=${s}
        .schema=${e}
        .computeLabel=${this._computeLabel}
        .computeHelper=${this._computeHelper}
        .localizeValue=${this._localizeValue}
        @value-changed=${this._valueChanged}
      ></ha-form>
    `,n=this.layoutDef?.placement&&this.layout?a.findIndex(e=>"layout"===e.name):-1,l=n>=0?this._renderFields(a.splice(n,1)[0].schema,i,r):void 0;return F`
      ${qn(this,this.hass,t("name"),{path:e.icon})}
      ${Sn(this.hass,this.layoutDef,this.layout,this.config,e=>Eo(this,"widget-config-changed",{config:e}),{widgets:this.widgets,index:this.index},l)}
      ${a.map(e=>{const t=e.name?so(this.hass,`${this._scope}.sections.${e.name}.help`):void 0;return F`
          <div class="group" data-section=${e.name??"options"}>
            <div class="group-title">
              ${e.name?so(this.hass,`${this._scope}.sections.${e.name}.title`)??ao(this.hass,`editor.sections.${e.name}`):ao(this.hass,"editor.item_options")}
            </div>
            ${t?F`<div class="group-help">${t}</div>`:B}
            ${this._renderFields(e.schema,i,r)}
          </div>
        `})}
      ${e.editorElement?this._renderEditorElement(e.editorElement,i):B}
    `}_renderEditorElement(e,t){const i=so(this.hass,`${this._scope}.sections.editor.help`);return F`
      <div class="group" data-section="editor">
        <div class="group-title">
          ${so(this.hass,`${this._scope}.sections.editor.title`)??ao(this.hass,"editor.item_options")}
        </div>
        ${i?F`<div class="group-help">${i}</div>`:B}
        ${Pe`<${qe(e)}
          class="widget-editor-element"
          .hass=${this.hass}
          .lovelace=${this.lovelace}
          .config=${t}
          @widget-config-changed=${e=>{e.stopPropagation(),this._setValue(e.detail.config)}}
        ></${qe(e)}>`}
      </div>
    `}get _scope(){return`widgets.${this.config.type}`}_renderFields(e,t,i){const o=[];let s=[];const a=()=>{s.length&&o.push(F`<div class="fields">${i(s)}</div>`),s=[]};for(const i of e){const e=ii(i);if(!e){s.push(i);continue}a();const r=t[i.name]??("default"in i?i.default:void 0);o.push(F`
        <va-card-icon-radio
          class="fields"
          data-name=${i.name}
          .label=${this._computeLabel(i)}
          .options=${e.map(e=>({...e,value:String(e.value)}))}
          .value=${String(r??"")}
          @icon-radio-changed=${o=>{o.stopPropagation();const s=e.find(e=>String(e.value)===o.detail.value);s&&this._setValue({...t,[i.name]:s.value})}}
        ></va-card-icon-radio>
      `)}return a(),o}_valueChanged(e){e.stopPropagation();const t={...e.detail.value};let i;for(const[e,o]of this._chooseFields){const s=t[e];if(!s||"object"!=typeof s||!("active_choice"in s))continue;const a=String(s.active_choice);a!==o&&(i={...i??this._chosen,[e]:a});const r=s[a];void 0===r?delete t[e]:t[e]=r}i&&(this._chosen=i),this._setValue(t)}_setValue(e){const t=_n(this.config.type);t&&Eo(this,"widget-config-changed",{config:{...Zt(t.normalize?.(e)??e,t.defaults),type:t.type}})}static{this.styles=[fs,gs,zn,Tn,r`
      .fields {
        display: block;
      }
      .fields + .fields {
        margin-top: 16px;
      }
    `]}}e([ve({attribute:!1})],Bn.prototype,"hass",void 0),e([ve({attribute:!1})],Bn.prototype,"config",void 0),e([ve({attribute:!1})],Bn.prototype,"slots",void 0),e([ve({attribute:!1})],Bn.prototype,"layoutDef",void 0),e([ve({attribute:!1})],Bn.prototype,"layout",void 0),e([ve({attribute:!1})],Bn.prototype,"widgets",void 0),e([ve({attribute:!1})],Bn.prototype,"index",void 0),e([ve({attribute:!1})],Bn.prototype,"lovelace",void 0),je("va-card-widget-editor",Bn);class Qn extends ce{constructor(){super(...arguments),this.label="",this.options=[],this._open=!1}render(){return F`
      <button
        class="pill"
        aria-expanded=${this._open?"true":"false"}
        @click=${()=>this._open=!this._open}
      >
        <ha-svg-icon .path=${this._open?nt:gt}></ha-svg-icon>
        <span>${this.label}</span>
      </button>
      ${this._open?F`<div class="options" role="list">
              ${this.options.map(e=>F`
                  <button
                    class="option"
                    role="listitem"
                    data-value=${e.value}
                    @click=${()=>this._pick(e.value)}
                  >
                    ${e.icon?F`<ha-svg-icon .path=${e.icon}></ha-svg-icon>`:B}
                    <span>${e.label}</span>
                  </button>
                `)}
            </div>`:B}
    `}_pick(e){this._open=!1,Eo(this,"add-picked",{value:e})}static{this.styles=r`
    :host {
      display: block;
    }
    button {
      font: inherit;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 20px 10px 16px;
      border: none;
      border-radius: 999px;
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.15);
      color: var(--primary-color);
      font-weight: var(--ha-font-weight-medium, 500);
    }
    .pill:hover {
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.22);
    }
    .pill ha-svg-icon {
      --mdc-icon-size: 20px;
    }
    .options {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 8px;
      margin-top: 12px;
    }
    .option {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border: 1px solid var(--divider-color);
      border-radius: var(--ha-border-radius-md, 8px);
      background: none;
      color: var(--primary-text-color);
      text-align: start;
    }
    .option:hover {
      border-color: var(--primary-color);
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.06);
    }
    .option ha-svg-icon {
      flex: none;
      color: var(--secondary-text-color);
    }
  `}}e([ve()],Qn.prototype,"label",void 0),e([ve({attribute:!1})],Qn.prototype,"options",void 0),e([fe()],Qn.prototype,"_open",void 0),je("va-card-add-picker",Qn);class Xn extends ce{constructor(){super(...arguments),this.widgets=[]}render(){return this.hass?F`
      <va-card-item-list
        .hass=${this.hass}
        .items=${this.widgets.map(e=>this._toItem(e))}
        .emptyText=${ao(this.hass,"editor.no_widgets")}
        @item-moved=${e=>this._changed(Rn(this.widgets,e.detail.from,e.detail.to))}
        @item-removed=${e=>{this._confirmRemove(e.detail.index)}}
        @item-edit=${e=>Eo(this,"edit-widget",{index:e.detail.index})}
      ></va-card-item-list>
      <va-card-add-picker
        .label=${ao(this.hass,"editor.add_widget")}
        .options=${bn.map(e=>({value:e.type,label:ao(this.hass,`widgets.${e.type}.name`),icon:e.icon}))}
        @add-picked=${e=>this._addWidget(e.detail.value)}
      ></va-card-add-picker>
      <va-card-confirm-dialog></va-card-confirm-dialog>
      <va-card-picker-dialog
        .hass=${this.hass}
        .lovelace=${this.lovelace}
        @card-picked=${e=>this._addCard(e.detail.config)}
      ></va-card-picker-dialog>
    `:B}_toItem(e){const t=_n(e.type);if(!t)return{name:e.type,description:ao(this.hass,"card.unknown_widget",{type:e.type}),editable:!1};const i=ro(this.hass,`widgets.${e.type}`);return{name:i("name"),description:t.describe?.(i,{...t.defaults,...e}),iconPath:t.icon}}_addWidget(e){if(e===cs)return void this._cardDialog?.open();const t=_n(e);if(!t)return;const i=[...this.widgets,{...t.stub}];this._changed(i),Eo(this,"edit-widget",{index:i.length-1})}_addCard(e){const t=[...this.widgets,{type:cs,card:e}];this._changed(t),Eo(this,"edit-widget",{index:t.length-1})}async _confirmRemove(e){const t=this.widgets[e];if(!t)return;const i=(e,t)=>ao(this.hass,`editor.confirm.${e}`,t);await(this._confirm?.ask({title:i("remove_item_title",{name:this._toItem(t).name}),message:i("remove_item"),confirm:i("remove"),cancel:i("cancel")}))&&this._changed(this.widgets.filter((t,i)=>i!==e))}_changed(e){Eo(this,"widgets-changed",{widgets:e})}static{this.styles=[fs,r`
      va-card-item-list {
        display: block;
      }
    `]}}e([ve({attribute:!1})],Xn.prototype,"hass",void 0),e([ve({attribute:!1})],Xn.prototype,"widgets",void 0),e([ve({attribute:!1})],Xn.prototype,"lovelace",void 0),e([we("va-card-picker-dialog")],Xn.prototype,"_cardDialog",void 0),e([we("va-card-confirm-dialog")],Xn.prototype,"_confirm",void 0),je("va-card-widget-list",Xn);const Gn=["entity","name","icon","show_state","tap_action","hold_action"];class Jn extends ce{constructor(){super(...arguments),this._configName=kt,this._loadingDeviceNames=!1,this._computeLayoutLabel=e=>ao(this.hass,`layouts.${this._layout.type}.fields.${e.name}`)}setConfig(e){this._config=Mo(e)}connectedCallback(){super.connectedCallback(),async function(){const e=qo.filter(({tags:e})=>!e.every(e=>customElements.get(e)));if(!e.length)return;const t=await(window.loadCardHelpers?.());t&&await Promise.all(e.map(async({card:e})=>{const i=(await t.createCardElement(e)).constructor;await(i.getConfigElement?.())}))}(),Rt(this._configName)}disconnectedCallback(){super.disconnectedCallback(),Rt(void 0)}get _display(){return this._config?Mt(this._config,this._configName):{}}get _layout(){return Ho(this._display.layout)}get _widgets(){const e=this._display.widgets;return Array.isArray(e)?e:[]}get _headerElements(){return zi(this._display.header)}willUpdate(){this._config&&!Vt(this._config).includes(this._configName)&&this._selectConfig(kt)}render(){return this.hass&&this._config?F`
      ${this._renderSubEditor()??(this._page?this._renderPage(this._page):F`${this._renderConfigTabs()}${this._renderMain()}`)}
      <va-card-confirm-dialog></va-card-confirm-dialog>
      <div class="version">
        ${ao(this.hass,"editor.version",{name:De,version:Ne})}
      </div>
    `:B}_renderConfigTabs(){const e=Vt(this._config).map(e=>e===kt?{id:`config-${e}`,label:ao(this.hass,"editor.configs.default")}:{id:`config-${e}`,label:e,action:{icon:ct,label:ao(this.hass,"editor.configs.remove",{name:e})}}),t=e=>e.detail.id.slice(7);return F`
      <div class="configs">
        <va-card-editor-tabs
          class="configs"
          .tabs=${e}
          .selected=${`config-${this._configName}`}
          @tab-changed=${e=>this._selectConfig(t(e))}
          @tab-action=${e=>{this._confirmRemoveConfig(t(e))}}
        ></va-card-editor-tabs>
        <button
          class="add-config"
          title=${ao(this.hass,"editor.configs.add")}
          @click=${this._addConfig}
        >
          <ha-svg-icon .path=${gt}></ha-svg-icon>
          <span>${ao(this.hass,"editor.configs.add_button")}</span>
        </button>
      </div>
    `}_selectConfig(e){this._configName=e,this._page=void 0,this._nameDraft=void 0,this._editing=void 0,Rt(e)}_addConfig(){if(!this._config)return;const e=function(e){let t=1;for(;e.includes(`Alt${t}`);)t++;return`Alt${t}`}(Vt(this._config)),t=structuredClone(Mt(this._config,kt));this._setConfig({...this._config,alternates:[...this._config.alternates??[],{name:e,...t}]}),this._selectConfig(e)}async _confirmRemoveConfig(e){await(this._confirm?.ask({title:this._t("confirm.delete_alternate_title"),message:this._t("confirm.delete_alternate",{name:e}),confirm:this._t("confirm.delete"),cancel:this._t("confirm.cancel")}))&&this._removeConfig(e)}_removeConfig(e){if(!this._config||e===kt)return;const t=(this._config.alternates??[]).filter(t=>t.name!==e),i={...this._config,alternates:t};t.length||delete i.alternates,this._setConfig(i),e===this._configName&&this._selectConfig(kt)}_renderAlternateGroup(){if(this._configName===kt)return B;const e=this._config?.alternates?.find(e=>e.name===this._configName),t=e?.devices??[];return F`
      <div class="group" id="group-alternate">
        <div class="group-title">${this._t("groups.alternate.title")}</div>
        <div class="group-help">${this._t("groups.alternate.help")}</div>
        <ha-form
          class="config-name"
          .hass=${this.hass}
          .data=${{name:this._nameDraft?.value??this._configName}}
          .schema=${[{name:"name",required:!0,selector:{text:{}}}]}
          .error=${this._nameDraft?{name:this._nameDraft.error}:void 0}
          .computeLabel=${()=>this._t("configs.name")}
          .computeHelper=${()=>this._t("configs.name_helper")}
          @value-changed=${this._nameChanged}
        ></ha-form>
        ${ms({id:"devices",icon:ft,title:this._t("tabs.devices"),description:t.length?t.join(", "):this._t("summaries.no_devices"),onClick:()=>this._page="devices"})}
      </div>
    `}_t(e,t){return ao(this.hass,`editor.${e}`,t)}_nameChanged(e){if(e.stopPropagation(),!this._config)return;const t=(e.detail.value.name??"").trim(),i=Vt(this._config).filter(e=>e!==this._configName),o=Tt(t,i);if(o)return void(this._nameDraft={value:e.detail.value.name??"",error:ao(this.hass,`editor.configs.errors.${o}`)});if(this._nameDraft=void 0,t===this._configName)return;const s=(this._config.alternates??[]).map(e=>e.name===this._configName?{...e,name:t}:e);this._setConfig({...this._config,alternates:s}),this._configName=t,Rt(t)}_renderSubEditor(){const e=this._editing;if(!e)return;const t=()=>this._editing=void 0;if("widget"===e.kind){const i=this._widgets[e.index];if(!i)return;const o=Co(this._layout.type),s=o?.slots??[],a=o?{...o.defaults,...this._layout}:this._layout,r=t=>this._updateWidget(e.index,t.detail.config);return ds(i)?F`
          <va-card-card-item-editor
            .hass=${this.hass}
            .layoutDef=${o}
            .layout=${a}
            .lovelace=${this.lovelace}
            .config=${i}
            .slots=${s}
            .widgets=${this._widgets}
            .index=${e.index}
            @widget-config-changed=${r}
            @go-back=${t}
          ></va-card-card-item-editor>
        `:F`
        <va-card-widget-editor
          .hass=${this.hass}
          .lovelace=${this.lovelace}
          .layoutDef=${o}
          .layout=${a}
          .config=${i}
          .slots=${s}
          .widgets=${this._widgets}
          .index=${e.index}
          @widget-config-changed=${r}
          @go-back=${t}
        ></va-card-widget-editor>
      `}const i=this._headerElements[e.index];return i?F`
      <va-card-header-element-editor
        .hass=${this.hass}
        .config=${i}
        @header-element-changed=${e=>this._updateHeaderElement(e.detail.config)}
        @go-back=${t}
      ></va-card-header-element-editor>
    `:void 0}_renderMain(){return F`
      ${this._renderAlternateGroup()}
      <div class="group" id="group-card">
        <div class="group-title">${this._t("groups.card.title")}</div>
        <div class="group-help">${this._t("groups.card.help")}</div>
        ${this._renderVersionRow()}
        ${ms({id:"header",icon:mt,title:this._t("tabs.header"),description:this._headerSummary(),onClick:()=>this._page="header"})}
        ${ms({id:"background",icon:ht,title:this._t("pages.background"),description:this._backgroundSummary(),onClick:()=>this._page="background"})}
        ${ms({id:"night_mode",icon:xt,title:this._t("night_mode.title"),description:this._t("summaries.night_mode",{brightness:this._display.night_mode?.brightness??Ot.brightness}),onClick:()=>this._page="night_mode"})}
        ${ms({id:"variables",icon:bt,title:this._t("variables.title"),description:this._variablesSummary(),onClick:()=>this._page="variables"})}
      </div>
      <div class="group" id="group-layout">
        <div class="group-title">${this._t("groups.layout.title")}</div>
        <div class="group-help">${this._t("groups.layout.help")}</div>
        <va-card-layout-picker
          .hass=${this.hass}
          .selected=${this._layout.type}
          @layout-selected=${e=>this._setLayout({type:e.detail.type})}
          @layout-open=${()=>this._page="layout"}
        ></va-card-layout-picker>
      </div>
      <div class="group" id="group-widgets">
        <div class="group-title">${this._t("widgets")}</div>
        <div class="group-help">${this._t("groups.widgets.help")}</div>
        <va-card-widget-list
          .hass=${this.hass}
          .lovelace=${this.lovelace}
          .widgets=${this._widgets}
          @widgets-changed=${e=>this._updateConfig({widgets:e.detail.widgets})}
          @edit-widget=${e=>this._editing={kind:"widget",index:e.detail.index}}
        ></va-card-widget-list>
      </div>
    `}_headerSummary(){const e=this._display.header;if(!e||!1===e.show)return this._t("summaries.header_hidden");let t=[];try{t=Ni({...e,show:!0})?.elements??[]}catch{}const i=t.map(e=>this._t(`header.element_types.${e.type}`));return i.length?i.join(", "):this._t("header.no_elements")}_backgroundSummary(){let e="view_assist";try{e=Ke(this._display.background)?.source??e}catch{}return this._t(`background.options.source.${e}`)}_renderPage(e){const t=Co(this._layout.type),i={header:{title:this._t("tabs.header"),icon:mt,content:()=>this._renderHeaderTab()},background:{title:this._t("pages.background"),icon:ht,content:()=>this._renderBackgroundPage()},night_mode:{title:this._t("night_mode.title"),icon:xt,content:()=>this._renderNightModePage()},variables:{title:this._t("variables.title"),icon:bt,content:()=>F`
          <va-card-variables-editor
            .hass=${this.hass}
            .variables=${this._config?.variables}
            @variables-changed=${e=>this._setVariables(e.detail.variables)}
          ></va-card-variables-editor>
        `},layout:{title:ao(this.hass,`layouts.${this._layout.type}.name`),icon:t?.icon,content:()=>this._renderLayoutTab()},devices:{title:this._t("tabs.devices"),icon:ft,content:()=>this._renderDevicesTab()}},{title:o,icon:s,content:a}=i[e];return F`
      ${function(e,t,i,o){return F`
    <div class="page-header">
      <ha-icon-button
        class="back"
        .label=${ao(e,"editor.back")}
        .path=${ot}
        @click=${o}
      ></ha-icon-button>
      ${i?F`<ha-svg-icon .path=${i}></ha-svg-icon>`:B}
      <span class="page-title">${t}</span>
    </div>
  `}(this.hass,o,s,()=>this._page=void 0)}
      <div class="page" id="page-${e}">${a()}</div>
    `}_renderDevicesTab(){const e=this._config?.alternates?.find(e=>e.name===this._configName);if(!e)return B;const t=this._deviceNames;if(!t)return this._loadDeviceNames(),this._devicesGroup(B);const i=Array.isArray(e.devices)?e.devices:[],o=[...t,...i.filter(e=>!t.includes(e))],s=new Map;for(const e of this._config?.alternates??[]){if(e.name===this._configName)break;for(const t of e.devices??[])s.has(t)||s.set(t,e.name)}const a=[{name:"devices",selector:{select:{multiple:!0,mode:"list",options:o.map(e=>({value:e,label:s.has(e)?ao(this.hass,"editor.devices.claimed",{device:e,config:s.get(e)}):t.includes(e)?e:ao(this.hass,"editor.devices.missing",{device:e})}))}}}];return this._devicesGroup(o.length?F`<ha-form
            class="devices"
            .hass=${this.hass}
            .data=${{devices:i}}
            .schema=${a}
            .computeLabel=${()=>ao(this.hass,"editor.devices.title")}
            @value-changed=${this._devicesChanged}
          ></ha-form>`:F`<ha-alert alert-type="info"
            >${ao(this.hass,"editor.devices.none")}</ha-alert
          >`)}_devicesGroup(e){return F`
      <div class="group" id="group-devices">
        <div class="group-title">${ao(this.hass,"editor.devices.title")}</div>
        <div class="group-help">${ao(this.hass,"editor.devices.help")}</div>
        ${e}
      </div>
    `}_loadDeviceNames(){this._loadingDeviceNames||(this._loadingDeviceNames=!0,async function(e){let t;try{const i=window.viewassist?.getAllInstances;t=i?await i.call(window.viewassist):await(e?.callWS({type:"view_assist/get_all_instances"}))}catch{return[]}const i=t?.instances;if(!Array.isArray(i))return[];const o=i.map(e=>e?.name).filter(e=>"string"==typeof e&&""!==e);return[...new Set(o)].sort((e,t)=>e.localeCompare(t))}(this.hass).then(e=>this._deviceNames=e))}_devicesChanged(e){if(e.stopPropagation(),!this._config)return;const t=e.detail.value.devices??[],i=(this._config.alternates??[]).map(e=>{if(e.name!==this._configName)return e;const i={...e,devices:t};return t.length||delete i.devices,i});this._setConfig({...this._config,alternates:i})}_renderHeaderTab(){return F`
      <va-card-header-editor
        .hass=${this.hass}
        .header=${this._display.header}
        @header-changed=${e=>this._updateConfig({header:e.detail.header})}
        @edit-header-element=${e=>this._editing={kind:"header_element",index:e.detail.index}}
      ></va-card-header-editor>
    `}_renderBackgroundPage(){return F`
      <va-card-background-editor
        .hass=${this.hass}
        .background=${this._display.background}
        @background-changed=${e=>this._updateConfig({background:e.detail.background})}
      ></va-card-background-editor>
    `}_setVariables(e){if(!this._config)return;const t={...this._config,variables:e};e||delete t.variables,this._setConfig(t)}_renderVersionRow(){const e=this._config?.version;return null==e||""===String(e).trim()?B:(t={id:"version",icon:"M21.41 11.58L12.41 2.58A2 2 0 0 0 11 2H4A2 2 0 0 0 2 4V11A2 2 0 0 0 2.59 12.42L11.59 21.42A2 2 0 0 0 13 22A2 2 0 0 0 14.41 21.41L21.41 14.41A2 2 0 0 0 22 13A2 2 0 0 0 21.41 11.58M13 20L4 11V4H11L20 13M6.5 5A1.5 1.5 0 1 1 5 6.5A1.5 1.5 0 0 1 6.5 5Z",title:this._t("config_version"),value:String(e)},F`
    <div class="nav-row info-row" id="row-${t.id}">
      <ha-svg-icon class="nav-icon" .path=${t.icon}></ha-svg-icon>
      <span class="nav-text">
        <span class="nav-title">${t.title}</span>
        <span class="nav-description">${t.value}</span>
      </span>
    </div>
  `);var t}_variablesSummary(){const e=Object.keys(this._config?.variables??{});return e.length?e.map(e=>`{var:${e}}`).join(", "):this._t("summaries.no_variables")}_renderNightModePage(){return F`
      <va-card-night-mode-editor
        .hass=${this.hass}
        .nightMode=${this._display.night_mode}
        @night-mode-changed=${e=>this._updateConfig({night_mode:e.detail.nightMode})}
      ></va-card-night-mode-editor>
    `}_renderLayoutTab(){const e=Co(this._layout.type);this._loadLayoutData();const t=this._layoutSchema();if(!t.length&&!e?.editorElement)return F`<p class="secondary">${this._t("layout_no_options")}</p>`;const i=this._layout.type,o=so(this.hass,`layouts.${i}.page.help`);return F`
      ${t.length?F`<div class="group" id="group-layout-options">
              <div class="group-title">
                ${so(this.hass,`layouts.${i}.page.title`)??this._t("layout_options")}
              </div>
              ${o?F`<div class="group-help">${o}</div>`:B}
              <ha-form
                .hass=${this.hass}
                .data=${{...e?.defaults,...this._layout}}
                .schema=${t}
                .computeLabel=${this._computeLayoutLabel}
                .computeHelper=${e=>so(this.hass,`layouts.${i}.helpers.${e.name}`)}
                @value-changed=${this._layoutChanged}
              ></ha-form>
            </div>`:B}
      ${e?.editorElement?this._renderLayoutEditorElement(e.editorElement):B}
    `}_loadLayoutData(){const e=this._layout,t=Co(e.type),i=JSON.stringify(e);this.hass&&t?.loadEditorData&&i!==this._layoutDataFor&&(this._layoutDataFor=i,t.loadEditorData(this.hass,{...t.defaults,...e}).catch(()=>{}).then(()=>this.requestUpdate()))}_layoutSchema(){const e=this._layout,t=Co(e.type);return t?[...t.schema(ro(this.hass,`layouts.${e.type}`),{...t.defaults,...e},this.hass)]:[]}_renderLayoutEditorElement(e){const t=Co(this._layout.type),i=qe(e);return Pe`
      <${i}
        class="layout-editor-element"
        .hass=${this.hass}
        .config=${{...t?.defaults,...this._layout}}
        .widgets=${this._widgets}
        @layout-changed=${e=>{e.stopPropagation(),this._setLayout(e.detail.config)}}
      ></${i}>
    `}_layoutChanged(e){e.stopPropagation(),this._setLayout({...e.detail.value,type:this._layout.type})}_setLayout(e){const t=Co(e.type),i=e.type===this._layout.type&&t?{...Zt(t.normalize?.(e)??e,t.defaults),type:e.type}:{type:e.type};this._updateConfig({layout:i})}_updateWidget(e,t){const i=[...this._widgets];i[e]=t,this._updateConfig({widgets:i})}_updateHeaderElement(e){this._updateConfig({header:Si(this._display.header??{},e)})}_updateConfig(e){this._config&&this._setConfig(function(e,t,i){const o=e=>{const t={...e};for(const e of Ct){const o=i[e];void 0===o?delete t[e]:t[e]=o}return t};return t===kt?o(e):{...e,alternates:Ht(e).map(e=>e.name===t?o(e):e)}}(this._config,this._configName,{...this._display,...e}))}_setConfig(e){const t=function(e){const t=Et(e,zt);return"widgets"in t&&(t.widgets=qt(t.widgets)),Array.isArray(t.alternates)&&(t.alternates=t.alternates.map(e=>{if(!e||"object"!=typeof e)return e;const t=Et(e,St);return"widgets"in t&&(t.widgets=qt(t.widgets)),t})),t}(e);for(const e of Gn)delete t[e];this._config=t,Eo(this,"config-changed",{config:t})}static{this.styles=[fs,gs,r`
      va-card-header-editor,
      va-card-widget-list {
        display: block;
      }
      .configs {
        display: flex;
        align-items: flex-end;
        gap: 4px;
      }
      va-card-editor-tabs.configs {
        flex: 1;
        min-width: 0;
        margin-bottom: 0;
      }
      /* A compact version of the "+ Add" pill (add-picker.ts), beside the tabs. */
      .add-config {
        flex: none;
        align-self: center;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin-inline-start: 4px;
        padding: 6px 14px 6px 10px;
        border: none;
        border-radius: 999px;
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.15);
        color: var(--primary-color);
        font: inherit;
        font-weight: var(--ha-font-weight-medium, 500);
        white-space: nowrap;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
      }
      .add-config:hover {
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.22);
      }
      .add-config:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 2px;
      }
      .add-config ha-svg-icon {
        --mdc-icon-size: 18px;
      }
      div.configs {
        margin-bottom: 8px;
      }
      /* Which build is loaded (View Assist bundles it; a stale browser cache shows here). */
      .version {
        margin-top: 24px;
        text-align: end;
        color: var(--secondary-text-color);
        font-size: var(--ha-font-size-s, 12px);
      }
      .config-name {
        display: block;
        margin: 8px 0;
      }
    `]}}e([ve({attribute:!1})],Jn.prototype,"hass",void 0),e([ve({attribute:!1})],Jn.prototype,"lovelace",void 0),e([fe()],Jn.prototype,"_config",void 0),e([fe()],Jn.prototype,"_editing",void 0),e([fe()],Jn.prototype,"_page",void 0),e([fe()],Jn.prototype,"_configName",void 0),e([fe()],Jn.prototype,"_deviceNames",void 0),e([fe()],Jn.prototype,"_nameDraft",void 0),e([we("va-card-confirm-dialog")],Jn.prototype,"_confirm",void 0);class Kn extends ce{constructor(){super(...arguments),this.preview=!1,this._clock=new da(this,()=>!!this.config?.show_seconds),this._tap=()=>{const e=this._action;!this.preview&&e&&hr(this,e)}}shouldUpdate(e){return Ri(e,this.hass,[])}willUpdate(e){const t=e.get("config");t&&t.show_seconds!==this.config.show_seconds&&this._clock.restart()}render(){if(!this.config)return B;const e=!!this._action&&!this.preview,t=ba(this._clock.now,this.hass,{format:"auto",seconds:this.config.show_seconds,deviceFormat:this.deviceTimeFormat});return F`
      <div
        class="clock"
        role=${e?"button":B}
        tabindex=${e?"0":B}
        style=${ze({fontSize:Ut(this.config.font_size)??null})}
        @click=${this._tap}
        @keydown=${pr(this._tap)}
      >
        ${ha(t).map(e=>e.value).join("")}
      </div>
    `}get _action(){return Kr(this.device,this.homePath)}static{this.styles=r`
    :host {
      display: block;
    }
    .clock {
      font-size: var(--va-header-clock-font-size, inherit);
      font-weight: var(--va-header-clock-font-weight, var(--ha-font-weight-medium, 500));
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      line-height: 1;
    }
    .clock[role='button'] {
      cursor: pointer;
    }
  `}}e([ve({attribute:!1})],Kn.prototype,"hass",void 0),e([ve({attribute:!1})],Kn.prototype,"config",void 0),e([ve({attribute:!1})],Kn.prototype,"deviceTimeFormat",void 0),e([ve({attribute:!1})],Kn.prototype,"device",void 0),e([ve({attribute:!1})],Kn.prototype,"homePath",void 0),e([ve({type:Boolean})],Kn.prototype,"preview",void 0),je("va-card-header-clock",Kn);class Yn extends ce{constructor(){super(...arguments),this.preview=!1,this._now=Date.now(),this._tap=()=>{const e=this._action;!this.preview&&e&&hr(this,e)}}connectedCallback(){super.connectedCallback(),this._ticker=window.setInterval(()=>{br(this.timers)&&(this._now=Date.now())},1e3)}disconnectedCallback(){super.disconnectedCallback(),window.clearInterval(this._ticker)}shouldUpdate(e){return Ri(e,this.hass,[])}render(){const e=br(this.timers);if(!e)return B;const t=wr(this.timers).length,i=this._now+rs(),o=!!this._action&&!this.preview,s=t>1?ao(this.hass,"card.timers.active",{count:t}):void 0;return F`
      <div
        class="pill"
        role=${o?"button":B}
        tabindex=${o?"0":B}
        aria-label=${s??B}
        @click=${this._tap}
        @keydown=${pr(this._tap)}
      >
        <span class="timer ${e.status}">
          <ha-icon .icon=${mr[e.timer_class]??mr.timer}></ha-icon>
          ${this.config.show_name&&e.name?F`<span class="name">${e.name}</span>`:B}
          <span class="value">${this._formatValue(e,i)}</span>
        </span>
        ${s?F`<span class="badge" title=${s} aria-hidden="true">${t}</span>`:B}
      </div>
    `}_formatValue(e,t){const i=gr(e);if(yr(e))return xr(i-t);const o=ua(this.hass?.locale?.language,this.hass?.language),s={hour:"numeric",minute:"2-digit",hourCycle:ga("auto",this.hass,o,this.deviceTimeFormat),timeZone:va(this.hass)};return i-t>=8634e4&&(s.weekday="short"),new Intl.DateTimeFormat(o,s).format(i)}get _action(){return Kr(this.device,this.timersPath)}static{this.styles=r`
    :host {
      display: block;
      min-width: 0;
    }
    /*
     * The theme's card background (the night palette at night), with the theme's own text colour
     * on it, as solid widget surfaces: the card's light text over a background image would be lost
     * on a light theme's pill (25% see-through, still solid enough for those colours). Slightly
     * smaller text than the header's, and a snug pill. Line height 1 and flex boxes throughout, so
     * the icon (1em, the text's size) and the text are centred on each other and in the pill.
     */
    .pill {
      display: flex;
      align-items: center;
      gap: 0.6em;
      padding: 0.2em 0.6em;
      border-radius: 999px;
      font-size: var(--va-header-pill-font-size, 0.85em);
      line-height: 1;
      background: var(
        --va-header-pill-background,
        color-mix(
          in srgb,
          var(
              --va-card-base-background,
              var(--ha-card-background, var(--card-background-color, #fff))
            )
            75%,
          transparent
        )
      );
      color: var(--va-theme-primary-text-color, var(--primary-text-color));
      --primary-text-color: var(--va-theme-primary-text-color);
      --secondary-text-color: var(--va-theme-secondary-text-color);
      text-shadow: none;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .pill[role='button'] {
      cursor: pointer;
    }
    .timer {
      display: flex;
      align-items: center;
      gap: 0.25em;
    }
    /*
     * Number of active timers (two or more) in the theme's primary colour, inside the pill at its
     * end, centred: a corner badge would stick out of the header (off the top of the screen when
     * the header is at the top). Smaller than the text's line, so the pill keeps its height.
     */
    .badge {
      flex: none;
      margin-inline-end: -0.3em;
      box-sizing: border-box;
      min-width: 1.4em;
      height: 1.4em;
      padding: 0 0.3em;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 0.7em;
      font-size: var(--va-header-pill-badge-font-size, 0.65em);
      font-weight: 600;
      line-height: 1;
      background: var(--va-header-pill-badge-color, var(--primary-color));
      color: var(--va-header-pill-badge-text-color, var(--text-primary-color, #fff));
    }
    ha-icon {
      --mdc-icon-size: 1em;
      display: flex;
      flex: none;
    }
    .name,
    .value {
      display: block;
    }
    .name {
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 8em;
    }
    .sounding {
      color: var(--va-header-timer-sounding-color, var(--error-color));
      animation: blink 1s step-start infinite;
    }
    @keyframes blink {
      50% {
        opacity: 0.4;
      }
    }
  `}}e([ve({attribute:!1})],Yn.prototype,"hass",void 0),e([ve({attribute:!1})],Yn.prototype,"config",void 0),e([ve({attribute:!1})],Yn.prototype,"timers",void 0),e([ve({attribute:!1})],Yn.prototype,"timersPath",void 0),e([ve({attribute:!1})],Yn.prototype,"device",void 0),e([ve({attribute:!1})],Yn.prototype,"deviceTimeFormat",void 0),e([ve({type:Boolean})],Yn.prototype,"preview",void 0),e([fe()],Yn.prototype,"_now",void 0),je("va-card-header-timers",Yn);class el extends ce{constructor(){super(...arguments),this.preview=!1}render(){if(!this.config)return B;const e={left:[],center:[],right:[]};for(const t of this.config.elements)e[t.position].push(this._renderElement(t));return F`
      <div class="header size-${this.config.height??"default"}">
        ${vi.map(t=>F`<div class="zone ${t}">${e[t]}</div>`)}
      </div>
    `}_renderElement(e){const t=this.va?.config?.dashboard?.display_settings?.time_format;switch(e.type){case"weather":{const t=e.entity??To(this.va,"config.default.weather_entity");return F`
          <va-card-header-weather
            .hass=${this.hass}
            .config=${e}
            .entity=${t||void 0}
            .device=${this.va?.entity_id}
            .weatherPath=${this.va?.config?.dashboard?.weather}
            .preview=${this.preview}
          ></va-card-header-weather>
        `}case"clock":return F`
          <va-card-header-clock
            .hass=${this.hass}
            .config=${e}
            .deviceTimeFormat=${t}
            .device=${this.va?.entity_id}
            .homePath=${this.va?.config?.dashboard?.home}
            .preview=${this.preview}
          ></va-card-header-clock>
        `;case"timers":return F`
          <va-card-header-timers
            .hass=${this.hass}
            .config=${e}
            .timers=${this.va?.timers}
            .timersPath=${this.va?.config?.dashboard?.timers}
            .device=${this.va?.entity_id}
            .deviceTimeFormat=${t}
            .preview=${this.preview}
          ></va-card-header-timers>
        `;case"status_icons":return this._renderViewAssistIcons();case"menu":return this._renderMenu(e);default:return B}}_renderMenu(e){if(t=this.va,"menu_enabled_button_visible"!==t?.config?.dashboard?.display_settings?.menu_config&&(!this.preview||this.va))return B;var t;const i=e.name||ao(this.hass,"card.menu.open");return F`
      <button
        class="menu-button"
        aria-label=${i}
        aria-haspopup="true"
        @click=${t=>Eo(this,"va-card-menu-open",{trigger:t.currentTarget,panel:{transparency:e.transparency}})}
      >
        <ha-svg-icon .path=${ut}></ha-svg-icon>
        ${e.name?F`<span class="menu-name">${e.name}</span>`:B}
      </button>
    `}_renderViewAssistIcons(){const e=function(e,t,i={}){if(!e?.entity_id)return[];const o={hass:t,status:e,entityId:e.entity_id,dashboard:e.config?.dashboard?.dashboard||void 0},s=i.currentView??an(window.location.pathname),a=e.status_icons??[],r=[],n=new Set;for(const e of a){if("string"!=typeof e||!e||"menu"===e||n.has(e))continue;if(rn(e,o,s))continue;const t=nn(e,o);t&&(n.add(e),r.push(t))}return r}(this.va,this.hass);return e.length?F`<div class="status-icons">
      ${e.map(e=>{const t="none"!==e.action.tap_action.action&&!this.preview,i=()=>{this.preview||hr(this,e.action)};return F`
          <ha-icon
            class="status-icon va-icon ${e.unknown?"unknown":""}"
            data-item=${e.key}
            .icon=${e.icon}
            title=${e.label}
            aria-label=${e.label}
            role=${t?"button":B}
            tabindex=${t?"0":B}
            @click=${i}
            @keydown=${pr(i)}
          ></ha-icon>
        `})}
    </div>`:B}static{this.styles=r`
    :host {
      display: block;
    }
    /*
     * Sizes scale with the card width (cqi) between a minimum and maximum, so the header suits a
     * phone and a large wall display alike. Relative to small: medium (the default) about 1.4x,
     * large about 1.9x, extra large about 2.5x. The header's height is fixed by its size (the icon
     * size plus padding), never by what it shows, so the layout below doesn't move when status
     * icons come and go.
     */
    .size-small {
      --va-header-icon-size: clamp(20px, 5cqi, 56px);
      --header-font-size: clamp(14px, 3.5cqi, 40px);
    }
    .size-default {
      --va-header-icon-size: clamp(28px, 7cqi, 80px);
      --header-font-size: clamp(18px, 4.9cqi, 56px);
    }
    .size-large {
      --va-header-icon-size: clamp(36px, 9.5cqi, 108px);
      --header-font-size: clamp(24px, 6.6cqi, 76px);
    }
    .size-x_large {
      --va-header-icon-size: clamp(48px, 12.5cqi, 140px);
      --header-font-size: clamp(32px, 8.7cqi, 100px);
    }
    .header {
      display: grid;
      /*
       * Equal side columns keep the center zone truly centred. They may shrink below their
       * content (minmax 0), so a crowded header overlaps instead of pushing the center off.
       */
      grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      align-items: center;
      gap: 8px;
      /*
       * Fixed: taller items (a larger weather icon, an icon's text line) overflow it, centred,
       * instead of growing it. Content box, so the padding is added.
       */
      box-sizing: content-box;
      height: var(--va-header-height, var(--va-header-icon-size));
      grid-template-rows: 100%;
      padding: var(--va-header-padding, 8px 16px 0);
      font-size: var(--va-header-font-size, var(--header-font-size));
      color: var(--va-header-color, var(--primary-text-color));
    }
    /* Overlaid on the content the header ignores taps (see the card); its items still take them. */
    .zone > * {
      pointer-events: auto;
    }
    /* The timers pill sits over any other header item that runs into it, in any zone. */
    va-card-header-timers {
      position: relative;
      z-index: 1;
    }
    .zone {
      display: flex;
      align-items: center;
      gap: var(--va-header-gap, 0.6em);
      min-width: 0;
    }
    .left {
      justify-content: flex-start;
    }
    .center {
      justify-content: center;
    }
    .right {
      justify-content: flex-end;
    }
    /*
     * ha-icon is inline by default, so its icon sits on a text line of the header's (larger) font,
     * whose line height made the box taller than the header. As a flex box it is exactly the icon,
     * which is never taller than the header (a themed --va-header-height smaller than the icon
     * size shrinks it).
     */
    /*
     * The status icons are one group: closer together than the header's elements (the zone gap,
     * 0.6em of the text), at a fraction of the icon size so they keep their spacing at any header
     * size. MDI icons carry about 8% padding a side, so the visible gap is about a third of an
     * icon.
     */
    .status-icons {
      display: flex;
      align-items: center;
      gap: var(
        --va-header-status-icon-gap,
        calc(
          0.15 *
            min(var(--va-header-icon-size), var(--va-header-height, var(--va-header-icon-size)))
        )
      );
      min-width: 0;
      max-height: 100%;
    }
    .status-icon {
      --mdc-icon-size: min(
        var(--va-header-icon-size),
        var(--va-header-height, var(--va-header-icon-size))
      );
      display: flex;
      align-items: center;
      justify-content: center;
      flex: none;
      max-height: 100%;
      line-height: 0;
    }
    .status-icon[role='button'] {
      cursor: pointer;
    }
    /* Icon and name centred on each other, each box only as tall as its content (as weather). */
    .menu-button {
      display: flex;
      align-items: center;
      gap: 0.3em;
      padding: 0;
      border: none;
      background: none;
      color: inherit;
      font: inherit;
      white-space: nowrap;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    .menu-button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    .menu-button ha-svg-icon {
      --mdc-icon-size: var(--va-header-icon-size);
      display: block;
    }
    .menu-name {
      line-height: 1;
    }
    /* Unknown VA item name - same warning colour the VA dashboard uses. */
    .va-icon.unknown {
      color: var(--va-header-unknown-icon-color, var(--warning-color, #ff9800));
    }
  `}}e([ve({attribute:!1})],el.prototype,"hass",void 0),e([ve({attribute:!1})],el.prototype,"config",void 0),e([ve({attribute:!1})],el.prototype,"va",void 0),e([ve({type:Boolean})],el.prototype,"preview",void 0),je("va-card-header",el);const tl=new Set(["off","closed","locked","idle","standby","paused","not_home"]),il=new Set(["unavailable","unknown"]),ol=e=>"string"==typeof e&&e.trim()?e.trim():void 0,sl=e=>e.split(/[?#]/)[0].replace(/\/+$/,"")||"/";class al extends ce{constructor(){super(...arguments),this.preview=!1,this.open=!1,this.transparency=10,this.side="right",this._onKeyDown=e=>{"Escape"===e.key&&this.open&&(e.stopPropagation(),this.close())}}show(e,t={}){this._trigger=e,this.transparency=t.transparency??10,this.open=!0}close(){this.open=!1}disconnectedCallback(){super.disconnectedCallback(),this.open=!1,this._clearTimeout(),window.removeEventListener("keydown",this._onKeyDown)}updated(e){this.open&&"top"!==this.side&&this._fitWidth(),e.has("side")&&"top"===this.side&&this.shadowRoot?.querySelector(".panel")?.style.removeProperty("width"),e.has("open")&&(this.open?(this._startTimeout(),window.addEventListener("keydown",this._onKeyDown),this.shadowRoot?.querySelector(".close")?.focus({preventScroll:!0})):(this._clearTimeout(),window.removeEventListener("keydown",this._onKeyDown),!0===e.get("open")&&this._trigger?.focus({preventScroll:!0}),this._trigger=void 0))}render(){const e=this.open,t=e?function(e,t=window.location.pathname){const i=e?.config?.dashboard?.menu;if(!Array.isArray(i))return[];const o=[];for(const s of i){if(!s||"object"!=typeof s)continue;const{name:i,icon:a,action:r,view:n,entity:l}=s;let c,d;if("navigate"===r){const i="string"==typeof n?Kr(e?.entity_id,n):void 0;i&&"string"==typeof n&&(c={action:i,active:sl(n.startsWith("/")?n:`/${n}`)===sl(t)},d=n)}else"toggle_entity"===r&&ol(l)&&(d=ol(l),c={action:{tap_action:{action:"perform-action",perform_action:"homeassistant.toggle",target:{entity_id:d}}},active:!1,entity:d});c&&o.push({...c,name:ol(i)??d,icon:ol(a)})}return o}(this.va):[];return F`
      <div class="scrim" @click=${this.close}></div>
      <nav
        class="panel ${pi(this.transparency)?"solid":""}"
        style=${ze({"--va-card-menu-opacity":`${this._opacity()}%`})}
        aria-label=${ao(this.hass,"card.menu.title")}
        ?inert=${!e}
      >
        <div class="panel-header">
          <span class="title">${ao(this.hass,"card.menu.title")}</span>
          <button
            class="close"
            aria-label=${ao(this.hass,"card.menu.close")}
            @click=${this.close}
          >
            <ha-svg-icon .path=${nt}></ha-svg-icon>
          </button>
        </div>
        ${t.length?F`<ul class="items">
                ${t.map((e,t)=>F`
                    <li>
                      <button
                        class="item ${e.active?"active":""}"
                        data-index=${t}
                        aria-current=${e.active?"page":B}
                        @click=${()=>this._activate(e)}
                      >
                        ${e.icon?this._renderIcon(e.icon,function(e,t){const i=t?e?.states[t]?.state:void 0;if(!t||void 0===i)return;if(il.has(i))return"var(--state-unavailable-color, var(--disabled-text-color))";const o=/^([a-z0-9_]+)\./.exec(t)?.[1],s=tl.has(i)?"inactive":"active",a="active"===s?"var(--state-active-color, var(--primary-color))":"var(--state-inactive-color, var(--state-icon-color))";return o?`var(--state-${o}-${s}-color, ${a})`:a}(this.hass,e.entity)):F`<span class="no-icon"></span>`}
                        <span class="label">${e.name}</span>
                      </button>
                    </li>
                  `)}
              </ul>`:e?F`<div class="empty">
                  ${ao(this.hass,this.va?"card.menu.empty":"card.menu.no_device")}
                </div>`:B}
      </nav>
    `}_renderIcon(e,t){return t?F`<ha-icon
          class="state"
          .icon=${e}
          style=${ze({"--va-card-menu-item-icon-color":t})}
        ></ha-icon>`:F`<ha-icon .icon=${e}></ha-icon>`}_fitWidth(){const e=this.shadowRoot?.querySelector(".panel");if(!e)return;e.style.removeProperty("width");const t=e.getBoundingClientRect().width;t>0&&(e.style.width=`${Math.ceil(1.3*t)}px`)}_opacity(){const e=Number.isFinite(this.transparency)?this.transparency:0;return ci-Math.min(Math.max(e,0),ci)}_startTimeout(){this._clearTimeout();const e=Number(this.va?.config?.dashboard?.display_settings?.menu_timeout);!Number.isFinite(e)||e<=0||(this._timeout=setTimeout(()=>{this._timeout=void 0,this.close()},1e3*e))}_clearTimeout(){void 0!==this._timeout&&clearTimeout(this._timeout),this._timeout=void 0}_activate(e){this.preview||hr(this,e.action),this.close()}static{this.styles=r`
    :host {
      position: absolute;
      inset: 0;
      z-index: 2;
      /* Clipped, not a scroll container, so nothing can scroll the closed panel into view. */
      overflow: hidden;
      overflow: clip;
      border-radius: inherit;
      pointer-events: none;
    }
    button {
      border: none;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    .scrim {
      position: absolute;
      inset: 0;
      background: var(--va-card-menu-scrim, rgba(0, 0, 0, 0.4));
      opacity: 0;
      visibility: hidden;
      transition:
        opacity 0.25s,
        visibility 0s 0.25s;
    }
    :host([open]) .scrim {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
      transition: opacity 0.25s;
    }
    /*
     * The theme's card background, as see-through as the menu's transparency. Up to 50% it is
     * .solid and uses the theme's text colours (captured on the card host), not the light text the
     * card switches to over a background image; more see-through, it keeps the card's text.
     */
    .panel {
      position: absolute;
      inset-block: 0;
      inset-inline-end: 0;
      /* Until measured (_fitWidth): the widest item, header or message. */
      width: max-content;
      max-width: 100%;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      background: color-mix(
        in srgb,
        var(
            --va-card-menu-background,
            var(--ha-card-background, var(--card-background-color, #fff))
          )
          var(--va-card-menu-opacity, 100%),
        transparent
      );
      color: var(--primary-text-color);
      box-shadow: -4px 0 24px rgba(0, 0, 0, 0.3);
      font-size: var(--va-card-menu-font-size, clamp(16px, 2.8cqi, 28px));
      /* Off the card on its side while closed (set on the host per side and direction). */
      transform: var(--va-menu-closed, translateX(100%));
      visibility: hidden;
      transition:
        transform 0.25s ease,
        visibility 0s 0.25s;
    }
    .panel.solid {
      --primary-text-color: var(--va-theme-primary-text-color);
      --secondary-text-color: var(--va-theme-secondary-text-color);
      text-shadow: none;
    }
    /*
     * The closed position is a host variable, so these rules never compete with the open one
     * below. Right (end) by default; right to left, the end is on the left.
     */
    :host-context([dir='rtl']) {
      --va-menu-closed: translateX(-100%);
    }
    :host([side='left']) {
      --va-menu-closed: translateX(-100%);
    }
    :host([side='left']:dir(rtl)) {
      --va-menu-closed: translateX(100%);
    }
    :host([side='top']) {
      --va-menu-closed: translateY(-100%);
    }
    /* From the left (a button in the left zone): the mirror image. */
    :host([side='left']) .panel {
      inset-inline-end: auto;
      inset-inline-start: 0;
      box-shadow: 4px 0 24px rgba(0, 0, 0, 0.3);
    }
    /*
     * From the top (a centred button): the card's width, only as tall as its items (at most the
     * card), which wrap across it.
     */
    :host([side='top']) .panel {
      inset-inline: 0;
      inset-block-end: auto;
      width: 100%;
      max-height: 100%;
      box-shadow: 0 4px 24px rgba(0, 0, 0, 0.3);
    }
    :host([side='top']) .items {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.2em 0.6em;
      padding: 0.6em 0.6em;
    }
    :host([side='top']) .item {
      width: auto;
      border-radius: 999px;
    }
    :host([side='top']) .empty {
      max-width: none;
      text-align: center;
    }
    :host([open]) .panel {
      transform: none;
      visibility: visible;
      pointer-events: auto;
      transition: transform 0.25s ease;
    }
    .panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 0.6em 0.5em 0.6em 1em;
      border-bottom: 1px solid var(--divider-color);
    }
    .title {
      font-size: 1.15em;
      font-weight: var(--ha-font-weight-medium, 500);
    }
    .close {
      display: flex;
      padding: 0.3em;
      border-radius: 50%;
      color: var(--secondary-text-color);
    }
    .close ha-svg-icon {
      --mdc-icon-size: 1.4em;
    }
    .items {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      margin: 0;
      padding: 0.4em 0;
      list-style: none;
    }
    .item {
      display: flex;
      align-items: center;
      gap: 0.9em;
      width: 100%;
      min-height: 2.8em;
      padding: 0.3em 1em;
      text-align: start;
    }
    .item:hover {
      background: rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.06);
    }
    /* An item without an icon keeps its label in line with the others. */
    .item ha-icon,
    .no-icon {
      flex: none;
      width: 1.4em;
      --mdc-icon-size: 1.4em;
      color: var(--va-card-menu-icon-color, var(--state-icon-color, var(--secondary-text-color)));
    }
    /* A toggle item: its entity's on / off / unavailable colour from the theme. */
    .item ha-icon.state {
      color: var(--va-card-menu-item-icon-color);
    }
    /* The page the device is on. */
    .item.active {
      color: var(--primary-color);
      font-weight: var(--ha-font-weight-medium, 500);
    }
    .item.active ha-icon {
      color: var(--primary-color);
    }
    .label {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .empty {
      /* A long message wraps instead of setting the panel's width. */
      max-width: 16em;
      padding: 1em;
      color: var(--secondary-text-color);
    }
  `}}e([ve({attribute:!1})],al.prototype,"hass",void 0),e([ve({attribute:!1})],al.prototype,"va",void 0),e([ve({type:Boolean})],al.prototype,"preview",void 0),e([ve({type:Boolean,reflect:!0})],al.prototype,"open",void 0),e([ve({type:Number})],al.prototype,"transparency",void 0),e([ve({reflect:!0})],al.prototype,"side",void 0),je("va-card-menu",al);const rl="--va-card-viewport-height";let nl;class ll{constructor(e,t){this._host=e,this._enabled=t,this._pendingFirst=!1,this._onResize=()=>this.schedule(),e.addController(this)}hostConnected(){window.addEventListener("resize",this._onResize),window.visualViewport?.addEventListener("resize",this._onResize),this._pendingFirst=!0}hostDisconnected(){window.removeEventListener("resize",this._onResize),window.visualViewport?.removeEventListener("resize",this._onResize),void 0!==this._frame&&cancelAnimationFrame(this._frame),this._frame=void 0}hostUpdated(){this._pendingFirst&&(this._pendingFirst=!1,this._enabled()&&nl&&!this._host.style.getPropertyValue(rl)&&this._host.style.setProperty(rl,nl),this.measure()),this.schedule()}schedule(){void 0===this._frame&&(this._frame=requestAnimationFrame(()=>{this._frame=void 0,this.measure()}))}measure(){const e=this._host.style;if(!this._enabled())return void e.removeProperty(rl);const t=this._host.getBoundingClientRect();if(0===t.width&&0===t.height&&0===t.top)return;const i=window.visualViewport?.height??window.innerHeight,o=t.top+window.scrollY,s=Math.floor(i-o);if(s<120)return void e.removeProperty(rl);const a=`${s}px`;nl=a,e.getPropertyValue(rl)!==a&&e.setProperty(rl,a)}}const cl=["single-tap","double-tap","triple-tap"];function dl(){const e=window.viewassist?.helpers,t=e?.screenTapAction;if("function"==typeof t)return i=>{try{const o=t.call(e,i);o instanceof Promise&&o.catch(()=>{})}catch{}}}const hl=["va-card-widget-card","va-card-menu","a","button","input","select","textarea",'[role="button"]','[role="link"]','[role="checkbox"]','[role="switch"]','[role="slider"]',"[contenteditable]"].join(",");class pl{constructor(e,t){this._host=e,this._enabled=t,this._count=0,this._longDone=!1,this._down=e=>{!e.isPrimary||e.button>0||(this.active&&!this._ownTaps(e)?(clearTimeout(this._tapTimer),this._start={x:e.clientX,y:e.clientY,id:e.pointerId},this._longDone=!1,this._longTimer=setTimeout(()=>{this._longDone=!0,this._count=0,this._report("long-press")},500)):this._reset())},this._move=e=>{if(!this._start||e.pointerId!==this._start.id)return;const t=e.clientX-this._start.x,i=e.clientY-this._start.y;t*t+i*i>100&&this._reset()},this._up=e=>{if(!this._start||e.pointerId!==this._start.id)return;if(clearTimeout(this._longTimer),this._start=void 0,this._longDone)return void(this._longDone=!1);const t=++this._count;if(t>=cl.length)return this._count=0,void this._report(cl[cl.length-1]);this._tapTimer=setTimeout(()=>{this._count=0,this._report(cl[t-1])},300)},this._cancel=()=>this._reset(),this._contextMenu=e=>{this.active&&!this._ownTaps(e)&&e.preventDefault()},e.addController(this)}get active(){return this._enabled()&&!!dl()}hostConnected(){this._host.addEventListener("pointerdown",this._down),this._host.addEventListener("pointermove",this._move),this._host.addEventListener("pointerup",this._up),this._host.addEventListener("pointercancel",this._cancel),this._host.addEventListener("contextmenu",this._contextMenu)}hostDisconnected(){this._host.removeEventListener("pointerdown",this._down),this._host.removeEventListener("pointermove",this._move),this._host.removeEventListener("pointerup",this._up),this._host.removeEventListener("pointercancel",this._cancel),this._host.removeEventListener("contextmenu",this._contextMenu),this._reset()}_ownTaps(e){for(const t of e.composedPath()){if(t===this._host)return!1;if(t instanceof Element&&t.matches(hl))return!0}return!1}_report(e){this._enabled()&&dl()?.(e)}_reset(){clearTimeout(this._longTimer),clearTimeout(this._tapTimer),this._start=void 0,this._count=0,this._longDone=!1}}const ul=new Set(["card","cards","html"]),ml=e=>Object.entries(e).filter(([e])=>!ul.has(e)),gl=e=>ml(e).some(([,e])=>Uo(e)),vl={columns:12,rows:4,min_columns:3,min_rows:2};function fl(e){if(void 0!==e.widgets&&!Array.isArray(e.widgets))throw new Error("widgets must be a list");const t=Ho(e.layout),i=Co(t.type);i?.validate?.({...i.defaults,...t});const o=(e.widgets??[]).map((e,t)=>{if(!e||"object"!=typeof e||"string"!=typeof e.type)throw new Error(`Widget ${t+1} must have a type`);const o=_n(e.type);return o?.validate?.(gl(e)?function(e){const t={...e};for(const[i,o]of ml(e))Uo(o)&&delete t[i];return t}(e):e),i?.placement?.validate(e.placement,`Widget ${t+1} (${e.type})`),o?{...o.defaults,...e}:e});return{background:Ye(e.background),header:Ni(e.header),layout:i?{...i.defaults,...t}:t,widgets:o,nightMode:Dt(e.night_mode)}}class wl extends ce{constructor(){super(...arguments),this.preview=!1,this._alternates=[],this._va=new qs(this),this._variables=new Ss(this),this._widgetVars=new WeakMap,this._screenTaps=new pl(this,()=>!this.preview),this._fit=new ll(this,()=>"panel"===this.layout)}static getConfigElement(){return document.createElement(Oe)}static getStubConfig(){return{header:{clock:{show:!1},weather:{show:!0},timers:{position:"right"}},layout:{type:"grid",columns:1,rows:1},widgets:[{type:"clock"}]}}setConfig(e){if(!e||"object"!=typeof e)throw new Error("Invalid configuration");const t=Mo(e);!function(e){if(void 0!==e&&"string"!=typeof e&&("number"!=typeof e||!Number.isFinite(e)))throw new Error("version must be text or a number, e.g. 1.2.0")}(t.version),function(e){if(void 0===e)return;if(!Array.isArray(e))throw new Error("alternates must be a list");const t=[];e.forEach((e,i)=>{if(!e||"object"!=typeof e||Array.isArray(e))throw new Error(`alternates: entry ${i+1} must be an object`);const o=e.name,s=Tt(o,t);if("empty"===s)throw new Error(`alternates: entry ${i+1} must have a name`);if("reserved"===s)throw new Error(`alternates: "${kt}" is the top-level configuration`);if("duplicate"===s)throw new Error(`alternates: the name "${String(o)}" is used twice`);const a=e.devices;if(void 0!==a&&(!Array.isArray(a)||a.some(e=>"string"!=typeof e)))throw new Error(`alternates "${String(o)}": devices must be a list of device names`);t.push(o)})}(t.alternates),function(e){if(void 0!==e){if(!e||"object"!=typeof e||Array.isArray(e))throw new Error("variables must be a map of names to values");for(const[t,i]of Object.entries(e)){if(!Cs.test(t))throw new Error(`variables: "${t}" must start with a letter or _ and use only letters, digits and _`);if(!["string","number","boolean"].includes(typeof i))throw new Error(`variables: ${t} must be text, a number or true/false`)}}}(t.variables);const i=new Map;for(const e of Vt(t)){const o=Mt(t,e);try{i.set(e,fl(o))}catch(t){if(e===kt)throw t;throw new Error(`alternates "${e}": ${t.message}`,{cause:t})}}this._configs=i,this._variablesConfig=t.variables,this._alternates=(t.alternates??[]).map(({name:e,devices:t})=>({name:e,devices:t}))}getCardSize(){return 4}getGridOptions(){const e=this._configs?.get(kt),t=e&&Co(e.layout.type);return t?.gridOptions??vl}connectedCallback(){var e;super.connectedCallback(),this._unsubscribePreview=(e=()=>{this.preview&&this.requestUpdate()},Pt.add(e),()=>Pt.delete(e))}disconnectedCallback(){super.disconnectedCallback(),this._unsubscribePreview?.(),this._unsubscribePreview=void 0}get _config(){const e=this._configs;if(!e)return;const t=this.preview?Nt:void 0,i=t&&e.has(t)?t:function(e,t){if("string"!=typeof t||!t)return kt;const i=e.find(e=>Array.isArray(e.devices)&&e.devices.includes(t));return i?.name??kt}(this._alternates,this._va.status?.config?.core?.name);return e.get(i)}willUpdate(e){this._variables.update(this._variablesConfig,this.hass,this._va.status),e.has("layout")&&(this.toggleAttribute("ispanel","panel"===this.layout),this._fit.schedule()),this.toggleAttribute("screen-taps",this._screenTaps.active)}render(){if(!this._config||!this.hass)return B;const{background:e,header:t,layout:i,widgets:o,nightMode:s}=this._config,a=t?.elements.find(e=>"menu"===e.type),r=Co(i.type),n=(l=this._va.status,!0===l?.night_mode);var l;const c=n?void 0:function(e,t){if("image"===e.source)return e.image;if("view_assist"===e.source){const e=t?.background;return"string"==typeof e&&e?e:void 0}}(e,this._va.status),d=n?void 0:"color"===(h=e).source&&Qe(h.color)?h.color:void 0;var h,p,u;return F`
      <ha-card
        class=${ue({"has-background":!!c,"dark-color":!!d&&Je(d),night:n})}
        style=${ze({"--va-night-filter":n?(u=s.brightness,`brightness(${u/100}) sepia(0.4) saturate(1.2)`):null})}
        @va-card-menu-open=${this._openMenu}
      >
        <va-card-background
          .url=${c}
          .color=${d}
          .fit=${e.fit}
          .dim=${e.dim}
        ></va-card-background>
        ${t?F`<va-card-header
                class=${t.overlay?"overlay":""}
                .hass=${this.hass}
                .config=${t}
                .va=${this._va.status}
                .preview=${this.preview}
              ></va-card-header>`:B}
        <div class="body">
          ${r?this._renderLayout(i,o,r):this._renderWarning("card.unknown_layout",i.type)}
        </div>
        ${a?F`<va-card-menu
                .hass=${this.hass}
                .va=${this._va.status}
                .preview=${this.preview}
                .side=${p=a.position,"left"===p?"left":"center"===p?"top":"right"}
              ></va-card-menu>`:B}
      </ha-card>
    `}_openMenu(e){e.stopPropagation(),this.shadowRoot?.querySelector("va-card-menu")?.show(e.detail.trigger,e.detail.panel)}_renderLayout(e,t,i){const o=qe(i.element);return Pe`
      <${o}
        .config=${e}
        .hass=${this.hass}
        .va=${this._va.status}
        .preview=${this.preview}
      >
        ${Ve(t,(e,t)=>t,t=>this._renderWidget(t,i,e))}
      </${o}>
    `}_renderWidget(e,t,i){const o=e.slot&&t.slots.includes(e.slot)?e.slot:t.slots[0],s=t.placement?.style(e.placement,i)??{},a=_n(e.type);if(!a)return this._renderWarning("card.unknown_widget",e.type,o,s);const{config:r,error:n}=this._widgetConfig(e,a);if(n)return this._renderWarning("card.invalid_widget",n,o,s);const l=qe(a.element);return Pe`
      <${l}
        slot=${o}
        style=${ze(s)}
        .hass=${this.hass}
        .va=${this._va.status}
        .variables=${this._variables.current}
        .preview=${this.preview}
        .config=${r}
      ></${l}>
    `}_widgetConfig(e,t){if(!gl(e))return{config:e};const i=this._variables.current?.values??{},o=this._widgetVars.get(e);if(o?.values===i)return o;let s,a=function(e,t,i){const o=Object.fromEntries(ml(e)),{config:s}=Xo(o,{vars:i});return{...t,...s,...Object.fromEntries(Object.entries(e).filter(([e])=>ul.has(e)))}}(e,t.defaults,i);try{t.validate?.(a)}catch(e){s=e.message}o&&JSON.stringify(o.config)===JSON.stringify(a)&&(a=o.config);const r={values:i,config:a,error:s};return this._widgetVars.set(e,r),r}_renderWarning(e,t,i,o={}){return F`
      <ha-alert alert-type="warning" slot=${i??B} style=${ze(o)}>
        ${ao(this.hass,e,{type:t})}
      </ha-alert>
    `}static{this.styles=r`
    :host {
      display: block;
      height: 100%;
      /*
       * The theme's text colours, captured above ha-card.has-background (which lightens them over
       * photos), for content on its own mostly solid background (e.g. the weather widget's).
       */
      --va-theme-primary-text-color: var(--primary-text-color);
      --va-theme-secondary-text-color: var(--secondary-text-color);
    }
    /*
     * Screen gestures (ScreenTapController): no double-tap zoom, and no text selection or callout
     * from a long press.
     */
    :host([screen-taps]) {
      touch-action: manipulation;
      -webkit-user-select: none;
      user-select: none;
      -webkit-touch-callout: none;
    }
    /* Measured by ViewportFitController; themes can override with --va-card-panel-height. */
    :host([ispanel]) {
      height: var(--va-card-panel-height, var(--va-card-viewport-height, 100%));
    }
    ha-card {
      height: 100%;
      box-sizing: border-box;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      /* Lets widgets size text with cqi units relative to the card width. (Not "size": that would
         collapse the card to zero height in masonry views where height comes from content.) */
      container-type: inline-size;
    }
    ha-card {
      position: relative;
    }
    /* Light text over photos, as on View Assist dashboards; themeable. */
    ha-card.has-background {
      --primary-text-color: var(--va-background-text-color, #fff);
      --secondary-text-color: var(--va-background-secondary-text-color, rgba(255, 255, 255, 0.8));
      text-shadow: var(--va-background-text-shadow, 0 1px 3px rgba(0, 0, 0, 0.4));
    }
    /* Light text on a dark background colour (no shadow: a flat colour doesn't need one). */
    ha-card.dark-color {
      --primary-text-color: var(--va-background-text-color, #fff);
      --secondary-text-color: var(--va-background-secondary-text-color, rgba(255, 255, 255, 0.8));
    }
    /*
     * Night mode (see night-mode.ts): a black card with a dark palette (dark surfaces and cards,
     * light text, dark notepaper), then the whole card dimmed and warmed by one filter, so
     * nothing is bright enough to light up the room. Every colour stays themable.
     */
    ha-card {
      transition: filter 1s;
    }
    ha-card.night {
      background: var(--va-night-background, #000);
      filter: var(--va-night-filter);
      text-shadow: none;
      --ha-card-background: var(--va-night-background, #000);
      --card-background-color: var(--va-night-background, #000);
      --primary-background-color: var(--va-night-background, #000);
      --secondary-background-color: var(--va-night-surface-color, #161616);
      --primary-text-color: var(--va-night-text-color, #e6e6e6);
      --secondary-text-color: var(--va-night-secondary-text-color, #a0a0a0);
      --va-theme-primary-text-color: var(--va-night-text-color, #e6e6e6);
      --va-theme-secondary-text-color: var(--va-night-secondary-text-color, #a0a0a0);
      --rgb-primary-text-color: 230, 230, 230;
      --divider-color: rgba(255, 255, 255, 0.12);
      --va-todo-paper-color: var(--va-night-surface-color, #161616);
      --va-todo-paper-ink-color: var(--va-night-text-color, #e6e6e6);
      --va-todo-paper-line-color: rgba(120, 160, 220, 0.3);
      --va-todo-paper-margin-color: rgba(220, 90, 90, 0.45);
      --va-todo-paper-shadow: none;
    }
    /* Widget panels and embedded cards: a step up from black, so they still read as panels. */
    ha-card.night .body,
    ha-card.night va-card-header {
      --va-card-base-background: var(--va-night-surface-color, #161616);
      --ha-card-background: var(--va-night-surface-color, #161616);
    }
    va-card-header {
      flex: none;
      position: relative;
    }
    /*
     * Overlay: the header is drawn over the content, which then fills the card from the top. The
     * header's empty space lets taps through to the content below; its items still take them.
     */
    va-card-header.overlay {
      position: absolute;
      inset: 0 0 auto;
      z-index: 1;
      pointer-events: none;
    }
    .body {
      flex: 1;
      min-height: 0;
      position: relative;
      /* Theme card background, captured for embedded cards' transparency (see widgets/card.ts). */
      --va-card-base-background: var(--ha-card-background, var(--card-background-color, #fff));
    }
    /* The same for the header's pills (the timers element). */
    va-card-header {
      --va-card-base-background: var(--ha-card-background, var(--card-background-color, #fff));
    }
    /*
     * A panel view squares off its card by setting --ha-card-border-radius/width/box-shadow on it,
     * which every nested card inherits. HA stashes the theme values in --restore-card-* for
     * nested cards (HA's stack cards do the same). Restore them for embedded cards, while our own
     * outer card stays full-bleed.
     */
    :host([ispanel]) .body {
      --ha-card-border-radius: var(--restore-card-border-radius);
      --ha-card-border-width: var(--restore-card-border-width);
      --ha-card-box-shadow: var(--restore-card-box-shadow);
    }
  `}}e([ve({attribute:!1})],wl.prototype,"hass",void 0),e([ve({type:Boolean})],wl.prototype,"preview",void 0),e([ve({attribute:!1})],wl.prototype,"layout",void 0),e([fe()],wl.prototype,"_configs",void 0),je(Re,wl),je(Oe,Jn),window.customCards=window.customCards??[],window.customCards.some(e=>e.type===Re)||window.customCards.push({type:Re,name:De,description:"Configurable layouts and widgets for View Assist dashboards.",preview:!0,documentationURL:"https://dinki.github.io/View-Assist/"}),console.info(`%c ${De.toUpperCase()} %c ${Ne} `,"color: white; background: #03a9f4; font-weight: 700;","color: #03a9f4; background: white; font-weight: 700;");export{wl as ViewAssistCard};
