import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
export type Element = { type?: unknown; props?: Record<string, unknown> & { children?: unknown } };

export function loadTs<T>(url: URL, dependencies: Record<string, unknown> = {}): T {
  const compiled = ts.transpileModule(readFileSync(url, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(
    (id: string) => dependencies[id] ?? require(id), loaded, loaded.exports,
  );
  return loaded.exports as T;
}

export function find(root: unknown, predicate: (node: Element) => boolean): Element | undefined {
  if (Array.isArray(root)) return root.map(node => find(node, predicate)).find(Boolean);
  if (!root || typeof root !== 'object') return;
  const node = root as Element;
  return predicate(node) ? node : find(node.props?.children, predicate);
}

export function text(root: unknown): string {
  if (Array.isArray(root)) return root.map(text).join(' ');
  if (root && typeof root === 'object') return text((root as Element).props?.children);
  return typeof root === 'string' || typeof root === 'number' ? String(root) : '';
}

// Run the component's handlers and effect lifecycle without a browser or live services.
export function hooks() {
  const slots: unknown[] = [];
  const effects = new Map<number, { deps: unknown[]; cleanup?: () => void }>();
  let pending: (() => void)[] = [];
  let cursor = 0;
  const react = {
    useState(initial: unknown) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
      return [slots[index], (value: unknown) => {
        slots[index] = typeof value === 'function' ? value(slots[index]) : value;
      }];
    },
    useRef(initial: unknown) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
    useEffect(effect: () => (() => void) | undefined, deps: unknown[]) {
      const index = cursor++;
      const previous = effects.get(index);
      if (!previous || deps.some((dep, i) => !Object.is(dep, previous.deps[i]))) {
        pending.push(() => {
          previous?.cleanup?.();
          effects.set(index, { deps, cleanup: effect() });
        });
      }
    },
  };
  return {
    react,
    render<T>(component: () => T): T {
      cursor = 0;
      const tree = component();
      const scheduled = pending;
      pending = [];
      scheduled.forEach(effect => effect());
      return tree;
    },
    dispose() { effects.forEach(effect => effect.cleanup?.()); },
  };
}
