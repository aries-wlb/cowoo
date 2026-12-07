import type { Message } from '@cowoo/shared'

type TimelineEntry = { id: string; createdAt: number; messageIndex: number }
const orders = new WeakMap<readonly Message[], TimelineEntry[]>()

export function messageOrder(messages: readonly Message[]) {
  let order = orders.get(messages)
  if (!order) {
    order = messages.map(({ id, createdAt }, messageIndex) => ({ id, createdAt, messageIndex }))
    orders.set(messages, order)
  }
  return order
}

// Content-only batches keep the virtualizer's key sequence and measured positions valid.
export function reuseMessageOrder(previous: readonly Message[], next: readonly Message[]) {
  const order = orders.get(previous)
  if (order) orders.set(next, order)
}
