import { h, options, render, type VNode } from 'preact';
import './ui/theme.css';
import { loadManifest } from './render/glbLoader';
import { ResponsiveShell } from './ui/layout/ResponsiveShell';

// Preact 11 不再替數字樣式補 px；在此統一處理，元件端可維持簡潔寫法
const UNITLESS = /^(--|opacity|zIndex|fontWeight|lineHeight|flex|order|scale|zoom)/;
const prev = options.vnode;
options.vnode = (v: VNode): void => {
  const st = (v.props as { style?: unknown } | null)?.style;
  if (typeof v.type === 'string' && st && typeof st === 'object') {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(st)) o[k] = typeof x === 'number' && x !== 0 && !UNITLESS.test(k) ? `${x}px` : x;
    (v.props as { style?: unknown }).style = o;
  }
  prev?.(v);
};

const root = document.getElementById('app')!;
// manifest 決定哪些角色有 .glb；讀不到就全部使用程式化保底
void loadManifest().finally(() => { root.textContent = ''; render(h(ResponsiveShell, {}), root); });
