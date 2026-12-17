import test from 'node:test'
import assert from 'node:assert/strict'
import cp from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'

test('detect Tailscale installed after an earlier failed lookup', async (t) => {
  let installed = false, calls = 0
  const previous = process.env.TAILSCALE_CLI
  delete process.env.TAILSCALE_CLI
  t.mock.method(cp, 'spawn', () => {
    calls++
    const child = new EventEmitter()
    child.stdout = new PassThrough()
    child.stderr = new PassThrough()
    child.kill = () => {}
    queueMicrotask(() => child.emit('close', installed ? 0 : 1))
    return child
  })
  syncBuiltinESMExports()
  try {
    const { cli } = await import('../tailscale.mjs?discovery')
    assert.equal(await cli(), null)
    installed = true
    assert.equal(await cli(), 'tailscale')
    const detectedCalls = calls
    assert.equal(await cli(), 'tailscale')
    assert.equal(calls, detectedCalls)
  } finally {
    t.mock.restoreAll()
    syncBuiltinESMExports()
    if (previous === undefined) delete process.env.TAILSCALE_CLI
    else process.env.TAILSCALE_CLI = previous
  }
})
