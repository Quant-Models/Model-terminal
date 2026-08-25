// ============================================================================
// motionFeatures — isolated re-export of the LazyMotion feature set.
//
// Loaded asynchronously by main.tsx via `features={() => import(...)}` so the
// motion runtime (domAnimation) never ships inside the entry chunk. Do NOT
// import this module statically anywhere — it must stay a dynamic-only leaf.
// ============================================================================
export { domAnimation } from 'motion/react';
