import type { BrowserCommandRequest, BrowserCommandResult } from '@cowoo/shared'
import type { WebContents } from 'electron'
import type { BrowserViewManager } from './browser-view-manager.js'

const READ_PAGE_SCRIPT = `(() => {
  const text = (document.body?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 4000);
  const interactive = Array.from(
    document.querySelectorAll('a[href], button, input, textarea, select, [role="button"]')
  )
    .slice(0, 35)
    .map((el) => {
      const tag = el.tagName.toLowerCase();
      const id = el.id ? '#' + CSS.escape(el.id) : '';
      const testId = el.getAttribute('data-testid');
      const name = el.getAttribute('name');
      const selector = id
        ? id
        : testId
          ? '[data-testid="' + testId.replace(/"/g, '\\\\"') + '"]'
          : name
            ? tag + '[name="' + name.replace(/"/g, '\\\\"') + '"]'
            : tag + (el.classList.length ? '.' + CSS.escape(el.classList[0]) : '');
      const label = (
        el.getAttribute('aria-label') ||
        el.getAttribute('placeholder') ||
        el.innerText ||
        el.value ||
        ''
      )
        .replace(/\\s+/g, ' ')
        .trim()
        .slice(0, 80);
      return selector + (label ? ' — ' + label : '');
    });
  return {
    title: document.title || '',
    url: window.location.href,
    text,
    interactive
  };
})()`

function waitForLoad(wc: WebContents, timeoutMs = 8000): Promise<void> {
  if (!wc.isLoading()) return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      wc.off('did-stop-loading', done)
      resolve()
    }
    const timer = setTimeout(done, timeoutMs)
    wc.once('did-stop-loading', done)
  })
}

export async function executeBrowserAgentCommand(
  manager: BrowserViewManager,
  command: BrowserCommandRequest
): Promise<BrowserCommandResult> {
  if (command.action === 'list_tabs') {
    const tabs = manager.listTabs()
    const summary =
      tabs.length === 0
        ? 'No browser tabs are currently open.'
        : tabs.map((t) => `- [${t.tabId}] ${t.title || t.url} (${t.url})`).join('\n')
    return { ok: true, text: summary }
  }

  if (command.action === 'open') {
    const tabId = command.tabId ?? manager.getActiveOrFirstTabId()
    if (!tabId) {
      return { ok: false, error: 'No browser tab ID provided for navigation.' }
    }
    if (!manager.ensureTab(tabId, command.url)) {
      return { ok: false, error: 'This browser tab expired. Select it to reload the page.' }
    }
    manager.navigate(tabId, command.url)
    const wc = manager.getWebContents(tabId)
    if (wc) await waitForLoad(wc)
    const state = manager.getTabState(tabId)
    return {
      ok: true,
      tabId,
      url: state?.url ?? command.url,
      title: state?.title ?? ''
    }
  }

  const tabId = manager.getActiveOrFirstTabId(command.tabId)
  if (!tabId) {
    return { ok: false, error: 'No browser tab is currently open. Call browser_open first.' }
  }
  const wc = manager.getWebContents(tabId)
  if (!wc || wc.isDestroyed()) {
    return { ok: false, error: `Browser tab "${tabId}" is not available.` }
  }

  if (command.action === 'console_logs') {
    const logs = manager.getConsoleLogs(tabId)
    return {
      ok: true,
      tabId,
      url: wc.getURL(),
      title: wc.getTitle(),
      text: logs.length > 0 ? logs.join('\n') : 'No console messages recorded.'
    }
  }

  if (command.action === 'screenshot') {
    const image = await wc.capturePage()
    if (image.isEmpty()) {
      return { ok: false, error: 'Failed to capture browser viewport screenshot.' }
    }
    return {
      ok: true,
      tabId,
      url: wc.getURL(),
      title: wc.getTitle(),
      imageBase64: image.toPNG().toString('base64'),
      imageMimeType: 'image/png'
    }
  }

  if (command.action === 'read_page') {
    const data = (await wc.executeJavaScript(READ_PAGE_SCRIPT, true)) as {
      title: string
      url: string
      text: string
      interactive: string[]
    }
    const text = [
      'Visible text:',
      data.text || '(empty)',
      '',
      'Interactive elements:',
      ...(data.interactive.length > 0 ? data.interactive.map((line) => `- ${line}`) : ['(none)'])
    ].join('\n')
    return { ok: true, tabId, url: data.url, title: data.title, text }
  }

  if (command.action === 'click') {
    const selectorJson = JSON.stringify(command.selector)
    const clicked = (await wc.executeJavaScript(
      `(() => {
        const el = document.querySelector(${selectorJson});
        if (!el) return { ok: false, error: 'Element not found for selector: ' + ${selectorJson} };
        el.scrollIntoView({ block: 'center', inline: 'center' });
        el.click();
        return { ok: true, tag: el.tagName.toLowerCase() };
      })()`,
      true
    )) as { ok: boolean; tag?: string; error?: string }
    if (!clicked.ok) return { ok: false, error: clicked.error }
    return {
      ok: true,
      tabId,
      url: wc.getURL(),
      title: wc.getTitle(),
      text: `Clicked <${clicked.tag}> (${command.selector})`
    }
  }

  if (command.action === 'fill') {
    const selectorJson = JSON.stringify(command.selector)
    const valueJson = JSON.stringify(command.value)
    const filled = (await wc.executeJavaScript(
      `(() => {
        const el = document.querySelector(${selectorJson});
        if (!el) return { ok: false, error: 'Element not found for selector: ' + ${selectorJson} };
        el.focus();
        const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (setter) setter.call(el, ${valueJson});
        else el.value = ${valueJson};
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return { ok: true };
      })()`,
      true
    )) as { ok: boolean; error?: string }
    if (!filled.ok) return { ok: false, error: filled.error }
    return {
      ok: true,
      tabId,
      url: wc.getURL(),
      title: wc.getTitle(),
      text: `Filled ${command.selector}`
    }
  }

  return { ok: false, error: 'Unsupported browser command.' }
}
