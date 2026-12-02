import { expect, it } from 'vitest'
import { messageLinkTarget } from './message-link-target'

it('routes web URLs and local file links including line references', () => {
  expect(messageLinkTarget('http://example.com')).toEqual({
    kind: 'web',
    url: 'http://example.com/'
  })
  expect(messageLinkTarget('file:///some%20repo/readme.md#L12')).toEqual({
    kind: 'file',
    path: '/some repo/readme.md',
    line: 12
  })
  expect(messageLinkTarget('src/app.ts:20:3')).toEqual({
    kind: 'file',
    path: 'src/app.ts',
    line: 20
  })
  expect(messageLinkTarget('./next.md', '/repo/doc.md')).toEqual({
    kind: 'file',
    path: '/repo/next.md'
  })
  expect(messageLinkTarget('../repos/a%20b.md#L3', '/repo/docs/x.md')).toEqual({
    kind: 'file',
    path: '/repo/repos/a b.md',
    line: 3
  })
  expect(messageLinkTarget('../a.md', 'C:\\repo\\docs\\x.md')).toEqual({
    kind: 'file',
    path: 'C:\\repo\\a.md'
  })
  expect(messageLinkTarget('skill_handler.go:473')).toEqual({
    kind: 'file',
    path: 'skill_handler.go',
    line: 473
  })
  expect(messageLinkTarget('javascript:alert(1)')).toBeNull()
  expect(messageLinkTarget('file://remote/share')).toBeNull()
})
