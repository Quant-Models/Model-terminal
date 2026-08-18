import{d as l,j as a,R as $}from"./vendor-react-dzyW5o_L.js";import{n as R}from"./index-DHjgUk5x.js";const k=({modelId:t,symbol:e,bound:d,widgetMin:n,widgetMax:r,unit:m="",placement:i="auto",children:p})=>{const[x,o]=l.useState(!1),[u,c]=l.useState("bottom"),b=l.useRef(null),s=d??(t?R(t,e):void 0),h=`tip-${t??"m"}-${e.replace(/[^a-zA-Z0-9]/g,"_")}`,w=l.useCallback(()=>{if(i!=="auto"){c(i),o(!0);return}const f=b.current;if(f){const y=f.getBoundingClientRect(),v=window.innerHeight-y.bottom;c(v>160?"bottom":"top")}else c("bottom");o(!0)},[i]),j=l.useCallback(()=>o(!1),[]),g=s?`${e} ∈ ${s.validRange}`:n!==void 0&&r!==void 0?`${e} ∈ [${n}, ${r}]${m}`:null,N=!!(s||g);return a.jsxs("div",{ref:b,className:"relative",onMouseEnter:w,onMouseLeave:j,children:[a.jsx("div",{className:"contents","aria-describedby":x?h:void 0,children:p}),x&&N&&a.jsx("div",{id:h,role:"tooltip",className:"absolute z-50 left-0 right-0 font-mono pointer-events-none",style:{...u==="bottom"?{top:"100%",marginTop:6}:{bottom:"100%",marginBottom:6}},children:a.jsxs("div",{className:"border px-2.5 py-2 space-y-1",style:{background:"rgba(5,8,14,0.98)",borderColor:"rgba(34,211,238,0.35)",boxShadow:"0 8px 24px rgba(0,0,0,0.6)"},children:[g&&a.jsx("div",{className:"text-[10px] font-bold text-cyan-300",children:g}),(s==null?void 0:s.description)&&a.jsx("div",{className:"text-[9px] leading-relaxed text-white/55",children:s.description}),(s==null?void 0:s.recommendedDefault)!==void 0&&a.jsxs("div",{className:"text-[9px] text-white/35",children:["Recommended default: ",a.jsx("span",{className:"text-white/70 font-semibold",children:s.recommendedDefault})]}),!s&&n!==void 0&&r!==void 0&&a.jsx("div",{className:"text-[8px] uppercase tracking-widest text-white/25",children:"Widget range — metadata bound not registered"})]})})]})},P=$.memo(({symbol:t,value:e,min:d,max:n,step:r,unit:m="",decimals:i=2,subtext:p,onChange:x,locked:o=!1,extreme:u=!1,modelId:c,bound:b})=>{const s=i===0?Math.round(e).toString():e.toFixed(i);return a.jsxs("div",{className:"space-y-1.5",children:[a.jsx(k,{modelId:c,symbol:t,bound:b,widgetMin:d,widgetMax:n,unit:m,children:a.jsxs("div",{className:"space-y-1.5",children:[a.jsxs("div",{className:"flex items-center justify-between",children:[a.jsx("span",{className:"font-mono text-xs text-white/60 uppercase tracking-wider",children:t}),a.jsxs("span",{className:`font-mono text-sm ${u?"text-amber-400":"text-white"}`,children:[s,m]})]}),a.jsx("input",{type:"range",min:d,max:n,step:r,value:e,onChange:h=>!o&&x(parseFloat(h.target.value)),disabled:o,className:"w-full h-1 appearance-none cursor-pointer",style:{background:o?"rgba(255,255,255,0.03)":"rgba(255,255,255,0.08)",outline:"none",opacity:o?.5:1}})]})}),p&&a.jsx("div",{className:"font-mono text-[10px] text-white/40 leading-relaxed",children:p}),u&&a.jsx("div",{className:"font-mono text-[10px] text-amber-400 uppercase tracking-wider",children:"⚠ EXTREME_BOUNDARY"}),a.jsx("style",{children:`
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 10px;
          height: 10px;
          background: ${o?"rgba(255,255,255,0.2)":"rgba(255,255,255,0.5)"};
          cursor: ${o?"not-allowed":"pointer"};
          border: none;
        }
        input[type=range]::-moz-range-thumb {
          width: 10px;
          height: 10px;
          background: ${o?"rgba(255,255,255,0.2)":"rgba(255,255,255,0.5)"};
          cursor: ${o?"not-allowed":"pointer"};
          border: none;
        }
        input[type=range] {
          -webkit-appearance: none;
          appearance: none;
        }
      `})]})},(t,e)=>t.value===e.value&&t.symbol===e.symbol&&t.min===e.min&&t.max===e.max&&t.step===e.step&&t.decimals===e.decimals&&t.unit===e.unit&&t.locked===e.locked&&t.extreme===e.extreme&&t.subtext===e.subtext&&t.modelId===e.modelId&&t.bound===e.bound);export{P};
