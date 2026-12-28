// DSH supplies React, the settings slot and authenticated remotes at runtime.
window.__ModuleLoader__.load({
  id: 'dsh-sailq-api',
  factory(require) {
    const { createElement: h, useEffect, useRef, useState } = require('react')
    const ns = 'dsh-sailq-api'
    const noModels = []
    const defaults = 'agent-default-model'
    const areaName = (area, t) => ['sg', 'cn'].includes(area.code) ? t(area.code) : area.label

    const zh = {
      newKey: '创建 Key', keyName: '密钥名称', create: '创建并连接', creating: '正在创建…',
      nameHint: '使用 1–32 个英文字符、数字、空格、下划线、点或短横线，以字母或数字开头。',
      createHint: '在{node}创建长期有效的 Key，共用该节点余额。验证成功后将用于此节点。',
      authorize: '授权创建', authorizeHint: '请用同一账号在 SailQ 确认新增的创建权限。已有密钥会保留。',
      upgradeFailed: '未获得当前账号的新权限。原连接已保留。', created: '新密钥已创建并连接。',
      createdOnly: '密钥已创建，连接未完成。请从列表选择这把密钥重试，无需再次创建。',
      replay: '此请求已处理，请在列表中选择已创建的密钥。', deniedCreate: '当前授权不允许创建密钥，请刷新后重新授权。',
      uncertain: '暂时无法确认创建结果。请先刷新密钥列表，或在此表单中重试同一请求。',
      priceUnit: '{currency} / 百万 tokens', input: '输入', output: '输出', cachedInput: '缓存命中', cacheWrite: '缓存写入',
      cacheWrite1h: '1 小时缓存写入', perRequest: '每次请求', peak: '高峰', off_peak: '低峰', promo: '优惠价', base: '常规价', tiers: '分档价格',
      noPrice: '暂无报价', priceDetails: '价格详情', nextPrice: '下次变价',
      signIn: '登录 SailQ', accountHint: '登录一次，查看已开通节点的余额并选择 API Key。',
      upgrade: '旧版授权范围有限。请在 SailQ 确认新的访问范围，已保存的 Key 会保留。', allowNodes: '更新授权',
      needScope: '待授权', oldServer: '当前服务暂不支持此节点的账号授权。', stale: '节点目录暂时无法更新，正在使用备用列表。',
      inactive: '暂未开通此节点。你可以切换节点，或在控制台开通后刷新。', openNode: '打开控制台', notActive: '未开通',
      google: 'Google', github: 'GitHub', email: '邮箱', manual: '手动填写 API Key', retry: '重试',
      waiting: '等待 SailQ 授权', compare: '请在 SailQ 官网核对下方授权码和节点访问范围。', open: '在浏览器中继续登录',
      denied: '已拒绝本次授权。', expired: '授权已过期，请重新登录。已保存的 Key 仍可单独使用。',
      signOut: '退出登录', logoutHint: '退出后，所有节点都会断开账号连接，并移除本次授权保存的本地密钥。官网上的密钥仍有效。', logoutConfirm: '确认退出',
      choose: '选择 API Key', manage: '管理密钥', noKeys: '本页暂无可用密钥。',
      selectKey: '使用此 Key', change: '切换密钥', activeKey: '当前使用 #{id}', local: '当前使用本地密钥', balance: '可用余额', reload: '刷新节点、余额和密钥', disabled: '不可用',
      selectHint: '验证时只获取模型列表。通过后，Harness 会将密钥保存在本机。', switchHint: '验证通过后将替换此节点的密钥，其他节点不受影响。',
      previous: '上一页', next: '下一页', missingKey: '这把密钥已不可用，请刷新后重新选择。',
      accountFailed: '暂时无法读取 SailQ 账号信息，请稍后重试。', balanceFailed: '余额暂不可用',
      sg: '新加坡', cn: '中国', workspace: '选择节点', get: '获取 API Key', replace: '更换密钥', cancel: '取消', connect: '验证并连接', saving: '正在验证…',
      hint: '密钥由 Harness 保存在本机。连接时只读取模型列表，不发送对话。',
      connected: '已连接', saved: '已保存', external: '来自环境变量', loading: '正在读取配置…',
      models: '可用模型', refresh: '刷新模型', search: '搜索名称或模型 ID', resetSearch: '清除筛选', noResults: '没有匹配的模型',
      all: '显示全部 {count} 个模型', less: '收起列表', thinking: '支持思考',
      filter: '按模型能力筛选', allModels: '全部模型', vision: '支持图片', longContext: '上下文 ≥ 128K',
      context: '{size} 上下文', image: '图片', reasoning: '思考', defaultHint: '用于新会话',
      use: '设为默认', current: '当前默认', updated: '已更新新会话的默认模型。',
      remove: '移除密钥', confirm: '确认移除', warning: '仅移除 Harness 保存的这把密钥，SailQ 控制台中的密钥仍有效。',
      active: '当前默认模型使用此节点。移除后请在模型菜单重新选择。',
      unavailable: '未加载模型，请刷新或更换密钥。', failed: 'Harness 未能完成操作，请检查连接以及配置的写入权限。',
      invalid: '密钥无效或没有权限。请核对节点，只粘贴完整的 API Key。', limit: '请求过于频繁，请稍后再试。',
      network: '无法连接 SailQ，请检查网络后重试。', empty: '此密钥没有可用的聊天模型，请检查模型权限。',
      conflict: '此节点的提供商 ID 已被其他配置占用，请先检查自定义模型。',
      response: 'SailQ 返回了无法读取的模型列表，请稍后重试。', http: '读取模型失败（HTTP {code}），请稍后重试。',
    }
    const en = {
      newKey: 'Create key', keyName: 'Key name', create: 'Create and connect', creating: 'Creating…',
      nameHint: 'Use 1–32 letters (A–Z), digits, spaces, dots, hyphens or underscores. Start with a letter or digit.',
      createHint: 'Create a non-expiring key in {node} using its balance. Harness will switch to it after verification.',
      authorize: 'Authorize creation', authorizeHint: 'Confirm key creation on SailQ with the same account. Your current keys will be kept.',
      upgradeFailed: 'Additional access was not granted for this account. Your existing connection is unchanged.', created: 'Key created and connected.',
      createdOnly: 'Key created. Select it from the list to retry the connection without creating another key.',
      replay: 'Request already processed. Select the created key from the list.', deniedCreate: 'Refresh and approve key creation on SailQ.',
      uncertain: 'Could not confirm creation. Refresh your keys or retry this same request in the open form.',
      priceUnit: '{currency} / 1M tokens', input: 'Input', output: 'Output', cachedInput: 'Cached input', cacheWrite: 'Cache write',
      cacheWrite1h: '1h cache write', perRequest: 'Per request', peak: 'Peak', off_peak: 'Off-peak', promo: 'Promo', base: 'Standard', tiers: 'Tiered pricing',
      noPrice: 'Price unavailable', priceDetails: 'Price details', nextPrice: 'Next rate change',
      signIn: 'Sign in to SailQ', accountHint: 'Sign in once for balances and API keys across your active nodes.',
      upgrade: 'Your earlier approval only covered specific nodes. Confirm extended access on SailQ. Saved keys are kept.', allowNodes: 'Update access',
      needScope: 'Approval needed', oldServer: 'Account access for this node is not available yet.', stale: 'Could not update nodes. Showing the fallback list.',
      inactive: 'This node is inactive. Switch nodes or activate it in the console and refresh.', openNode: 'Open console', notActive: 'Inactive',
      google: 'Google', github: 'GitHub', email: 'Email', manual: 'Enter an API key manually', retry: 'Retry',
      waiting: 'Waiting for SailQ approval', compare: 'Match this code and confirm the requested access on SailQ.', open: 'Continue in your browser',
      denied: 'Access declined.', expired: 'Sign in again to renew access. Saved API keys still work independently.',
      signOut: 'Sign out', logoutHint: 'Signing out disconnects all nodes and removes keys saved through this authorization. The keys remain valid on SailQ.', logoutConfirm: 'Confirm sign-out',
      choose: 'Select an API key', manage: 'Manage keys', noKeys: 'No active keys on this page.',
      selectKey: 'Use this key', change: 'Switch key', activeKey: 'Using #{id}', local: 'Using local key', balance: 'Available balance', reload: 'Refresh nodes, balances and keys', disabled: 'Unavailable',
      selectHint: 'Harness will verify the key by listing models and save it locally.', switchHint: 'After verification, only the key for this node will change.',
      previous: 'Previous', next: 'Next', missingKey: 'This key is no longer available. Refresh and choose another key.',
      accountFailed: 'Could not read your SailQ account. Please retry.', balanceFailed: 'Balance unavailable',
      sg: 'Singapore', cn: 'China', workspace: 'Select a node', get: 'Get an API key', replace: 'Replace key', cancel: 'Cancel', connect: 'Verify and connect', saving: 'Verifying…',
      hint: 'Harness stores the key locally. Connecting only lists models. No chat request is sent.',
      connected: 'Connected', saved: 'Saved', external: 'From environment', loading: 'Loading settings…',
      models: 'Available models', refresh: 'Refresh models', search: 'Search by name or model ID', resetSearch: 'Clear filters', noResults: 'No matching models',
      all: 'Show all {count} models', less: 'Show less', thinking: 'Reasoning',
      filter: 'Filter by capability', allModels: 'All models', vision: 'Image input', longContext: 'Context ≥ 128K',
      context: '{size} context', image: 'Vision', reasoning: 'Reasoning', defaultHint: 'Used for new conversations',
      use: 'Set as default', current: 'Current default', updated: 'Default updated for new conversations.',
      remove: 'Remove key', confirm: 'Confirm removal', warning: 'This removes the saved key from Harness. The key remains valid in SailQ.',
      active: 'The default model uses this node. Select another model after removing the key.',
      unavailable: 'No models loaded. Refresh or replace the key.', failed: 'Harness could not complete the action. Check your connection and write access.',
      invalid: 'Key rejected. Check the node and paste only the complete API key.', limit: 'Too many requests. Try again later.',
      network: 'Could not reach SailQ. Check your network and try again.', empty: 'No chat models available. Check the permissions for this key.',
      conflict: 'Another configuration already uses this provider ID. Check your custom providers.',
      response: 'Invalid model list from SailQ. Try again later.', http: 'Could not list models (HTTP {code}). Try again later.',
    }

    // Only display known messages. Host failures and HTTP bodies may include sensitive details.
    function explain(t, code) {
      if (code === 'CREATE_DENIED') return t('deniedCreate')
      if (code === 'CREATE_REPLAY') return t('replay')
      if (code === 'CREATE_UNCERTAIN') return t('uncertain')
      if (code === 'ACCOUNT_UNAVAILABLE') return t('accountFailed')
      if (code === 'KEY_UNAVAILABLE') return t('missingKey')
      if (['HTTP_401', 'HTTP_403', 'INVALID_KEY'].includes(code)) return t('invalid')
      if (code === 'HTTP_429') return t('limit')
      if (/^HTTP_\d{3}$/.test(code)) return t('http', { code: code.slice(5) })
      if (code === 'TIMEOUT' || code === 'NETWORK') return t('network')
      if (code === 'NO_CHAT_MODELS') return t('empty')
      if (code === 'ROUTE_IN_USE') return t('conflict')
      if (code === 'INVALID_RESPONSE') return t('response')
      return t('failed')
    }

    async function read(result) {
      const reply = await result
      if (!reply.ok) throw new Error(reply.error.message)
      return reply.value
    }

    function providerIcon(method) {
      const props = { viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': true }
      if (method === 'email') return h('svg', { ...props, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 },
        h('rect', { x: 2, y: 4, width: 20, height: 16, rx: 3 }), h('path', { d: 'M3 6l9 7 9-7' }))
      if (method === 'github') return h('svg', props,
        h('path', { fill: 'currentColor', fillRule: 'evenodd', d: 'M12 2C6.48 2 2 6.58 2 12.26c0 4.54 2.87 8.39 6.84 9.75.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.72-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.9 1.56 2.36 1.11 2.94.85.09-.67.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.3.1-2.72 0 0 .84-.28 2.75 1.05A9.3 9.3 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.42.2 2.46.1 2.72.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.27 10.27 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z' }))
      return h('svg', props,
        h('path', { fill: '#4285F4', d: 'M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z' }),
        h('path', { fill: '#34A853', d: 'M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.7-3.8H1.4v3.1A12 12 0 0 0 12 24Z' }),
        h('path', { fill: '#FBBC05', d: 'M5.4 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.4a12 12 0 0 0 0 10.8l4-3.1Z' }),
        h('path', { fill: '#EA4335', d: 'M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.4 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8Z' }))
    }

    function loginURL(login) {
      return 'https://sailq.ai/chat?region=' + login.origin + '#harness=' + login.verificationId + '&scope=' + (login.allRegions ? 'all' : 'sg-cn') + '&create=1&method=' + login.method
    }

    const paths = {
      refresh: 'M20 11a8 8 0 0 0-14-4l-2 3m0-5v5h5M4 13a8 8 0 0 0 14 4l2-3m0 5v-5h-5',
      signOut: 'M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m-1-8h12m-5-5 5 5-5 5',
      key: 'M13 5a5.6 5.6 0 1 1 1 8l-2 2h-2v3H7v3H3v-4l8-8a5.6 5.6 0 0 1 2-4Zm4 2 .5.5',
      arrow: 'M6 18 18 6M6 6h12v12',
      plus: 'M12 5v14M5 12h14',
      down: 'm6 9 6 6 6-6',
      check: 'm5 12 4.5 4.5L19 7',
      remove: 'M3 6h18M9 6V3h6v3M5 6l1 13q0 2 2 2h8q2 0 2-2l1-13m-9 4v7m4-7v7',
      search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
      model: 'm12 2 9 5v10l-9 5-9-5V7l9-5Zm9 5-9 5-9-5m9 5v10M7.5 4.5l9 5',
      clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
    }

    function icon(name, size = 16) {
      return h('svg', { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true, fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: paths[name] }))
    }

    function iconButton(name, label, onClick, disabled) {
      return h('button', { type: 'button', className: 'sq-icon sq-' + name, disabled,
        title: label, 'aria-label': label, onClick }, icon(name))
    }

    // Compact line drawings keep the same visual landmarks at sign-in and on each node.
    function skyline(code) {
      if (code !== 'sg' && code !== 'cn') return null
      const marina = 'M0 62h120M8 62V50h6v-9h7v21m4 0V34l5-3v31m5-3V29h7v28M34 28q-6-1-7-6 33 3 69-3-2 6-8 7-24 4-54 2Zm7 .5 6 23M53 62V29h7l7 33m-7-33v33m13 0V28l7-1 6 31m-6-31v31M33 62c-5-4-8-9-8-14 5 0 10 4 12 7l3-13q7 3 7 15l6-5-1 5-6 5M88 62V45h6v17m3 0V37h7v25m3 0V49h9v13M35 66h30m4 0h17m-37 4h24m16-4h10'
      const shanghai = 'M0 62h120M8 62V50h9v12m3 0V37h5v25m3 0V45h5v17m1 0 6-12m4 0-4 12m6-12 5 12M38 44a6 6 0 1 1 12 0 6 6 0 1 1-12 0Zm4-6V26h4v12m-6-16a4 4 0 1 1 8 0 4 4 0 1 1-8 0Zm4-4V5m-1 13V13h2v5M53 62V33h4v-5h3v-5h2v5h3v5h2v29m3 0 2-44h9l2 44m-9-39h5l-2.5 7ZM87 62c-1-17 4-41 2-51l9 3c-4 10 3 31 2 48m-4-47q-9 21-6 47m13 0V42h6v20m3 0V51h5v11M25 66h34m6 0h21m-49 4h38m15-4h13'
      return h('svg', { className: 'sq-skyline', 'aria-hidden': true, viewBox: '0 0 120 74',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.25, strokeLinejoin: 'round', strokeLinecap: 'round' },
        h('path', { d: code === 'sg' ? marina : shanghai }))
    }

    function seascape() {
      return h('div', { className: 'sq-art', 'aria-hidden': true },
        skyline('sg'),
        h('svg', { viewBox: '0 0 60 74', fill: 'none' },
          h('circle', { cx: 30, cy: 32, r: 22, fill: 'currentColor', opacity: .11 }),
          h('path', { d: 'M10 54Q25 43 30 18Q44 36 37 53Q23 49 10 54Z', fill: 'currentColor' }),
          h('path', { d: 'M8 58q17-6 40 0l-7 4H17Z', fill: 'var(--sq-ink)' }),
          h('path', { d: 'M0 62h60M15 66h12m6 0h12m-25 4h12', stroke: 'currentColor', opacity: .42 })),
        skyline('cn'))
    }

    function keyLink(area, label, onClick) {
      return h('a', { target: '_blank', rel: 'noreferrer', onClick,
        href: 'https://sailq.ai/console/keys?region=' + area.code }, label, icon('arrow', 14))
    }

    function Nodes({ areas, t, index, select, busy, session }) {
      return h('div', { role: 'group', 'aria-label': t('workspace'), className: 'sq-areas' + (areas.length > 2 ? ' sq-many' : '') },
        areas.map((area, i) => {
          const wallet = session?.wallets[area.code]
          const amount = wallet?.available?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })
          return h('button', { type: 'button', key: area.code, disabled: busy, 'aria-pressed': i === index,
            title: area.host, onClick: () => select(i) },
            (!amount || amount.length <= 9) && skyline(area.code),
            h('span', { className: 'sq-node' }, areaName(area, t), !session && ' · ' + area.currency,
              amount && h('small', null, t('balance')),
              i === index && h('span', { className: 'sq-check' }, icon('check', 14))),
            !session ? h('code', null, area.host)
              : amount ? h('span', { className: 'sq-amount', title: t('balance') },
                amount, ' ', h('small', null, wallet.currency))
              : h('span', { className: 'sq-placeholder' }, !wallet ? '…' :
                t(wallet.status === 'inactive' ? 'notActive' : wallet.status === 'scopeRequired' ? 'needScope' : 'balanceFailed')))
        }))
    }

    function creationDraft(name = 'DeepSeek Harness') {
      const bytes = crypto.getRandomValues(new Uint8Array(16))
      return { name, requestId: Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('') }
    }

    function Account({ rpc, area, areas, reloadNodes, allRegions, t, busy, run, reset, onConnected, manual, configured, hasKeys,
      nodes, session, setSession, keyStatus, removeButton, localKey }) {
      const [account, setAccount] = useState()
      const [choice, choose] = useState('')
      const [selecting, setSelecting] = useState(false)
      const [draft, setDraft] = useState()
      const [creation, setCreation] = useState('')
      const [failure, setFailure] = useState('')
      const [confirm, setConfirm] = useState(false)
      const visiting = useRef(false)
      const email = session?.email

      function request(action, data) {
        return read(rpc.call('/api', 'sailq/account', { action, region: area.code, ...data }))
      }

      function update(value, reloadAll = false) {
        setFailure('')
        setAccount(value)
        setCreation(value.upgradeFailed ? 'upgradeFailed' : '')
        if (value.status !== 'pending' && !value.canCreateKeys) setDraft(undefined)
        const { status, email, available, currency } = value
        setSession(prev => status === 'scopeRequired' ? prev : email ? {
          email, wallets: { ...(!reloadAll && prev?.email === email ? prev.wallets : {}), [area.code]: { status, available, currency } },
        } : undefined)
        const active = value.keys?.filter(key => key.active) ?? []
        choose(active.find(key => key.id === value.selectedId)?.id ?? active[0]?.id ?? '')
      }

      // The parent keys this component by region. A late response from another
      // workspace cannot populate this one or restart its polling loop.
      useEffect(() => {
        if (account && account.status !== 'pending') return
        let stopped = false
        let timer
        async function refresh() {
          try {
            const value = await request('account')
            if (!stopped) update(value)
          } catch (error) {
            if (!stopped) {
              setFailure(explain(t, error.message))
              setSession(prev => prev && { ...prev, wallets: { ...prev.wallets, [area.code]: { status: 'failed' } } })
            }
          }
        }
        if (account) timer = setTimeout(refresh, 2500)
        else refresh()
        return () => { stopped = true; clearTimeout(timer) }
      }, [account])

      // Keep the chosen node interactive. Limit concurrent background calls
      // and discard responses from an earlier account or directory.
      useEffect(() => {
        if (!email || !account?.email) return
        let stopped = false
        const missing = areas.filter(node => node.code !== area.code && !Object.hasOwn(session.wallets, node.code))
        async function worker() {
          while (!stopped && missing.length) {
            const { code } = missing.shift()
            const value = await request('balance', { region: code }).catch(() => undefined)
            const wallet = value?.email === email || value?.status === 'scopeRequired' ? value : { status: 'failed' }
            if (!stopped) setSession(prev => prev?.email === email ?
              { ...prev, wallets: { ...prev.wallets, [code]: wallet } } : prev)
          }
        }
        for (let i = 0, count = Math.min(3, missing.length); i < count; i++) worker()
        return () => { stopped = true }
      }, [account, email, areas])

      // Refresh once after an explicit visit to Manage keys, not on every focus.
      useEffect(() => {
        if (busy) return
        function returned() {
          if (!visiting.current || document.hidden) return
          visiting.current = false
          refresh(1)
        }
        window.addEventListener('focus', returned)
        document.addEventListener('visibilitychange', returned)
        return () => {
          window.removeEventListener('focus', returned)
          document.removeEventListener('visibilitychange', returned)
        }
      }, [busy, account])

      async function start(method, action = 'start') {
        const login = await request(action, { method })
        update(login)
        if (login.status !== 'pending') return
        window.open(loginURL(login), '_blank', 'noopener,noreferrer')
      }

      async function disconnect() {
        update(await request('disconnect'))
        setConfirm(false)
        await onConnected()
      }

      async function createKey() {
        let result
        try {
          result = await request('create', { ...draft, name: draft.name.trim() })
        } catch (error) {
          if (error.message !== 'CREATE_REPLAY') throw error
          setDraft(undefined)
          update(await request('account', { page: 1 }))
          setCreation('replay')
          return
        }
        if (!result.created) return update(result)
        setDraft(undefined)
        const key = result.created
        const connected = result.status === 'connected'
        // Show the new key even if the gateway's list has not caught up yet.
        const first = await request('account', { page: 1 }).catch(() => null)
        if (first && first.status !== 'approved') {
          update(first)
        } else {
          const list = first ?? account
          const found = list.keys.some(item => item.id === key.id)
          const keys = found ? list.keys : [key, ...(list.page === 1 ? list.keys : [])].slice(0, 20)
          update({ ...list, page: 1, keys, total: list.total + (found ? 0 : 1),
            selectedId: connected ? key.id : list.selectedId })
          if (key.active) choose(key.id)
        }
        setCreation(connected ? 'created' : 'createdOnly')
        await onConnected()
      }

      function createForm() {
        const valid = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,31}$/.test(draft.name.trim())
        const allowed = account.canCreateKeys
        return h('form', { className: 'sq-create', onSubmit: event => {
          event.preventDefault()
          if (allowed && valid) run(createKey)
          else if (!allowed) run(() => start('existing', 'upgrade'))
        } },
          allowed && h('label', null, t('keyName'), h('input', { autoFocus: true, spellCheck: false, maxLength: 32,
            value: draft.name, disabled: busy, 'aria-invalid': !valid, onChange: e => {
              reset()
              setDraft(creationDraft(e.target.value))
            } })),
          h('p', null, !allowed ? t('authorizeHint') : !valid ? t('nameHint') : t('createHint', { node: areaName(area, t) })),
          h('div', { className: 'sq-actions' },
            h('button', { className: 'sq-primary', type: 'submit', disabled: busy || (allowed && !valid) },
              t(!allowed ? 'authorize' : busy ? 'creating' : 'create')),
            action('cancel', () => { reset(); setDraft(undefined) })))
      }

      async function selectKey() {
        setCreation('')
        setSelecting(true)
        try {
          const value = await request('select', { page: account.page, id: choice })
          if (value.status !== 'connected') return update(value)
          setAccount({ ...account, selectedId: choice })
          await onConnected()
        } finally {
          setSelecting(false)
        }
      }

      function refresh(page, reloadAll = false) {
        return run(async () => {
          if (reloadAll && !(await reloadNodes())) return
          update(await request('account', { page }), reloadAll)
        })
      }

      function action(label, fn, className = '', disabled = false, symbol) {
        return h('button', { type: 'button', disabled: busy || disabled, onClick: fn, className },
          symbol && icon(symbol), t(label))
      }

      function login() {
        if (account.status === 'pending') {
          const code = account.verificationId.slice(0, 8).toUpperCase()
          return h('div', { className: 'sq-pending', role: 'status' },
            h('strong', null, icon('clock'), t('waiting')),
            h('p', null, t('compare')),
            h('b', { className: 'sq-code' }, code.slice(0, 4), ' ', code.slice(4)),
            h('div', { className: 'sq-row' },
              h('a', { target: '_blank', rel: 'noreferrer', href: loginURL(account) }, t('open'), icon('arrow', 14)),
              action('cancel', () => run(async () => {
                setDraft(undefined)
                update(await request('cancel'))
              }))))
        }
        if (account.status === 'upgrade' || account.status === 'scopeRequired') {
          const upgrade = account.status === 'scopeRequired'
          if (upgrade && !allRegions) return h('p', null, t('oldServer'))
          return h('div', null, h('p', null, t('upgrade')),
            creation && h('p', { role: 'alert' }, t(creation)),
            action('allowNodes', () => run(() => start('existing', upgrade ? 'upgrade' : 'start')), 'sq-primary'))
        }
        return h('div', { className: 'sq-login' },
          h('div', { className: 'sq-welcome' },
            h('div', null, h('strong', null, t('signIn')), h('p', null, t('accountHint'))),
            !hasKeys && seascape()),
          ['denied', 'expired'].includes(account.status) && h('p', { role: 'alert' }, t(account.status)),
          h('div', { className: 'sq-providers' }, ['google', 'email', 'github'].map(method =>
            h('button', { key: method, type: 'button', disabled: busy, onClick: () => run(() => start(method)) },
              providerIcon(method), t(method)))))
      }

      function picker() {
        const inUse = configured && choice && account.selectedId === choice
        const currentListed = account.keys?.some(key => key.id === account.selectedId && key.active)
        const previous = account.page > 1
        const next = account.total > account.page * 20
        const visit = () => { visiting.current = true }
        if (account.status === 'inactive') return h('div', null, h('p', null, t('inactive')),
          keyLink(area, t('openNode'), visit))
        return h('div', { className: 'sq-picker' },
          h('div', { className: 'sq-row' },
            h('div', { className: 'sq-actions' }, h('strong', null, 'API Key'),
              configured && !inUse ? h('span', { className: 'sq-count' },
                account.selectedId ? t('activeKey', { id: account.selectedId }) : t('local')) : keyStatus),
            h('div', { className: 'sq-actions sq-key-actions' },
              !draft && account.canCreateKeys !== undefined && action('newKey', () => {
                reset()
                setCreation('')
                setDraft(creationDraft())
              }, 'sq-text sq-new', false, 'plus'),
              keyLink(area, t('manage'), visit))),
          draft ? createForm() : h('div', { className: 'sq-choose' },
            account.keys.length > 0 && h('select', { value: choice, 'aria-label': t('choose'), disabled: busy || !choice,
              onChange: event => { reset(); setCreation(''); choose(event.target.value) } },
              account.keys.map(key => h('option', { key: key.id, value: key.id, disabled: !key.active },
                key.name, ' · #', key.id, !key.active ? ' · ' + t('disabled') :
                  account.selectedId === key.id && configured && !inUse ? ' · ' + t('connected') : ''))),
            !choice && h('p', null, t('noKeys')),
            choice && !inUse && action(selecting ? 'saving' : configured ? 'change' : 'selectKey', () => run(selectKey), 'sq-primary'),
            (inUse || !currentListed) && removeButton),
          !draft && (previous || next) && h('div', { className: 'sq-actions sq-pages' },
            action('previous', () => refresh(account.page - 1), '', !previous),
            account.page + ' / ' + Math.ceil(account.total / 20),
            action('next', () => refresh(account.page + 1), '', !next)),
          creation && h('p', { role: creation === 'created' ? 'status' : 'alert', className: creation === 'created' ? 'sq-ok' : '' }, t(creation)),
          !draft && !creation && choice && !inUse && h('p', null, t(configured ? 'switchHint' : 'selectHint')))
      }

      const restricted = account?.status === 'scopeRequired'
      const signedOut = account && !email && account.status !== 'pending' && !restricted
      return h('div', { className: 'sq-account' },
        (email || failure || restricted) && h('div', { className: 'sq-row sq-identity' },
          h('span', { className: 'sq-avatar', 'aria-hidden': true }, (email || 'S').slice(0, 1).toUpperCase()),
          h('strong', { title: email }, email || 'SailQ'),
          iconButton('refresh', t('reload'), () => refresh(account?.page, true), busy),
          action('signOut', () => setConfirm(true), 'sq-text', false, 'signOut')),
        confirm && h('div', { className: 'sq-warning' },
          h('p', null, t('logoutHint')),
          h('div', { className: 'sq-actions' }, action('cancel', () => setConfirm(false)),
            action('logoutConfirm', () => run(disconnect), 'sq-danger'))),
        (email || failure || restricted || hasKeys) && nodes,
        failure ? h('div', null, h('p', { role: 'alert' }, failure), action('retry', () => refresh()))
          : !account ? h('p', null, t('loading')) : email && !restricted ? picker() : login(),
        (signedOut || failure || restricted || account?.status === 'inactive') && localKey,
        !configured && signedOut && action('manual', manual, 'sq-text sq-manual', false, 'key'))
    }

    const compactNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

    const priceNumber = new Intl.NumberFormat('en', { maximumSignificantDigits: 9 })

    function Price({ quote, t }) {
      if (!quote) return h('span', { className: 'sq-price' }, t('noPrice'))
      const { tiers, active, nextChange } = quote
      const current = tiers[active]
      const extra = tiers.length > 1 || current?.rates.cacheWrite != null || current?.rates.cacheWrite1h != null
      function line(tier, full) {
        const name = ['peak', 'off_peak', 'promo', 'base'].includes(tier.name) ? t(tier.name) : tier.name
        return h('span', { className: 'sq-price' },
          name && h('span', { className: 'sq-tier' }, name),
          Object.entries(tier.rates).map(([key, value]) =>
            (full || !key.startsWith('cacheWrite')) && h('span', { key },
              t(key), ' ', h('b', null, priceNumber.format(value)))))
      }
      if (!extra) return line(current, true)
      return h('details', { className: 'sq-rates' },
        h('summary', { title: t('priceDetails') },
          current ? line(current, false) : t('tiers'), icon('down', 13)),
        h('div', { className: 'sq-rate-table' }, ...tiers.map(tier => line(tier, true)),
          nextChange && h('span', null, t('nextPrice'), ' · ', new Date(nextChange).toLocaleString())))
    }

    // Keep a panel left open across a price boundary in sync with the catalog.
    function usePrices(rpc, area, models) {
      const [prices, setPrices] = useState()
      useEffect(() => {
        if (!models.length) return
        let stopped = false
        let timer
        async function refresh() {
          const rows = await read(rpc.call('/api', 'sailq/account', { action: 'prices', region: area.code })).catch(() => [])
          if (stopped) return
          setPrices(new Map(rows.map(row => [row.id, row])))
          const delay = Math.min(rows.length ? 300_000 : 60_000, ...rows.filter(row => row.nextChange).map(row => row.nextChange - Date.now()))
          timer = setTimeout(refresh, Math.max(1000, delay))
        }
        refresh()
        return () => { stopped = true; clearTimeout(timer) }
      }, [models, area])
      return prices
    }

    function Models({ models, t, currentId, busy, refresh, makeDefault, area, rpc }) {
      const [query, setQuery] = useState('')
      const [filter, setFilter] = useState('allModels')
      const [expanded, setExpanded] = useState(false)
      const [details, setDetails] = useState(() => new Map())
      const prices = usePrices(rpc, area, models)
      const limit = 3
      useEffect(() => {
        let stopped = false
        read(rpc.call('/api', 'sailq/account', { action: 'capabilities', region: area.code })).then(rows => {
          if (!stopped) setDetails(new Map(rows.map(row => [row.id, row])))
        }, () => { if (!stopped) setDetails(new Map()) })
        return () => { stopped = true }
      }, [models])

      const filters = {
        allModels: () => true,
        vision: model => details.get(model.id)?.vision,
        thinking: model => model.reasoning?.efforts?.some(level => level.id !== 'off'),
        longContext: model => details.get(model.id)?.contextWindow >= 128000,
      }
      const term = query.trim().toLowerCase()
      const filtered = !!term || filter !== 'allModels'
      const matches = models.filter(model => filters[filter](model) &&
        [model.name, model.id].some(value => value?.toLowerCase().includes(term)))
      const selected = matches.find(model => model.id === currentId)
      const ordered = selected ? [selected, ...matches.filter(model => model !== selected)] : matches
      const visible = expanded || filtered ? ordered : ordered.slice(0, limit)

      function row(model) {
        const levels = model.reasoning?.efforts?.map(item => item.name || item.id)
        const { vision, contextWindow } = details.get(model.id) ?? {}
        const context = contextWindow && compactNumber.format(contextWindow >= 1000 && contextWindow < 1e6
          ? Math.round(contextWindow / 1000) * 1000 : contextWindow)
        return h('li', { key: model.id },
          h('span', { className: 'sq-glyph', 'aria-hidden': true }, icon('model', 18)),
          h('div', { className: 'sq-model' },
            h('div', { className: 'sq-model-heading' },
              h('strong', null, model.name || model.id),
              h('div', { className: 'sq-features' },
                context && h('span', { title: contextWindow.toLocaleString() + ' tokens' }, t('context', { size: context })),
                vision && h('span', null, t('image')),
                filters.thinking(model) && h('span', { title: levels.join(' / ') }, t('reasoning')))),
            model.name && model.name !== model.id && h('code', null, model.id),
            prices && h(Price, { quote: prices.get(model.id), t })),
          model === selected ? h('span', { className: 'sq-default', title: t('defaultHint') }, icon('check'), t('current'))
            : h('button', { type: 'button', disabled: busy, title: t('defaultHint'),
              onClick: () => makeDefault(model.id) }, t('use')))
      }

      return h('div', { className: 'sq-models' },
        h('div', { className: 'sq-row' },
          h('div', { className: 'sq-actions' }, h('strong', null, t('models')),
            h('span', { className: 'sq-count' }, filtered ? matches.length + ' / ' + models.length : models.length)),
          h('div', { className: 'sq-actions' },
            !!models.length && h('small', { className: 'sq-unit' }, t('priceUnit', { currency: area.currency })),
            iconButton('refresh', t('refresh'), refresh, busy))),
        (models.length > limit || filtered) && h('div', { className: 'sq-tools' },
          h('label', { className: 'sq-search' }, icon('search'),
            h('input', { type: 'search', 'aria-label': t('search'), placeholder: t('search'),
              value: query, onChange: event => setQuery(event.target.value) })),
          h('select', { value: filter, 'aria-label': t('filter'), onChange: event => setFilter(event.target.value) },
            Object.keys(filters).map(key => h('option', { key, value: key }, t(key))))),
        !models.length ? h('p', null, t('unavailable')) : !matches.length ?
          h('div', { className: 'sq-actions' }, h('p', null, t('noResults')),
            h('button', { type: 'button', className: 'sq-text',
              onClick: () => { setQuery(''); setFilter('allModels') } }, t('resetSearch'))) :
          h('ul', null, visible.map(row)),
        !filtered && models.length > limit && h('button', { type: 'button', 'aria-expanded': expanded, className: 'sq-text sq-more',
          onClick: () => setExpanded(!expanded) }, expanded ? t('less') : t('all', { count: models.length }), icon('down', 14)))
    }

    function Panel({ remote, rpc, t, embedded = false }) {
      const [selected, select] = useState('')
      const [state, setState] = useState()
      const [mode, setMode] = useState('')
      const [draft, setDraft] = useState('')
      const [busy, setBusy] = useState(true)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [session, setSession] = useState()
      const areas = state?.directory.regions ?? []
      const area = areas.find(a => a.code === selected) ?? areas[0]
      const index = areas.indexOf(area)
      const info = state?.credentials[area.ref]
      const models = state?.models[area.provider] ?? noModels
      const current = area && state?.selection?.provider === area.provider
      const editing = mode === 'edit'

      function reset() {
        setDraft('')
        setMode('')
        setError('')
        setNotice('')
      }

      async function load(force = false) {
        const directory = !state || force
          ? await read(rpc.call('/api', 'sailq/account', { action: 'regions', force }))
          : state.directory
        const nodes = directory.regions
        const [credentials, catalog] = await Promise.all([
          read(remote.credentials.describe(nodes.map(a => a.ref))),
          read(remote.models.catalog()),
        ])
        const keep = nodes.find(a => a.code === area?.code)
        const preferred = nodes.find(a => a.provider === catalog.default?.provider && credentials[a.ref].configured)
        const next = keep ?? preferred ?? nodes.find(a => credentials[a.ref].configured) ?? nodes[0]
        select(next.code)
        if (force && !keep) { reset(); setSession(undefined) }
        setState({
          directory, credentials, selection: catalog.default,
          models: Object.fromEntries(catalog.groups.filter(group =>
            nodes.some(a => a.provider === group.id)).map(group => [group.id, group.models])),
        })
        return Boolean(keep)
      }

      useEffect(() => {
        load().catch(() => setError(t('failed'))).finally(() => setBusy(false))
      }, [])

      async function run(action) {
        if (busy) return
        setBusy(true)
        setError('')
        setNotice('')
        try {
          await action()
        } catch (cause) {
          setError(explain(t, cause?.message))
        } finally {
          setBusy(false)
        }
      }

      function discover(apiKey) {
        const request = { provider: area.provider }
        if (apiKey !== undefined) request.apiKey = apiKey
        return read(remote.llm.discoverModels(ns, request))
      }

      async function connect() {
        const key = draft.trim()
        await discover(key)
        await read(remote.credentials.set(area.ref, key))
        reset()
        await load()
      }

      async function refresh() {
        try {
          await discover()
        } finally {
          await load()
        }
      }

      async function makeDefault(id) {
        const settings = await read(remote.settings.describe())
        const target = settings.namespaces.find(entry => entry.ns === defaults)
        if (!target) throw new Error()
        await read(remote.settings.mutate(defaults, [
          { op: 'set', path: ['provider'], value: area.provider },
          { op: 'set', path: ['model'], value: id },
          { op: 'unset', path: ['reasoningEffort'] },
        ], target.revision))
        await load()
        setNotice(t('updated'))
      }

      async function remove() {
        await read(remote.credentials.unset(area.ref))
        reset()
        await load()
      }

      function button(text, onClick, className = '') {
        return h('button', { type: 'button', className, onClick, disabled: busy }, t(text))
      }

      const hasKeys = areas.some(a => state?.credentials[a.ref].configured)
      const currentId = current ? state.selection.model : undefined
      const nodes = h(Nodes, { areas, t, index, busy, session, select: i => {
        if (i === index) return
        reset()
        if (editing && !state.credentials[areas[i].ref].configured) setMode('edit')
        select(areas[i].code)
      } })
      const keyStatus = info?.configured && h('span', { className: models.length ? 'sq-connected' : 'sq-count' },
        t(models.length ? 'connected' : 'saved'))
      const removeButton = info?.source === 'file' && mode !== 'remove' &&
        iconButton('remove', t('remove'), () => { reset(); setMode('remove') }, busy)

      const localKey = info?.configured && h('div', { className: 'sq-row sq-local' },
        h('div', { className: 'sq-actions' }, keyStatus, h('code', null, info.masked || t('external'))),
        h('div', { className: 'sq-actions' },
          !session && button('replace', () => { reset(); setMode('edit') }), removeButton))

      return h('section', { className: 'sailq-settings', 'aria-busy': busy },
        !embedded && h('header', null, h('img', { src: 'plugins/dsh-sailq-api/assets/icon.png', width: 32, height: 32, alt: '' }),
          h('h2', null, 'SailQ API')),
        !state && busy && h('p', null, t('loading')),
        state?.directory.stale && h('div', { className: 'sq-row' }, h('p', null, t('stale')),
          button('retry', () => run(() => load(true)))),
        state && !editing && h(Account, { key: area.code, rpc, area, areas, t, busy, run, reset, nodes, session, setSession, hasKeys,
          reloadNodes: () => load(true), allRegions: state.directory.allRegions,
          keyStatus, removeButton, localKey, configured: info.configured, manual: () => { reset(); setMode('edit') },
          onConnected: async () => { reset(); await load() } }),
        state && editing && h('form', { onSubmit: e => { e.preventDefault(); run(connect) } },
          nodes,
          h('div', { className: 'sq-row' }, h('strong', null, 'API Key'), keyLink(area, t('get'))),
          h('input', {
            type: 'password', autoComplete: 'off', spellCheck: false, 'aria-label': 'SailQ API Key',
            placeholder: 'sk-…', value: draft, disabled: busy,
            onChange: e => { setDraft(e.target.value); setError('') },
          }),
          h('p', null, t('hint')),
          h('div', { className: 'sq-actions' },
            h('button', { type: 'submit', className: 'sq-primary', disabled: busy || !draft.trim() },
              t(busy ? 'saving' : 'connect')),
            button('cancel', reset))),
        mode === 'remove' && h('div', { className: 'sq-warning' }, h('p', null, t('warning'), current && ' ' + t('active')),
          h('div', { className: 'sq-actions' }, button('cancel', reset), button('confirm', () => run(remove), 'sq-danger'))),
        error && h('p', { role: 'alert' }, error),
        !state && !busy && button('refresh', () => run(load)),
        notice && h('p', { role: 'status', className: 'sq-ok' }, notice),
        info?.configured && !editing && mode !== 'remove' && h(Models, { key: area.provider, area, rpc, models, currentId, t, busy,
          refresh: () => run(refresh), makeDefault: id => run(() => makeDefault(id)) }))
    }

    return {
      inject: ['connection', 'slots', 'locale', 'remote', 'remote:credentials', 'remote:llm', 'remote:models', 'remote:settings'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(ns, { zh, en }), 'SailQ translations')
        const t = ctx.locale.bind(ns)
        const inject = () => ({ remote: ctx.remote, rpc: ctx.connection.rpc, t })
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: ns, order: 15, label: () => 'SailQ', inject,
        }, Panel))
        // Offer the same form right where the user enabled the bundle.
        ctx.slots.inject('plugins.bundle.settings', () => ctx.slots.register({
          name: 'plugins.bundle.settings', id: ns, inject,
        }, ({ subject, ...props }) => {
          if (subject?.kind !== 'bundle' || subject.pkg.name !== ns || !subject.pkg.enabled) return null
          return h(Panel, { ...props, embedded: true })
        }))
      },
    }
  },
  meta: () => ({ stylesheets: { 'sailq.css': { text: () => `
    .sailq-settings {
      --sq-ink: var(--dsw-alias-label-primary,#1d1f1c);
      --sq-muted: var(--dsw-alias-label-secondary,#606560);
      --sq-line: color-mix(in srgb,var(--sq-ink) 14%,transparent);
      --sq-faint: color-mix(in srgb,var(--sq-ink) 4%,transparent);
      --sq-accent: #ed531d;
      --sq-green: color-mix(in srgb,#159766 72%,var(--sq-ink));
      --sq-red: var(--dsw-alias-state-error-primary,#bc343e);
      color: var(--sq-ink); font-size: 14px; line-height: 1.5; padding-bottom: 12px;
      container-type: inline-size; max-width: 720px; min-width: 0;
    }
    .sailq-settings :is(header,.sq-actions,.sq-row,.sq-choose,li,.sq-welcome) { display: flex; align-items: center; gap: 10px; }
    .sailq-settings :is(.sq-row,.sq-actions) { flex-wrap: wrap; gap: 8px; }
    .sailq-settings :is(.sq-row,.sq-welcome) { justify-content: space-between; }
    .sailq-settings header { margin: 0 0 20px; }
    .sailq-settings header img { border-radius: 8px; }
    .sailq-settings h2 { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: -.02em; }
    .sailq-settings strong { font-weight: 600; }
    .sailq-settings p { margin: 8px 0 14px; font-size: 13px; color: var(--sq-muted); }
    .sailq-settings code { display: block; font: 12px/1.5 ui-monospace,monospace; color: var(--sq-muted); overflow-wrap: anywhere; }
    .sailq-settings :is(button,a,.sq-default,.sq-connected,.sq-pending strong) { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
    .sailq-settings :is(button,input,select) {
      box-sizing: border-box; max-width: 100%; border: 1px solid var(--sq-line); border-radius: 9px;
      color: inherit; background: transparent; font: inherit; padding: 9px 12px;
    }
    .sailq-settings button { font-size: 13px; cursor: pointer; line-height: 1.4; font-weight: 500; }
    .sailq-settings button:disabled { cursor: default; opacity: .55; }
    .sailq-settings button:hover:enabled { background: var(--dsw-alias-interactive-bg-hover,var(--sq-faint)); }
    .sailq-settings :is(input,button,select,a):focus-visible { outline: 2px solid var(--sq-accent); outline-offset: 2px; }
    .sailq-settings :is(.sq-text,.sq-icon,a) { padding: 5px; border: 0; font-size: 13px; color: var(--sq-muted); font-weight: 400; text-decoration: none; }
    .sailq-settings a { padding: 3px 0; gap: 3px; }
    .sailq-settings a:hover { text-decoration: underline; text-underline-offset: 3px; color: var(--sq-ink); }
    .sailq-settings .sq-icon { flex: none; width: 32px; height: 32px; border-radius: 8px; }
    .sailq-settings :is(.sq-icon,.sq-text):enabled:hover { color: var(--sq-ink); }
    .sailq-settings button.sq-remove:enabled:hover { color: var(--sq-red); }
    .sailq-settings .sq-primary { background: var(--sq-ink); color: var(--dsw-alias-bg-module-platform,white); padding: 10px 18px; font-weight: 550; }
    .sailq-settings .sq-primary:hover:enabled { background: color-mix(in srgb,var(--sq-ink) 82%,var(--sq-accent)); }
    .sailq-settings .sq-welcome { margin-bottom: 18px; }
    .sailq-settings .sq-welcome strong { font-size: 18px; letter-spacing: -.02em; }
    .sailq-settings .sq-welcome p { margin: 5px 0 0; text-wrap: pretty; }
    .sailq-settings .sq-art { display: flex; flex: 0 0 37%; color: var(--sq-accent); }
    .sailq-settings .sq-art svg { width: 20%; }
    .sailq-settings .sq-art .sq-skyline { width: 40%; color: var(--sq-ink); opacity: .36; }
    .sailq-settings .sq-providers { display: grid; gap: 10px; grid-template-columns: repeat(3,1fr); }
    .sailq-settings .sq-providers button { padding: 12px 6px; gap: 8px; font-size: 14px; font-weight: 550; }
    .sailq-settings button.sq-manual { margin: 14px auto 0; width: fit-content; display: flex; padding: 7px 12px; }
    .sailq-settings .sq-pending { padding: 16px; border: 1px solid var(--sq-line); border-radius: 12px; }
    .sailq-settings .sq-code { display: block; letter-spacing: .1em; font: 600 22px/1.4 ui-monospace,monospace; margin-bottom: 14px; }
    .sailq-settings .sq-identity { margin-bottom: 16px; flex-wrap: nowrap; }
    .sailq-settings .sq-identity strong { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 550; }
    .sailq-settings .sq-identity .sq-text { flex: none; }
    .sailq-settings .sq-avatar {
      display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; font-size: 15px; font-weight: 600;
      background: #ed531d1a; color: color-mix(in srgb,var(--sq-accent) 65%,var(--sq-ink));
    }
    .sailq-settings .sq-areas { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; margin: 0 0 22px; }
    .sailq-settings .sq-areas button:only-child { grid-column: 1 / -1; }
    .sailq-settings .sq-areas button {
      position: relative; overflow: hidden; display: block; padding: 14px 16px; text-align: left;
      font-weight: 550; font-size: 14px; border-radius: 12px; min-width: 0; overflow-wrap: anywhere; white-space: normal;
    }
    .sailq-settings .sq-areas .sq-skyline { position: absolute; bottom: -2px; right: -3px; width: 43%; max-height: 63%; opacity: .21; }
    .sailq-settings .sq-areas button[aria-pressed=true] { border-color: var(--sq-accent); background: #ed531d0a; }
    .sailq-settings .sq-areas button[aria-pressed=true] .sq-skyline { color: var(--sq-accent); opacity: .44; }
    .sailq-settings .sq-node { display: flex; align-items: center; gap: 6px; }
    .sailq-settings .sq-node small { font-weight: 400; color: var(--sq-muted); font-size: 12px; }
    .sailq-settings .sq-node .sq-check { margin-left: auto; }
    .sailq-settings .sq-check { display: grid; place-items: center; border-radius: 50%; background: var(--sq-accent); color: white; width: 16px; height: 16px; }
    .sailq-settings .sq-check svg { stroke-width: 3; }
    .sailq-settings .sq-areas code { position: relative; margin-top: 6px; white-space: normal; overflow-wrap: anywhere; }
    .sailq-settings :is(.sq-amount,.sq-placeholder) { display: block; position: relative; margin-top: 10px; line-height: 28px; overflow-wrap: anywhere; }
    .sailq-settings .sq-amount { font-size: 22px; font-weight: 600; letter-spacing: -.025em; font-variant-numeric: tabular-nums; }
    .sailq-settings :is(.sq-amount small,.sq-placeholder) { font-size: 12px; color: var(--sq-muted); font-weight: 500; letter-spacing: .01em; }
    .sailq-settings .sq-key-actions { gap: 14px; }
    .sailq-settings button.sq-new { color: var(--sq-ink); font-weight: 500; gap: 3px; }
    .sailq-settings .sq-create { padding: 14px 16px; margin-top: 8px; background: var(--sq-faint); border-radius: 12px; }
    .sailq-settings .sq-create label { font-size: 13px; font-weight: 550; }
    .sailq-settings .sq-create input { font-size: 14px; font-weight: 400; background: var(--dsw-alias-bg-module-platform); }
    .sailq-settings .sq-choose { margin-top: 8px; gap: 8px; }
    .sailq-settings .sq-choose p { flex: 1; margin: 0; }
    .sailq-settings .sq-choose select { min-width: 0; flex: 1; height: 42px; text-overflow: ellipsis; background-color: var(--dsw-alias-bg-module-platform); }
    .sailq-settings .sq-choose .sq-primary { min-height: 42px; }
    .sailq-settings .sq-pages { margin-top: 10px; font-size: 13px; color: var(--sq-muted); }
    .sailq-settings .sq-local { margin-top: 16px; }
    .sailq-settings :is(.sq-avatar,svg,.sq-default,.sq-glyph) { flex: none; }
    .sailq-settings :is(.sq-connected,.sq-count) { font-size: 12px; padding: 2px 8px; line-height: 1.4; border-radius: 20px; background: var(--sq-faint); color: var(--sq-muted); }
    .sailq-settings .sq-connected { color: var(--sq-green); background: #15976613; }
    .sailq-settings .sq-connected:before { content: ""; height: 6px; width: 6px; border-radius: 50%; background: currentColor; }
    .sailq-settings .sq-warning { border-radius: 10px; margin: 12px 0; background: var(--sq-faint); padding: 14px; }
    .sailq-settings .sq-warning p { margin-top: 0; }
    .sailq-settings :is([role=alert],.sq-danger) { color: var(--sq-red); }
    .sailq-settings form input { width: 100%; margin-top: 8px; }
    .sailq-settings .sq-models { margin-top: 24px; border-top: 1px solid var(--sq-line); padding-top: 14px; }
    .sailq-settings .sq-tools { display: flex; align-items: stretch; gap: 8px; margin: 8px 0; }
    .sailq-settings .sq-tools select { padding: 6px 8px; font-size: 13px; background-color: var(--dsw-alias-bg-module-platform); }
    .sailq-settings .sq-search { display: flex; align-items: center; position: relative; flex: 1; min-width: 0; color: var(--sq-muted); }
    .sailq-settings .sq-search svg { position: absolute; left: 12px; pointer-events: none; }
    .sailq-settings .sq-search input { width: 100%; padding: 8px 12px 8px 36px; font-size: 13px; color: var(--sq-ink); }
    .sailq-settings ul { margin: 2px 0 0; padding: 0; list-style: none; }
    .sailq-settings li { padding: 11px 0; }
    .sailq-settings li + li { border-top: 1px solid var(--sq-line); }
    .sailq-settings .sq-glyph { display: grid; place-items: center; border-radius: 10px; width: 36px; height: 36px; color: var(--sq-muted); background: var(--sq-faint); }
    .sailq-settings .sq-model { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .sailq-settings :is(.sq-price,.sq-rates,.sq-unit) { font-size: 12px; color: var(--sq-muted); }
    .sailq-settings .sq-price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 3px 12px; margin-top: 3px; }
    .sailq-settings .sq-price b { font-weight: 500; color: var(--sq-ink); font-variant-numeric: tabular-nums; }
    .sailq-settings .sq-rates summary { display: flex; gap: 5px; align-items: center; cursor: pointer; width: fit-content; max-width: 100%; }
    .sailq-settings .sq-rates summary::-webkit-details-marker { display: none; }
    .sailq-settings .sq-rates summary:hover,.sailq-settings .sq-tier { color: var(--sq-ink); }
    .sailq-settings .sq-rates[open] summary svg { transform: rotate(180deg); }
    .sailq-settings .sq-rate-table { margin-top: 6px; padding: 6px 10px; background: var(--sq-faint); border-radius: 8px; }
    .sailq-settings .sq-rate-table > span { margin: 4px 0; }
    .sailq-settings .sq-model strong { font-weight: 550; }
    .sailq-settings .sq-model-heading { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 12px; }
    .sailq-settings .sq-features { display: flex; flex-wrap: wrap; gap: 3px 7px; color: var(--sq-muted); font-size: 12px; }
    .sailq-settings .sq-features span + span:before { content: "·"; margin-right: 7px; }
    .sailq-settings .sq-features:empty { display: none; }
    .sailq-settings :is(li button,.sq-default) { padding: 7px 10px; font-size: 13px; min-width: 82px; }
    .sailq-settings :is(.sq-default,.sq-ok) { color: var(--sq-green); }
    .sailq-settings .sq-default { padding-inline: 0; gap: 4px; }
    .sailq-settings button.sq-more { display: flex; margin: 6px auto; width: fit-content; padding-inline: 12px; }
    .sailq-settings .sq-more[aria-expanded=true] svg { transform: rotate(180deg); }
    .sailq-settings .sq-areas.sq-many { max-height: 320px; overflow-y: auto; }
    .sailq-settings .sq-node .sq-check { flex-shrink: 0; }
    @container (min-width: 558px) {
      .sailq-settings .sq-many { grid-template-columns: repeat(3,minmax(0,1fr)); }
      .sailq-settings .sq-many button { padding: 12px; }
      .sailq-settings .sq-many .sq-amount { font-size: 18px; }
      .sailq-settings .sq-many .sq-skyline { max-height: 36%; opacity: .13; }
    }
    @container (min-width: 301px) and (max-width: 557px) {
      .sailq-settings .sq-many button:last-child:nth-child(odd) {
        grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px;
      }
      .sailq-settings .sq-many button:last-child:nth-child(odd) :is(.sq-amount, .sq-placeholder, code) { margin-top: 0; }
      .sailq-settings .sq-many button:last-child:nth-child(odd) .sq-amount small { display: inline; }
    }
    @container (max-width: 520px) {
      .sailq-settings .sq-areas .sq-skyline,.sailq-settings .sq-node small { display: none; }
      .sailq-settings .sq-amount { font-size: 19px; }
      .sailq-settings .sq-providers { gap: 6px; }
      .sailq-settings .sq-art { flex-basis: 34%; }
    }
    @container (max-width: 410px) {
      .sailq-settings .sq-tools { flex-direction: column; }
      .sailq-settings .sq-search { flex: auto; }
      .sailq-settings .sq-art,.sailq-settings .sq-glyph { display: none; }
      .sailq-settings .sq-areas { gap: 8px; }
      .sailq-settings .sq-areas button { padding: 12px 10px; }
      .sailq-settings .sq-amount { font-size: 17px; line-height: 22px; }
      .sailq-settings .sq-amount small { display: block; }
      .sailq-settings .sq-choose { flex-wrap: wrap; }
      .sailq-settings .sq-choose select { flex-basis: 72%; }
      .sailq-settings .sq-choose .sq-primary { flex: 1 0 74%; order: 1; }
      .sailq-settings .sq-providers button { font-size: 13px; gap: 5px; }
    }
    @container (max-width: 300px) {
      .sailq-settings .sq-areas,.sailq-settings .sq-providers { grid-template-columns: 1fr; }
      .sailq-settings .sq-amount small { display: inline; }
      .sailq-settings li { flex-wrap: wrap; }
      .sailq-settings .sq-model { flex-basis: 140px; }
    }
  ` } } }),
})
