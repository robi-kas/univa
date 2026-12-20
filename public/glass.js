/* Liquid Glass UI (MIT, github.com/bilalgursen/liquid-glass) and Preact (MIT). Built by glass/build.ts. */
var wo,j,hr,Sa,rn,lr,fr,mr,Bo,po,eo,pr,Fo,Ao,Po,Ea,bo={},_o=[],ka=/acit|ex(?:s|g|n|p|$)|rph|grid|ows|mnc|ntw|ine[ch]|zoo|^ord|itera/i,to=Array.isArray;function qt(t,e){for(var n in e)t[n]=e[n];return t}function No(t){t&&t.parentNode&&t.parentNode.removeChild(t)}function no(t,e,n){var s,a,l,c={};for(l in e)l=="key"?s=e[l]:l=="ref"?a=e[l]:c[l]=e[l];if(arguments.length>2&&(c.children=arguments.length>3?wo.call(arguments,2):n),typeof t=="function"&&t.defaultProps!=null)for(l in t.defaultProps)c[l]===void 0&&(c[l]=t.defaultProps[l]);return go(t,c,s,a,null)}function go(t,e,n,s,a){var l={type:t,props:e,key:n,ref:s,__k:null,__:null,__b:0,__e:null,__c:null,constructor:void 0,__v:a??++hr,__i:-1,__u:0};return a==null&&j.vnode!=null&&j.vnode(l),l}function gt(t){return t.children}function Ct(t,e){this.props=t,this.context=e}function vn(t,e){if(e==null)return t.__?vn(t.__,t.__i+1):null;for(var n;e<t.__k.length;e++)if((n=t.__k[e])!=null&&n.__e!=null)return n.__e;return typeof t.type=="function"?vn(t):null}function Ra(t){if(t.__P&&t.__d){var e=t.__v,n=e.__e,s=[],a=[],l=qt({},e);l.__v=e.__v+1,j.vnode&&j.vnode(l),Do(t.__P,l,e,t.__n,t.__P.namespaceURI,32&e.__u?[n]:null,s,n??vn(e),!!(32&e.__u),a),l.__v=e.__v,l.__.__k[l.__i]=l,wr(s,l,a),e.__e=e.__=null,l.__e!=n&&gr(l)}}function gr(t){if((t=t.__)!=null&&t.__c!=null)return t.__e=t.__c.base=null,t.__k.some(function(e){if(e!=null&&e.__e!=null)return t.__e=t.__c.base=e.__e}),gr(t)}function ur(t){(!t.__d&&(t.__d=!0)&&rn.push(t)&&!xo.__r++||lr!=j.debounceRendering)&&((lr=j.debounceRendering)||fr)(xo)}function xo(){try{for(var t,e=1;rn.length;)rn.length>e&&rn.sort(mr),t=rn.shift(),e=rn.length,Ra(t)}finally{rn.length=xo.__r=0}}function br(t,e,n,s,a,l,c,f,_,h,b){var y,u,v,A,I,W,H=s&&s.__k||_o,P=e.length;for(_=Ta(n,e,H,_,P),y=0;y<P;y++)(v=n.__k[y])!=null&&(u=v.__i!=-1&&H[v.__i]||bo,v.__i=y,W=Do(t,v,u,a,l,c,f,_,h,b),A=v.__e,v.ref&&u.ref!=v.ref&&(u.ref&&Oo(u.ref,null,v),b.push(v.ref,v.__c||A,v)),I==null&&A!=null&&(I=A),4&v.__u?(_=_r(v,_,t),u.__e&&(u.__e=null)):typeof v.type=="function"&&W!==void 0?_=W:A&&(_=A.nextSibling),v.__u&=-7);return n.__e=I,_}function Ta(t,e,n,s,a){var l,c,f,_,h,b=n.length,y=b,u=0;for(t.__k=new Array(a),l=0;l<a;l++)(c=e[l])!=null&&typeof c!="boolean"&&typeof c!="function"?(typeof c=="string"||typeof c=="number"||typeof c=="bigint"||c.constructor==String?c=t.__k[l]=go(null,c,null,null,null):to(c)?c=t.__k[l]=go(gt,{children:c},null,null,null):c.constructor===void 0&&c.__b>0?c=t.__k[l]=go(c.type,c.props,c.key,c.ref?c.ref:null,c.__v):t.__k[l]=c,_=l+u,c.__=t,c.__b=t.__b+1,f=null,(h=c.__i=Ca(c,n,_,y))!=-1&&(y--,(f=n[h])&&(f.__u|=2)),f==null||f.__v==null?(h==-1&&(a>b?u--:a<b&&u++),typeof c.type!="function"&&(c.__u|=4)):h!=_&&(h==_-1?u--:h==_+1?u++:(h>_?u--:u++,c.__u|=4))):t.__k[l]=null;if(y)for(l=0;l<b;l++)(f=n[l])!=null&&(2&f.__u)==0&&(f.__e==s&&(s=vn(f)),vr(f,f));return s}function _r(t,e,n){var s,a;if(typeof t.type=="function"){for(s=t.__k,a=0;s&&a<s.length;a++)s[a]&&(s[a].__=t,e=_r(s[a],e,n));return e}t.__e!=e&&(e&&t.type&&!e.parentNode&&(e=vn(t)),e=n.insertBefore(t.__e,e||null));do e=e&&e.nextSibling;while(e!=null&&e.nodeType==8);return e}function oo(t,e){return e=e||[],t==null||typeof t=="boolean"||(to(t)?t.some(function(n){oo(n,e)}):e.push(t)),e}function Ca(t,e,n,s){var a,l,c,f=t.key,_=t.type,h=e[n],b=h!=null&&(2&h.__u)==0;if(h===null&&f==null||b&&f==h.key&&_==h.type)return n;if(s>(b?1:0)){for(a=n-1,l=n+1;a>=0||l<e.length;)if((h=e[c=a>=0?a--:l++])!=null&&(2&h.__u)==0&&f==h.key&&_==h.type)return c}return-1}function cr(t,e,n){e[0]=="-"?t.setProperty(e,n??""):t[e]=n==null?"":typeof n!="number"||ka.test(e)?n:n+"px"}function mo(t,e,n,s,a){var l,c;e:if(e=="style")if(typeof n=="string")t.style.cssText=n;else{if(typeof s=="string"&&(t.style.cssText=s=""),s)for(e in s)n&&e in n||cr(t.style,e,"");if(n)for(e in n)s&&n[e]==s[e]||cr(t.style,e,n[e])}else if(e[0]=="o"&&e[1]=="n")l=e!=(e=e.replace(pr,"$1")),c=e.toLowerCase(),e=c in t||e=="onFocusOut"||e=="onFocusIn"?c.slice(2):e.slice(2),t.l||(t.l={}),t.l[e+l]=n,n?s?n[eo]=s[eo]:(n[eo]=Fo,t.addEventListener(e,l?Po:Ao,l)):t.removeEventListener(e,l?Po:Ao,l);else{if(a=="http://www.w3.org/2000/svg")e=e.replace(/xlink(H|:h)/,"h").replace(/sName$/,"s");else if(e!="width"&&e!="height"&&e!="href"&&e!="list"&&e!="form"&&e!="tabIndex"&&e!="download"&&e!="rowSpan"&&e!="colSpan"&&e!="role"&&e!="popover"&&e in t)try{t[e]=n??"";break e}catch{}typeof n=="function"||(n==null||n===!1&&e[4]!="-"?t.removeAttribute(e):t.setAttribute(e,e=="popover"&&n==1?"":n))}}function dr(t){return function(e){if(this.l){var n=this.l[e.type+t];if(e[po]==null)e[po]=Fo++;else if(e[po]<n[eo])return;return n(j.event?j.event(e):e)}}}function Do(t,e,n,s,a,l,c,f,_,h){var b,y,u,v,A,I,W,H,P,S,k,q,F,de,te,ie,ae=e.type;if(e.constructor!==void 0)return null;128&n.__u&&(_=!!(32&n.__u),l=[f=e.__e=n.__e]),(b=j.__b)&&b(e);e:if(typeof ae=="function"){y=c.length;try{if(P=e.props,S=ae.prototype&&ae.prototype.render,k=(b=ae.contextType)&&s[b.__c],q=b?k?k.props.value:b.__:s,n.__c?H=(u=e.__c=n.__c).__=u.__E:(S?e.__c=u=new ae(P,q):(e.__c=u=new Ct(P,q),u.constructor=ae,u.render=Ba),k&&k.sub(u),u.state||(u.state={}),u.__n=s,v=u.__d=!0,u.__h=[],u._sb=[]),S&&u.__s==null&&(u.__s=u.state),S&&ae.getDerivedStateFromProps!=null&&(u.__s==u.state&&(u.__s=qt({},u.__s)),qt(u.__s,ae.getDerivedStateFromProps(P,u.__s))),A=u.props,I=u.state,u.__v=e,v)S&&ae.getDerivedStateFromProps==null&&u.componentWillMount!=null&&u.componentWillMount(),S&&u.componentDidMount!=null&&u.__h.push(u.componentDidMount);else{if(S&&ae.getDerivedStateFromProps==null&&P!==A&&u.componentWillReceiveProps!=null&&u.componentWillReceiveProps(P,q),e.__v==n.__v||!u.__e&&u.shouldComponentUpdate!=null&&u.shouldComponentUpdate(P,u.__s,q)===!1){e.__v!=n.__v&&(u.props=P,u.state=u.__s,u.__d=!1),e.__e=n.__e,e.__k=n.__k,e.__k.some(function(he){he&&(he.__=e)}),_o.push.apply(u.__h,u._sb),u._sb=[],u.__h.length&&c.push(u),f=vn(n);break e}u.componentWillUpdate!=null&&u.componentWillUpdate(P,u.__s,q),S&&u.componentDidUpdate!=null&&u.__h.push(function(){u.componentDidUpdate(A,I,W)})}if(u.context=q,u.props=P,u.__P=t,u.__e=!1,F=j.__r,de=0,S)u.state=u.__s,u.__d=!1,F&&F(e),b=u.render(u.props,u.state,u.context),_o.push.apply(u.__h,u._sb),u._sb=[];else do u.__d=!1,F&&F(e),b=u.render(u.props,u.state,u.context),u.state=u.__s;while(u.__d&&++de<25);u.state=u.__s,u.getChildContext!=null&&(s=qt(qt({},s),u.getChildContext())),S&&!v&&u.getSnapshotBeforeUpdate!=null&&(W=u.getSnapshotBeforeUpdate(A,I)),te=b!=null&&b.type===gt&&b.key==null?yr(b.props.children):b,f=br(t,to(te)?te:[te],e,n,s,a,l,c,f,_,h),u.base=e.__e,e.__u&=-161,u.__h.length&&c.push(u),H&&(u.__E=u.__=null)}catch(he){if(c.length=y,e.__v=null,_||l!=null){if(he.then){for(e.__u|=_?160:128;f&&f.nodeType==8&&f.nextSibling;)f=f.nextSibling;l!=null&&(l[l.indexOf(f)]=null),e.__e=f}else if(l!=null)for(ie=l.length;ie--;)No(l[ie])}else e.__e=n.__e;e.__k==null&&(e.__k=n.__k||[]),he.then||xr(e),j.__e(he,e,n)}}else l==null&&e.__v==n.__v?(e.__k=n.__k,e.__e=n.__e):f=e.__e=La(n.__e,e,n,s,a,l,c,_,h);return(b=j.diffed)&&b(e),128&e.__u?void 0:f}function xr(t){t&&(t.__c&&(t.__c.__e=!0),t.__k&&t.__k.some(xr))}function wr(t,e,n){for(var s=0;s<n.length;s++)Oo(n[s],n[++s],n[++s]);j.__c&&j.__c(e,t),t.some(function(a){try{t=a.__h,a.__h=[],t.some(function(l){l.call(a)})}catch(l){j.__e(l,a.__v)}})}function yr(t){return typeof t!="object"||t==null||t.__b>0?t:to(t)?t.map(yr):t.constructor!==void 0?null:qt({},t)}function La(t,e,n,s,a,l,c,f,_){var h,b,y,u,v,A,I,W=n.props||bo,H=e.props,P=e.type;if(P=="svg"?a="http://www.w3.org/2000/svg":P=="math"?a="http://www.w3.org/1998/Math/MathML":a||(a="http://www.w3.org/1999/xhtml"),l!=null){for(h=0;h<l.length;h++)if((v=l[h])&&"setAttribute"in v==!!P&&(P?v.localName==P:v.nodeType==3)){t=v,l[h]=null;break}}if(t==null){if(P==null)return document.createTextNode(H);t=document.createElementNS(a,P,H.is&&H),f&&(j.__m&&j.__m(e,l),f=!1),l=null}if(P==null)W===H||f&&t.data==H||(t.data=H);else{if(l=P=="textarea"&&H.defaultValue!=null?null:l&&wo.call(t.childNodes),!f&&l!=null)for(W={},h=0;h<t.attributes.length;h++)W[(v=t.attributes[h]).name]=v.value;for(h in W)v=W[h],h=="dangerouslySetInnerHTML"?y=v:h=="children"||h in H||h=="value"&&"defaultValue"in H||h=="checked"&&"defaultChecked"in H||mo(t,h,null,v,a);for(h in H)v=H[h],h=="children"?u=v:h=="dangerouslySetInnerHTML"?b=v:h=="value"?A=v:h=="checked"?I=v:f&&typeof v!="function"||W[h]===v||mo(t,h,v,W[h],a);if(b)f||y&&(b.__html==y.__html||b.__html==t.innerHTML)||(t.innerHTML=b.__html),e.__k=[];else if(y&&(t.innerHTML=""),br(e.type=="template"?t.content:t,to(u)?u:[u],e,n,s,P=="foreignObject"?"http://www.w3.org/1999/xhtml":a,l,c,l?l[0]:n.__k&&vn(n,0),f,_),l!=null)for(h=l.length;h--;)No(l[h]);f&&P!="textarea"||(h="value",P=="progress"&&A==null?t.removeAttribute("value"):A!=null&&(A!==t[h]||P=="progress"&&!A||P=="option"&&A!=W[h])&&mo(t,h,A,W[h],a),h="checked",I!=null&&I!=t[h]&&mo(t,h,I,W[h],a))}return t}function Oo(t,e,n){try{if(typeof t=="function"){var s=typeof t.__u=="function";s&&t.__u(),s&&e==null||(t.__u=t(e))}else t.current=e}catch(a){j.__e(a,n)}}function vr(t,e,n){var s,a;if(j.unmount&&j.unmount(t),(s=t.ref)&&(s.current&&s.current!=t.__e||Oo(s,null,e)),(s=t.__c)!=null){if(s.componentWillUnmount)try{s.componentWillUnmount()}catch(l){j.__e(l,e)}s.base=s.__P=s.__n=null}if(s=t.__k)for(a=0;a<s.length;a++)s[a]&&vr(s[a],e,n||typeof t.type!="function");n||No(t.__e),t.__c=t.__=t.__e=void 0}function Ba(t,e,n){return this.constructor(t,n)}function Go(t,e,n){var s,a,l,c;e==document&&(e=document.documentElement),j.__&&j.__(t,e),a=(s=typeof n=="function")?null:n&&n.__k||e.__k,l=[],c=[],Do(e,t=(!s&&n||e).__k=no(gt,null,[t]),a||bo,bo,e.namespaceURI,!s&&n?[n]:a?null:e.firstChild?wo.call(e.childNodes):null,l,!s&&n?n:a?a.__e:e.firstChild,s,c),wr(l,t,c),t.props.children=null}wo=_o.slice,j={__e:function(t,e,n,s){for(var a,l,c;e=e.__;)if((a=e.__c)&&!a.__)try{if((l=a.constructor)&&l.getDerivedStateFromError!=null&&(a.setState(l.getDerivedStateFromError(t)),c=a.__d),a.componentDidCatch!=null&&(a.componentDidCatch(t,s||{}),c=a.__d),c)return a.__E=a}catch(f){t=f}throw t}},hr=0,Sa=function(t){return t!=null&&t.constructor===void 0},Ct.prototype.setState=function(t,e){var n;n=this.__s!=null&&this.__s!=this.state?this.__s:this.__s=qt({},this.state),typeof t=="function"&&(t=t(qt({},n),this.props)),t&&qt(n,t),t!=null&&this.__v&&(e&&this._sb.push(e),ur(this))},Ct.prototype.forceUpdate=function(t){this.__v&&(this.__e=!0,t&&this.__h.push(t),ur(this))},Ct.prototype.render=gt,rn=[],fr=typeof Promise=="function"?Promise.prototype.then.bind(Promise.resolve()):setTimeout,mr=function(t,e){return t.__v.__b-e.__v.__b},xo.__r=0,Bo=Math.random().toString(8),po="__d"+Bo,eo="__a"+Bo,pr=/(PointerCapture)$|Capture$/i,Fo=0,Ao=dr(!1),Po=dr(!0),Ea=0;var vo,ht,Io,Mr,Uo=0,Br=[],Oe=j,Sr=Oe.__b,Er=Oe.__r,kr=Oe.diffed,Rr=Oe.__c,Tr=Oe.unmount,Cr=Oe.__;function Ar(t,e){Oe.__h&&Oe.__h(ht,t,Uo||e),Uo=0;var n=ht.__H||(ht.__H={__:[],__h:[]});return t>=n.__.length&&n.__.push({}),n.__[t]}function Nn(t,e){var n=Ar(vo++,3);!Oe.__s&&Pr(n.__H,e)&&(n.__=t,n.u=e,ht.__H.__h.push(n))}function Lt(t){return Uo=5,Mo(function(){return{current:t}},[])}function Mo(t,e){var n=Ar(vo++,7);return Pr(n.__H,e)&&(n.__=t(),n.__H=e,n.__h=t),n.__}function Aa(){for(var t;t=Br.shift();){var e=t.__H;if(t.__P&&e)try{e.__h.some(yo),e.__h.some(zo),e.__h=[]}catch(n){e.__h=[],Oe.__e(n,t.__v)}}}Oe.__b=function(t){ht=null,Sr&&Sr(t)},Oe.__=function(t,e){t&&e.__k&&e.__k.__m&&(t.__m=e.__k.__m),Cr&&Cr(t,e)},Oe.__r=function(t){Er&&Er(t),vo=0;var e=(ht=t.__c).__H;e&&(Io===ht?(e.__h=[],ht.__h=[],e.__.some(function(n){n.__N&&(n.__=n.__N),n.u=n.__N=void 0})):(e.__h.some(yo),e.__h.some(zo),e.__h=[],vo=0)),Io=ht},Oe.diffed=function(t){kr&&kr(t);var e=t.__c;e&&e.__H&&(e.__H.__h.length&&(Br.push(e)!==1&&Mr===Oe.requestAnimationFrame||((Mr=Oe.requestAnimationFrame)||Pa)(Aa)),e.__H.__.some(function(n){n.u&&(n.__H=n.u,n.u=void 0)})),Io=ht=null},Oe.__c=function(t,e){e.some(function(n){try{n.__h.some(yo),n.__h=n.__h.filter(function(s){return!s.__||zo(s)})}catch(s){e.some(function(a){a.__h&&(a.__h=[])}),e=[],Oe.__e(s,n.__v)}}),Rr&&Rr(t,e)},Oe.unmount=function(t){Tr&&Tr(t);var e,n=t.__c;n&&n.__H&&(n.__H.__.some(function(s){try{yo(s)}catch(a){e=a}}),n.__H=void 0,e&&Oe.__e(e,n.__v))};var Lr=typeof requestAnimationFrame=="function";function Pa(t){var e,n=function(){clearTimeout(s),Lr&&cancelAnimationFrame(e),setTimeout(t)},s=setTimeout(n,35);Lr&&(e=requestAnimationFrame(n))}function yo(t){var e=ht,n=t.__c;typeof n=="function"&&(t.__c=void 0,n()),ht=e}function zo(t){var e=ht;t.__c=t.__(),ht=e}function Pr(t,e){return!t||t.length!==e.length||e.some(function(n,s){return n!==t[s]})}function Ga(t,e){for(var n in e)t[n]=e[n];return t}function Fr(t,e){for(var n in t)if(n!=="__source"&&!(n in e))return!0;for(var s in e)if(s!=="__source"&&t[s]!==e[s])return!0;return!1}function Nr(t,e){this.props=t,this.context=e}(Nr.prototype=new Ct).isPureReactComponent=!0,Nr.prototype.shouldComponentUpdate=function(t,e){return Fr(this.props,t)||Fr(this.state,e)};var Dr=j.__b;j.__b=function(t){t.type&&t.type.__f&&t.ref&&(t.props.ref=t.ref,t.ref=null),Dr&&Dr(t)};var Ds=typeof Symbol<"u"&&Symbol.for&&Symbol.for("react.forward_ref")||3911;var Ia=j.__e;j.__e=function(t,e,n,s){if(t.then){for(var a,l=e;l=l.__;)if((a=l.__c)&&a.__c)return e.__e==null&&(e.__e=n.__e,e.__k=n.__k||[]),a.__c(t,e)}Ia(t,e,n,s)};var Or=j.unmount;function Hr(t,e,n){return t&&(t.__c&&t.__c.__H&&(t.__c.__H.__.forEach(function(s){typeof s.__c=="function"&&s.__c()}),t.__c.__H=null),(t=Ga({},t)).__c!=null&&(t.__c.__P===n&&(t.__c.__P=e),t.__c.__e=!0,t.__c=null),t.__k=t.__k&&t.__k.map(function(s){return Hr(s,e,n)})),t}function Xr(t,e,n){return t&&n&&(t.__v=null,t.__k=t.__k&&t.__k.map(function(s){return Xr(s,e,n)}),t.__c&&t.__c.__P===e&&(t.__e&&n.appendChild(t.__e),t.__c.__e=!0,t.__c.__P=n)),t}function Wo(){this.__u=0,this.o=null,this.__b=null}function $r(t){var e=t.__&&t.__.__c;return e&&e.__a&&e.__a(t)}function So(){this.i=null,this.l=null}j.unmount=function(t){var e=t.__c;e&&(e.__z=!0),e&&e.__R&&e.__R(),e&&32&t.__u&&(t.type=null),Or&&Or(t)},(Wo.prototype=new Ct).__c=function(t,e){var n=e.__c,s=this;s.o==null&&(s.o=[]),s.o.push(n);var a=$r(s.__v),l=!1,c=function(){l||s.__z||(l=!0,n.__R=null,a?a(_):_())};n.__R=c;var f=n.__P;n.__P=null;var _=function(){if(!--s.__u){if(s.state.__a){var h=s.state.__a;s.__v.__k[0]=Xr(h,h.__c.__P,h.__c.__O)}var b;for(s.setState({__a:s.__b=null});b=s.o.pop();)b.__P=f,b.forceUpdate()}};s.__u++||32&e.__u||s.setState({__a:s.__b=s.__v.__k[0]}),t.then(c,c)},Wo.prototype.componentWillUnmount=function(){this.o=[]},Wo.prototype.render=function(t,e){if(this.__b){if(this.__v.__k){var n=document.createElement("div"),s=this.__v.__k[0].__c;this.__v.__k[0]=Hr(this.__b,n,s.__O=s.__P)}this.__b=null}var a=e.__a&&no(gt,null,t.fallback);return a&&(a.__u&=-33),[no(gt,null,e.__a?null:t.children),a]};var Gr=function(t,e,n){if(++n[1]===n[0]&&t.l.delete(e),t.props.revealOrder&&(t.props.revealOrder[0]!=="t"||!t.l.size))for(n=t.i;n;){for(;n.length>3;)n.pop()();if(n[1]<n[0])break;t.i=n=n[2]}};(So.prototype=new Ct).__a=function(t){var e=this,n=$r(e.__v),s=e.l.get(t);return s[0]++,function(a){var l=function(){e.props.revealOrder?(s.push(a),Gr(e,t,s)):a()};n?n(l):l()}},So.prototype.render=function(t){this.i=null,this.l=new Map;var e=oo(t.children);t.revealOrder&&t.revealOrder[0]==="b"&&e.reverse();for(var n=e.length;n--;)this.l.set(e[n],this.i=[1,0,this.i]);return t.children},So.prototype.componentDidUpdate=So.prototype.componentDidMount=function(){var t=this;this.l.forEach(function(e,n){Gr(t,n,e)})};var Ua=typeof Symbol<"u"&&Symbol.for&&Symbol.for("react.element")||60103,za=/^(?:accent|alignment|arabic|baseline|cap|clip(?!PathU)|color|dominant|fill|flood|font|glyph(?!R)|horiz|image(!S)|letter|lighting|marker(?!H|W|U)|overline|paint|pointer|shape|stop|strikethrough|stroke|text(?!L)|transform|underline|unicode|units|v|vector|vert|word|writing|x(?!C))[A-Z]/,Wa=/^on(Ani|Tra|Tou|BeforeInp|Compo)/,Ha=/[A-Z0-9]/g,Xa=typeof document<"u",$a=function(t){return(typeof Symbol<"u"&&typeof Symbol()=="symbol"?/fil|che|rad/:/fil|che|ra/).test(t)};Ct.prototype.isReactComponent=!0,["componentWillMount","componentWillReceiveProps","componentWillUpdate"].forEach(function(t){Object.defineProperty(Ct.prototype,t,{configurable:!0,get:function(){return this["UNSAFE_"+t]},set:function(e){Object.defineProperty(this,t,{configurable:!0,writable:!0,value:e})}})});var Ir=j.event;j.event=function(t){return Ir&&(t=Ir(t)),t.persist=function(){},t.isPropagationStopped=function(){return this.cancelBubble},t.isDefaultPrevented=function(){return this.defaultPrevented},t.nativeEvent=t};var Vr,Va={configurable:!0,get:function(){return this.class}},Ur=j.vnode;j.vnode=function(t){typeof t.type=="string"&&(function(e){var n=e.props,s=e.type,a={},l=s.indexOf("-")==-1;for(var c in n){var f=n[c];if(!(c==="value"&&"defaultValue"in n&&f==null||Xa&&c==="children"&&s==="noscript"||c==="class"||c==="className")){var _=c.toLowerCase();c==="defaultValue"&&"value"in n&&n.value==null?c="value":c==="download"&&f===!0?f="":_==="translate"&&f==="no"?f=!1:_[0]==="o"&&_[1]==="n"?_==="ondoubleclick"?c="ondblclick":_!=="onchange"||s!=="input"&&s!=="textarea"||$a(n.type)?_==="onfocus"?c="onfocusin":_==="onblur"?c="onfocusout":Wa.test(c)&&(c=_):_=c="oninput":l&&za.test(c)?c=c.replace(Ha,"-$&").toLowerCase():f===null&&(f=void 0),_==="oninput"&&a[c=_]&&(c="oninputCapture"),a[c]=f}}s=="select"&&(a.multiple&&Array.isArray(a.value)&&(a.value=oo(n.children).forEach(function(h){h.props.selected=a.value.indexOf(h.props.value)!=-1})),a.defaultValue!=null&&(a.value=oo(n.children).forEach(function(h){h.props.selected=a.multiple?a.defaultValue.indexOf(h.props.value)!=-1:a.defaultValue==h.props.value}))),n.class&&!n.className?(a.class=n.class,Object.defineProperty(a,"className",Va)):n.className&&(a.class=a.className=n.className),e.props=a})(t),t.$$typeof=Ua,Ur&&Ur(t)};var zr=j.__r;j.__r=function(t){zr&&zr(t),Vr=t.__c};var Wr=j.diffed;j.diffed=function(t){Wr&&Wr(t);var e=t.props,n=t.__e;n!=null&&t.type==="textarea"&&"value"in e&&e.value!==n.value&&(n.value=e.value==null?"":e.value),Vr=null};var Ya=["TopLeft","TopRight","BottomRight","BottomLeft"];function Yr(t,e,n){let s=t.borderRadius;if(s&&!s.includes("%")&&!s.includes(" ")&&!s.includes("/"))return Math.min(parseFloat(s)||0,e/2,n/2);let a=t.borderTopLeftRadius;return!a.includes("%")&&!a.includes(" ")&&a===t.borderTopRightRadius&&a===t.borderBottomRightRadius&&a===t.borderBottomLeftRadius?Math.min(parseFloat(a)||0,e/2,n/2):Ya.map(l=>{let[c="0",f=c]=t[`border${l}Radius`].split(" ");return{x:Math.max(0,Mn(c,e)),y:Math.max(0,Mn(f,n))}})}var na=t=>typeof t=="number"?t>0:t.some(e=>e.x>0&&e.y>0),qa=(t,e)=>typeof t=="number"?Math.max(0,t-e):t.map(n=>({x:Math.max(0,n.x-e),y:Math.max(0,n.y-e)})),ro=t=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function Kt(t,e){let n=[],s=0,a=0;for(let l=0;l<t.length;l++){let c=t[l];c==="("?s++:c===")"?s--:c===e&&s===0&&(n.push(t.slice(a,l)),a=l+1)}return n.push(t.slice(a)),n.map(l=>l.trim()).filter(Boolean)}var Mn=(t,e)=>t.endsWith("%")?e*parseFloat(t)/100:parseFloat(t)||0;function Dn(t,e){if(!t)return e/2;let n=/^calc\(([-\d.]+)% ([+-]) ([\d.]+)px\)$/.exec(t);return n?e*Number(n[1])/100+(n[2]==="-"?-1:1)*Number(n[3]):/^-?[\d.]/.test(t)?Mn(t,e):t==="left"||t==="top"?0:t==="right"||t==="bottom"?e:e/2}function Vo(t,e,n){let[s,a,l,c]=Kt(t," ");return c?[s==="right"?e-Dn(a,e):Dn(a,e),l==="bottom"?n-Dn(c,n):Dn(c,n)]:((s==="top"||s==="bottom"||a==="left"||a==="right")&&([s,a]=[a,s]),[Dn(s,e),Dn(a,n)])}var qr=new WeakMap;function Gn(t,e=""){let n=qr.get(t);if(n&&n.key===e)return n.ok;let s=!1;try{let a=document.createElement("canvas");a.width=a.height=1;let l=a.getContext("2d",{willReadFrequently:!0});l&&(l.drawImage(t,0,0,1,1),l.getImageData(0,0,1,1),s=!0)}catch{}return qr.set(t,{key:e,ok:s}),s}var Ho=new WeakMap;function Yo(t,e){if(t.complete)return t.naturalWidth>0;if(!e)return!1;let n=Ho.get(t);if(!n){let s=n=new Set;Ho.set(t,s),t.addEventListener("load",()=>{Ho.delete(t),s.forEach(a=>a())},{once:!0})}return n.add(e),!1}var ja=t=>{try{let e=new URL(t,location.href);return e.protocol==="data:"||e.protocol==="blob:"||e.origin===location.origin}catch{return!1}},Eo=new Map;function oa(t){let e=Eo.get(t);return e||(Eo.size>200&&Eo.clear(),e=new Image,ja(t)||(e.crossOrigin="anonymous"),e.decoding="async",e.src=t,Eo.set(t,e)),e}function jr(t,e,n,s,a,l,c){let f=c.objectFit,_=a.w,h=a.h;if(f!=="fill"){let v=Math.min(a.w/n,a.h/s),A=f==="cover"?Math.max(a.w/n,a.h/s):f==="none"?1:f==="scale-down"?Math.min(1,v):v;_=n*A,h=s*A}let[b,y]=Vo(c.objectPosition,a.w-_,a.h-h),u=na(l)||_>a.w+.5||h>a.h+.5;u&&(t.save(),t.beginPath(),t.roundRect(a.x,a.y,a.w,a.h,l),t.clip()),t.drawImage(e,a.x+b,a.y+y,_,h),u&&t.restore()}var Kr=new WeakMap,Jr=!1;function Ka(t,e,n,s,a,l){if(Jr)return;let c=`${n}|${l}|${Math.round(s.w)}x${Math.round(s.h)}`,f=Kr.get(e);if(!f||f.key!==c){let _=e.cloneNode(!0),h=[e,...e.querySelectorAll("*")],b=[_,..._.querySelectorAll("*")];h.forEach((u,v)=>{let A=getComputedStyle(u),I=b[v];I.removeAttribute("class"),I.style.fill=A.fill,I.style.stroke=A.stroke,I.style.animation="none"}),_.setAttribute("xmlns","http://www.w3.org/2000/svg"),_.setAttribute("width",String(s.w)),_.setAttribute("height",String(s.h)),_.style.color=n;let y=new Image;y.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(_))}`,f={key:c,image:y},Kr.set(e,f)}Yo(f.image,a)&&(Gn(f.image)?t.drawImage(f.image,s.x,s.y,s.w,s.h):Jr=!0)}function Zr(t,e){let n=[];for(let s of t){let a=Kt(s," "),l=[];for(;a.length&&/^-?[\d.]+(%|px)$/.test(a[a.length-1]);)l.unshift(a.pop());if(!a.length)continue;let c=a.join(" ").replace(/currentcolor/gi,e);l.length||n.push({color:c,at:null,px:!1});for(let f of l)n.push({color:c,at:parseFloat(f),px:f.endsWith("px")})}return n.length>1?n:null}function ra(t,e){let n=/^url\((['"]?)(.*)\1\)$/.exec(t);if(n)return{kind:"url",src:n[2]};let s=/^(repeating-)?(linear|radial)-gradient\(([\s\S]*)\)$/.exec(t);if(!s)return null;let a=!!s[1],l=Kt(s[3],","),c=l[0]??"",f=c.replace(/\bin\s+[\w-]+(\s+\w+\s+hue)?/i,"").trim(),_=f===""&&c!=="";if(s[2]==="linear"){let A=Math.PI,I="",W=_;if(/^to\s/.test(f)){let P=/top/.test(f)?"t":/bottom/.test(f)?"b":"",S=/left/.test(f)?"l":/right/.test(f)?"r":"";P&&S?I=P+S:A={t:0,r:Math.PI/2,b:Math.PI,l:Math.PI*1.5}[P||S]??Math.PI,W=!0}else if(/^-?[\d.]+(deg|grad|rad|turn)$/.test(f)){let P=parseFloat(f);A=f.endsWith("turn")?P*Math.PI*2:f.endsWith("grad")?P*Math.PI/200:f.endsWith("rad")?P:P*Math.PI/180,W=!0}let H=Zr(W?l.slice(1):l,e);return H&&{kind:"linear",repeating:a,stops:H,angle:A,corner:I}}let h=_||/^(circle|ellipse|closest-|farthest-|at\s|-?[\d.]+(px|%))/.test(f),[b="",y="center"]=h?f.split(/\s*\bat\s+/):[],u=b.match(/-?[\d.]+(px|%)/g)??[],v=Zr(h?l.slice(1):l,e);return v&&{kind:"radial",repeating:a,stops:v,circle:/circle/.test(b)||u.length===1,extent:/(closest|farthest)-(side|corner)/.exec(b)?.[0]??"farthest-corner",size:u,at:y}}var ko=new Map;function Ja(t){let e=t.backgroundImage,n=/currentcolor/i.test(e)?`${e}|${t.color}`:e,s=ko.get(n);return s||(ko.size>300&&ko.clear(),s=Kt(e,",").map(a=>ra(a,t.color)),ko.set(n,s)),s}function Qr(t){let e=/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(t);if(e)return`rgba(${e[1]}, ${e[2]}, ${e[3]}, 0)`;let n=/^([a-z-]+\([^/)]+?)\s*(\/[^)]*)?\)$/.exec(t);return n?`${n[1]} / 0)`:t}function ea(t,e,n,s=1){let a=t.map(b=>b.at===null?null:b.px?b.at/Math.max(e,1e-6):b.at/100);a[0]===null&&(a[0]=0),a[a.length-1]===null&&(a[a.length-1]=1);for(let b=1;b<a.length;b++){if(a[b]===null){let y=b;for(;a[y]===null;)y++;let u=a[b-1],v=Math.max(a[y],u);for(let A=b;A<y;A++)a[A]=u+(v-u)*(A-b+1)/(y-b+1)}a[b]=Math.max(a[b],a[b-1])}let l=[];t.forEach((b,y)=>{let u=a[y],v=t[y-1],A=t[y+1],I=!ro(b.color),W=I&&!!v&&ro(v.color),H=I&&!!A&&ro(A.color);W&&l.push([u,Qr(v.color)]),H&&l.push([u,Qr(A.color)]),!W&&!H&&l.push([u,b.color])});let c=l[0][0],f=l[l.length-1][0],_=f-c;if(n&&_>1e-4){let b=Math.floor(-c/_),y=Math.ceil((s-c)/_)-b;if(y>200)return null;let u=l;l=[];for(let v=b;v<b+y;v++)for(let[A,I]of u)l.push([A+v*_,I]);c+=b*_,f=c+y*_}let h=Math.max(f-c,.02/Math.max(e,1e-6));return{from:c,to:c+h,stops:l.map(([b,y])=>[Math.min(1,Math.max(0,(b-c)/h)),y])}}function aa(t,e,n,s){if(e.kind==="linear"){let A=e.angle;if(e.corner){let F=Math.atan2(s,n);A={tr:F,br:Math.PI-F,bl:Math.PI+F,tl:-F}[e.corner]??F}let I=Math.sin(A),W=Math.cos(A),H=Math.abs(n*I)+Math.abs(s*W),P=ea(e.stops,H,e.repeating);if(!P)return;let S=F=>n/2+I*H*(F-.5),k=F=>s/2-W*H*(F-.5),q=t.createLinearGradient(S(P.from),k(P.from),S(P.to),k(P.to));for(let[F,de]of P.stops)q.addColorStop(F,de);t.fillStyle=q,t.fillRect(0,0,n,s);return}let[a,l]=Vo(e.at,n,s),c=[Math.abs(a),Math.abs(n-a)],f=[Math.abs(l),Math.abs(s-l)],_=e.extent.startsWith("closest")?Math.min:Math.max,h=_(...c),b=_(...f);if(e.size.length?(h=Mn(e.size[0],n),b=e.size[1]?Mn(e.size[1],s):h):e.circle?h=b=e.extent.endsWith("corner")?Math.hypot(h,b):_(h,b):e.extent.endsWith("corner")&&(h*=Math.SQRT2,b*=Math.SQRT2),h<.01||b<.01)return;let y=ea(e.stops,h,e.repeating,Math.hypot(Math.max(...c)/h,Math.max(...f)/b));if(!y)return;let u=Math.max(0,h*y.from),v=t.createRadialGradient(0,0,u,0,0,Math.max(h*y.to,u+.001));for(let[A,I]of y.stops)v.addColorStop(A,I);t.save(),t.translate(a,l),t.scale(1,b/h),t.fillStyle=v,t.fillRect(-a,-l*h/b,n,s*h/b),t.restore()}function Za(t,e,n,s,a){let l=Ja(e),c=Kt(e.backgroundSize,","),f=Kt(e.backgroundPosition,","),_=Kt(e.backgroundRepeat,",");for(let h=l.length-1;h>=0;h--){let b=l[h];if(!b)continue;let y=null,u=n.w,v=n.h;if(b.kind==="url"){if(y=oa(b.src),!Yo(y,a)||!Gn(y))continue;u=y.naturalWidth,v=y.naturalHeight}let A=c[h%c.length]??"auto";if(A==="cover"||A==="contain"){let K=(A==="cover"?Math.max:Math.min)(n.w/u,n.h/v);u*=K,v*=K}else{let[K="auto",C="auto"]=Kt(A," "),ve=u/v;K!=="auto"&&(u=Mn(K,n.w)),C!=="auto"&&(v=Mn(C,n.h)),y&&K!=="auto"&&C==="auto"&&(v=u/ve),y&&K==="auto"&&C!=="auto"&&(u=v*ve)}if(!(u>=.5&&v>=.5))continue;let[I,W]=Vo(f[h%f.length]??"0% 0%",n.w-u,n.h-v),H=_[h%_.length]??"repeat",[P,S=P]=H.split(" "),k=H!=="repeat-y"&&P!=="no-repeat",q=H!=="repeat-x"&&S!=="no-repeat",F=n.x+I,de=n.y+W,te=k?Math.floor((s.x-F)/u):0,ie=k?Math.floor((s.x+s.w-F-.01)/u):0,ae=q?Math.floor((s.y-de)/v):0,he=q?Math.floor((s.y+s.h-de-.01)/v):0;if(!((ie-te+1)*(he-ae+1)>400))try{for(let K=ae;K<=he;K++)for(let C=te;C<=ie;C++)t.save(),t.translate(F+C*u,de+K*v),y?t.drawImage(y,0,0,u,v):aa(t,b,u,v),t.restore()}catch{t.restore()}}}function Qa(t,e,n,s,a,l,c,f){let _=e.textContent??"",h=_.replace(/\s+/g," ").trim();if(!h)return;f.selectNodeContents(e);let b=[...f.getClientRects()].filter(S=>S.width>.5);if(!b.some(c))return;let y=n.textTransform;y==="uppercase"?h=h.toLocaleUpperCase(l):y==="lowercase"?h=h.toLocaleLowerCase(l):y==="capitalize"&&(h=h.replace(/(^|\s)(\S)/g,(S,k,q)=>k+q.toUpperCase()));let u=n.direction==="rtl";t.font=`${n.fontStyle} ${n.fontWeight} ${n.fontSize} ${n.fontFamily}`,"letterSpacing"in t&&(t.letterSpacing=n.letterSpacing==="normal"?"0px":n.letterSpacing),t.direction=u?"rtl":"ltr",t.textAlign="left",t.fillStyle=n.color,t.textBaseline="alphabetic";let v=t.measureText("Hg\u0130\u015F"),A=v.fontBoundingBoxAscent,I=v.fontBoundingBoxDescent,W=t.measureText(" ").width,H=h.split(" "),P=0;b.forEach((S,k)=>{let q="";if(k===b.length-1)q=H.slice(P).join(" ");else for(;P<H.length;){let te=q?`${q} ${H[P]}`:H[P];if(q&&t.measureText(te).width>S.width+1)break;q=te,P++}if(!q||!c(S))return;let F=k===0&&!u&&/^\s/.test(_)&&S.width-t.measureText(q).width>W*.5?W:0,de=S.top-a+(S.height-(A+I))/2+A;t.fillText(q,S.left-s+F,de)})}var jt;function es(t,e,n,s){let a=t.getTransform(),l=a.a,c=a.d,f=Math.max(0,Math.floor(e.x*l+a.e)),_=Math.max(0,Math.floor(e.y*c+a.f)),h=Math.min(t.canvas.width,Math.ceil((e.x+e.w)*l+a.e))-f,b=Math.min(t.canvas.height,Math.ceil((e.y+e.h)*c+a.f))-_;if(h<1||b<1)return;let y=Math.ceil(s*l*3);jt??=document.createElement("canvas"),jt.width=h+2*y,jt.height=b+2*y;let u=jt.getContext("2d");u&&(u.imageSmoothingEnabled=!1,u.drawImage(t.canvas,f,_,h,b,y,y,h,b),u.drawImage(jt,y,y,1,b,0,y,y,b),u.drawImage(jt,y+h-1,y,1,b,y+h,y,y,b),u.drawImage(jt,0,y,h+2*y,1,0,0,h+2*y,y),u.drawImage(jt,0,y+b-1,h+2*y,1,0,y+b,h+2*y,y),t.save(),t.beginPath(),t.roundRect(e.x,e.y,e.w,e.h,n),t.clip(),t.setTransform(1,0,0,1,0,0),t.globalAlpha=1,t.clearRect(f,_,h,b),t.filter=`blur(${s*l}px)`,t.drawImage(jt,f-y,_-y),t.restore())}function ts(t,e){let n=t.maskImage||t.webkitMaskImage;if(!n||n==="none"||!n.includes("gradient(")||Kt(n,",").length!==1)return null;let s=t.maskSize||"auto",a=t.maskPosition||"0% 0%";if(s!=="auto"&&s!=="auto auto"||!/^(0%|0px) (0%|0px)$/.test(a))return null;let c=/gradient\(\s*(to\s+(left|right)\s*,|(90|270|-90)deg)/.test(n)?e.w:e.h,f=n.replace(/calc\(\s*(-?[\d.]+)%\s*([+-])\s*([\d.]+)px\s*\)/g,(h,b,y,u)=>`${c*Number(b)/100+(y==="-"?-1:1)*Number(u)}px`);if(f.includes("calc("))return null;let _=ra(f,t.color);return _&&_.kind!=="url"?_:null}var ns=[],Xo=0;function os(t,e,n,s){let a=t.getTransform(),l=Math.max(0,Math.floor(e.x*a.a+a.e)),c=Math.max(0,Math.floor(e.y*a.d+a.f)),f=Math.min(t.canvas.width,Math.ceil((e.x+e.w)*a.a+a.e))-l,_=Math.min(t.canvas.height,Math.ceil((e.y+e.h)*a.d+a.f))-c;if(f<1||_<1)return;let h=ns[Xo]??=[document.createElement("canvas"),document.createElement("canvas")],b=h.map(v=>(v.width=f,v.height=_,v.getContext("2d"))),[y,u]=b;if(!y||!u)return void s();y.drawImage(t.canvas,l,c,f,_,0,0,f,_),t.save(),t.beginPath(),t.rect(e.x,e.y,e.w,e.h),t.clip(),Xo++;try{s()}finally{Xo--,t.restore()}u.drawImage(t.canvas,l,c,f,_,0,0,f,_);try{for(let[v,A]of[[y,"destination-out"],[u,"destination-in"]])v.globalCompositeOperation=A,v.setTransform(a.a,0,0,a.d,a.e-l+e.x*a.a,a.f-c+e.y*a.d),aa(v,n,e.w,e.h),v.setTransform(1,0,0,1,0,0),v.globalCompositeOperation="source-over"}catch{return}t.save(),t.setTransform(1,0,0,1,0,0),t.globalAlpha=1,t.filter="none",t.clearRect(l,c,f,_),t.drawImage(h[0],l,c),t.globalCompositeOperation="lighter",t.drawImage(h[1],l,c),t.restore()}function rs(t,e){let n=t.position!=="static",s=(n||e)&&t.zIndex!=="auto"&&parseInt(t.zIndex,10)||0;return s?[s<0?0:3,s]:[n||t.opacity!=="1"||t.transform!=="none"||t.filter!=="none"||t.isolation==="isolate"||(t.backdropFilter||"none")!=="none"?2:1,0]}function as(t,e){if(!t||t==="none")return null;let n=/^path\((?:[a-z-]+\s*,\s*)?["'](.*)["']\)$/s.exec(t);if(n){let I=new Path2D;return I.addPath(new Path2D(n[1]),new DOMMatrix().translate(e.x,e.y)),I}let s=/^inset\((.*)\)$/s.exec(t);if(!s)return null;let[a,l=""]=s[1].split(/\s+round\s+/),c=(I,W)=>I.endsWith("%")?parseFloat(I)/100*W:parseFloat(I)||0,f=a.trim().split(/\s+/),_=c(f[0],e.h),h=c(f[1]??f[0],e.w),b=c(f[2]??f[0],e.h),y=c(f[3]??f[1]??f[0],e.w),u=Math.max(0,e.w-y-h),v=Math.max(0,e.h-_-b),A=new Path2D;return A.roundRect(e.x+y,e.y+_,u,v,Math.min(l?c(l.trim().split(/\s+/)[0],Math.min(u,v)):0,u/2,v/2)),A}var ss=["Top","Right","Bottom","Left"],On=(t,e)=>[2*t[0]-e[0],2*t[1]-e[1]],ta=t=>t.width<=0||t.height<=0||t.width<=1&&t.height<=1,$o;function is(t){if($o?.of===t)return $o.is;let e;try{e=Intl.getCanonicalLocales(t)[0]}catch{}return $o={of:t,is:e},e}function qo(t,e,n){let{origin:s,region:a,pinnedIn:l,skip:c,onStale:f,cacheKey:_=document.documentElement.className,found:h}=n,b=s.left,y=s.top,u=[],v=S=>!a||S.right>a.left&&S.left<a.right&&S.bottom>a.top&&S.top<a.bottom,A=is(document.documentElement.lang),I=document.createRange(),W=(S,k,q=!1,F=getComputedStyle(S),de)=>{if(c?.(S))return;let te=F.display;if(te==="none"||F.visibility==="hidden")return;let ie=k*Number(F.opacity);if(ie<.01)return;let ae=q||S===e?"":F.position;if(ae==="fixed"||ae==="sticky"){u.push({element:S,opacity:k}),h?.pinned.push(S);return}let he=()=>{let V=/flex|grid/.test(te),Q=[];if(F.contentVisibility==="hidden")return;let J=S instanceof HTMLDetailsElement&&!S.open?S.querySelector(":scope > summary"):void 0;for(let O of S.childNodes){if(J!==void 0&&O!==J)continue;if(!(O instanceof Element)){Q.push({node:O,childStyle:null,layer:1,z:0});continue}let ne=getComputedStyle(O),ue,tt=ne.position;if(tt!=="fixed"&&tt!=="sticky"&&ne.display!=="contents"&&(ue=O.getBoundingClientRect(),ta(ue)||!v(ue)))continue;let[Ie,nt]=rs(ne,V);Q.push({node:O,childStyle:ne,layer:Ie,z:nt,rect:ue})}Q.sort((O,ne)=>O.layer-ne.layer||O.z-ne.z);for(let{node:O,childStyle:ne,rect:ue}of Q)ne?W(O,ie,!1,ne,ue):O.nodeType===Node.TEXT_NODE&&(t.globalAlpha=ie,Qa(t,O,F,b,y,A,v,I))};if(te==="contents"){he();return}let K=de??S.getBoundingClientRect();if(ta(K)||!v(K))return;if(h){if(q)h.touched=!0;else if(!h.loose){let V=S.style;h.loose=F.animationName!=="none"||F.backgroundImage!=="none"&&F.backgroundAttachment.includes("fixed")||!!V&&!!(V.transform||V.translate||V.rotate||V.scale)}}let C={x:K.left-b,y:K.top-y,w:K.width,h:K.height},ve=as(F.clipPath,C);ve&&(t.save(),t.clip(ve));try{let V=ts(F,C);V?os(t,C,V,()=>P(S,F,K,C,ie,he,te==="inline")):P(S,F,K,C,ie,he,te==="inline")}finally{ve&&t.restore()}},H=(S,k,q)=>{let F=S.backgroundClip!=="text",de=F?S.backgroundColor:"";if(F&&ro(de)&&(t.beginPath(),t.roundRect(k.x,k.y,k.w,k.h,q()),t.fillStyle=de,t.fill()),F&&S.backgroundImage!=="none"){let te={...k};a&&(te.x=Math.max(k.x,a.left-b),te.y=Math.max(k.y,a.top-y),te.w=Math.min(k.x+k.w,a.right-b)-te.x,te.h=Math.min(k.y+k.h,a.bottom-y)-te.y);let ie=S.backgroundAttachment.includes("fixed")?{x:-b,y:-y,w:innerWidth,h:innerHeight}:k;t.save(),t.beginPath(),t.roundRect(k.x,k.y,k.w,k.h,q()),t.clip(),Za(t,S,ie,te,f),t.restore()}if(S.borderWidth!=="0px"){let te=ss.map(Q=>({width:parseFloat(S[`border${Q}Width`])||0,line:S[`border${Q}Style`],color:S[`border${Q}Color`]})),[ie,ae,he,K]=te.map(Q=>Q.width),C=te.every(Q=>Q.width===ie&&Q.line===te[0].line&&Q.color===te[0].color),ve=[[k.x,k.y],[k.x+k.w,k.y],[k.x+k.w,k.y+k.h],[k.x,k.y+k.h]],V=[[k.x+K,k.y+ie],[k.x+k.w-ae,k.y+ie],[k.x+k.w-ae,k.y+k.h-he],[k.x+K,k.y+k.h-he]];te.forEach(({width:Q,line:J,color:O},ne)=>{if(!(!(Q>0)||J==="none"||!ro(O)||C&&ne>0)){if(t.save(),t.beginPath(),C)t.roundRect(k.x+Q/2,k.y+Q/2,k.w-Q,k.h-Q,qa(q(),Q/2));else{let[ue,tt,Ie,nt]=[ve[ne],ve[(ne+1)%4],V[(ne+1)%4],V[ne]];na(q())&&(t.roundRect(k.x,k.y,k.w,k.h,q()),t.clip(),t.beginPath());for(let[vt,an]of[On(ue,nt),On(tt,Ie),On(Ie,tt),On(nt,ue)])t.lineTo(vt,an);t.clip(),t.beginPath();let Xe=[(ue[0]+nt[0])/2,(ue[1]+nt[1])/2],Jt=[(tt[0]+Ie[0])/2,(tt[1]+Ie[1])/2];t.moveTo(...On(Xe,Jt)),t.lineTo(...On(Jt,Xe))}t.lineWidth=Q,t.strokeStyle=O,t.setLineDash(J==="dashed"?[4,3]:[]),t.stroke(),t.restore()}})}},P=(S,k,q,F,de,te,ie)=>{let ae,he=()=>ae??=Yr(k,q.width,q.height),K=/blur\(([\d.]+)px\)/.exec(k.backdropFilter);K&&es(t,F,he(),Number(K[1])),t.globalAlpha=de;let C=ie?S.getClientRects():void 0;if(C&&C.length>1){let V=(k.boxDecorationBreak||k.getPropertyValue("-webkit-box-decoration-break"))==="clone",Q=k.direction==="rtl",J=0;for(let ne of C)J+=ne.width;let O=0;for(let ne of C){let ue={x:ne.left-b,y:ne.top-y,w:ne.width,h:ne.height};t.save(),t.beginPath(),t.rect(ue.x,ue.y,ue.w,ue.h),t.clip(),V||(ue.x-=Q?J-O-ne.width:O,ue.w=J),O+=ne.width;let tt;H(k,ue,()=>tt??=Yr(k,ue.w,ue.h)),t.restore()}}else H(k,F,he);if(S instanceof SVGSVGElement){Ka(t,S,k.color,F,f,_);return}if(S instanceof HTMLCanvasElement){S.width&&S.height&&Gn(S)&&t.drawImage(S,F.x,F.y,F.w,F.h);return}if(S instanceof HTMLImageElement){let V=S.currentSrc||S.src;if(!V)return;let Q=S.complete&&S.naturalWidth&&Gn(S,V)?S:oa(V);Yo(Q,f)&&Gn(Q,V)&&jr(t,Q,Q.naturalWidth,Q.naturalHeight,F,he(),k);return}if(S instanceof HTMLVideoElement){S.readyState>=2&&S.videoWidth&&Gn(S,S.currentSrc)&&jr(t,S,S.videoWidth,S.videoHeight,F,he(),k);return}let ve=S!==e&&k.overflow!=="visible"&&S!==document.body&&S!==document.documentElement;ve&&(t.save(),t.beginPath(),t.roundRect(F.x,F.y,F.w,F.h,he()),t.clip()),te(),ve&&t.restore()};W(e,1);for(let S=0;S<u.length;S++){if(l){let k=u[S].element.getBoundingClientRect();if(!(k.right>l.left&&k.left<l.right&&k.bottom>l.top&&k.top<l.bottom))continue}W(u[S].element,u[S].opacity,!0)}t.globalAlpha=1}function sa(t,e,n,s,a){qo(t,e,{...a,origin:n,region:{left:n.left-s,top:n.top-s,right:n.left+n.width+s,bottom:n.top+n.height+s}})}function yt(t,e,{omega:n,zeta:s},a){let l=t.x-e;if(s>.9995){let _=t.v+n*l,h=Math.exp(-n*a);t.x=e+(l+_*a)*h,t.v=(t.v-n*_*a)*h}else{let _=n*Math.sqrt(1-s*s),h=(t.v+s*n*l)/_,b=Math.exp(-s*n*a),y=Math.cos(_*a),u=Math.sin(_*a),v=(l*y+h*u)*b;t.x=e+v,t.v=b*_*(h*y-l*u)-s*n*v}let c=Math.max(1,Math.abs(e)),f=Math.abs(t.x-e)<5e-4*c&&Math.abs(t.v)<.005*c;return f&&(t.x=e,t.v=0),!f}var ao={amount:3.55,stack:3,select:.45,selectReach:1.6,selectSpread:1.2,selectLeave:.5,reach:1.65,spread:3,hold:.2,riseSpeed:60,fadeSpeed:5.5,spreadSpeed:5,cover:.9,coverUntil:.1,coverFadeSpeed:10,halo:.35},le={line:1,band:.7,depth:.58,fall:1,soft:1,gain:1.8,dim:.65,under:.08,underFull:.24,reach:.55,reachMin:24,reachMax:96,near:.25,mid:.35,far:.4,bounce:.6,tint:1,fade:600},Ko={...ao,reach:.7,spread:.7,riseSpeed:24,coverUntil:.5},ls={hold:.05,riseSpeed:90,fadeSpeed:11,spreadSpeed:10},ia={...ao,stack:3.5,hold:.5},zs={...Ko,stack:ia.stack,hold:ia.hold},et={on:!0,strength:.3,strengthDark:.16,press:1,size:.9,sizeMin:36,sizeMax:180,rise:.24,riseBounce:.2,fade:.42},At={press:{omega:16,zeta:.6},hoverX:{omega:17,zeta:.42},hoverY:{omega:12,zeta:.34},dropletOut:{omega:5,zeta:.72},dropletIn:{omega:13,zeta:.7},budBody:{omega:9,zeta:.6},budOut:{omega:10.8,zeta:.75},budIn:{omega:31.46,zeta:1},slide:{omega:14,zeta:.75},drag:{omega:40,zeta:.999}},be={on:!0,smallUntil:72,smallReach:4,smallReachPerPx:.15,reach:3,reachPerPx:.04,reachMax:10,resistance:.55,follow:.18,followPerPx:5e-4,release:.5,releaseBounce:.42,stretch:.5,stretchPerSpeed:7e-5,stretchPerDrift:5e-5,smallStretchMax:.2,stretchMax:.12,driftIn:12,driftOut:10},Gt={on:!0,reach:1.2,reachMin:2,reachMax:6,light:.07,lightFade:1};function Jo(t){return Gt.on?Math.min(Math.max(Gt.reach*t,Gt.reachMin),Math.max(Gt.reachMin,Gt.reachMax)):0}var Pt={wait:.117,lead:.05,stagger:.02,from:.5,seed:.35,grown:.55,grownStep:.05,overshoot:.06,softness:.26},jo=new WeakSet;var ca=`[data-glass-tempo=quick]{--glass-swap-time:.25s;--glass-swap-ease:cubic-bezier(0.23,1,0.32,1);--glass-letter-time:.25s;--glass-letter-ease:cubic-bezier(0.23,1,0.32,1)}
[data-glass-tempo=default]{--glass-swap-time:.38s;--glass-swap-ease:cubic-bezier(.2,.8,.2,1);--glass-letter-time:.4s;--glass-letter-ease:ease-out}`;function la(t,e,n=.55){return e>0?Math.sign(t)*e*(1-1/(Math.abs(t)*n/e+1)):0}var qe=(t,e,n)=>t+(e-t)*n,z=(t,e=0,n=1)=>Math.max(e,Math.min(n,t)),Bt=(t,e,n)=>{let s=z((n-t)/(e-t));return s*s*(3-2*s)},Sn=(t,e,n)=>[qe(t[0],e[0],n),qe(t[1],e[1],n),qe(t[2],e[2],n)],da=t=>`rgb(${Math.round(t[0]*255)} ${Math.round(t[1]*255)} ${Math.round(t[2]*255)})`,us=t=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function ha(t){for(let e=t;e;e=e.parentElement){let n=getComputedStyle(e).backgroundColor;if(us(n))return n}return getComputedStyle(document.documentElement).colorScheme.includes("dark")?"black":"white"}var In=120,ua=["uDrops[0]","uDrops[1]","uDrops[2]","uDrops[3]"],Zo=`#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`,Qo=`#version 300 es
precision highp float;
uniform sampler2D uWas, uNext;
uniform vec4 uMix;
out vec4 o;
void main() {
  vec2 st = gl_FragCoord.xy / vec2(textureSize(uNext, 0)) + uMix.xy;
  o = mix(textureLod(uWas, st, 0.0), texelFetch(uNext, ivec2(gl_FragCoord.xy), 0), uMix.z);
}
`,er=`#version 300 es
precision highp float;
uniform vec2 uSize, uCenter, uHalf, uLightDir, uRoom;
uniform float uUnit, uDevicePx, uRadius, uBevel, uBodyX, uBand, uFieldRadius;
// The body's four corners, where they differ (GlassLens.corners): top left, top right, bottom
// right, bottom left. uCorners is their radius, uFieldCorners the radius the bend follows at each
// (as uRadius and uFieldRadius, which all four equal on every other glass).
uniform vec4 uCorners, uFieldCorners;
uniform vec3 uDrop;
// More droplets (GlassLens.droplets), four at most: centre, radius, bridge softness.
uniform vec4 uDrops[4];
uniform float uDropCount;
uniform vec4 uBlob;
uniform vec2 uBlobShape, uBlobNeck, uBlobFade;
uniform float uRim, uCaustic, uInner, uTopRefl, uTopBase, uRimWidth, uFresnel;
uniform float uShadow, uShadowSoft, uShadowOffset, uShadowFlush;
uniform float uLightMix, uEdgeClear;
uniform vec3 uSurface, uColor, uBorder;
uniform float uBorderWidth, uBorderAlpha;
// An outline (GlassLens.outline): its colour and opacity, and its width.
uniform vec4 uOutline;
uniform float uOutlineWidth;
uniform sampler2D uBack, uFront;
uniform float uTextured, uRefract, uMag, uDisp, uBlurCenter, uBlurEdge, uBlurShift, uFrost, uFrostBlur, uFrostMix;
uniform float uFrostEdge, uSaturation, uBendCurve, uEdgeBand;
uniform vec2 uRadial;
uniform vec4 uBezel;
uniform float uBezelShine;
uniform vec4 uGlow;
uniform vec2 uGlowHalo;
uniform float uGlowBlob;
uniform vec4 uLight;
uniform vec4 uBlobMat;
uniform vec4 uBlobLine;
uniform vec4 uBlobLook;
// The frost of large glass, worked out beforehand at a fraction of the size (FROST_PASS in the
// engine). uFrostPass.x: 0 = no such picture, the frost is worked out here as ever; 1 = this draw
// is that picture; 2 = this draw reads it. Then how many pixels one of its texels covers each
// way, and 1 / (that x the picture's size), to find a pixel in it.
uniform sampler2D uFrostPic;
uniform vec4 uFrostPass;
// How many halvings smaller the picture of the page was painted (BACK_SKIP in the engine): its
// mip levels are read that many lower.
uniform float uBackSkip;
uniform float uCssPx;
uniform sampler2D uAround;
uniform vec4 uAroundBox;
uniform float uAroundScale, uReach;
uniform vec4 uMirror, uSeen;
uniform vec2 uBounce;
uniform float uFall, uSoft;
uniform vec2 uUnder;
// The glass this one melts into (COHESION), up to four, in this glass's design units. uNear: centre
// (from the lens centre) and half size. uNearShape: corner radius, the radius its bend follows (as
// uFieldRadius), the bridge's softness, bevel. What the two share across the bridge: uNearTint
// (tint colour and how much of it covers clear glass, or the colour of tinted glass), uNearLine
// (rim line colour and opacity), uNearLook (bend, 1 = clear, rim line width, cursor light angle),
// uNearShade (shadow, its softness and offset, its design unit in this glass's), uNearMirror (as
// uMirror.z, uReach and uSoft, and how much it mirrors, \xD7 this glass's) and the light of a press,
// uNearGlow and uNearLight (as uGlow and uLight).
// uNearPair: 1 = that glass's canvas lies over this one's; how joined the two are (0 = apart, 1 =
// the bridge between them has some body: the light of a press on either fills both).
uniform float uNearCount;
uniform vec4 uNear[4], uNearShape[4], uNearTint[4], uNearLine[4], uNearLook[4], uNearShade[4], uNearMirror[4], uNearGlow[4], uNearLight[4];
uniform vec2 uNearPair[4];
// How far the light of a press runs into the glass it reaches before it has faded (\xD7 its half height).
uniform float uNearFade;
out vec4 outColor;

// design units -> texture uv (textures are uploaded flipped: top row at v = 1)
vec2 toUv(vec2 d) {
  vec2 q = d * uUnit;
  return clamp(vec2(q.x / uSize.x, 1.0 - q.y / uSize.y), vec2(0.0005), vec2(0.9995));
}
vec3 backdrop(vec2 st, float lod) {
  vec4 c = textureLod(uBack, st, max(lod - uBackSkip, 0.0));
  return c.rgb + (1.0 - c.a) * uSurface;
}
// What surrounds the glass (GlassLens.reflection), at a point of the canvas in design units and
// blurred over spread. Where the picture is empty, or there is none, it is the surface colour.
vec3 around(vec2 d, float spread) {
  vec2 st = clamp((d - uAroundBox.xy) / uAroundBox.zw, vec2(0.002), vec2(0.998));
  vec4 c = textureLod(uAround, vec2(st.x, 1.0 - st.y), log2(max(spread * uAroundScale, 1.0)));
  return c.rgb + (1.0 - c.a) * uSurface;
}
// Frosted glass: the backdrop under a gaussian blur of deviation sigma (design units),
// gathered from 32 taps on a golden-angle spiral out to 2.5 deviations. Each tap reads a
// mip about as wide as the gap between taps, so the frost stays smooth while the backdrop moves.
vec3 frosted(vec2 p, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    float w = exp(-0.5 * r * r / (sigma * sigma));
    sum += backdrop(toUv(p + r * vec2(cos(a), sin(a))), lod) * w;
    total += w;
  }
  return sum / total;
}
// The sharp bend: the backdrop at p pushed by bend, its colours split slightly.
vec3 bent(vec2 p, vec2 bend, float split, float lod) {
  return vec3(
    backdrop(toUv(p + bend * (1.0 + split)), lod).r,
    backdrop(toUv(p + bend), lod).g,
    backdrop(toUv(p + bend * (1.0 - split)), lod).b);
}
float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// The body: a rounded box with a radius of its own in each corner. (The four distances agree
// where the quadrants meet: away from a corner, a rounded box does not depend on its radius.)
float bodyRect(vec2 p, vec4 r) {
  return roundRect(p, uHalf, p.x < 0.0 ? (p.y < 0.0 ? r.x : r.w) : (p.y < 0.0 ? r.y : r.z));
}
float melt(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(a, b, h) - k * h * (1.0 - h);
}
// The glass shape: a pill body, smoothly unioned with a separating droplet.
float bodyShape(vec2 p) {
  float body = bodyRect(p - vec2(uBodyX, 0.0), uCorners);
  if (uDrop.y > 0.0) {
    float d = length(p - vec2(uDrop.x, 0.0)) - uDrop.y;
    float k = max(uDrop.z, 1e-3);
    float h = clamp(0.5 + 0.5 * (d - body) / k, 0.0, 1.0);
    body = mix(d, body, h) - k * h * (1.0 - h);
  }
  // A row of droplets: each melts into the body and the droplets before it, so they leave as a chain.
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uDropCount) break;
    body = melt(length(p - uDrops[i].xy) - uDrops[i].z, body, max(uDrops[i].w, 1e-3));
  }
  return body;
}
// ...and with the optional second box (uBlobShape.y = its bridge softness, 0 = none).
float blobSoft(vec2 p) {
  float k = uBlobShape.y;
  if (uBlobNeck.y > 0.0) {
    float n = (p.x - uBlobNeck.x) / uBlobNeck.y;
    // A peaked falloff: as the softness drops, the bridge thins into a thread before it breaks.
    k *= exp(0.2 - sqrt(n * n + 0.04));
  }
  // On a small body the bridge belongs to the side that faces the second box: towards the far
  // edge the softness fades out (uBlobFade: how much, and how far in), or it raises a ridge there.
  if (uBlobFade.x > 0.0) {
    float back = smoothstep(-uHalf.y, -uHalf.y + 2.0 * uHalf.y * max(uBlobFade.y, 0.01), p.y * sign(uBlob.y));
    k *= mix(1.0, back, uBlobFade.x);
  }
  return max(k, 1e-3);
}
// The glass's own shape: the body, its droplet and its blob.
float selfShape(vec2 p) {
  float s = bodyShape(p);
  if (uBlobShape.y <= 0.0) return s;
  return melt(roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x), s, blobSoft(p));
}
// A glass this one melts into (COHESION): a rounded box.
float nearBox(int i, vec2 p) {
  return roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].x);
}
// The shape: its own, melted into every glass within reach.
float shape(vec2 p) {
  float s = selfShape(p);
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    s = melt(nearBox(i, p), s, max(uNearShape[i].z, 1e-3));
  }
  return s;
}
// What casts the drop shadow: the body alone once a blob has a glass of its own.
float caster(vec2 p) {
  return uBlobShape.y > 0.0 && uBlobLine.z > 0.5 ? bodyShape(p) : shape(p);
}
// The body with corners at least as round as the bend is deep (see uBand in main).
float field(vec2 p) {
  float f = bodyRect(p - vec2(uBodyX, 0.0), uFieldCorners);
  if (uBlobShape.y > 0.0) f = melt(roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x), f, blobSoft(p));
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    f = melt(roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].y), f, max(uNearShape[i].z, 1e-3));
  }
  return f;
}
// The reference darkens linear colour; on sRGB values the same factor is k^(1/2.2).
float dim(float k) { return pow(clamp(k, 0.0, 1.0), 1.0 / 2.2); }
vec3 dim(vec3 k) { return pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2)); }
float height(vec2 p, float bevel) {
  float t = pow(clamp(-shape(p) / bevel, 0.0, 1.0), 1.0 / 1.4);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}
// Radial bend (the SVG card's): towards the centre, strongest at the rim, fading over the
// half size. uRadial is the full bend per axis (design units); uEdgeBand / 0.35 = bendDepth.
float radialRatio(float d) {
  return clamp(1.0 - abs(d) / (min(uHalf.x, uHalf.y) * uEdgeBand / 0.35), 0.0, 1.0);
}
// d = shape(q): the caller has it already.
vec2 radialBend(vec2 q, float d) {
  vec2 c = q - vec2(uBodyX, 0.0);
  float k = pow(radialRatio(d), uBendCurve) * smoothstep(1.5 * uCssPx, -0.5 * uCssPx, d);
  return -c / max(length(c), 1e-4) * k * uRadial;
}
// Frost after the bend: every tap is bent on its own, and taps outside the glass are left
// out (the SVG filter saw nothing beyond the card), so the rim keeps its colour.
vec3 frostedRadial(vec2 q, float dq, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    vec2 t = q + r * vec2(cos(a), sin(a));
    // One shape per tap: it masks the tap and bends it.
    float dt = shape(t);
    float w = exp(-0.5 * r * r / (sigma * sigma)) * step(dt, 0.0);
    sum += backdrop(toUv(uCenter + t + radialBend(t, dt)), lod) * w;
    total += w;
  }
  return total > 1e-4 ? sum / total : backdrop(toUv(uCenter + q + radialBend(q, dq)), lod);
}
// How much of the frost this deep in the glass is read from the picture (0 = worked out here).
// Within four of the picture's texels of the rim it is worked out in full: it changes too fast
// there for a smaller picture. The picture fades in over the inner half of that band.
float frostDeep(float d) {
  if (uFrostPass.x < 1.5) return 0.0;
  float band = 4.0 * uFrostPass.y * uDevicePx;
  return 1.0 - smoothstep(-band, -0.5 * band, d);
}
vec3 frostPicture() {
  return texture(uFrostPic, gl_FragCoord.xy * uFrostPass.zw).rgb;
}

void main() {
  // The frost's own pass draws one texel for every uFrostPass.y pixels each way, and a little
  // past the rim, so that a pixel on the rim finds its neighbours in the picture.
  bool pre = uFrostPass.x > 0.5 && uFrostPass.x < 1.5;
  vec2 fc = pre ? gl_FragCoord.xy * uFrostPass.y : gl_FragCoord.xy;
  float frostReach = pre ? 1.0 + 2.0 * uFrostPass.y * uDevicePx : 1.0;
  vec2 px = vec2(fc.x, uSize.y - fc.y);
  vec2 local = px / uUnit - uCenter;
  float dist = shape(local);

  // Melted into other glass (COHESION), both canvases draw one body: each its own side of the line
  // where the two glasses are as near (side: how much nearer the nearest neighbour is here). What
  // the look depends on is shared across the bridge: a neighbour takes r / (1 + \u03A3 r) of it, none
  // deep in this glass, half on that line, all of it deep in its own glass. Both canvases work out
  // the same values on the line, so it does not show. Without neighbours, each is this glass's own.
  float side = -1.0;
  float share = 1.0;
  float mine = dist;
  float nearTotal = 1.0;
  float nearT[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float nearD[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float scale = 1.0;
  float bevel = uBevel;
  float refract = uRefract;
  float blurShift = uBlurShift;
  float shadowAmount = uShadow;
  float shadowSoft = uShadowSoft;
  float shadowOffset = uShadowOffset;
  float ny = local.y / uHalf.y;
  float nx = (local.x - uBodyX) / uHalf.x;
  float ly = local.y;
  vec2 lightDir = uLightDir;
  vec3 lineColor = uBorder;
  float lineAlpha = step(1e-4, uBorderWidth) * uBorderAlpha;
  float lineWidth = uBorderWidth;
  vec3 mirrorShape = vec3(uMirror.z, uReach, uSoft);
  float glowNear = 0.0;
  float lightNear = 0.0;
  float ownLight = 1.0;
  if (uNearCount > 0.0) {
    mine = selfShape(local);
    float nearest = 1e9;
    float sumScale = 1.0;
    float sumBevel = uBevel;
    float sumRefract = uRefract;
    vec3 sumShadow = vec3(uShadow, uShadowSoft, uShadowOffset);
    vec3 sumPlace = vec3(ny, nx, ly);
    vec2 sumDir = uLightDir;
    vec3 sumLine = uBorder * lineAlpha;
    float sumAlpha = lineAlpha;
    float sumWidth = uBorderWidth * lineAlpha;
    vec3 sumMirror = mirrorShape;
    float apartAll = 0.0;
    float glowJoined = 0.0;
    float lightJoined = 0.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float d = nearBox(i, local);
      nearD[i] = d;
      nearest = min(nearest, d);
      // How far this point has gone over to the neighbour: 0 to 1 across the bridge's softness.
      float t = clamp(0.5 + (mine - d) / max(uNearShape[i].z, 1e-3), 0.0, 1.0);
      nearT[i] = t;
      float r = t / max(1.0 - t, 1e-4);
      nearTotal += r;
      vec4 n = uNear[i];
      sumScale += r * uNearShade[i].w;
      sumBevel += r * uNearShape[i].w;
      sumRefract += r * uNearLook[i].x;
      sumShadow += r * uNearShade[i].xyz;
      sumPlace += r * vec3((local.y - n.y) / n.w, (local.x - n.x) / n.z, local.y - n.y);
      sumDir += r * vec2(cos(uNearLook[i].w), sin(uNearLook[i].w));
      float a = uNearLine[i].w;
      sumLine += r * a * uNearLine[i].rgb;
      sumAlpha += r * a;
      sumWidth += r * a * uNearLook[i].z;
      sumMirror += r * uNearMirror[i].xyz;
      // The light of a press on either glass: shared like the rest while they are apart, and all of
      // it everywhere once they are joined, so it runs on through the whole body.
      // ...fading as it goes deeper into this glass from the line between them, as a reflection would.
      float join = uNearPair[i].y * exp(-max(d - mine, 0.0) / max(uHalf.y * uNearFade, 0.5));
      float apart = r * (1.0 - join);
      apartAll += apart;
      vec2 gd = (local - uNearGlow[i].xy) / max(uNearGlow[i].z, 1.0);
      float glow = uNearGlow[i].w * exp(-dot(gd, gd));
      float light = uNearLight[i].w * max(1.0 - length(local - uNearLight[i].xy) / max(uNearLight[i].z, 1e-3), 0.0);
      glowNear += apart * glow;
      lightNear += apart * light;
      glowJoined += join * glow;
      lightJoined += join * light;
    }
    side = mine - nearest;
    share = clamp(0.5 - side / (4.0 * uDevicePx), 0.0, 1.0);
    // Lengths built into the look (in design units) follow the shared design unit.
    scale = sumScale / nearTotal;
    bevel = sumBevel / nearTotal;
    refract = sumRefract / nearTotal;
    blurShift = uBlurShift + log2(max(scale, 1e-3));
    shadowAmount = sumShadow.x / nearTotal;
    shadowSoft = sumShadow.y / nearTotal;
    shadowOffset = sumShadow.z / nearTotal;
    ny = sumPlace.x / nearTotal;
    nx = sumPlace.y / nearTotal;
    ly = sumPlace.z / nearTotal;
    if (dot(sumDir, sumDir) > 1e-6) lightDir = normalize(sumDir);
    lineAlpha = sumAlpha / nearTotal;
    if (sumAlpha > 1e-4) {
      lineColor = sumLine / sumAlpha;
      lineWidth = sumWidth / sumAlpha;
    }
    mirrorShape = sumMirror / nearTotal;
    glowNear = glowNear / nearTotal + glowJoined;
    lightNear = lightNear / nearTotal + lightJoined;
    ownLight = 1.0 - apartAll / nearTotal;
  }

  // Drop shadow: tight + ambient, kept near the glass, faded before the canvas edge.
  float vFade = smoothstep(-0.1, 0.9, ny) * 0.92 + 0.08;
  // (uShadowFlush: the shadow is whole from the edge on, with no lighter band between it and the glass.)
  float outside = mix(smoothstep(-4.0 * scale, 14.0 * scale, dist), 1.0, uShadowFlush);
  float near = 1.0 - smoothstep(-6.0 * scale, shadowSoft, caster(local - vec2(0.0, shadowOffset)));
  float far = 1.0 - smoothstep(-10.0 * scale, shadowSoft * 1.5, caster(local - vec2(0.0, shadowOffset * 1.6)));
  // (uRoom: what the canvas keeps at its sides and top for the glass alone. The shadow ends before it.)
  float border = min(min(px.x - uRoom.x, px.y - uRoom.y), min(uSize.x - px.x - uRoom.x, uSize.y - px.y));
  float sh = clamp((near + far) * shadowAmount * vFade * outside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
  // One glass over the other, the upper one's shadow falls across the line between the two, onto
  // the lower one's side, and the shared place (ny) there says "above my middle: no shadow": the
  // shadow would stop at the line. So stacked glasses each cast their own shadow whole, on both
  // sides of the line, as two that have not melted do (see share below). stacked: 0 for glasses
  // side by side, where nothing of this is done, to 1 for one right over the other.
  float stacked = 0.0;
  if (uNearCount > 0.0) {
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      vec4 n = uNear[i];
      float gapX = abs(n.x - uBodyX) - uHalf.x - n.z;
      float gapY = abs(n.y) - uHalf.y - n.w;
      stacked = max(stacked, smoothstep(0.0, 1.0, (gapY - gapX) / max(min(uHalf.y, n.w), 1e-3)));
    }
    if (stacked > 0.0) {
      bool alone = uBlobShape.y > 0.0 && uBlobLine.z > 0.5;
      vec2 nearAt = local - vec2(0.0, uShadowOffset);
      vec2 farAt = local - vec2(0.0, uShadowOffset * 1.6);
      float ownNear = 1.0 - smoothstep(-6.0, uShadowSoft, alone ? bodyShape(nearAt) : selfShape(nearAt));
      float ownFar = 1.0 - smoothstep(-10.0, uShadowSoft * 1.5, alone ? bodyShape(farAt) : selfShape(farAt));
      float ownFade = smoothstep(-0.1, 0.9, local.y / uHalf.y) * 0.92 + 0.08;
      float ownOutside = mix(smoothstep(-4.0, 14.0, mine), 1.0, uShadowFlush);
      float own = clamp((ownNear + ownFar) * uShadow * ownFade * ownOutside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
      sh = mix(sh, own, stacked);
    }
  }
  vec4 outsideCol = vec4(0.0, 0.0, 0.0, 1.0 - dim(1.0 - sh));

  // Glow (see below): its strength here. It stays inside the glass unless a halo is asked for
  // (uGlowHalo: 1 = around the body, 2 = around the blob; and how much).
  float glowAt = 0.0;
  if (uGlow.w > 0.0) {
    vec2 gd = (local - uGlow.xy) / max(uGlow.z, 1.0);
    glowAt = uGlow.w * exp(-dot(gd, gd));
    if (uGlowHalo.x > 0.5) {
      // Past that edge it brightens the page the same way: the page's own colour at its
      // brightest, laid over just thick enough to lift the surface colour to L^(1 / (1 + halo)).
      float edgeDist = uGlowHalo.x > 1.5 ? roundRect(local - uBlob.xy, uBlob.zw, uBlobShape.x) : bodyRect(local - vec2(uBodyX, 0.0), uCorners);
      float halo = glowAt * uGlowHalo.y * exp(-max(edgeDist, 0.0) / 28.0) * smoothstep(0.0, 14.0, border);
      float pageL = max(dot(uSurface, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
      float pageMax = max(max(uSurface.r, uSurface.g), uSurface.b);
      float cover = clamp((pow(pageL, 1.0 / (1.0 + halo)) / pageL - 1.0) * pageMax / max(1.0 - pageMax, 1e-3), 0.0, 1.0);
      outsideCol = vec4(uSurface / max(pageMax, 1e-3) * cover, cover + outsideCol.a * (1.0 - cover));
    }
  }

  // Outside the glass the shadow (and the halo) is the whole pixel: about half of every canvas
  // stops here, before the bevel, the bend and the light are worked out.
  float aa = max(fwidth(dist), 1e-4);
  float mask = 1.0 - smoothstep(-aa, aa, dist);
  // Past the line, the neighbour's own canvas draws the body: here only this glass's share of the
  // shadow the two cast together. Along the line the two canvases cross-fade over a few px: the
  // one beneath draws its glass a little past the line, and the one above fades in over it, so
  // what little the two pictures differ by (each blurs its own picture of the page) does not show
  // as a line. cover: how much of the glass this canvas draws here.
  float cover = 1.0;
  if (uNearCount > 0.0) {
    // (Stacked, each casts its own shadow on both sides: see stacked above.)
    outsideCol *= stacked > 0.0 ? mix(share, 1.0, stacked) : share;
    float fade = 4.0 * uCssPx;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float s = mine - nearD[i];
      if (uNearPair[i].x > 0.5) cover *= step(s, fade + 2.0 * uDevicePx);
      else cover *= smoothstep(fade, -fade, s);
    }
    if (cover <= 0.0 && !pre) {
      outColor = outsideCol * (1.0 - mask);
      return;
    }
  }
  if (mask <= 0.0 && !pre) {
    outColor = outsideCol;
    return;
  }

  // The lighting belongs to the body. A melted blob takes none of it (no reflection, inner
  // shading, rim light or caustic): its face stays flat, and the light fades out where it begins.
  float lit = 1.0;
  if (uBlobShape.y > 0.0) lit = 1.0 - smoothstep(-2.0, 8.0, bodyRect(local - vec2(uBodyX, 0.0), uCorners));
  // A blob with a glass of its own: its tint, frost and bend take over where the light leaves.
  float own = (1.0 - lit) * uBlobLine.z;
  float frostCover = mix(uFrost, uBlobMat.x, own);
  float frostBlur = mix(uFrostBlur, uBlobMat.y, own);
  float bendCurve = mix(uBendCurve, uBlobMat.z, own);
  float edgeBand = mix(uEdgeBand, uBlobMat.w, own);

  // Surface normal from the bevel height field.
  float e = 1.25 * scale;
  float h = height(local, bevel);
  vec2 grad = vec2(height(local + vec2(e, 0.0), bevel) - h, height(local + vec2(0.0, e), bevel) - h) / e;
  vec3 normal = normalize(vec3(-grad * 42.0 * scale, 1.0));
  float depth = clamp(1.0 - h, 0.0, 1.0);
  float edge = 1.0 - smoothstep(0.0, bevel * edgeBand, -dist);
  vec2 dir = normalize(vec2(shape(local + vec2(e, 0.0)) - dist, shape(local + vec2(0.0, e)) - dist) + 1e-6);

  vec3 glass;
  if (uTextured > 0.5 && uBezel.x > 0.0) {
    // Bezel bend (Glisse's optics, MIT). uBezel: the bevel's width, the pull at the very edge
    // (design units), the zoom, and how far apart the colours are read along the pull.
    // The way in from the rim turns smoothly round each corner: that of a shape whose corners
    // are at least as round as the bevel is wide (the field; see uFieldRadius).
    float fd = field(local);
    vec2 way = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
    float x = clamp(-dist / uBezel.x, 0.0, 1.0);
    float pull = uBezel.y * (1.0 - sqrt((2.0 - x) * x));
    vec2 middle = uCenter + vec2(uBodyX, 0.0);
    vec2 base = middle + (local - vec2(uBodyX, 0.0)) / uBezel.z - way * pull;
    vec2 spread = way * pull * uBezel.w;
    // (Read apart by under a fifth of a device px, the colours are one reading.)
    bool split = dot(spread, spread) * uUnit * uUnit >= 0.04;
    if (frostBlur > 0.0 && dist < frostReach) {
      // Frosted: each colour gathers its own patch, where the weight of its readings lies.
      // (Deep in large glass it is read from the frost's own picture, as on every other bend.)
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) {
        vec3 here = split
          ? vec3(frosted(base + spread * 0.7778, frostBlur).r, frosted(base, frostBlur).g, frosted(base - spread * 0.7778, frostBlur).b)
          : frosted(base, frostBlur);
        frost = mix(here, frost, deep);
      }
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = frost;
    } else if (split) {
      // Seven readings along the bend: red weighted to the far end, blue to the near, green
      // between, each as soft as the readings are apart, so the colours run into each other.
      float wide = max(log2(max(length(spread) * uUnit / 3.0, 1.0)), 0.0);
      vec3 a = backdrop(toUv(base + spread), wide);
      vec3 b = backdrop(toUv(base + spread * 0.6667), wide);
      vec3 c = backdrop(toUv(base + spread * 0.3333), wide);
      vec3 d = backdrop(toUv(base), wide);
      vec3 f = backdrop(toUv(base - spread * 0.3333), wide);
      vec3 g = backdrop(toUv(base - spread * 0.6667), wide);
      vec3 k = backdrop(toUv(base - spread), wide);
      glass = vec3(
        (a.r + b.r * 0.6667 + c.r * 0.3333) * 0.5,
        (b.g * 0.3333 + c.g * 0.6667 + d.g + f.g * 0.6667 + g.g * 0.3333) / 3.0,
        (f.b * 0.3333 + g.b * 0.6667 + k.b) * 0.5);
    } else {
      glass = backdrop(toUv(base), 0.0);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5 && (uRadial.x > 0.0 || uRadial.y > 0.0)) {
    // Radial bend, then frost: the old SVG card's rim.
    float ratio = radialRatio(dist);
    float sharpLod = max(uBlurShift, 0.0);
    if (uFrostBlur > 0.0 && dist < frostReach) {
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frostedRadial(local, dist, uFrostBlur * mix(1.0, uFrostEdge, pow(ratio, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod), frost, uFrostMix) : frost;
    } else {
      glass = bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5) {
    // Refraction: magnify the middle, bend inwards at the rim, split colours slightly.
    // A lens with square corners (uBand > 0) bends deeper than its corner radius. The
    // bend then follows a shape whose corners are at least that round: on the real
    // shape its direction would break along the diagonals. Mask and light keep the real shape.
    float bendEdge = edge;
    vec2 bendDir = dir;
    if (uBand > 0.0) {
      float fd = field(local);
      bendDir = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
      bendEdge = 1.0 - smoothstep(0.0, uBand, -fd);
    }
    vec2 magnified = local / (uMag * h + 1.0);
    vec2 bend = -bendDir * refract * pow(bendEdge, bendCurve);
    float split = uDisp * 0.35 * (1.0 - own);
    float lod = max(mix(uBlurCenter, uBlurEdge, pow(bendEdge, 1.3)) + blurShift, 0.0);
    vec2 at = uCenter + magnified;
    if (frostBlur > 0.0 && dist < frostReach) {
      // Frosted (inside the glass only: outside, nothing of it shows). The frost hides the
      // colour split, so one bent point is enough; uFrostMix lets the sharp bend show through.
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frosted(at + bend, frostBlur * mix(1.0, uFrostEdge, pow(bendEdge, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(at, bend, split, lod), frost, uFrostMix) : frost;
    } else {
      glass = bent(at, bend, split, lod);
    }
    // Vibrancy: what shows through, more (or less) saturated; a blob's own glass has its own.
    float vivid = mix(uSaturation, uBlobLook.w, own);
    if (vivid != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, vivid), 0.0);
  } else {
    // Tinted glass: its own colour in the middle, thinning towards the rim.
    glass = mix(uSurface, uColor, 1.0 - edge * uEdgeClear);
  }

  // (The frost's own pass ends here: where there is no frost, its picture is empty.)
  if (pre) {
    outColor = vec4(0.0);
    return;
  }

  // Top reflection.
  float top = ((1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase) * lit;
  vec3 topDim = dim(1.0 - vec3(1.0, 1.0, 0.72) * top);
  glass *= topDim;
  vec3 seenThrough = glass;

  // Frosted resting state: a still lens is the flat highlight colour.
  glass = mix(glass, mix(uColor, uBlobLook.rgb, own), frostCover * step(0.5, uTextured));
  // Melted into a neighbour (COHESION), the glass turns into that one's tint or colour across the
  // bridge. Clear glass beside tinted turns all the way by the line, for the tinted side cannot
  // draw what lies behind: that one keeps its own look, and the clear side meets it there.
  float mirrorShare = 1.0;
  if (uNearCount > 0.0) {
    vec3 sumLook = glass;
    float sumW = 1.0;
    float sumMirrors = 1.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      bool clearNear = uNearLook[i].y > 0.5;
      float t = clearNear == (uTextured > 0.5) ? nearT[i] : (clearNear ? 0.0 : min(1.0, 2.0 * nearT[i]));
      float w = t / max(1.0 - t, 1e-4);
      vec3 look = clearNear ? mix(seenThrough, uNearTint[i].rgb, uNearTint[i].a) : mix(uSurface, uNearTint[i].rgb, 1.0 - edge * uEdgeClear) * topDim;
      sumLook += w * look;
      sumW += w;
      sumMirrors += w * uNearMirror[i].w;
    }
    glass = sumLook / sumW;
    // What it mirrors is shared the same way: towards tinted glass, which mirrors nothing, it fades
    // out. Each canvas mirrors its own picture of the surroundings, so the mirror fades out across
    // the bridge too, to nothing on the line: the middle of one body mirrors nothing anyway.
    mirrorShare = sumMirrors / sumW;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      mirrorShare *= 1.0 - 4.0 * nearT[i] * (1.0 - nearT[i]);
    }
  }

  // Inner shading: just inside the rim, a wide band on the left, a deep ring.
  float up = clamp(-dir.y, 0.0, 1.0);
  float right = clamp(dir.x, 0.0, 1.0);
  float left = clamp(-dir.x, 0.0, 1.0);
  float down = clamp(dir.y, 0.0, 1.0);
  float inner = uInner * lit;
  float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
  glass *= dim(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * inner * 2.2);
  float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
  glass *= dim(1.0 - deepBand * left * inner * 2.0);
  float hx = (dist + bevel * 0.45) / (bevel * 0.26);
  float ring = exp(-hx * hx);
  glass *= dim(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * inner * 1.5);

  // Rim light + fresnel; leans a little towards the cursor when there is one.
  float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
  float rimW = max(uDevicePx * 1.1, scale) * uRimWidth;
  float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(dist + rimW * 1.8));
  float fall = exp(-(ly / (30.0 * scale)) * (ly / (30.0 * scale)));
  float studio = right * right * fall * 0.9 + down * down * 0.2 + left * left * 0.55;
  float lightCos = dot(dir, lightDir);
  float facing = clamp(lightCos, 0.0, 1.0);
  float away = clamp(-lightCos, 0.0, 1.0);
  float aimed = facing * facing * 0.9 + away * away * 0.55;
  float lean = uLightMix * 0.4;
  float rimDir = mix(studio, aimed, lean);
  float front = mix(right, facing, lean);
  float back = mix(left, away, lean);
  // What this point of the glass mirrors. The bevel is a curved mirror: its very edge looks far
  // out, the way the rim faces there, and the look shortens with depth, down to nothing at the
  // band's inner end (uMirror.z). So a neighbour's picture is squeezed into the rim, deepest
  // where it is nearest and thinner as the rim turns away from it: a crescent on a round glass,
  // on a pill a band that tapers round the ends. Each point gathers a soft patch of the
  // surroundings (uSoft wide) at three places along its look, so the picture has no hard edge.
  // What the glass lies on is gathered the same way on the rim's inner side, as far in as the
  // look goes out (no further than the glass's shorter half): the mirror shows what differs from
  // that, so a picture the glass lies on is not taken for a neighbour. It counts once it differs
  // from the page's surface by more than a neighbour's colour can reach in through those soft
  // patches (uUnder: from where, and where in full): on a plain page it is the surface itself.
  float into = clamp(-dist / mirrorShape.x, 0.0, 1.0);
  float look = mirrorShape.y * (1.0 - into);
  vec2 rimAt = uCenter + local - dir * dist;
  vec2 across = vec2(-dir.y, dir.x) * mirrorShape.z * 0.7;
  bool mirrors = uMirror.x + uMirror.y > 0.0 && into < 1.0;
  float inside = min(uHalf.x, uHalf.y);
  vec3 seen = vec3(0.0);
  vec3 under = mirrors ? vec3(0.0) : uSurface;
  for (int i = 0; i < 3; i++) {
    float ahead = look * (0.4 + 0.3 * float(i));
    vec2 at = rimAt + dir * ahead;
    seen += (around(at, mirrorShape.z) * 0.4 + around(at + across, mirrorShape.z) * 0.3 + around(at - across, mirrorShape.z) * 0.3) * uSeen[i];
    if (mirrors) {
      vec2 below = rimAt - dir * min(ahead, inside);
      under += (around(below, mirrorShape.z) * 0.4 + around(below + across, mirrorShape.z) * 0.3 + around(below - across, mirrorShape.z) * 0.3) * uSeen[i];
    }
  }
  vec3 lies = abs(under - uSurface);
  under = mix(uSurface, under, smoothstep(uUnder.x, uUnder.y, max(max(lies.r, lies.g), lies.b)));
  // The light is white where it lands; the far side and the bottom are lit by what bounces back
  // from the surroundings, and take their colour (white from anything dark or grey).
  float seenMax = max(max(seen.r, seen.g), seen.b);
  vec3 bounce = mix(vec3(1.0), seen / max(seenMax, 1e-3), smoothstep(0.08, 0.5, seenMax) * uBounce.y);
  vec3 rimCol = mix(vec3(1.0), bounce, down * 0.6);
  rimCol = mix(rimCol, bounce * uBounce.x, back * 0.85);
  glass += rimCol * (rimLine * rimDir * uRim + fresnel * front * uFresnel * step(0.001, uRim)) * lit;

  // Reflection: the rim mirrors what differs from what the glass lies on (the page's surface, or
  // the picture under it). A neighbour of another colour shows on the rim that faces it; a darker
  // one dims it a little. What lies under the glass itself shows through it and is mirrored
  // nowhere: the tint covers the glass to its edge.
  // (uMirror: on the line, in the band inside it, that band's depth, the dimming. uSeen.w: the gain.)
  // much: how far what is seen differs from what is under; hue: that difference at full strength.
  vec3 differs = (seen - under) * uSeen.w;
  float much = max(max(abs(differs.r), abs(differs.g)), abs(differs.b));
  vec3 hue = differs / max(much, 1e-4);
  much = min(much, 1.0);
  // On the rim it is the rim light's own line, no thicker; the band begins inside that line.
  float band = pow(1.0 - into, uFall) * uMirror.y * smoothstep(0.0, rimW * 1.8, -dist);
  float mirror = min(lit * max(rimLine * uMirror.x, band), 1.0) * much * mirrorShare;
  // What it lacks of the colour under the glass is taken out of the glass; then the glass is
  // lifted towards the neighbour's colour: dark glass mirrors it on any page.
  glass *= 1.0 - max(-hue, 0.0) * mirror * uMirror.w;
  glass += max(clamp(under + hue, 0.0, 1.0) - glass, 0.0) * mirror;

  // Glow: light let in at one point, fading smoothly with distance. It brightens whatever glass
  // is near, evenly from the middle to the rim, a melted blob included (the halo is above),
  // unless the light is kept to the body (uGlowBlob: how much of it the blob takes).
  // Melted, the light of a press on a neighbour runs on into this side of the bridge.
  float glassL = max(dot(glass, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  float glowHere = glowAt * mix(uGlowBlob, 1.0, lit);
  if (uNearCount > 0.0) glowHere = glowHere * ownLight + glowNear;
  glass *= pow(glassL, 1.0 / (1.0 + glowHere)) / glassL;

  // Pointer light (LIGHT): white laid over the glass, strongest where the press landed and falling
  // off evenly to nothing at its radius. (uLight: its centre, its radius, how white.)
  float white = uLight.w > 0.0 ? uLight.w * max(1.0 - length(local - uLight.xy) / max(uLight.z, 1e-3), 0.0) : 0.0;
  if (uNearCount > 0.0) white = white * ownLight + lightNear;
  if (white > 0.0) glass = mix(glass, vec3(1.0), min(white, 1.0));

  // Caustic: warm light gathering inside the bottom edge.
  glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * uCaustic * lit;

  // Bordered body (outline buttons): a flat line just inside the edge.
  glass = mix(glass, lineColor, smoothstep(-lineWidth - aa, -lineWidth + aa, dist) * lineAlpha);
  // An outline on the very edge, over that line: what is left of the line shows just inside it.
  if (uOutlineWidth > 0.0) glass = mix(glass, uOutline.rgb, smoothstep(-uOutlineWidth - aa, -uOutlineWidth + aa, dist) * uOutline.a);
  // The light on a bezel's rim (Glisse's, as iOS draws it): a line brightest at the very edge
  // and gone 1.22px in, slightly bowed. A light from the upper left lights the left side and the
  // top, its echo the right side and the bottom; it fades out over the corners between and is a
  // little wider on the two it faces.
  if (uBezelShine > 0.0) {
    float toLight = abs(dir.x + dir.y);
    float along = max(-dist, 0.0) / (1.22 * uCssPx * sqrt(max(1.0, toLight)));
    if (along < 1.0) glass = mix(glass, vec3(1.0), uBezelShine * pow(min(1.0, toLight), 1.5) * (1.0 - pow(along, 1.5)));
  }
  // ...and the line of a blob with its own glass, in its own shade.
  glass = mix(glass, vec3(uBlobLine.w), smoothstep(-uBlobLine.x - aa, -uBlobLine.x + aa, dist) * uBlobLine.y * own);
  vec4 col = mix(outsideCol, vec4(clamp(glass, 0.0, 1.0), 1.0), mask * cover);
  // Front layer (selected labels) sits on the frosted pill and fades as the lens clears.
  vec4 fg = texture(uFront, gl_FragCoord.xy / uSize) * mask * cover * uFrost * step(0.5, uTextured);
  outColor = fg + col * (1.0 - fg.a);
}
`;function cs(){let t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!e)return null;let n=(o,r)=>{let d=e.createShader(o);return d?(e.shaderSource(d,r),e.compileShader(d),d):null},s=n(e.VERTEX_SHADER,Zo),a=n(e.FRAGMENT_SHADER,er),l=e.createProgram();if(!s||!a||!l)return null;if(e.attachShader(l,s),e.attachShader(l,a),e.linkProgram(l),!e.getProgramParameter(l,e.LINK_STATUS)){for(let o of[s,a])e.getShaderParameter(o,e.COMPILE_STATUS)||console.warn("[liquid-glass] shader failed to compile",e.getShaderInfoLog(o));return null}e.useProgram(l),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);let c=e.getAttribLocation(l,"a");e.enableVertexAttribArray(c),e.vertexAttribPointer(c,2,e.FLOAT,!1,0,0);let f=()=>{let o=document.createElement("canvas");return{canvas:o,ctx:o.getContext("2d")}},_=o=>{e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,o?e.LINEAR_MIPMAP_LINEAR:e.LINEAR)},h=o=>{let r=e.createTexture();return e.bindTexture(e.TEXTURE_2D,r),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array(4)),_(o),o&&e.generateMipmap(e.TEXTURE_2D),r},b=f(),y=(o,r,d,m)=>o.tex&&o.w===r&&o.h===d?(e.bindTexture(e.TEXTURE_2D,o.tex),!1):(o.tex&&e.deleteTexture(o.tex),o.tex=e.createTexture(),e.bindTexture(e.TEXTURE_2D,o.tex),_(m),e.texStorage2D(e.TEXTURE_2D,m?Math.floor(Math.log2(Math.max(r,d)))+1:1,e.RGBA8,r,d),o.w=r,o.h=d,!0),u=(o,r,d,m)=>{let x=r.width,g=r.height;if(y(o,x,g,d)&&(m=null),m&&b.ctx){let i=Math.min(x,Math.max(b.canvas.width,m.w)),w=Math.min(g,Math.max(b.canvas.height,m.h));(b.canvas.width!==i||b.canvas.height!==w)&&(b.canvas.width=i,b.canvas.height=w),m={x:Math.min(m.x,x-i),y:Math.min(m.y,g-w),w:i,h:w};let T=b.ctx;T.globalCompositeOperation="copy",T.imageSmoothingEnabled=!1,T.drawImage(r,m.x,m.y,m.w,m.h,0,0,m.w,m.h),e.texSubImage2D(e.TEXTURE_2D,0,m.x,g-m.y-m.h,e.RGBA,e.UNSIGNED_BYTE,b.canvas)}else m=null,e.texSubImage2D(e.TEXTURE_2D,0,0,0,e.RGBA,e.UNSIGNED_BYTE,r);return d&&e.generateMipmap(e.TEXTURE_2D),m??null},v=f(),A=f();if(!v.ctx||!A.ctx)return null;let I=12,W=new Map,H=0,P=(o,r)=>{let d=f();return d.canvas.width=o,d.canvas.height=r,d},S=(o,r,d,m)=>{let x=`${o}x${r}|${d}x${m}`,g=W.get(x);if(!g){if(W.size>=I){let i="",w=1/0;for(let[N,X]of W)X.used<w&&([i,w]=[N,X.used]);let T=W.get(i);for(let N of T?[T.back,T.front]:[])N&&(N.canvas.width=N.canvas.height=0);W.delete(i)}W.set(x,g={back:P(o,r),front:null,used:0})}return d&&!g.front&&(g.front=P(d,m)),g.used=++H,g},k={most:2},q=(o,r)=>{let d=o.refraction;if(!d||o.blob?.material||z(d.blurMix??1)<1)return 0;let m=Math.max(0,d.blur??0)*Math.min(1,Math.max(.05,o.tune?.frostEdge??1))*r;return m>0?z(Math.floor(Math.log2(m*.8)-.5),0,k.most):0},F=new Map,de=f();if(!de.ctx)return null;let te=[],ie=new Map,ae=.5,he=new Set,K=.25,C=2,ve=document.createElement("canvas"),V=ve.getContext("2d",{willReadFrequently:!0}),Q=o=>{if(!V)return null;let r=Math.max(1,Math.round(o.width*K)),d=Math.max(1,Math.round(o.height*K));return(ve.width<r||ve.height<d)&&(ve.width=Math.max(ve.width,r),ve.height=Math.max(ve.height,d)),V.globalCompositeOperation="copy",V.imageSmoothingQuality="high",V.drawImage(o,0,0,o.width,o.height,0,0,r,d),V.getImageData(0,0,r,d).data},J=(o,r)=>{if(o.length!==r.length)return!0;for(let d=0;d<o.length;d++)if(Math.abs(o[d]-r[d])>C)return!0;return!1},O,ne=()=>{if(O!==void 0)return O;O=null;let o=n(e.FRAGMENT_SHADER,Qo),r=e.createProgram(),d=e.createFramebuffer();return!o||!r||!d||(e.attachShader(r,s),e.attachShader(r,o),e.bindAttribLocation(r,c,"a"),e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS))?null:(e.useProgram(r),e.uniform1i(e.getUniformLocation(r,"uWas"),4),e.uniform1i(e.getUniformLocation(r,"uNext"),5),e.useProgram(l),O={program:r,at:e.getUniformLocation(r,"uMix"),fbo:d,sure:!1})},ue=o=>{[o.pic,o.next]=[o.next,o.pic],o.since=0},tt=(o,r,d,m)=>{let x=ne();if(!x)return ue(o);if(e.activeTexture(e.TEXTURE4),e.bindTexture(e.TEXTURE_2D,o.was.tex),e.activeTexture(e.TEXTURE5),e.bindTexture(e.TEXTURE_2D,o.next.tex),e.activeTexture(e.TEXTURE2),y(o.pic,o.w,o.h,!0),e.bindFramebuffer(e.FRAMEBUFFER,x.fbo),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,o.pic.tex,0),!x.sure&&(x.sure=!0,e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE))return e.bindFramebuffer(e.FRAMEBUFFER,null),O=null,ue(o);e.viewport(0,0,o.w,o.h),e.useProgram(x.program),e.uniform4f(x.at,o.dx,o.dy,r,0),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.useProgram(l),e.viewport(0,0,d,m),e.generateMipmap(e.TEXTURE_2D)},Ie=400,nt=2e3,Xe=!1,Jt=!1,vt={back:h(!0),front:h(!1)};e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,vt.front),e.activeTexture(e.TEXTURE0);let an=120,je={reach:48,after:600};e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),e.uniform1i(e.getUniformLocation(l,"uBack"),0),e.uniform1i(e.getUniformLocation(l,"uFront"),1),e.uniform1i(e.getUniformLocation(l,"uAround"),2);let sn={area:15e4,sigma:5,texel:2.5,most:3};e.uniform1i(e.getUniformLocation(l,"uFrostPic"),3);let It=e.getUniformLocation(l,"uFrostPass"),Ut=0,pe={tex:null,fbo:null,w:0,h:0,broken:!1},kn=(o,r)=>{if(pe.broken)return!1;if(pe.tex&&pe.w>=o&&pe.h>=r)return!0;let d=Math.max(pe.w,o),m=Math.max(pe.h,r);return pe.tex&&e.deleteTexture(pe.tex),pe.tex=e.createTexture(),e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,pe.tex),_(!1),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,d,m),pe.fbo??=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,pe.fbo),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,pe.tex,0),pe.broken=e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE,e.bindFramebuffer(e.FRAMEBUFFER,null),pe.w=d,pe.h=m,!pe.broken},R=new Map,ln=o=>(R.has(o)||R.set(o,e.getUniformLocation(l,o)),R.get(o)??null),Fe=[],ot=[],Ft=[],E=(o,r,d,m,x)=>{ot.push(o),Ft.push(d===void 0?1:m===void 0?2:x===void 0?3:4),Fe.push(r,d??0,m??0,x??0)},ge=new Map,Un=()=>{for(let o=0;o<ot.length;o++){let r=o*4,d=Fe[r],m=Fe[r+1],x=Fe[r+2],g=Fe[r+3],i=ge.get(ot[o]);if(i&&i[0]===d&&i[1]===m&&i[2]===x&&i[3]===g)continue;i?[i[0],i[1],i[2],i[3]]=[d,m,x,g]:ge.set(ot[o],i=[d,m,x,g]);let w=ln(ot[o]);Ft[o]===1?e.uniform1f(w,d):Ft[o]===2?e.uniform2f(w,d,m):Ft[o]===3?e.uniform3f(w,d,m,x):e.uniform4f(w,d,m,x,g)}},io=new WeakMap,lt=new Set,un=window.matchMedia("(prefers-reduced-motion: reduce)"),Nt=!1,cn=document.createElement("canvas");cn.width=cn.height=1;let zt=cn.getContext("2d",{willReadFrequently:!0}),dn=/^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|black|white|transparent)$/i,Dt=new Map,hn=o=>{if(!zt)return[1,1,1,1];let r=dn.test(o)&&!/currentcolor/i.test(o),d=r?Dt.get(o):void 0;if(d)return[d[0],d[1],d[2],d[3]];let m=document.createElement("span");m.style.color=o,document.body.appendChild(m);let x=getComputedStyle(m).color;m.remove(),zt.clearRect(0,0,1,1),zt.fillStyle=x,zt.fillRect(0,0,1,1);let[g,i,w,T]=zt.getImageData(0,0,1,1).data;return r&&(Dt.size>400&&Dt.clear(),Dt.set(o,[g/255,i/255,w/255,T/255])),[g/255,i/255,w/255,T/255]},fe={x:0,y:0,active:!1,moved:!1,mix:0},Me={x:0,y:0,over:null,id:-1},Be=new Map,Mt=!1,Ke=o=>o.canvas.parentElement,zn=o=>!!o.blob&&Math.abs(Me.x-(o.sx-o.bodyX+o.blob.x))<=o.blob.hx&&Math.abs(Me.y-(o.sy+o.blob.y))<=o.blob.hy,Wn=(o,r)=>{if((Math.abs(Me.x-r.sx)>r.hx||Math.abs(Me.y-r.sy)>r.hy)&&!zn(r))return!1;if(r.free)return!0;let d=Ke(o);return!!d&&Me.over instanceof Node&&d.contains(Me.over)&&!d.matches(':disabled, [data-disabled], [aria-disabled="true"]')},lo=o=>{let r=Ke(o);for(let[d,m]of Be){let x=Ke(d);if(d!==o&&!m.free&&d.visible&&r&&x&&x!==r&&r.contains(x)&&Wn(d,m))return!1}return!0},Hn=(o,r,d)=>{let m=Be.get(o);if(!m)return!1;let x=m.press||m.key,g=et.on&&x?et.press:0;if(d){let i=m.glow.x!==g;return m.glow.x=g,m.glow.v=0,i}return yt(m.glow,g,x?{omega:2*Math.PI/Math.max(et.rise,.01),zeta:z(1-et.riseBounce,.05,1)}:{omega:2*Math.PI/Math.max(et.fade,.01),zeta:1},r)},xe=":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])",_t=new Map,$e=(o,r=!1)=>{if(r)return{...$e(o),...ls};if(o<=0)return ao;if(o>=1)return Ko;let d={...ao};for(let m of Object.keys(d))d[m]=qe(ao[m],Ko[m],o);return d},fn=(o,r,d,m,x,g=!1,i=!1)=>{let w=Ke(o);if(!w)return null;let T=_t.get(o);T||_t.set(o,T={glow:{x:0,v:0},spread:{x:0,v:0},x:0,y:0,hold:0,level:0,small:0,height:0,by:-1,key:!1,choice:!1,halo:!1,brief:!1});let N=w.getBoundingClientRect();T.glow.x<.08&&(T.spread.x=T.spread.v=0),T.x=r===void 0?0:z(r-(N.left+N.width/2),-N.width/2,N.width/2),T.y=d===void 0?0:z(d-(N.top+N.height/2),-N.height/2,N.height/2),T.choice=!!m,T.halo=g,T.brief=i,T.height=(m??x??w).offsetHeight,T.small=m?0:1-Bt(2,2.4,(x??w).offsetWidth/Math.max(T.height,1));let X=$e(T.small,T.brief);return T.level=Math.min(Math.max(T.glow.x,0)+(m?X.select:1),X.stack),T.hold=X.hold,_e(),T},uo=(o,r,d)=>{let m=_t.get(o);if(!m)return!1;if(d){let N=m.glow.x!==0;return m.glow.x=m.glow.v=m.spread.x=m.spread.v=m.hold=0,N}let x=m.by!==-1||m.key||m.hold>0,g=m.hold>0;m.hold=Math.max(0,m.hold-r);let i=$e(m.small,m.brief),w=yt(m.glow,x?m.level:0,{omega:x?i.riseSpeed:i.fadeSpeed,zeta:1},r),T=yt(m.spread,x||m.glow.x>.004?1:0,{omega:i.spreadSpeed,zeta:1},r);return g||w||T&&m.glow.x>.004},mn=o=>{let r=_t.get(o);if(!r||r.glow.x<=.004)return;let d=$e(r.small,r.brief),m=Math.max(.5,o.grow??1),x=z(r.spread.x),g=r.choice?d.selectReach+d.selectSpread*x:d.reach+d.spread*x;return{x:r.x/m,y:r.y/m,r:r.height*g,amount:Math.max(0,r.glow.x)*d.amount,blob:1,halo:r.halo?{around:"body",amount:d.halo}:void 0}},ft=new Map,Xn=o=>{let r=ft.get(o);return r||ft.set(o,r={x:{x:0,v:0},y:{x:0,v:0},by:null,driftX:0,driftY:0,own:null,moved:"",scaled:""}),r},rt=(o,r)=>{let d=o.getBoundingClientRect();return{x:d.left+d.width/2-r.x.x,y:d.top+d.height/2-r.y.x}},$n=(o,r)=>{r.by=null,o.held=!1},co=(o,r,d)=>{let m=ft.get(o);if(!m&&o.grow===void 0)return!1;let x=Ke(o);if(!x)return!1;let g=m??Xn(o);g.by&&(o.pull!==!0||!be.on)&&$n(o,g);let i=1,w=1,T=!1;if(d)g.x.x=g.x.v=g.y.x=g.y.v=g.driftX=g.driftY=0;else if(g.by||g.x.x!==0||g.y.x!==0||g.x.v!==0||g.y.v!==0||g.driftX!==0||g.driftY!==0){let se=Math.max(x.offsetWidth,1),ee=Math.max(x.offsetHeight,1),ce=Math.max(se,ee),we=ce<=be.smallUntil,U=0,Z=0,G=g.by;if(G){let Ee=rt(x,g),xt=we?G.nowX-G.x-(Ee.x-G.cx):G.nowX-z(G.nowX,Ee.x-se/2,Ee.x+se/2),kt=we?G.nowY-G.y-(Ee.y-G.cy):G.nowY-z(G.nowY,Ee.y-ee/2,Ee.y+ee/2),wt=we?be.smallReach+be.smallReachPerPx*ce:Math.min(be.reachMax,be.reach+be.reachPerPx*ce);U=la(xt,wt,be.resistance),Z=la(kt,wt,be.resistance),r>0&&(g.driftX+=((Ee.x-G.lastX)/r-g.driftX)*Math.min(1,r*be.driftIn),g.driftY+=((Ee.y-G.lastY)/r-g.driftY)*Math.min(1,r*be.driftIn)),G.lastX=Ee.x,G.lastY=Ee.y}else g.driftX=Math.abs(g.driftX)<1?0:g.driftX*Math.exp(-r*be.driftOut),g.driftY=Math.abs(g.driftY)<1?0:g.driftY*Math.exp(-r*be.driftOut);let me=G?{omega:2*Math.PI/(be.follow+be.followPerPx*G.size),zeta:1}:{omega:2*Math.PI/be.release,zeta:1-be.releaseBounce},ze=yt(g.x,U,me,r),We=yt(g.y,Z,me,r),He=we?be.smallStretchMax:be.stretchMax,$=(Ee,xt,kt)=>Math.min(He,be.stretch*Math.abs(Ee.x)/xt+be.stretchPerSpeed*Math.abs(Ee.v)+be.stretchPerDrift*Math.abs(kt)),Ce=$(g.x,se,g.driftX),Et=$(g.y,ee,g.driftY);i=(1+Ce)/Math.sqrt(1+Et),w=(1+Et)/Math.sqrt(1+Ce),T=!!G||ze||We||g.driftX!==0||g.driftY!==0}let N=Math.abs(g.x.x)>.01||Math.abs(g.y.x)>.01,X=`${g.x.x.toFixed(3)}px`,Y=`${g.y.x.toFixed(3)}px`,p=N?g.own?`calc(${g.own[0]} + ${X}) calc(${g.own[1]??"0px"} + ${Y})`:`${X} ${Y}`:"",B=o.grow??1,D=Math.abs(i-1)<1e-4&&Math.abs(w-1)<1e-4,L=D?B===1?"":B.toFixed(4):`${(B*i).toFixed(5)} ${(B*w).toFixed(5)}`;(p!==g.moved||L!==g.scaled)&&(T=!0),p!==g.moved&&(x.style.translate=g.moved=p),L!==g.scaled&&(x.style.scale=g.scaled=L);let re=o.pulled??(o.pulled={x:0,y:0,sx:1,sy:1});return re.x=N?g.x.x:0,re.y=N?g.y.x:0,re.sx=D?1:i,re.sy=D?1:w,T},Vn=o=>{let r=fe.x-o.screenX,d=fe.y-o.screenY,m=Math.hypot(r,d),x=o.cursorLight?fe.mix:0;return{aim:x>0&&m>.5?Math.round(Math.atan2(d,r)*(360/Math.PI))*Math.PI/360:-Math.PI/2,mix:x}},Yn=(o,r)=>{let d=et.on&&r.pointerLight!==!1?z(o.glow.x):0;if(d<=0)return null;let m=.2126*r.surface[0]+.7152*r.surface[1]+.0722*r.surface[2],x=o.onBlob&&o.blob?Math.max(o.blob.hx,o.blob.hy):Math.max(r.hx,r.hy),g=z(et.size*2*x,et.sizeMin,Math.max(et.sizeMin,et.sizeMax));return[o.x,o.y,g,d*z(qe(et.strengthDark,et.strength,Bt(.25,.6,m)))]},oe=4,at=Array.from({length:oe},(o,r)=>["uNear","uNearShape","uNearTint","uNearLine","uNearLook","uNearShade","uNearMirror","uNearGlow","uNearLight"].map(d=>`${d}[${r}]`)),Ge=Array.from({length:oe},(o,r)=>`uNearPair[${r}]`),Se=at[0].length*4+2,Ve=o=>o.refraction?o.strength*Math.max(0,o.tune?.mirror??1)*z((1-o.refraction.frost)/.4):0,st=o=>{let r=o.reflection?z(o.reflection.height*le.reach,le.reachMin,Math.max(le.reachMin,le.reachMax)):0;return{deep:Math.max(.01,le.depth)*Math.max(1,Math.min(o.hx,o.hy,r||1/0)),reach:Ve(o)>0&&o.reflection?r:0,soft:Math.max(0,le.soft)*r}},Re=new Map,Wt=new Set,Ot=!1,Rn=(o,r)=>{let d=Ke(o);if(!d||!r||r.width<2||r.height<2)return null;let m=r.scale&&r.scale>0?r.scale:1,x=Math.max(0,Math.min(r.radius,r.hx-.5,r.hy-.5)),g=r.refraction?(r.band??0)*r.unit:0;return{v:o,m:r,host:d,g:m,sx:r.screenX,sy:r.screenY,x:r.screenX+r.bodyX*m,y:r.screenY,hx:Math.max(r.hx,.5*r.unit)*m,hy:Math.max(r.hy,.5*r.unit)*m,r:x*m,fr:Math.min(Math.max(x,g),Math.max(0,Math.min(r.hx,r.hy)-.5))*m,rest:In*r.unit*m,du:r.unit*m}},Tn=o=>Number.parseInt(getComputedStyle(o).zIndex)||0,Je=(o,r,d,m,x)=>{let g=1/o.du,i=r.m,w=i.refraction,T=i.border?Math.max(0,i.borderWidth??1):0,N=i.border??i.color;x.push((r.x-o.sx)*g,(r.y-o.sy)*g,r.hx*g,r.hy*g),x.push(r.r*g,r.fr*g,Math.max(d*g,.001),Math.max(i.bevel,2)*r.du*g),x.push(i.color[0],i.color[1],i.color[2],w?z(w.frost):0),x.push(N[0],N[1],N[2],T>0?z(i.borderAlpha??1):0),x.push((w?.refract??0)*r.du*g,w?1:0,T*r.g*g,Vn(i).aim),x.push(i.shadow*i.strength,i.shadowSoftness*r.du*g,i.shadowOffset*r.du*g,r.du*g);let X=st(i),Y=Ve(o.m);x.push(X.deep*r.g*g,X.reach*r.g*g,X.soft*r.g*g,Y>0?Ve(i)/Y:0);let p=i.glow??mn(r.v);p?x.push((r.sx+p.x*r.g-o.sx)*g,(r.sy+p.y*r.g-o.sy)*g,p.r*r.g*g,Math.max(0,p.amount)):x.push(0,0,1,0);let B=Be.get(r.v),D=B?Yn(B,i):null;D?x.push((r.sx+D[0]*r.g-o.sx)*g,(r.sy+D[1]*r.g-o.sy)*g,D[2]*r.g*g,D[3]):x.push(0,0,1,0);let[L,re]=[Tn(o.host),Tn(r.host)];x.push((L!==re?re>L:o.host.compareDocumentPosition(r.host)&Node.DOCUMENT_POSITION_FOLLOWING)?1:0,m)},mt=o=>{let r=[],d=new Set;for(let i of lt){if(i.button!==!0||!i.visible)continue;d.add(i);let w=o.get(i);w===void 0&&o.set(i,w=i.lens(!1));let T=Rn(i,w);T&&r.push(T)}Wt=d;let m=new Set,x=new Set,g=new Set;for(let i of r){let w=[];for(let p of r){if(p===i||i.host.contains(p.host)||p.host.contains(i.host))continue;let B=Jo(Math.min(i.rest,p.rest));if(B<=0)continue;let D=Math.max(Math.abs(p.x-i.x)-i.hx-p.hx,Math.abs(p.y-i.y)-i.hy-p.hy),L=B*(1-Bt(.5,1,D/B));L>.05&&w.push({b:p,gap:D,k:L,join:(1-Bt(B/4,B/2,D))*z(Gt.light)})}w.sort((p,B)=>p.gap-B.gap);let T=[],N=[];for(let{b:p,k:B,join:D}of w.slice(0,oe))Je(i,p,B,D,T),N.push(p.host);let X=Re.get(i.v);((X?.length??0)!==T.length||T.some((p,B)=>p!==X[B]))&&m.add(i.v),T.length?(Re.set(i.v,T),g.add(i.v)):Re.delete(i.v);let Y=i.v.near??[];(Y.length!==N.length||N.some(p=>!Y.includes(p)))&&(i.v.near=N.length?N:void 0,x.add(i.v))}for(let i of[...Re.keys()])g.has(i)||(Re.delete(i),m.add(i));return{changed:m,regrouped:x}},Ht={grain:32,most:.85},Cn=(o,r,d,m,x,g)=>{let i=r.refraction;if(!i?.part||g||(i.blur??0)>0||(i.radial??0)>0||i.bezel&&i.bezel.depth>0||i.magnify<=-1||r.blob||r.droplet&&r.droplet.r>0||r.droplets?.length||o.button===!0&&Gt.on&&Re.get(o)?.length)return null;let w=r.unit,T=i.magnify>=0?1:1/(1+i.magnify),N=Math.max(r.hx,w/2)+2,X=Math.max(r.hy,w/2)+2,Y=Math.abs(i.refract)*(1+.35*Math.abs(i.dispersion))*w,p=Math.max(i.blurCenter,i.blurEdge)+Math.log2(Math.max(w*d/2.27,.001)),B=2**(Math.ceil(Math.max(p,0))+2)+4,D=(ce,we,U)=>{let Z=Math.max(0,Math.floor(z(ce*d,0,U)-B)),G=Math.min(U,Math.ceil(z(we*d,0,U)+B)),me=Math.min(U,Math.ceil((G-Z)/Ht.grain)*Ht.grain);return[Math.max(0,Math.min(Z,U-me)),me]},[L,re]=D(r.cx+Math.min(0,T*(r.bodyX-N))-Y,r.cx+Math.max(0,T*(r.bodyX+N))+Y,m),[se,ee]=D(r.cy-T*X-Y,r.cy+T*X+Y,x);return re*ee<Ht.most*m*x?{x:L,y:se,w:re,h:ee}:null},Ln=(o,r)=>!o||!!r&&o.x<=r.x&&o.y<=r.y&&o.x+o.w>=r.x+r.w&&o.y+o.h>=r.y+r.h,Te={pad:3,most:.85},ut=(o,r,d,m,x,g)=>{if(x||g||o.blob||o.droplet&&o.droplet.r>0||o.droplets?.length)return null;let i=o.unit,w=Math.max(o.hx/i,.5),T=Math.max(o.hy/i,.5),N=w,X=T,Y=T;if(o.shadow*o.strength>0){let ce=o.shadowSoftness,we=o.shadowOffset;if(!(ce>0)||!Number.isFinite(we))return null;N=w+1.5*ce,X=T+Math.max(0,ce-we,1.5*ce-1.6*we),Y=T+Math.max(0,ce+we,1.5*ce+1.6*we)}let p=i*r,B=(o.cx+o.bodyX)/i,D=o.cy/i,L=Math.max(0,Math.floor((B-N)*p)-Te.pad),re=Math.min(d,Math.ceil((B+N)*p)+Te.pad),se=Math.max(0,Math.floor((D-X)*p)-Te.pad),ee=Math.min(m,Math.ceil((D+Y)*p)+Te.pad);return re>L&&ee>se&&(re-L)*(ee-se)<Te.most*d*m?{x:L,y:se,w:re-L,h:ee-se}:null},pn=(o,r,d,m,x=!1,g=!1)=>{let i=m!==void 0?m:o.lens(r),w=io.get(o);if(w||io.set(o,w={sent:[],box:""}),!i||i.width<2||i.height<2){o.ctx.clearRect(0,0,o.canvas.width,o.canvas.height),w.sent.length=0;return}let T=`${i.left}|${i.top}|${i.width}|${i.height}`;if(T!==w.box){w.box=T;let M=o.canvas.style;M.left=`${i.left}px`,M.top=`${i.top}px`,M.width=`${i.width}px`,M.height=`${i.height}px`}let N=Math.min(window.devicePixelRatio||1,2),X=Math.max(2,Math.round(i.width*N)),Y=Math.max(2,Math.round(i.height*N));(o.canvas.width!==X||o.canvas.height!==Y)&&(o.canvas.width=X,o.canvas.height=Y,w.sent.length=0);let p=i.unit,B=i.refraction,D=!0,L,re,se=!!B&&B.paint.length>1,ee=q(i,N),ce=B?.part?Cn(o,i,N,X,Y,ee):null;if(B){L=F.get(o),L||F.set(o,L={back:{tex:null,w:0,h:0},front:{tex:null,w:0,h:0},w:0,h:0,skip:0,at:0,held:null,near:-1/0});let M=performance.now(),Qe=L.w===X&&L.h===Y&&L.skip===ee,Ye=Ln(L.held,ce);fe.active&&Math.abs(fe.x-i.screenX)<=i.width/2+je.reach&&Math.abs(fe.y-i.screenY)<=i.height/2+je.reach&&(L.near=M);let dt=g&&M-L.near>je.after;if(D=!d&&Qe&&Ye&&(x||dt||M-L.at<an),!D){let Rt=ee?Math.max(2,Math.ceil(X/2**ee)):X,Tt=ee?Math.max(2,Math.ceil(Y/2**ee)):Y,Pe=S(Rt,Tt,se?X:0,se?Y:0);Pe.back.ctx.setTransform(1,0,0,1,0,0),Pe.back.ctx.clearRect(0,0,Rt,Tt),ee?Pe.back.ctx.setTransform(Rt/i.width,0,0,Tt/i.height,0,0):Pe.back.ctx.setTransform(N,0,0,N,0,0),se&&Pe.front&&(Pe.front.ctx.setTransform(1,0,0,1,0,0),Pe.front.ctx.clearRect(0,0,X,Y),Pe.front.ctx.setTransform(N,0,0,N,0,0)),D=B.paint(Pe.back.ctx,(Pe.front??A).ctx)===!1&&Qe&&Ye,D||(re=Pe,L.w=X,L.h=Y,L.skip=ee,L.at=M)}}Fe.length=ot.length=Ft.length=0;let we=B?z((1-B.frost)/.4):0,U=i.strength*Math.max(0,i.tune?.mirror??1)*we,Z=U>.001?i.reflection:void 0;if(r&&i.reflection&&!Z){let M=ie.get(o);M&&(M.due=!0)}let G,me=!1,ze,We=-1;if(Z){let M=ie.get(o);M||(le.fade>0&&ne(),ie.set(o,M={pic:{tex:null,w:0,h:0},was:{tex:null,w:0,h:0},next:{tex:null,w:0,h:0},since:0,over:0,even:!1,dx:0,dy:0,glance:null,w:0,h:0,at:0,left:0,top:0,reach:0,due:!0,timer:0,busy:!1})),ze=M;let Qe=M,Ye=z(Z.height*le.reach,le.reachMin,Math.max(le.reachMin,le.reachMax)),dt=Math.max(2,Math.ceil((i.width+2*Ye)*ae)),Rt=Math.max(2,Math.ceil((i.height+2*Ye)*ae)),Tt=performance.now();if((r||Z.live&&d||M.w!==dt||M.h!==Rt||M.reach!==Ye)&&(M.due=!0),!(M.due&&M.w&&o.around==="moving"&&!Z.live)){if(M.due&&M.w&&Xe&&!Z.live&&Tt-M.at<nt)M.busy=!0;else if(M.due&&M.w&&Tt-M.at<Ie)M.timer||(M.timer=window.setTimeout(()=>{Qe.timer=0,ie.get(o)===Qe&&(o.repaint=!0,_e())},Ie-(Tt-M.at)));else if(M.due){M.due=!1,(de.canvas.width!==dt||de.canvas.height!==Rt)&&(de.canvas.width=dt,de.canvas.height=Rt);let Pe=de.ctx;Pe.setTransform(1,0,0,1,0,0),Pe.clearRect(0,0,dt,Rt),Pe.setTransform(ae,0,0,ae,Ye*ae,Ye*ae),Z.paint(Pe,Ye),G=M,M.since&&Tt-M.since>=M.over&&ue(M);let sr=Math.max(0,Z.live?Math.min(le.fade,Ie):le.fade),ir=M.pic.tex!==null&&M.w===dt&&M.h===Rt&&M.reach===Ye,Lo=sr>0?Q(de.canvas):null;ir&&Lo&&M.glance&&J(Lo,M.glance)&&ne()?(me=!0,M.since=Tt,M.over=sr,M.even=!!Z.live,M.dx=(i.left-M.left)*ae/dt,M.dy=-(i.top-M.top)*ae/Rt):ir||(M.since=0),M.glance=Lo,M.w=dt,M.h=Rt,M.at=Tt,M.left=i.left,M.top=i.top,M.reach=Ye,te.push(M),D=!1}}if(M.since){D=!1;let Pe=(Tt-M.since)/M.over;We=Pe>=1?1:M.even?Pe:.5-.5*Math.cos(Math.PI*Pe),Pe<1&&he.add(o)}E("uAroundBox",(M.left-i.left-M.reach)/p,(M.top-i.top-M.reach)/p,M.w/ae/p,M.h/ae/p),E("uAroundScale",ae*p),E("uReach",Ye/p)}else E("uAroundBox",0,0,1,1),E("uAroundScale",1),E("uReach",0);E("uTextured",B?1:0),E("uRefract",B?.refract??0),E("uMag",B?.magnify??0),E("uDisp",B?.dispersion??0),E("uBlurCenter",B?.blurCenter??0),E("uBlurEdge",B?.blurEdge??0),E("uBlurShift",Math.log2(Math.max(p*N/2.27,.001))),E("uFrost",B?.frost??0),E("uBackSkip",ee),E("uFrostBlur",Math.max(0,B?.blur??0)/p),E("uFrostMix",z(B?.blurMix??1));let He=Math.max(0,B?.radial??0);E("uRadial",He*window.innerWidth/p,He*window.innerHeight/p);let $=B?.bezel&&B.bezel.depth>0?B.bezel:void 0;E("uBezel",$?$.depth/p:0,$?$.bend/p:0,$?z($.zoom??1,.25,8):1,$?Math.max(0,$.split??0):0),E("uBezelShine",$?z($.shine??0):0),E("uCssPx",1/p),E("uSize",X,Y),E("uRoom",Math.max(0,i.room?.x??0)*N,Math.max(0,i.room?.top??0)*N),E("uUnit",p*N),E("uDevicePx",1/(p*N)),E("uCenter",i.cx/p,i.cy/p),E("uHalf",Math.max(i.hx/p,.5),Math.max(i.hy/p,.5));let Ce=Math.max(0,Math.min(i.radius,i.hx-.5,i.hy-.5)/p);E("uRadius",Ce);let Et=B?$?$.depth/p:i.band??0:0;E("uBand",Et);let Ee=M=>Math.min(Math.max(M,Et),Math.max(0,(Math.min(i.hx,i.hy)-.5)/p));E("uFieldRadius",Ee(Ce));let[xt,kt,wt,xn]=i.corners?i.corners.map(M=>Math.max(0,Math.min(M,i.hx-.5,i.hy-.5)/p)):[Ce,Ce,Ce,Ce];E("uCorners",xt,kt,wt,xn),E("uFieldCorners",Ee(xt),Ee(kt),Ee(wt),Ee(xn)),E("uBodyX",i.bodyX/p),E("uDrop",(i.droplet?.x??0)/p,(i.droplet?.r??0)/p,(i.droplet?.k??0)/p);let $t=i.droplets,Jn=$t?Math.min(ua.length,$t.length):0;E("uDropCount",Jn);for(let M=0;M<Jn;M++)E(ua[M],$t[M].x/p,$t[M].y/p,$t[M].r/p,$t[M].k/p);let Ae=i.blob;E("uBlob",(Ae?.x??0)/p,(Ae?.y??0)/p,(Ae?.hx??0)/p,(Ae?.hy??0)/p),E("uBlobShape",(Ae?.r??0)/p,(Ae?.k??0)/p),E("uBlobNeck",(Ae?.neck?.x??0)/p,(Ae?.neck?.w??0)/p),E("uBlobFade",Ae?.fade?.amount??0,Ae?.fade?.reach??.5);let pt=Ae?.material;E("uBlobMat",z(pt?.frost??0),Math.max(0,pt?.blur??0)/p,Math.max(.05,pt?.bendCurve??1.6),.35*Math.max(.05,pt?.bendDepth??1)),E("uBlobLine",Math.max(0,pt?.borderWidth??0)/p,z(pt?.borderAlpha??0),pt?1:0,z(pt?.borderShade??1));let Ne=pt?.color??i.color;E("uBlobLook",Ne[0],Ne[1],Ne[2],Math.max(0,pt?.saturation??i.tune?.saturation??1)),E("uBevel",Math.max(i.bevel,2));let ye=i.tune??{};E("uRim",.55*i.strength*(ye.rim??1)),E("uCaustic",.08*i.strength*(ye.caustic??1)),E("uInner",.1*i.strength*(ye.inner??1)),E("uTopRefl",.3*i.strength*(ye.reflection??1)),E("uTopBase",.02*i.strength*(ye.reflection??1)),E("uRimWidth",Math.max(.05,ye.rimWidth??1)),E("uFresnel",.02*(ye.fresnel??1));let wn=i.reflection?z(i.reflection.height*le.reach,le.reachMin,Math.max(le.reachMin,le.reachMax)):0,Fn=Math.max(.01,le.depth)*Math.max(1,Math.min(i.hx,i.hy,wn||1/0))/p;E("uMirror",z(le.line)*U,le.band*U,Fn,z(le.dim)),E("uSoft",Math.max(0,le.soft)*wn/p);let Zn=Math.max(le.near+le.mid+le.far,.001);E("uSeen",le.near/Zn,le.mid/Zn,le.far/Zn,Math.max(0,le.gain)),E("uBounce",Math.max(0,le.bounce),z(le.tint)*we),E("uFall",Math.max(.05,le.fall)),E("uUnder",Math.max(0,le.under),Math.max(le.under+.001,le.underFull)),E("uBendCurve",Math.max(.05,ye.bendCurve??1.6)),E("uEdgeBand",.35*Math.max(.05,ye.bendDepth??1)),E("uSaturation",Math.max(0,ye.saturation??1)),E("uFrostEdge",Math.max(.05,ye.frostEdge??1)),E("uShadow",i.shadow*i.strength),E("uShadowSoft",i.shadowSoftness),E("uShadowOffset",i.shadowOffset),E("uShadowFlush",i.shadowFlush?1:0),E("uSurface",...i.surface),E("uColor",...i.color),E("uEdgeClear",i.edgeClear),E("uBorder",...i.border??i.color);let tn=i.outline&&i.outline.alpha>0?Math.max(0,i.outline.width):0;E("uBorderWidth",i.border?(Math.max(0,i.borderWidth??1)+tn)/p:0),E("uOutline",...i.outline?.color??i.color,tn?z(i.outline.alpha):0),E("uOutlineWidth",tn/p),E("uBorderAlpha",z(i.borderAlpha??1));let{aim:nn,mix:Vt}=Vn(i);E("uLightDir",Math.cos(nn),Math.sin(nn)),E("uLightMix",Vt);let De=i.glow??mn(o);E("uGlow",(De?.x??0)/p,(De?.y??0)/p,(De?.r??0)/p,Math.max(0,De?.amount??0)),E("uGlowHalo",De?.halo?De.halo.around==="blob"&&Ae?2:1:0,z(De?.halo?.amount??0)),E("uGlowBlob",z(De?.blob??1));let ke=Be.get(o),yn=i.lightOf&&i.lightOf!==o?Be.get(i.lightOf):void 0;if(yn)ke={...yn,x:yn.x+yn.sx-yn.bodyX-i.screenX,y:yn.y+yn.sy-i.screenY};else if(et.on&&i.pointerLight!==!1){if(!ke){let Qe=Ke(o);ke={glow:{x:0,v:0},x:0,y:0,press:!1,key:!1,free:!!Qe&&getComputedStyle(Qe).pointerEvents==="none",sx:0,sy:0,hx:0,hy:0,bodyX:0,blob:null,onBlob:!1},Be.set(o,ke)}ke.sx=i.screenX+i.bodyX,ke.sy=i.screenY,ke.hx=i.hx,ke.hy=i.hy,ke.bodyX=i.bodyX,ke.blob=Ae?{x:Ae.x,y:Ae.y,hx:Ae.hx,hy:Ae.hy}:null;let M=ke.press||Me.id!==-1&&Wn(o,ke)&&lo(o);M!==ke.press&&(Mt=!0,M&&(ke.x=Me.x-i.screenX,ke.y=Me.y-i.screenY,ke.onBlob=zn(ke)&&(Math.abs(Me.x-ke.sx)>ke.hx||Math.abs(Me.y-ke.sy)>ke.hy))),ke.press=M}let Qn=ke?Yn(ke,i):null;Qn?E("uLight",Qn[0]/p,Qn[1]/p,Qn[2]/p,Qn[3]):E("uLight",0,0,1,0);let on=o.button===!0&&Gt.on?Re.get(o):void 0,fo=on?Math.min(oe,on.length/Se):0;E("uNearCount",fo),fo&&E("uNearFade",Math.max(.01,Gt.lightFade));for(let M=0;M<fo;M++){let Qe=at[M];for(let Ye=0;Ye<Qe.length;Ye++){let dt=M*Se+Ye*4;E(Qe[Ye],on[dt],on[dt+1],on[dt+2],on[dt+3])}E(Ge[M],on[M*Se+Se-2],on[M*Se+Se-1])}if(D&&w.sent.length===Fe.length&&Fe.every((M,Qe)=>M===w.sent[Qe]))return;w.sent=Fe.slice(),(t.width<X||t.height<Y)&&(t.width=Math.max(t.width,X),t.height=Math.max(t.height,Y)),e.viewport(0,0,X,Y),e.activeTexture(e.TEXTURE0),L&&re?L.held=u(L.back,re.back.canvas,!0,ce):e.bindTexture(e.TEXTURE_2D,L?.back.tex??vt.back),e.activeTexture(e.TEXTURE1),L&&re?.front&&se?u(L.front,re.front.canvas,!1):e.bindTexture(e.TEXTURE_2D,se&&L?.front.tex||vt.front),G&&me?([G.pic,G.was]=[G.was,G.pic],e.activeTexture(e.TEXTURE5),u(G.next,de.canvas,!0)):G&&(e.activeTexture(G.since?e.TEXTURE5:e.TEXTURE2),u(G.since?G.next:G.pic,de.canvas,!0)),ze?.since&&(We>=1?ue(ze):tt(ze,We,X,Y)),e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,ze?.pic.tex||vt.back),Un();let or=B&&!Ae?.material?Math.max(0,B.blur??0)*Math.min(1,Math.max(.05,ye.frostEdge??1))*N:0,Yt=or>=sn.sigma&&4*i.hx*i.hy*N*N>=sn.area?Math.min(sn.most,Math.floor(or/sn.texel)):0,rr=Yt>=2?Math.ceil(X/Yt)+1:0,ar=Yt>=2?Math.ceil(Y/Yt)+1:0;if(Yt>=2&&kn(rr,ar)){let M=1/(Yt*pe.w),Qe=1/(Yt*pe.h);e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,vt.front),e.bindFramebuffer(e.FRAMEBUFFER,pe.fbo),e.invalidateFramebuffer(e.FRAMEBUFFER,[e.COLOR_ATTACHMENT0]),e.viewport(0,0,rr,ar),e.uniform4f(It,1,Yt,M,Qe),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,X,Y),e.bindTexture(e.TEXTURE_2D,pe.tex),e.uniform4f(It,2,Yt,M,Qe),Ut=2}else Ut&&(e.uniform4f(It,0,1,0,0),Ut=0);let it=ut(i,N,X,Y,fo,!!De?.halo);it&&(e.enable(e.SCISSOR_TEST),e.scissor(it.x,Y-it.y-it.h,it.w,it.h)),e.drawArrays(e.TRIANGLES,0,3),o.ctx.clearRect(0,0,X,Y),it?(e.disable(e.SCISSOR_TEST),o.ctx.drawImage(t,it.x,t.height-Y+it.y,it.w,it.h,it.x,it.y,it.w,it.h)):o.ctx.drawImage(t,0,t.height-Y,X,Y,0,0,X,Y),o.drawn?.()},Zt=new Set,ct=o=>{let r=!1;for(let d of[...Zt])d(o)?r=!0:Zt.delete(d);return r},gn=!1,bn=0,ho=o=>{let r=bn?Math.min((o-bn)/1e3,.03333333333333333):.016666666666666666;bn=o,gn=ct(r),gn?requestAnimationFrame(ho):bn=0},Bn=()=>{gn||!Zt.size||(gn=!0,requestAnimationFrame(ho))},Qt=0,Xt=0,qn=o=>{if(Qt=0,Nt)return;let r=Xt?Math.min((o-Xt)/1e3,1/30):1/60;Xt=o;let d=un.matches,m=fe.active&&!d?1:0,x=fe.mix;fe.mix+=(m-fe.mix)*Math.min(1,r*6),Math.abs(fe.mix-m)<.002&&(fe.mix=m);let g=fe.moved||fe.mix!==x;fe.moved=!1;let i=fe.mix!==m;Xe=Jt||i,ct(r)&&(i=Xe=!0);let w=Gt.on;if(!w&&Re.size){for(let p of Re.keys())p.near=void 0,p.dirty=!0;Re.clear()}let T=[],N=!1,X=!1,Y=Ot;Ot=!1;for(let p of lt){let B=p.step(r,d),D=co(p,r,d),L=B||D,re=Hn(p,r,d),se=uo(p,r,d),ee=re||se;(L||ee)&&(i=Xe=!0);let ce=w&&p.button===!0;ce&&p.visible!==Wt.has(p)&&(Y=!0);let we=he.delete(p);if(!p.visible)continue;let U=p.repaint===!0;if(p.around==="changed"){let Z=ie.get(p);Z&&N?X=!0:(p.around=void 0,Z&&(N=we=Z.due=!0))}if(L||ee||p.dirty||U||g||we){let Z=!(L||ee||p.dirty||U||g),G=p.dirty;p.dirty=!1,p.repaint=!1;let me=!(L||ee||G||U);ce?T.push({v:p,refresh:G,repaint:L||G||U,kept:Z,lightOnly:me}):pn(p,G,L||G||U,void 0,Z,me)}}if(w&&(T.length||Y)){let p=new Map;for(let L of T)p.set(L.v,L.v.lens(L.refresh));let{changed:B,regrouped:D}=mt(p);for(let L of T)pn(L.v,L.refresh,L.repaint||D.has(L.v),p.get(L.v),L.kept,L.lightOnly&&!B.has(L.v)&&!D.has(L.v));for(let L of B)L.visible&&!T.some(re=>re.v===L)&&pn(L,!1,D.has(L),p.get(L))}if(Mt&&(i=!0),Mt=!1,i)for(let p of te)p.busy=!0;if(te.length=0,Jt=i,i)_e();else{Qt||(Xt=0);let p=!1;for(let[B,D]of ie)D.busy&&(D.busy=!1,D.due=!0,D.at=0,B.repaint=!0,p=!0);p&&_e()}(he.size||X)&&_e()},_e=()=>{!Qt&&!Nt&&(Qt=requestAnimationFrame(qn))},_n=()=>{for(let o of lt)o.dirty=!0;_e()},Le=120,Ue={at:0,timer:0,boxes:new Set,beside:new Set},St=()=>{let o=Le-(performance.now()-Ue.at);if(o>1){Ue.timer=window.setTimeout(St,o);return}Ue.timer=0,Ue.boxes.clear();let r=!1;for(let d of Ue.beside)lt.has(d)&&(d.around="changed",r=!0);Ue.beside.clear(),r&&_e()};window.addEventListener("scroll",o=>{let r=o.target instanceof Element?o.target:null;if(!(!r||!ie.size)){if(!Ue.boxes.has(r)){Ue.boxes.add(r);let d;for(let[m,x]of ie){if(!m.visible||!x.w||Ue.beside.has(m)||r.contains(m.canvas))continue;d??=r.getBoundingClientRect();let g=m.canvas.getBoundingClientRect();d.right>g.left-x.reach&&d.left<g.right+x.reach&&d.bottom>g.top-x.reach&&d.top<g.bottom+x.reach&&(Ue.beside.add(m),m.around="moving")}}Ue.at=o.timeStamp,Ue.timer||(Ue.timer=window.setTimeout(St,Le))}},{passive:!0,capture:!0}),window.addEventListener("pointermove",o=>{o.pointerType==="mouse"&&(fe.x=o.clientX,fe.y=o.clientY,fe.active=!0,fe.moved=!0,_e())},{passive:!0}),document.documentElement.addEventListener("pointerleave",()=>{fe.active=!1,fe.moved=!0,_e()}),window.addEventListener("pointerdown",o=>{if(!be.on||o.button!==0||un.matches||!(o.target instanceof Node)||jo.has(o))return;let r=null,d=null;for(let g of lt){let i=Ke(g);if(!(g.pull!==!0||!i||!i.contains(o.target)||i.matches(':disabled, [data-disabled], [aria-disabled="true"]'))){if(ft.get(g)?.by)return;(!d||d.contains(i))&&(r=g,d=i)}}if(!r||!d)return;let m=Xn(r);if(!m.moved){let g=getComputedStyle(d).translate;m.own=!g||g==="none"?null:g.split(" ")}let x=rt(d,m);m.by={id:o.pointerId,x:o.clientX,y:o.clientY,nowX:o.clientX,nowY:o.clientY,cx:x.x,cy:x.y,lastX:x.x,lastY:x.y,size:Math.max(d.offsetWidth,d.offsetHeight)},m.driftX=m.driftY=0,r.held=!0,_e()},{passive:!0,capture:!0}),window.addEventListener("pointermove",o=>{for(let r of ft.values())r.by?.id===o.pointerId&&(r.by.nowX=o.clientX,r.by.nowY=o.clientY,_e())},{passive:!0,capture:!0});let Ze=o=>{for(let[r,d]of ft)d.by?.id===o.pointerId&&($n(r,d),_e())};window.addEventListener("pointerup",Ze,{passive:!0,capture:!0}),window.addEventListener("pointercancel",Ze,{passive:!0,capture:!0});let jn=()=>{fe.moved=!0,_e()};window.addEventListener("pointermove",o=>{!et.on||o.pointerId!==Me.id||(Me.x=o.clientX,Me.y=o.clientY,Me.over=o.target,jn())},{passive:!0,capture:!0}),window.addEventListener("pointerdown",o=>{!et.on||o.button!==0||jo.has(o)||(Me.x=o.clientX,Me.y=o.clientY,Me.over=o.target,Me.id=o.pointerId,jn())},{passive:!0,capture:!0});let An=o=>{if(o.pointerId===Me.id){Me.id=-1;for(let r of Be.values())r.press=!1;jn()}};window.addEventListener("pointerup",An,{passive:!0,capture:!0}),window.addEventListener("pointercancel",An,{passive:!0,capture:!0}),window.addEventListener("pointerdown",o=>{if(o.button!==0||jo.has(o)||!(o.target instanceof Node))return;let r=o.target instanceof Element?o.target.closest(xe):null,d=r&&!r.matches('[data-disabled], [aria-disabled="true"]')?r:null,m=null,x=null;for(let i of lt){let w=Ke(i);!w||w.matches(':disabled, [data-disabled], [aria-disabled="true"]')||(i.button===!0?!(i.pressArea??w).contains(o.target):!d||i.choices===!1||!i.visible||!w.contains(d))||(!x||x.contains(w))&&(m=i,x=w)}let g=m&&fn(m,o.clientX,o.clientY,m.button===!0?void 0:d??void 0);g&&(g.by=o.pointerId)},{passive:!0,capture:!0});let Kn=o=>{for(let r of _t.values())r.by===o.pointerId&&(r.by=-1,_e())};window.addEventListener("pointerup",Kn,{passive:!0,capture:!0}),window.addEventListener("pointercancel",Kn,{passive:!0,capture:!0});let Pn=o=>{if(o.key!==" "&&o.key!=="Enter")return;let r=o.type==="keydown";if(r&&o.repeat)return;if(!r){for(let w of _t.values())w.key=!1;return _e()}let d=document.activeElement;if(!d)return;let m=d.closest(xe),x=m&&!m.matches('[data-disabled], [aria-disabled="true"]')?m:null,g=null,i=null;for(let w of lt){let T=Ke(w);if(!(!T||T.matches(':disabled, [data-disabled], [aria-disabled="true"]')))if(w.button===!0){if(!d.contains(w.canvas))continue;let N=fn(w);N&&(N.key=!0)}else x&&w.choices!==!1&&w.visible&&T.contains(x)&&(!i||i.contains(T))&&(g=w,i=T)}if(g&&x){let w=x.getBoundingClientRect(),T=fn(g,w.left+w.width/2,w.top+w.height/2,x);T&&(T.key=!0)}_e()};window.addEventListener("keydown",Pn,!0),window.addEventListener("keyup",Pn,!0),window.addEventListener("focusout",()=>{for(let o of _t.values())o.key=!1;_e()},!0);let en=o=>{if(o.key!==" "&&o.key!=="Enter")return;let r=o.type==="keydown";if(r&&(!et.on||o.repeat))return;let d=document.activeElement;for(let[m,x]of Be){let g=r&&!x.free&&!!d&&d.contains(m.canvas);g&&!x.key&&!x.press&&(x.x=x.bodyX,x.y=0),x.key=g}_e()};return window.addEventListener("keydown",en,!0),window.addEventListener("keyup",en,!0),window.addEventListener("focusout",()=>{for(let o of Be.values())o.key=!1;_e()},!0),new MutationObserver(_n).observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]}),new MutationObserver(_n).observe(document.body,{attributes:!0,attributeFilter:["data-theme"],subtree:!0}),window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",_n),window.addEventListener("resize",_n,{passive:!0}),t.addEventListener("webglcontextlost",()=>{Nt=!0;for(let o of lt)o.lost(),o.ctx.clearRect(0,0,o.canvas.width,o.canvas.height);for(let[o,r]of ft){let d=Ke(o);o.held=!1,d&&r.moved&&(d.style.translate=""),d&&r.scaled&&(d.style.scale="")}ft.clear(),Bn(),Ro=void 0}),{add:o=>{lt.add(o),Ot=!0,_e()},remove:o=>{lt.delete(o),Be.delete(o),_t.delete(o),o.button===!0&&(Ot=!0,_e()),Re.delete(o),Wt.delete(o),o.near=void 0;let r=ft.get(o);if(r){ft.delete(o),o.held=!1;let x=Ke(o);x&&r.moved&&(x.style.translate=""),x&&r.scaled&&(x.style.scale="")}let d=ie.get(o);d&&(ie.delete(o),he.delete(o),clearTimeout(d.timer),e.deleteTexture(d.pic.tex),e.deleteTexture(d.was.tex),e.deleteTexture(d.next.tex));let m=F.get(o);m&&(F.delete(o),e.deleteTexture(m.back.tex),e.deleteTexture(m.front.tex))},wake:_e,light:(o,r)=>{o.button===!0||r?.press?fn(o,void 0,void 0,void 0,r?.on,r?.press===!0&&o.button!==!0,r?.brief):fn(o,void 0,void 0,r?.on??Ke(o)??void 0,void 0,!1,r?.brief)},lit:o=>(_t.get(o)?.glow.x??0)>.004||(Be.get(o)?.glow.x??0)>.004,drive:o=>(Zt.add(o),Nt?Bn():_e(),()=>{Zt.delete(o)}),resolveColor:hn}}var Ro;function fa(){return typeof window>"u"?null:(Ro===void 0&&(Ro=cs()),Ro)}var ds=0;function bt(t,e,n,s,a,l){e||(e={});var c,f,_=e;if("ref"in _)for(f in _={},e)f=="ref"?c=e[f]:_[f]=e[f];var h={type:t,props:_,key:n,ref:c,__k:null,__:null,__b:0,__e:null,__c:null,constructor:void 0,__v:--ds,__i:-1,__u:0,__source:a,__self:l};if(typeof t=="function"&&(c=t.defaultProps))for(f in c)_[f]===void 0&&(_[f]=c[f]);return j.vnode&&j.vnode(h),h}var ma=1.08,hs=1.04,pa=.08,fs=6,ms=.25,ga=new WeakMap;var ba=.16,_a=.15,To={x:24,y:20},so={amount:.5,in:30,out:5,even:4,back:12},Co={after:120,apart:50},xa=0,wa=0;function ps(t,e){let n=()=>{let s=Math.max(xa,wa+Co.after)-performance.now();if(s>0)return t(window.setTimeout(n,s));xa=performance.now()+Co.apart,t(0),e()};t(window.setTimeout(n,Co.after))}var tr=24,nr=128,gs=`
${ca}
/* Layered, so a utility class on the host (absolute, fixed) still wins over relative. */
@layer components{:where([data-glass-host]){position:relative;isolation:isolate}}
/* Unlayered on purpose: once the glass draws, it must beat the host's own fill utilities. */
/* No grey flash on a tap: the glass answers the press itself. */
[data-glass-host],[data-glass-anchor]{-webkit-tap-highlight-color:transparent}
[data-glass-host][data-glass-ready]{background:transparent!important;border-color:transparent!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
@keyframes glass-marquee{to{transform:translateX(-50%)}}
[data-glass-marquee]{animation:glass-marquee var(--glass-marquee-duration,5s) linear infinite}
/* Swapped labels and icons rise from a soft blur; a check draws itself in. */
@keyframes glass-in{from{opacity:0;filter:blur(3px);transform:translateY(4px)}}
[data-glass-in]{animation:glass-in var(--glass-swap-time,.38s) var(--glass-swap-ease,cubic-bezier(.2,.8,.2,1)) both}
/* What a button says changes letter by letter, each letter out of a blur and the dark (GlassSwap). */
@keyframes glass-letter{from{opacity:0;filter:blur(10px) brightness(0)}}
[data-glass-letter]{animation:glass-letter var(--glass-letter-time,.4s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-c,0) * .01s)}
@keyframes glass-draw{from{stroke-dashoffset:25}}
[data-glass-draw]{stroke-dasharray:25;animation:glass-draw .42s cubic-bezier(.65,0,.35,1) .12s both}
@keyframes glass-spin{to{transform:rotate(1turn)}}
[data-glass-spin]{animation:glass-spin .8s linear infinite}
[data-glass-ready] [data-glass-fallback]{visibility:hidden}
/* A hidden fallback stops moving too. Its marquee ran on unseen, on the main thread, and made the browser work out the page's layers again on every frame of anything else on the page. */
[data-glass-ready] [data-glass-fallback] [data-glass-marquee]{animation:none}
/* Reduced motion keeps what is not movement: a swap fades, a spinner breathes instead of turning. */
@keyframes glass-fade{from{opacity:0}}
@keyframes glass-breathe{50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){[data-glass-marquee],[data-glass-draw]{animation:none}[data-glass-in],[data-glass-letter]{animation:glass-fade .15s ease-out both}[data-glass-spin]{animation:glass-breathe 1.6s ease-in-out infinite}}
`;function bs(){return bt("style",{href:"liquid-glass",precedence:"default",children:gs})}function ya({material:t="clear",droplet:e="none",tint:n=.6,blur:s=0,backdrop:a,live:l=!1,slack:c=0,except:f,trigger:_,disabled:h=!1,swell:b=!0,pulse:y,pulseHold:u,pull:v=!0,restHeight:A,optics:I}){let W=Lt(null),H=Lt(e);H.current=e;let P=Math.max(0,typeof c=="number"?c:c.x??0),S=Math.max(0,typeof c=="number"?c:c.y??0),k=typeof c=="object"&&!!c.fixedWidth,q=Lt({tint:n,blur:s,optics:I,restHeight:A});q.current={tint:n,blur:s,optics:I,restHeight:A};let F=Lt(null);Nn(()=>F.current?.(),[e,n,s,I,A]);let de=Lt(null),te=Lt(u);te.current=u;let ie=Lt(null),ae=Lt(e);Nn(()=>{let K=ae.current;ae.current=e,K!==e&&K!=="none"&&e!=="none"&&ie.current?.()},[e]);let he=Lt(y);return Nn(()=>{Object.is(he.current,y)||(he.current=y,de.current?.())},[y]),Nn(()=>{let K=W.current,C=K?.parentElement,ve=K?.getContext("2d"),V=h?null:fa();if(!K||!C||!ve||!V)return;let Q=t==="clear",J=0,O=0,ne=!1,ue=null,tt=null,Ie=[1,1,1],nt=[[1,1,1],[1,1,1]],Xe=null,Jt=1,vt=null,an=!1,je=1,sn=!1,It=!1,Ut=!1,pe=!1,kn=!1,R={canvas:document.createElement("canvas"),ctx:null,key:"",at:0,stale:!0,fill:"",size:"",lx:0,ly:0,sx:0,sy:0,pinned:[],painted:[],pins:[],rigid:!1,ex:0,ey:0,a:1,d:1,e:0,f:0,box:{left:0,top:0,right:0,bottom:0},read:"",scrolled:!1,timer:0,near:void 0},ln={x:0,v:0},Fe={x:0,v:0},ot={x:0,v:0},Ft={x:1,v:0},E={x:0,v:0},ge=[],Un=[],io=(oe,at,Ge,Se)=>{let Ve=`${at.toFixed(1)}|${Ge.toFixed(3)}|${Se.toFixed(3)}`;if(Un[oe]===Ve)return;Un[oe]=Ve;let st=ge[oe].el.style;st.setProperty("--glass-drop-x",`${at.toFixed(1)}px`),st.setProperty("--glass-drop-size",Ge.toFixed(3)),st.setProperty("--glass-drop-out",Se.toFixed(3))},lt=0,un=0,Nt=0,cn=0,zt=[],dn=0,Dt=0,hn=0,fe=!1,Me=()=>{fe=!1,pe?(Fe.v+=To.x,ot.v+=To.y):hn=ba},Be=0,Mt=0,Ke="",zn="",Wn="",lo=oe=>{Ke!==oe&&(Ke=oe,oe?C.style.setProperty("--glass-bend",oe):C.style.removeProperty("--glass-bend"))},Hn=()=>1+2*fs/Math.max(J,1),xe={canvas:K,ctx:ve,dirty:!0,visible:!1,button:b,pull:v&&b,grow:1,step:(oe,at)=>{if(at){ln.x=Fe.x=ot.x=ln.v=Fe.v=ot.v=0,E.x=ne&&H.current==="apart"?1:0,E.v=0;for(let Te of zt)Te.x=E.x,Te.v=0;return dn=E.x?0:1,Mt=pe?1:0,Dt=hn=Be=0,fe=!1,lo(""),Ft.x=1,xe.grow=1,je!==1&&(xe.dirty=!0),je=1,!1}let Ge=Dt>0;Dt=Math.max(0,Dt-oe);let Se=hn>0;hn=Math.max(0,hn-oe);let Ve=pe||Ge||Se?1:0,st=Ut||b&&xe.held===!0||Ge,Re=st?Math.min(ma,Hn()):Ve?Math.min(hs,Hn()):1,Wt=yt(ln,st?1:0,At.press,oe),Ot=yt(Fe,Ve,At.hoverX,oe),Rn=yt(ot,Ve,At.hoverY,oe),Tn=yt(Ft,Re,At.press,oe),Je=H.current==="apart"&&xe.visible&&!Ut,mt=ge.length>0,Ht=ne?yt(E,Je?1:0,mt?Je?At.budBody:At.budIn:Je?At.dropletOut:At.dropletIn,oe):!1;cn=mt&&Je?cn+oe:0;for(let Te=0;Te<ge.length;Te++){let ut=Je&&cn>=Pt.wait+(Te?Pt.lead+(Te-1)*Pt.stagger:0);(yt(zt[Te]??={x:0,v:0},ut?1:0,ut?At.budOut:At.budIn,oe)||Je&&!ut)&&(Ht=!0)}dn=z(dn+(Je?-1:1)*oe*12),fe&&(Je||E.x<_a)&&Me(),Be=z(Be+((Ge?1:0)-Be)*Math.min(1,oe*(Ge?so.in:so.out))),!Ge&&Be<.004&&(Be=0),Mt=z(Mt+(Ve-Mt)*Math.min(1,oe*(Ve>Mt?so.even:so.back)));let Cn=Be*so.amount*2*pa;lo(Be?`${(1+Cn*(Fe.x-Mt)*O/Math.max(J,1)).toFixed(4)} ${(1+Cn*(ot.x-Mt)).toFixed(4)}`:""),xe.grow=Ft.x;let Ln=1-je>.004;return je=Ln?je+(1-je)*Math.min(1,oe*14):1,Wt||Ot||Rn||Tn||Ht||Ge||Se||fe||Be>0||Ln||Q&&l&&xe.visible},lens:oe=>{if(oe){J=C.offsetWidth,O=C.offsetHeight;let p=getComputedStyle(C),B=U=>U.endsWith("%")?Math.min(J,O)*parseFloat(U)/100:parseFloat(U)||0,D=B(p.borderTopLeftRadius);ue=D>=Math.min(J,O)/2-.5?null:D;let L=[D,B(p.borderTopRightRadius),B(p.borderBottomRightRadius),B(p.borderBottomLeftRadius)];tt=ue!==null&&L.some(U=>Math.abs(U-D)>.01)?L:null;let re=ne,se=H.current==="none"?[]:[...C.children].filter(U=>U.hasAttribute("data-glass-drop"));ne=se.length>0;let ee=se.length===1?se[0].dataset.glassDrop:"",ce=ee==="above"||ee==="beside";ge=se.length>1||ce?se.map(U=>({x:U.offsetLeft+C.clientLeft+U.offsetWidth/2-J/2,y:U.offsetTop+C.clientTop+U.offsetHeight/2-O/2,r:U.offsetWidth/2,el:U})).sort((U,Z)=>U.x-Z.x).slice(0,4):[],Un.length=0,lt=ge.length>1?Math.max(0,J/2-(ge[0].x-ge[0].r-Math.max(0,ge[1].x-ge[1].r-ge[0].x-ge[0].r))):0,un=ee==="above"?Math.max(0,-O/2-(ge[0].y-ge[0].r)):0,Nt=ee!=="beside"?0:ge[0].x<0?-Math.max(0,-J/2-(ge[0].x-ge[0].r)):Math.max(0,ge[0].x+ge[0].r-J/2),ne!==re&&V.wake();let we=V.resolveColor(ha(C.parentElement));if(Ie=[we[0],we[1],we[2]],Q){let U=q.current.optics,Z=.2126*Ie[0]+.7152*Ie[1]+.0722*Ie[2],G=U?.tintColor||getComputedStyle(C).getPropertyValue("--glass-tint").trim()||(Z>.5?"":U?.dark?.tintColor??""),me=G?V.resolveColor(G):null,ze=me?[me[0],me[1],me[2]]:Z>.5?[1,1,1]:[0,0,0],We=.2126*ze[0]+.7152*ze[1]+.0722*ze[2]>.5?"light":"dark";C.dataset.glassTone!==We&&(C.dataset.glassTone=We),an=We==="dark",nt=[ze,ze];let He=an?{...U,...U?.dark}:U,$=He?.borderColor&&(He.borderAlpha??0)>0?V.resolveColor(He.borderColor):null;Xe=$?[[$[0],$[1],$[2]],[$[0],$[1],$[2]]]:null,Jt=$?z((He?.borderAlpha??0)*$[3]):1;let Ce=(He?.outlineAlpha??0)>0?V.resolveColor(He?.outlineColor||"#000000"):null;vt=Ce?{color:[Ce[0],Ce[1],Ce[2]],alpha:z((He?.outlineAlpha??0)*Ce[3])}:null,je=1,It=!0}else{let U="glassReady"in C.dataset,Z=C.style.transition;C.style.transition="none",U&&delete C.dataset.glassReady;let G=getComputedStyle(C),me=V.resolveColor(G.backgroundColor),ze=G.borderTopStyle==="solid"&&parseFloat(G.borderTopWidth)||0,We=V.resolveColor(G.borderTopColor),He=G.backgroundImage!=="none"||G.borderTopStyle!=="solid"&&G.borderTopStyle!=="none";U&&(C.dataset.glassReady="",getComputedStyle(C).backgroundColor),C.style.transition=Z;let $=Sn(Ie,[me[0],me[1],me[2]],me[3]),Ce=ze>0&&We[3]>.02?Sn($,[We[0],We[1],We[2]],We[3]):null;sn=He||me[3]<.02&&!Ce;let Et=It?Sn(nt[0],nt[1],je):$,Ee=It&&Xe?Sn(Xe[0],Xe[1],je):Ce??$,xt=It&&(Et.some((kt,wt)=>Math.abs(kt-$[wt])>.004)||!!Xe!=!!Ce);nt=[Et,$],Xe=Ce?[Ee,Ce]:null,je=xt?0:1,It=!0,xt&&V.wake()}}if(J<2||O<2)return null;if(sn)return kn&&(kn=!1,delete C.dataset.glassReady),null;let at=z(ln.x,-.12,1.15),Ge=Math.max(.5,Ft.x),Se=qe(1,Math.min(ma,Hn()),at)/Ge,Ve=O*pa/Ge,st=ge.length>0,Re=ne?z(E.x,0,st?1.2:1.06):0,Wt=st?lt*Re:O*(1+ms)*Re,Ot=un*(1-Re),Rn=Math.abs(Nt)*(1-Re),Tn=Math.sign(Nt),Je=Math.max(1,q.current.restHeight??O),mt=O/2*Se+Ve*ot.x,Ht=(J/2-O/2)*Se+Ve*qe(Fe.x-ot.x,Fe.x*.5,Bt(0,.15,Re)),Cn=st?Math.ceil((ge[ge.length-1].x-(J/2-lt))*Pt.overshoot)+2:0,Ln=Math.max(J/2*Se+Ve*Fe.x,!st&&Re>.001?Ht+mt:0),Te=xe.pulled?.sx??1,ut=xe.pulled?.sy??1,pn=Te===1&&ut===1?0:Math.max(J,O)<=be.smallUntil?be.smallStretchMax:be.stretchMax,Zt=b?Math.ceil(Jo(O)/4)+3:0,ct=q.current.optics,gn=(ct?.shadow??1)>0,bn=(b?34:34*.6)*Math.max(.05,ct?.shadowSoftness??1)*1.5,ho=((b?22:22*.5)*Math.max(0,ct?.shadowOffset??1)*1.6+bn)/In,Bn=gn&&(ct?.shadowSoftness??1)>1?Math.ceil(Je*bn/In)+8:0,Qt=ct?.bendMode!=="bezel"?0:ct.bendDepth===void 0?Math.min(.3*Math.min(J,O),36):z(ct.bendDepth)*Math.min(J,O)/2,Xt=Qt>0?{depth:Qt,bend:(ct?.refraction??2)*.5*Qt,zoom:ct?.zoom,split:.2*Math.max(0,ct?.dispersion??.6),shine:ct?.rimShine}:void 0,qn=Xt&&Xt.bend<0?Math.ceil(-Xt.bend)+2:0,_e=p=>Math.max(8,Math.ceil(Ln*(1+p)-J/2+2),Zt,Cn,Bn,qn,Nt?Math.ceil(Math.abs(Nt))+10:0),_n=p=>Math.max(10,Math.ceil(mt*(1+p)-O/2+2),Zt,Math.ceil(Bn/3),qn,un?Math.ceil(un)+10:0),Le=_e(pn),Ue=_n(pn),St=Math.max(gn?Math.round(Je*Math.max(.8,ho+.08)+4)+(Bn?8:0):Ue,qn),Ze=Ue+(P>0||S>0?(tr-(Math.ceil(O)+Ue+St)%tr)%tr:0),jn=pn?{x:Le-_e(0),top:Ue-_n(0)}:void 0,An=P>0&&!k?(nr-(Math.ceil(J)+2*Le)%nr)%nr:0,Kn=`${Le+J/2}px ${Ze+O/2}px`,Pn=Te===1&&ut===1?"":`${(1/Te).toFixed(6)} ${(1/ut).toFixed(6)}`;(Pn!==zn||Pn&&Kn!==Wn)&&(K.style.transformOrigin=Wn=Kn,K.style.scale=zn=Pn);let en=C.getBoundingClientRect(),o=z(ln.x),r=Je/In,d=qe(In*.42,62,o),m=ue===null?999:ue*(mt/(O/2)),x=tt?tt.map(p=>p*(mt/(O/2))):void 0,{tint:g,blur:i,optics:w}=q.current,T=Math.max(z(w?.light??1,0,3),1e-4),N=O*.34*ut*Bt(0,.15,Re)*(1-Bt(.8,1,Re)),X=Math.hypot(mt*ut,Wt*Se*Te/2)-mt*ut,Y=st?ge.flatMap((p,B)=>{let D=Math.min(zt[B]?.x??0,1+Pt.overshoot),L=qe(Pt.seed,1,Bt(0,Math.min(1,Pt.grown+B*Pt.grownStep),D)),re=qe(qe(ge[0].x,p.x,z(Pt.from)),p.x,D);if(io(B,re-p.x,L,z(D)),D<=.001)return[];let se=Je*Pt.softness*Bt(0,.15,D)*(1-Bt(.8,1,D));return[{x:re,y:p.y+Ot/2,r:p.r*L,k:se*(1-.6*dn)}]}):void 0;return{left:-Le-C.clientLeft,top:-Ze-C.clientTop,width:J+2*Le+An,height:O+Ze+St,room:jn,unit:r,cx:Le+J/2,cy:Ze+O/2-Ot/2,hx:((J/2-Wt/2)*Se+Ve*Fe.x)*Te+Rn/2,hy:mt*ut+Ot/2,radius:m,corners:x,bodyX:-Wt/2*Se*Te+Tn*Rn/2,droplets:Y,droplet:!st&&Re>.001?{x:Ht*Te,r:mt*ut,k:qe(N,Math.min(N,4*X),dn)}:void 0,bevel:(ue===null?d:Math.min(d,m/r*1.2))*Math.max(.05,w?.bevel??1),band:ue===null||ne?void 0:d*.35*Math.max(.05,w?.bendDepth??1),shadow:.12*qe(.55,1,o)*Math.max(0,w?.shadow??1)/T,shadowSoftness:34*qe(.6,1,o)*Math.max(.05,w?.shadowSoftness??1),shadowOffset:22*qe(.5,1,o)*Math.max(0,w?.shadowOffset??1),shadowFlush:w?.shadowFlush,strength:T,tune:w&&{rim:w.rim,rimWidth:w.rimWidth,fresnel:w.fresnel,inner:w.inner,reflection:w.reflection,caustic:w.caustic,mirror:w.mirror,bendCurve:w.bendCurve,bendDepth:w.bendDepth,saturation:w.saturation,frostEdge:w.frostEdge},color:Sn(nt[0],nt[1],je),border:Xe?Sn(Xe[0],Xe[1],je):void 0,borderAlpha:Q?Jt:void 0,borderWidth:Q?w?.borderWidth:void 0,outline:Q&&vt?{...vt,width:Math.max(0,w?.outlineWidth??1)}:void 0,surface:Ie,edgeClear:.2,cursorLight:w?.cursorLight??!0,pointerLight:!0,reflection:Q?{height:Je,live:l,paint:(p,B)=>{let D=C.getBoundingClientRect(),L={left:D.left+(D.width-J)/2-Le,top:D.top+(D.height-O)/2-Ze,width:J+2*Le+An,height:O+Ze+St};sa(p,(a?C.closest(a):null)??document.body,L,B,{skip:re=>re===C||re.hasAttribute("data-glass-skip")||!!f&&re.matches(f),onStale:$e})}}:void 0,refraction:Q?{paint:p=>{p.translate(Le,Ze);let B=da(Ie),D=B!==R.fill;R.fill=B,p.fillStyle=B,p.fillRect(-Le,-Ze,J+2*Le+An,O+Ze+St);let L=(a?C.closest(a):null)??document.body,re=C.getBoundingClientRect(),se=re.left+(re.width-J)/2,ee=re.top+(re.height-O)/2,ce=p.canvas,we=`${ce.width}:${ce.height}:${Math.round(se*2)}:${Math.round(ee*2)}:${Math.round(scrollX)}:${Math.round(scrollY)}`,U=performance.now();R.ctx||(R.ctx=R.canvas.getContext("2d"));let Z={left:se-Le,top:ee-Ze,right:se+J+Le,bottom:ee+O+St},G=se-R.lx+scrollX-R.sx,me=ee-R.ly+scrollY-R.sy,ze=R.pinned.filter(Ne=>{let ye=Ne.getBoundingClientRect();return ye.width>0&&ye.height>0&&ye.right>Z.left&&ye.left<Z.right&&ye.bottom>Z.top&&ye.top<Z.bottom}),We=scrollX===R.sx&&scrollY===R.sy?ze.every(Ne=>R.painted.includes(Ne)):R.rigid&&!ze.length&&!R.pins.some(Ne=>Ne.right>G-Le&&Ne.left<G+J+Le&&Ne.bottom>me-Ze&&Ne.top<me+O+St),He=!l&&We&&R.size===`${ce.width}:${ce.height}`&&Math.abs(G)<.05&&Math.abs(me)<.05,$=p.getTransform(),Ce=we!==R.key,Et=!l&&R.ex+R.ey>0&&We&&$.a===R.a&&$.d===R.d&&G-Le>R.box.left-.05&&me-Ze>R.box.top-.05&&G+J+Le<R.box.right+.05&&me+O+St<R.box.bottom+.05,Ee=R.scrolled;R.scrolled=!1,R.near!==xe.near&&(R.near=xe.near,R.stale=!0);let xt=U-R.at>(l?12:120),kt=He&&Ee,wt=!!R.ctx&&(R.stale||(Et?D:Ce&&!He||xt&&!kt));if(clearTimeout(R.timer),R.timer=0,R.ctx&&wt){R.stale=!1,R.key=we,R.at=U,R.size=`${ce.width}:${ce.height}`,R.lx=se,R.ly=ee,R.sx=scrollX,R.sy=scrollY;let Ne=l?0:P,ye=l?0:S,wn=Math.round(Ne*$.a),Fn=Math.round(ye*$.d);R.ex=wn,R.ey=Fn,R.a=$.a,R.d=$.d,R.e=$.e,R.f=$.f,R.box={left:-Le-Ne,top:-Ze-ye,right:J+Le+Ne,bottom:O+St+ye};let Zn={left:Z.left-Ne,top:Z.top-ye,right:Z.right+Ne,bottom:Z.bottom+ye};(R.canvas.width!==ce.width+2*wn||R.canvas.height!==ce.height+2*Fn)&&(R.canvas.width=ce.width+2*wn,R.canvas.height=ce.height+2*Fn);let tn=R.ctx;tn.setTransform(1,0,0,1,0,0),tn.clearRect(0,0,R.canvas.width,R.canvas.height),tn.setTransform($.a,$.b,$.c,$.d,$.e+wn,$.f+Fn);let nn={pinned:[],touched:!1,loose:!1};qo(tn,L,{origin:{left:se,top:ee},region:Zn,pinnedIn:Z,skip:Vt=>Vt===C||Vt.hasAttribute("data-glass-skip")||!!xe.near?.includes(Vt)||!!f&&Vt.matches(f),onStale:()=>{R.stale=!0,xe.dirty=!0,V.wake()},found:nn}),R.pinned=nn.pinned,R.rigid=!nn.loose,R.painted=[],R.pins=[];for(let Vt of nn.touched?nn.pinned:[]){let De=Vt.getBoundingClientRect();De.width>0&&De.height>0&&De.right>Z.left&&De.left<Z.right&&De.bottom>Z.top&&De.top<Z.bottom&&(R.painted.push(Vt),R.pins.push({left:De.left-se,top:De.top-ee,right:De.right-se,bottom:De.bottom-ee}))}}p.save(),p.setTransform(1,0,0,1,0,0);let xn=Et&&!wt,$t=xn?-Math.round(R.ex+R.a*G+R.e-$.e):-R.ex,Jn=xn?-Math.round(R.ey+R.d*me+R.f-$.f):-R.ey;p.drawImage(R.canvas,$t,Jn),p.restore(),(xn?!He||!Ee&&U-R.at>Co.after:kt&&xt&&!wt)&&ps(Ne=>R.timer=Ne,()=>{R.stale=!0,xe.repaint=!0,V.wake()});let Ae=`${ce.width}:${ce.height}:${$t}:${Jn}`,pt=Ae!==R.read;return R.read=Ae,xn&&pt&&(wa=U),wt||D||pt},refract:qe(44,37,o)*Math.max(0,w?.refraction??1),magnify:Math.max(0,w?.magnify??0),dispersion:Math.max(0,w?.dispersion??.12),blurCenter:Math.max(0,w?.clearBlur??.35),blurEdge:Math.max(0,w?.clearBlurEdge??2.2),frost:z(an?w?.dark?.tint??g:g),blur:i,blurMix:w?.frostMix,radial:w?.bendMode==="radial"?.065*Math.max(0,w?.refraction??1):void 0,bezel:Xt}:void 0,screenX:en.left+en.width/2,screenY:en.top+en.height/2,scale:en.width/Math.max(J*Te,.001)}},drawn:()=>{kn||(kn=!0,C.dataset.glassReady="")},lost:()=>{delete C.dataset.glassReady,xe.grow=1}},_t=()=>C.matches(":disabled, [aria-disabled='true']"),$e=()=>{xe.dirty=!0,V.wake()};F.current=$e,ie.current=()=>{!b||C.matches(":disabled")||(ne&&H.current==="merged"&&E.x>=_a?fe=!0:Me(),$e())},de.current=()=>{!b||C.matches(":disabled")||(pe&&(Fe.v+=To.x,ot.v+=To.y),Dt=Math.max(0,te.current??ba),V.light(xe),$e())},ga.set(C,()=>{V.light(xe),$e()});let fn=()=>ga.delete(C),uo=()=>{!b||_t()||(Ut=!0,V.wake())},mn=()=>{Ut=!1,V.wake()},ft=oe=>{!b||oe.pointerType!=="mouse"||_t()||(pe=!0,$e())},Xn=()=>{Ut=!1,pe=!1,$e()},rt=(_?C.closest(_):null)??C;rt!==C&&(xe.pressArea=rt),rt.addEventListener("pointerdown",uo),rt.addEventListener("pointerup",mn),rt.addEventListener("pointercancel",mn),rt.addEventListener("pointerenter",ft),rt.addEventListener("pointerleave",Xn);let $n=new IntersectionObserver(([oe])=>{xe.visible=oe.isIntersecting,$e()});$n.observe(C);let co=new ResizeObserver($e);co.observe(C),C.addEventListener("glass-measure",$e);let Vn=new MutationObserver($e);Vn.observe(C,{childList:!0,attributes:!0,attributeFilter:["class","disabled","aria-pressed","aria-checked","aria-selected","aria-expanded","data-state"]});let Yn=oe=>{let at=oe.target instanceof Element?oe.target:null;if(!at)R.scrolled=!0;else if(at.contains(C))R.stale=!0;else{let Ge=at.getBoundingClientRect(),Se=K.getBoundingClientRect();if(!(Ge.right>Se.left&&Ge.left<Se.right&&Ge.bottom>Se.top&&Ge.top<Se.bottom))return}xe.repaint=!0,V.wake()};return Q&&addEventListener("scroll",Yn,{passive:!0,capture:!0}),V.add(xe),()=>{V.remove(xe),clearTimeout(R.timer),ve.clearRect(0,0,K.width,K.height),$n.disconnect(),co.disconnect(),C.removeEventListener("glass-measure",$e),Vn.disconnect(),removeEventListener("scroll",Yn,{capture:!0}),rt.removeEventListener("pointerdown",uo),rt.removeEventListener("pointerup",mn),rt.removeEventListener("pointercancel",mn),rt.removeEventListener("pointerenter",ft),rt.removeEventListener("pointerleave",Xn),delete C.dataset.glassReady,delete C.dataset.glassTone,C.style.removeProperty("--glass-bend");for(let oe of ge)for(let at of["--glass-drop-x","--glass-drop-size","--glass-drop-out"])oe.el.style.removeProperty(at);K.style.scale="",F.current=null,de.current=null,ie.current=null,fn()}},[t,a,l,P,S,k,f,_,h,b,v]),bt(gt,{children:[bt(bs,{}),bt("canvas",{ref:W,"aria-hidden":!0,style:{position:"absolute",zIndex:-1,maxWidth:"none",pointerEvents:"none",width:0,height:0}})]})}var _s={bendMode:"radial",borderColor:"#000000",borderAlpha:0,borderWidth:.95,outlineColor:"#000000",outlineAlpha:0,outlineWidth:.1,frostMix:1,frostEdge:1,saturation:1.5,refraction:1,bendDepth:.7,bendCurve:12,dispersion:0,magnify:0,light:0,cursorLight:!1,shadow:0},xs="0 16.5px 36px rgba(0, 0, 0, 0.08), 0 26.4px 55.9px rgba(0, 0, 0, 0.08)",va=.85,En={tintColor:"#282828",tint:.62,borderColor:"#ffffff",borderAlpha:.45,outlineColor:"#000000",outlineAlpha:.17},ws=3,ys={clear:"border border-transparent bg-white/(--glass-card-tint) text-neutral-900 backdrop-blur-(--glass-card-blur) backdrop-saturate-150 dark:border-white/45 dark:bg-[#282828]/(--glass-card-tint-dark) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""};function Ma({children:t,material:e="clear",tint:n,blur:s=ws,live:a=!1,optics:l,className:c="",style:f,..._}){let h=/(^|\s)!?rounded-/.test(c)?"":"rounded-[28px]",b={"--glass-card-tint":`${Math.min(1,Math.max(0,n??va))*100}%`,"--glass-card-tint-dark":`${Math.min(1,Math.max(0,n??En.tint))*100}%`,"--glass-card-blur":`${Math.max(0,s)}px`},y=Mo(()=>({..._s,...l,dark:{tintColor:En.tintColor,tint:n??En.tint,borderColor:l?.borderColor??En.borderColor,borderAlpha:l?.borderAlpha??En.borderAlpha,outlineColor:l?.outlineColor??En.outlineColor,outlineAlpha:l?.outlineAlpha??En.outlineAlpha,...l?.dark}}),[l,n]);return bt("div",{"data-glass-host":"",className:`${h} ${ys[e]} ${c}`,style:{...b,...f},..._,children:[bt(ya,{material:e,tint:n??va,blur:s,live:a,swell:!1,optics:y}),bt("span",{"aria-hidden":!0,className:"pointer-events-none absolute inset-0 rounded-[inherit]",style:{zIndex:-2,boxShadow:xs}}),t]})}async function vs(){let t=document.createElement("canvas").getContext("webgl2"),e=t?.getExtension("KHR_parallel_shader_compile");if(!t||!e)return!!t;let n=(f,_)=>{let h=t.createShader(f);return t.shaderSource(h,_),t.compileShader(h),h},s=n(t.VERTEX_SHADER,Zo),a=(f,_)=>{let h=t.createProgram();return t.attachShader(h,s),t.attachShader(h,n(t.FRAGMENT_SHADER,f)),_!==void 0&&t.bindAttribLocation(h,_,"a"),t.linkProgram(h),h},l=[a(er),a(Qo,0)];for(;!l.every(f=>t.getProgramParameter(f,e.COMPLETION_STATUS_KHR));){if(t.isContextLost())return!1;await new Promise(f=>setTimeout(f,60))}let c=l.every(f=>t.getProgramParameter(f,t.LINK_STATUS));return setTimeout(()=>t.getExtension("WEBGL_lose_context")?.loseContext(),1e4),c}if(await vs())for(let t of document.querySelectorAll("[data-glass]")){for(let e of t.parentElement.children)e!==t&&e.setAttribute("data-glass-skip","");t.parentElement.classList.add("has-glass"),Go(bt(Ma,{className:"rounded-slot",live:t.dataset.glass==="live",tint:t.dataset.glass==="live"?.8:.68,"aria-hidden":"true"}),t)}
