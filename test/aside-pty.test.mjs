import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import path from 'node:path'

test('Aside transport keeps a TTY and handles long bidirectional input', { skip: process.platform === 'win32', timeout: 15000 }, async () => {
  const child = spawn('python3', [path.resolve(import.meta.dirname, '../scripts/aside-pty.py'),
    'python3', '-u', '-c', `
import os,sys
assert os.isatty(0) and os.isatty(1)
print("READY",flush=True)
for line in sys.stdin:
 print("x"*16000,flush=True)
 print("LENGTH="+str(len(line.strip())),flush=True)
`])
  let output = ''
  child.stdout.on('data', d => { output += d })
  const waitFor = async (text) => {
    for (let i=0; i<200 && !output.includes(text); i++) await new Promise(r=>setTimeout(r,20))
    assert.ok(output.includes(text), text)
  }
  try {
    await waitFor('READY')
    child.stdin.write('a'.repeat(12000)+'\n')
    await waitFor('LENGTH=12000')
    child.stdin.write('second\n')
    await waitFor('LENGTH=6')
  } finally {
    const closed=once(child,'close')
    child.stdin.end()
    await closed
  }
})
