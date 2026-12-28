# SailQ API for DeepSeek Harness

在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 中登录一次 SailQ，即可访问当前和今后开通的所有节点，查看各节点的余额，创建或选择 API Key。插件会自动加载密钥可用的聊天模型，并显示该节点的公开价格。

## 安装

适用于 DeepSeek Harness 0.4 系列，已在 0.4.0-rc.1 的 Web 和 Headless 环境验证。无需自行编译或运行代理。

### 直接安装

桌面版或 Web 打开 **插件 → 添加插件**，将下面的地址粘贴到「包名或地址」，点击 **安装** 并启用 SailQ API。

```text
https://github.com/donyugroup/dsh-sailq-api/releases/download/v0.6.0/dsh-sailq-api-0.6.0.tgz
```

也可从 [GitHub Releases](https://github.com/donyugroup/dsh-sailq-api/releases/tag/v0.6.0) 下载安装包和 SHA-256 校验文件，在同一输入框中粘贴安装包的绝对路径。远程 Web 请将文件放在运行 DSH 的主机上。桌面版与 Web 使用独立的插件目录。

### 在插件市场中安装

打开 **插件 → 实验性插件 → 自定义插件索引**，启用后进入 **发现 → 添加索引源**，粘贴 SailQ 的[插件索引](https://raw.githubusercontent.com/donyugroup/dsh-sailq-api/main/index.json)。

```text
https://raw.githubusercontent.com/donyugroup/dsh-sailq-api/main/index.json
```

在「发现」中搜索 **SailQ API**，核对来源为 `donyugroup/dsh-sailq-api`，点击 **安装** 并启用。索引使用固定的 Git 提交，详见 [DSH 插件索引说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.zh.md)。

### 终端安装到 Web

```sh
dsh plugin --profile web add "https://github.com/donyugroup/dsh-sailq-api/releases/download/v0.6.0/dsh-sailq-api-0.6.0.tgz"
dsh web
```

如果 Web 已在运行，重启原来的实例即可。此版本由 GitHub Releases 分发，安装时请使用完整地址。

> **从旧版升级**　v0.3–0.5 已保存的密钥和新加坡、中国双节点授权继续有效。首次选择标注「待授权」的新节点时，点击 **更新授权**，用同一账号在 SailQ 确认一次新的范围。官网已有登录会话时可直接确认。取消或拒绝后仍可使用原有连接。v0.2 的单节点授权也需更新，新授权生效后才会清除旧授权。

## 连接和使用

1. 打开插件详情页的 **设置**，或进入 **设置 → SailQ**。
2. 点击 **Google**、**邮箱** 或 **GitHub**，在浏览器中登录 SailQ。浏览器已有会话时会直接显示授权页。若新窗口被拦截，点击 **在浏览器中继续登录**。
3. 在官网确认账号、节点与密钥的授权范围，以及两边显示的核对码。仅在自己发起请求且核对码一致时点击 **允许连接**。请求 10 分钟内有效。
4. 返回 Harness 即可查看各节点的余额。点击节点卡片，选择已有的 API Key，再点击 **使用此 Key**。切换节点无需重复登录。
5. 如果没有可用的 Key，点击 **创建 Key**，确认节点和名称后点 **创建并连接**。验证时仅获取模型列表。原有连接会在新密钥验证通过后替换。若服务端暂未提供创建功能，使用 **管理密钥** 在控制台创建，返回插件会自动刷新。
6. 验证通过后，在会话下方的模型菜单里选择对应 **SailQ · 节点名** 下的模型。也可点击 **设为默认**，让新会话使用它。

<p><img src="docs/connect.png" width="500" alt="SailQ 登录入口和手动填写选项"></p>
<p><img src="docs/account.png" width="500" alt="登录后查看工作区可用余额并选择已有的 API Key"></p>

<p><img src="docs/create.png" width="500" alt="在选定的节点创建并连接 API Key"></p>

**新建密钥**　名称默认是 `DeepSeek Harness`，可使用 1–32 个英文字母、数字、空格、下划线、点或短横线，以字母或数字开头。创建使用 SailQ 的标准密钥策略，长期有效，共享当前节点的账户余额，不另设密钥额度。创建不会开通新节点。若创建成功但验证失败，请在列表里重试连接。提交结果不明确时，先刷新列表，或在未修改的原表单中重试以复用请求编号。

**手动接入**　未登录时选择 **手动填写 API Key**，选择节点，粘贴完整密钥并点击 **验证并连接**。已配置密钥时可点 **更换密钥**。登录后隐藏手动填写入口。

**余额和使用费用**　余额来自各节点的钱包，按每个节点返回的额度和换算比例分别显示。其他节点的余额在后台分批读取，加载失败时不影响当前节点选 Key。连接验证只读取模型列表，不发送对话。模型调用和 Harness 的辅助请求可能产生费用。

**模型价格**　币种跟随当前节点，例如新加坡使用 USD，中国使用 CNY。输入、输出、缓存命中和缓存写入价均按每百万 tokens 显示，按次收费的模型单独列出每次请求价格。点击带箭头的价格行可查看其他档位和下次变价时间。若节点配置、币种或目录无法核对，显示「暂无报价」。价格来自节点公开目录，实际费用以 SailQ 账单为准。

<p><img src="docs/models.png" width="500" alt="多节点余额与模型搜索、能力筛选"></p>

[深色模式](docs/models-dark.png) · [窄屏布局](docs/mobile.png)。截图来自 DSH Web 隔离测试环境，使用模拟账号、余额和模型。「美西」仅为测试节点，实际可用节点请以 SailQ 返回的目录为准。插件跟随 DSH 显示中文或英文。

## 节点发现与切换

插件启动时从 [SailQ 公共配置](https://sailq.ai/api/v1/config) 读取节点。打开设置时会复用 30 秒内的目录，点击账号旁的 **刷新节点、余额和密钥** 可立即重新获取。新增节点无需更新插件。节点下线后会撤下对应的模型，保留本地凭证。暂时无法读取目录时沿用本次运行中上次验证通过的列表，冷启动时回退到下表的两个兼容节点，并在设置页提示重试。

节点代码决定提供商 ID 和凭证名。例如测试节点 `us-west` 映射到 `sailq-us-west` 和 `SAILQ_US_WEST_API_KEY`。凭证名把代码转为大写并将短横线替换为下划线。插件仅接受 SailQ 目录下发的 `*.sailq.ai` 和 `*.sailq.cn` HTTPS 网关，路径为 `/v1`。其他域名需要先更新插件的域名限制。

| 工作区 | 控制台 | 网关 | DSH 提供商 ID | 凭证名 |
| --- | --- | --- | --- | --- |
| 新加坡 · USD | [管理密钥](https://sailq.ai/console/keys?region=sg) | `https://sg.sailq.ai/v1` | `sailq-sg` | `SAILQ_SG_API_KEY` |
| 中国 · CNY | [管理密钥](https://sailq.ai/console/keys?region=cn) | `https://api.sailq.cn/v1` | `sailq-cn` | `SAILQ_CN_API_KEY` |

多个工作区可以同时连接。插件按区域使用独立的凭证名，不读取未指定区域的 `SAILQ_API_KEY`，请求失败时不会跨区重试。已有的手动 `sailq` 配置可以保留。

## 账号授权与退出

- 登录在 SailQ 官网完成，插件不会接收网站密码、浏览器 Cookie 或第三方 OAuth 令牌。授权范围包括账号邮箱、所有已开通节点的余额、密钥列表和可用密钥读取权限。新版授权页会明确说明创建权限。插件在点击 **使用此 Key**、**切换密钥** 或 **创建并连接** 时获取密钥，验证成功才保存。设置页只显示密钥名称、编号和脱敏信息。
- 授权凭据和所选 Key 保存在运行 Harness 的主机上。使用远程 Web 时，请确认你信任该主机和管理员。所有已开通的节点共用一份登录凭据。每个节点按自己的网关返回余额和 Key，未开通的节点只显示提示，插件不会自动开户。
- 在插件中点 **退出登录** 会同时退出所有节点，并清除通过本次授权连接且仍在使用的本地密钥。独立配置的密钥和环境变量会保留。若离线退出，插件只能清除本地凭据，服务端授权会随官网登录会话失效。
- 在官网退出或登录会话过期后，查看余额和重新选 Key 需再次登录。已经保存的 API Key 可独立使用，需彻底停用时请在 SailQ 控制台吊销。

## 模型和凭证

- 默认模型排在列表首位。超过 3 个模型时可按名称或 ID 搜索，也可筛选图片输入、思考或至少 128K 上下文。点击 **显示全部** 可浏览完整列表。悬停在上下文和思考标签上可查看精确的 token 数和可选档位。
- 插件只显示当前已注册模型的已知能力。模型列表使用网关和公共目录返回的上下文长度，不将备用值作为模型规格。新会话的默认模型由用户选择，切换节点不会更改它。
- 重新打开设置时优先展示默认模型所在的已连接节点。登录选中的密钥会记住所在页码，下次打开该节点时自动定位。若原页已空，则返回第一页。
- 可用模型来自对应网关的 `GET /v1/models`，只纳入适合 OpenAI Chat Completions 的模型。插件同时读取 `https://sailq.ai/api/v1/models?region=<节点代码>` 补充名称、输入类型和容量。该公共请求不带密钥，也不会新增 Key 无权访问的模型。
- 推理由 DSH 自带的 pi-ai 适配器处理，支持流式回复和工具调用。图片输入与推理档位随模型能力显示。无法确定推理参数时不添加档位。没有容量数据时，插件采用 32,768 上下文和 8,192 输出的保守默认值。
- 启动时自动读取目录。权限变化后点击 **刷新模型**。同一密钥遇到临时网络故障时保留本次运行已加载的模型，收到 401、403 或空目录时撤下该区模型。
- 界面保存的 Key 由 DSH 凭证服务管理。默认保存在 `$DSH_HOME/.credentials.yaml`。此文件含明文 API Key 和登录授权凭据，切勿共享、上传或提交到 Git。请勿将 Key 放进项目、截图、对话或问题报告。
- **更换密钥** 会先校验新 Key，失败时旧 Key 继续可用。**移除密钥** 只删除 DSH 保存的值。若提供了同名环境变量，DSH 仍可使用它。彻底停用密钥需在对应的 SailQ 控制台撤销。
- 如需卸载，请先切换到其他默认模型，退出 SailQ 账号并按需移除手动密钥，再从插件页卸载。Web 终端可执行 `dsh plugin --profile web remove dsh-sailq-api`。

## Headless

Headless 使用独立 profile。请通过启动环境提供相应的节点凭证。以下示例假设已设置 `SAILQ_SG_API_KEY`，并已确认该 Key 支持示例模型。使用中国区时，同时更换凭证名和提供商 ID。

```sh
dsh plugin --profile headless add "https://github.com/donyugroup/dsh-sailq-api/releases/download/v0.6.0/dsh-sailq-api-0.6.0.tgz"
cat > sailq-model.yml <<'YAML'
- id: agent-default-model
  config:
    provider: sailq-sg
    model: deepseek/deepseek-v4-pro
YAML
dsh headless --patch ./sailq-model.yml "只回复 OK"
```

## 开发与验证

```sh
npm pack                     # 在项目根目录生成本地安装包
npm test                     # 账号授权、区域隔离、模型映射和错误处理
npm run test:dsh             # 需 dsh，验证打包、安装、卸载和三个模拟节点的流式请求
npm ci
npx playwright install chromium
npm run test:web             # 验证动态节点、余额、创建与切换 Key、价格、筛选、授权升级、退出、重启和对话
npm run test:web -- --screenshots  # 同时更新 docs 下的界面截图
```

集成测试创建临时 `DSH_HOME`，使用测试插件模拟 SailQ，结束后清理。测试插件和测试数据不会进入发行包。测试无需真实密钥，不覆盖生产推理和计费。

### 服务端配套

先发布 SailQ 的授权页和区域接口，再分发插件。账号操作由 Harness 主机访问 `https://sailq.ai/api/v1/harness/` 下的 `start`、`account`、`select`、`create` 和 `disconnect`。请求携带 `shared: true`、`region` 查询参数和 `X-SailQ-Region`，客户端校验响应区域。仅官网用浏览器会话调用 `authorize` 确认授权。Headless 继续使用环境变量。

- v0.6 从公开配置的 `regions.items` 获取节点。当 `harnessAllRegions: true` 时，新授权使用 `scope=all`，请求同时传递 `shared: true` 和 `allRegions: true`。后台余额请求使用 `walletOnly: true`，仅在选中节点读取密钥列表。开户政策 `allowNewWorkspaces` 不影响已开通用户的访问。未升级的服务继续使用 `scope=sg-cn`，旧授权不会自动扩大范围。
- v0.5 新增 `allowKeyCreation` 授权和 `canCreateKeys` 能力标记。未返回标记时隐藏创建入口，旧授权为 `false` 时在用户申请创建后才引导补充授权。创建请求携带 `Idempotency-Key`，完整密钥只在 SailQ 与 Harness 主机间传递。
- 价格读取公开的 `/api/v1/models` 和 `/api/v1/config`，不携带用户凭据。按网关每美元 500,000 单位和节点返回的 `quotaPerCurrencyUnit` 换算，只使用已生效的对客费率。设置页在变价时刷新，常规刷新间隔为 5 分钟。

交互参考 [DSH Codex Subscription](https://github.com/WSL043/dsh-codex-subscription)。
