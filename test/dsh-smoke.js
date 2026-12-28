import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'dsh-sailq-test-'))
const home = join(dir, 'home')
const env = { ...process.env, DSH_HOME: home, SAILQ_FIXTURE: '1', SAILQ_SG_API_KEY: '', SAILQ_CN_API_KEY: '', SAILQ_US_WEST_API_KEY: '' }

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { env, cwd: dir, encoding: 'utf8', timeout: 45_000, ...options })
  if (result.error) throw result.error
  assert.equal(result.status, 0, result.stderr || result.stdout)
  assert.doesNotMatch(result.stderr, /did not activate|pending \(waiting for service/)
  return result
}

try {
  const [pkg] = JSON.parse(run('npm', ['pack', '--json', '--pack-destination', dir], { cwd: process.cwd() }).stdout)
  assert.ok(pkg.files.every(file => !file.path.startsWith('test/')))
  const packet = 'file:' + join(dir, pkg.filename)
  const manage = (profile, ...args) => run('dsh', ['plugin', '--profile', profile, ...args])
  const config = profile => run('dsh', [profile, '--dump-config']).stdout

  manage('web', 'add', packet)
  assert.match(config('web'), /id: dsh-sailq-api/)
  if (process.argv.includes('--web')) {
    manage('web', 'add', 'file:' + join(import.meta.dirname, 'fixture'))
    const { verifyWeb } = await import('./web.js')
    await verifyWeb(dir, env)
  }
  manage('web', 'remove', 'dsh-sailq-api')
  assert.doesNotMatch(config('web'), /id: dsh-sailq-api/)
  console.log('Web profile installed and removed the tarball.')

  manage('headless', 'add', 'file:' + join(import.meta.dirname, 'fixture'))
  manage('headless', 'add', packet)
  for (const [region, model, effort, expected] of [
    ['sg', 'deepseek/deepseek-v4-pro', 'high', { thinking: { type: 'enabled' }, reasoning_effort: 'high', max_tokens: 384000 }],
    ['us-west', 'tencent/hy4', 'off', { reasoning_effort: 'no_think', max_tokens: 64000 }],
    ['cn', 'tencent/hy4', 'off', { reasoning_effort: 'no_think', max_tokens: 64000 }],
  ]) {
    const patch = join(dir, 'test.yml')
    const config = { provider: 'sailq-' + region, model, reasoningEffort: effort }
    writeFileSync(patch, JSON.stringify([{ id: 'agent-default-model', config }]))
    const result = run('dsh', ['headless', '--patch', patch, 'Say hi'], {
      env: { ...env, ['SAILQ_' + region.toUpperCase().replaceAll('-', '_') + '_API_KEY']: 'sk-test-' + region },
    })
    assert.match(result.stdout, /SailQ works/)
    const capture = result.stderr.match(/FIXTURE (\{[^\n]+\})/)
    assert.ok(capture, 'Expected a streamed chat request with DSH tools')
    assert.deepEqual(JSON.parse(capture[1]), { region, model, stream: true, ...expected })
    console.log(region, model, 'stream and tool declarations passed.')
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
