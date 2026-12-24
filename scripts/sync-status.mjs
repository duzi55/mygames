// Only refresh remote-tracking refs. Never switch, stage, merge, commit or push.
import {execFileSync} from 'node:child_process'

const git = (...args) => execFileSync('git', args, {
  encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
  env: {...process.env, GIT_TERMINAL_PROMPT: '0'}
}).trimEnd()

function refs(output, prefix) {
  return new Map(output.split('\n').filter(Boolean).map(line => {
    const [id, ref] = line.split(/\s+/)
    return [ref.slice(prefix.length), id]
  }))
}

function inspect() {
  console.log(git('status', '-sb'))
  const head = git('rev-parse', 'HEAD')
  console.log('当前提交', head.slice(0, 7))
  // Some cloud checkouts fetch only HEAD. Query live heads to exclude stale local refs.
  const remote = refs(git('ls-remote', '--heads', 'origin'), 'refs/heads/')
  const main = remote.get('main')
  if (!main) throw Error('origin 上找不到 main')
  const tracked = () => refs(git('for-each-ref', '--format=%(objectname) %(refname)', 'refs/remotes/origin/'), 'refs/remotes/origin/')
  const differs = local => [...remote].some(([name, id]) => local.get(name) !== id)
  if (differs(tracked())) {
    git('fetch', '--no-tags', '--no-prune', '--no-recurse-submodules', 'origin', 'refs/heads/*:refs/remotes/origin/*')
    if (differs(tracked())) throw Error('检查期间远端发生变化，请重新检查')
  }
  if (git('rev-parse', '--is-shallow-repository') === 'true') throw Error('浅克隆缺少历史，需先补全再判断合并状态')

  const counts = id => git('rev-list', '--left-right', '--count', main + '...' + id).split(/\s+/).map(Number)
  const [behind, ahead] = counts(head)
  console.log(`相对 origin/main (${main.slice(0, 7)})，当前领先 ${ahead}，落后 ${behind}`)
  const pending = []
  for (const [name, id] of remote) {
    if (id === main) continue
    const [missing, extra] = counts(id)
    if (extra) pending.push(`${name} (${id.slice(0, 7)}) 尚有 ${extra} 个提交未入主线，${missing ? '落后主线 ' + missing + ' 个提交' : '可快进'}`)
  }
  console.log(pending.join('\n') || '远端各分支均已包含在 main 中')
  const local = refs(git('for-each-ref', '--format=%(objectname) %(refname)', 'refs/heads/'), 'refs/heads/')
  if (!git('branch', '--show-current')) local.set('(HEAD)', head)
  for (const [name, id] of local) {
    const unpublished = Number(git('rev-list', '--count', id, '--not', ...remote.values()))
    if (unpublished) console.log(`本地 ${name} 有 ${unpublished} 个提交未出现在任何远端分支`)
  }
}

try {
  inspect()
} catch (error) {
  console.error('交接检查未完成，不能确认同步状态。', error.message)
  process.exitCode = 1
}
