import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {LazyMotion} from 'motion/react';
import App from './App.tsx';
import {installChunkRecovery} from './utils/chunkRecovery.ts';
import {useAuthStore} from './store/authStore.ts';
import './index.css';

// Restore persisted auth session before first render.
useAuthStore.getState().restore();

// LazyMotion(strict) + `m` components keep the full motion runtime out of the
// initial bundle; `strict` throws if anyone imports the heavy `motion`
// component directly, preventing regressions. Features load asynchronously
// from ./motionFeatures.ts so even the light `domAnimation` set stays out of
// the entry chunk — first-paint animations apply once the feature chunk lands.
// installChunkRecovery reloads stale tabs once when an async chunk 404s
// after a redeploy.
installChunkRecovery();

createRoot(document.getElementById('root')!).render(
 <StrictMode>
  <LazyMotion features={() => import('./motionFeatures.ts').then(m => m.domAnimation)} strict>
   <App />
  </LazyMotion>
 </StrictMode>,
);
