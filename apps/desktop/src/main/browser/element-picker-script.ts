export const ELEMENT_PICKER_WORLD_ID = 1001

export const STOP_ELEMENT_PICKER_SCRIPT = `(() => {
  if (typeof window.__cowooStopPicker === 'function') {
    window.__cowooStopPicker();
  }
})()`

export const START_ELEMENT_PICKER_SCRIPT = `(() => {
  if (typeof window.__cowooStopPicker === 'function') {
    window.__cowooStopPicker();
  }

  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.setAttribute('data-cowoo-picker', '1');
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = \`
      .box {
        position: fixed;
        border: 2px solid #2563eb;
        background: rgba(37, 99, 235, 0.12);
        border-radius: 4px;
        pointer-events: none;
        box-sizing: border-box;
        display: none;
      }
      .label {
        position: fixed;
        background: #111827;
        color: #f9fafb;
        font: 11px/1.35 ui-monospace, SFMono-Regular, Menlo, monospace;
        padding: 3px 7px;
        border-radius: 5px;
        white-space: nowrap;
        max-width: 340px;
        overflow: hidden;
        text-overflow: ellipsis;
        pointer-events: none;
        display: none;
        box-shadow: 0 4px 12px rgba(0,0,0,0.25);
      }
    \`;
    const box = document.createElement('div');
    box.className = 'box';
    const label = document.createElement('div');
    label.className = 'label';
    shadow.append(style, box, label);
    (document.documentElement || document.body).appendChild(host);

    const prevCursor = document.documentElement.style.cursor;
    document.documentElement.style.cursor = 'crosshair';
    let currentEl = null;

    function buildSelector(el) {
      if (el.id) return '#' + CSS.escape(el.id);
      const testId = el.getAttribute('data-testid');
      if (testId) return '[data-testid="' + testId.replace(/"/g, '\\\\"') + '"]';
      const parts = [];
      let node = el;
      for (let depth = 0; node && node.nodeType === 1 && depth < 4; depth++) {
        let seg = node.tagName.toLowerCase();
        if (node.id) {
          parts.unshift('#' + CSS.escape(node.id));
          break;
        }
        const classes = Array.from(node.classList || []).filter((c) => c && c.length < 32).slice(0, 2);
        if (classes.length) seg += '.' + classes.map((c) => CSS.escape(c)).join('.');
        const parent = node.parentElement;
        if (parent) {
          const sameTag = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
          if (sameTag.length > 1) {
            seg += ':nth-of-type(' + (sameTag.indexOf(node) + 1) + ')';
          }
        }
        parts.unshift(seg);
        node = parent;
      }
      return parts.join(' > ');
    }

    function extractSourceHint(el) {
      try {
        const fiberKey = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
        if (fiberKey) {
          let fiber = el[fiberKey];
          for (let i = 0; i < 8 && fiber; i++) {
            const src = fiber._debugSource;
            const compName = typeof fiber.type === 'function' ? fiber.type.name : undefined;
            if (src && src.fileName) {
              return { filePath: String(src.fileName), line: src.lineNumber, componentName: compName };
            }
            fiber = fiber.return;
          }
        }
        const vueComp = el.__vueParentComponent;
        if (vueComp && vueComp.type && vueComp.type.__file) {
          return {
            filePath: String(vueComp.type.__file),
            componentName: vueComp.type.name || undefined
          };
        }
      } catch {}
      return undefined;
    }

    function updateHighlight(target) {
      if (!target || target === host || target.nodeType !== 1) return;
      currentEl = target;
      const rect = target.getBoundingClientRect();
      box.style.display = 'block';
      box.style.left = rect.left + 'px';
      box.style.top = rect.top + 'px';
      box.style.width = rect.width + 'px';
      box.style.height = rect.height + 'px';

      const tag = target.tagName.toLowerCase();
      const idPart = target.id ? '#' + target.id : '';
      const cls = Array.from(target.classList || []).slice(0, 2).map((c) => '.' + c).join('');
      label.textContent = tag + idPart + cls + '  ' + Math.round(rect.width) + '×' + Math.round(rect.height);
      label.style.display = 'block';
      const top = rect.top > 28 ? rect.top - 26 : Math.min(window.innerHeight - 26, rect.bottom + 6);
      const left = Math.max(6, Math.min(window.innerWidth - 220, rect.left));
      label.style.top = top + 'px';
      label.style.left = left + 'px';
    }

    function cleanup(result) {
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('keydown', onKeyDown, true);
      document.documentElement.style.cursor = prevCursor;
      host.remove();
      delete window.__cowooStopPicker;
      resolve(result);
    }

    function onMove(event) {
      const target = document.elementFromPoint(event.clientX, event.clientY);
      if (target) updateHighlight(target);
    }

    function onClick(event) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      const el = currentEl || document.elementFromPoint(event.clientX, event.clientY);
      if (!el || el.nodeType !== 1) {
        cleanup(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      const cs = window.getComputedStyle(el);
      const computedStyles = {
        display: cs.display,
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        padding: cs.padding,
        margin: cs.margin
      };
      const rawHtml = (el.outerHTML || '').replace(/\\s+/g, ' ').trim();
      const rawText = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
      cleanup({
        pageUrl: window.location.href,
        pageTitle: document.title || '',
        selector: buildSelector(el),
        tagName: el.tagName.toLowerCase(),
        textSnippet: rawText.slice(0, 300),
        outerHtmlSnippet: rawHtml.slice(0, 1500),
        boundingRect: {
          x: Math.round(rect.left),
          y: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height)
        },
        computedStyles,
        sourceHint: extractSourceHint(el)
      });
    }

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        cleanup(null);
      }
    }

    window.__cowooStopPicker = () => cleanup(null);
    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('click', onClick, true);
    window.addEventListener('keydown', onKeyDown, true);
  });
})()`
