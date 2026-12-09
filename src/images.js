// 生图：默认走本机 Qwen-Image（免费），可选 OpenAI 兼容平台接口。
import { lookup as dnsLookup } from 'node:dns/promises'
import { BlockList, isIP } from 'node:net'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { readFile } from 'node:fs/promises'

import { VISUAL_STYLES } from './script.js'

function trimSlash(value) {
  return String(value ?? '').replace(/\/+$/, '')
}

const CHINA_MAP = /中国地图|中国版图|中华人民共和国地图/

/**
 * 中国地图类画面补一句完整版图约束。
 * 生图模型默认只画大陆和海南，容易漏掉台湾和南海诸岛；
 * 已经写明「台湾」的提示词不重复追加。
 */
export function withCompleteChinaMap(prompt) {
  const text = String(prompt ?? '')
  if (!CHINA_MAP.test(text) || /台湾/.test(text)) return text
  return `${text}\nMap: 完整中国版图，包含台湾岛、海南岛和南海诸岛；台湾岛在东南沿海、与福建省隔海相望`
}

const ASPECT_FALLBACK = 'vertical 9:16 composition'

/**
 * 由生图宽高算画幅短语。以前画幅写死在各风格后缀里，横屏项目只能靠改源码。
 * 容差留给常见近似值（1024×1792 与 1080×1920 都是 9:16）。
 */
export function aspectPhrase(width, height) {
  const w = Number(width)
  const h = Number(height)
  if (!(w > 0) || !(h > 0)) return ASPECT_FALLBACK
  const ratio = w / h
  const near = (target, tol = 0.03) => Math.abs(ratio - target) <= tol
  if (near(9 / 16)) return ASPECT_FALLBACK
  if (near(16 / 9)) return 'wide 16:9 framing'
  if (near(1)) return 'square 1:1 composition'
  if (near(4 / 3)) return 'landscape 4:3 composition'
  if (near(3 / 4)) return 'portrait 3:4 composition'
  if (near(21 / 9)) return 'ultrawide 21:9 composition'
  return ratio < 1 ? `vertical ${w}x${h} composition` : `landscape ${w}x${h} composition`
}

/**
 * 拼最终画面提示词。宽高可以省略，省略时按历史默认的竖屏处理。
 * 画幅统一放在最后一个独立字段，避免风格后缀里写死的画幅与请求尺寸互相打架。
 */
export function buildPrompt(content, styleId, { width, height } = {}) {
  return composePrompt({ body: content }, styleId, { width, height })
}

/**
 * 六段式拼装：风格 / 光 / 骨架 / 主体 / 背景 / 正文 + 画幅。
 *
 * 为什么分段而不是拼成一句：模型对长提示词的注意力会衰减，段首才是真正被读到的地方。
 * 实测（WW2 解说复刻，7 个镜头）里，光和骨架两段缺失是画面失控的主因——
 * 不写光就是平均光，不写地平线和占比，主体就撑满画面。
 *
 * spec: { body, lighting, frame, subject, background }
 */
export function composePrompt(spec, styleId, { width, height } = {}) {
  const src = typeof spec === 'string' ? { body: spec } : (spec ?? {})
  const style = VISUAL_STYLES[styleId] ?? VISUAL_STYLES.cinematic
  // 保留结构化正文的换行：字段边界本身就是提示词的一部分，压成一行会让
  // 「50mm Subject:」「Light: … Consistency:」粘在一起，动作更难被读到。
  const body = String(src.body ?? '').trim().replace(/\n{3,}/g, '\n\n')
  const blocks = [style.suffix]
  if (src.lighting) blocks.push(`Lighting: ${String(src.lighting).trim()}`)
  if (src.frame) blocks.push(`Frame: ${String(src.frame).trim()}`)
  if (src.subject) blocks.push(`Subject: ${String(src.subject).trim()}`)
  if (src.background) blocks.push(`Background: ${String(src.background).trim()}`)
  if (body) blocks.push(body)
  // 插画风格在尾部再压一次：模型对长提示词的注意力衰减，风格只放开头会被
  // 「木地板/吊灯/窗光」这类内容细节盖过去，画出半写实背景。
  if (style.lock) blocks.push(style.lock)
  // 画风只负责媒介与质感，画幅始终按实际请求尺寸追加，横竖屏共用同一套风格。
  blocks.push(`Aspect: ${aspectPhrase(width, height)}`)
  return blocks.join('\n\n')
}

/** MiniMax 原生接口的 prompt 上限（官方 1500 字符，超了整个请求直接 400）。 */
const MINIMAX_PROMPT_MAX = 1500

/**
 * MiniMax 原生通道的 prompt 截断。
 *
 * 统一提示词结构是：风格 → Lighting/Frame/Subject/Background/正文 → Aspect。
 * 截断时把风格和画幅视为不可丢的边界，再把剩余预算分给中间各段。
 * 多段提示词会先给每段保留一段可读内容，而不是只留下 Lighting 后把其余字段全砍掉。
 */
export function truncatePrompt(prompt, suffix, max = MINIMAX_PROMPT_MAX) {
  const text = String(prompt ?? '').trim()
  if (text.length <= max) return text
  const tail = String(suffix ?? '').trim()
  let middle = text

  // 风格只允许出现一次，且固定在输出最前面。
  if (tail) {
    const at = middle.indexOf(tail)
    if (at >= 0) middle = `${middle.slice(0, at)}${middle.slice(at + tail.length)}`
  }

  // Aspect 是新增的结构化尾字段；兼容旧的尾部画幅短语。
  let aspect = ''
  const aspectLine = middle.match(/(?:^|\n\n)Aspect:\s*([^\n]+)\s*$/i)
  if (aspectLine) {
    aspect = `Aspect: ${aspectLine[1].trim()}`
    middle = middle.slice(0, aspectLine.index).trim()
  } else {
    const oldAspect = middle.match(/(?:^|[,.\s])((?:vertical 9:16 composition|wide 16:9 (?:cinematic )?framing|square 1:1 composition|landscape 4:3 composition|portrait 3:4 composition|ultrawide 21:9 cinematic framing|(?:vertical|landscape) \d+x\d+ composition))\s*$/i)
    if (oldAspect) {
      aspect = `Aspect: ${oldAspect[1]}`
      middle = middle.slice(0, oldAspect.index).replace(/[.。；;，,\s]+$/, '')
    }
  }
  middle = middle.replace(/\n{3,}/g, '\n\n').trim()

  const pinParts = [tail, aspect].filter(Boolean)
  const pinLength = pinParts.reduce((sum, part) => sum + part.length, 0) + Math.max(0, pinParts.length - 1) * 2
  const budget = Math.max(0, max - pinLength - (pinParts.length && middle ? 2 : 0))
  if (!pinParts.length) return text.slice(0, max)
  if (budget <= 0) return pinParts.join('\n\n').slice(0, max)

  const blocks = middle.split(/\n{2,}/).filter(Boolean)
  let kept = middle
  if (middle.length > budget) {
    if (blocks.length <= 1) {
      kept = middle.slice(0, budget).trimEnd()
    } else {
      const separators = (blocks.length - 1) * 2
      const available = Math.max(0, budget - separators)
      let used = 0
      let remaining = blocks.reduce((sum, block) => sum + block.length, 0)
      kept = blocks.map((block, index) => {
        const left = Math.max(0, available - used)
        const remainingBlocks = blocks.length - index
        // 比例份额按「剩余预算 × 本块占剩余块的比例」算：前面短块多吃的部分不能再按原预算
        // 重复分配，否则最后一块只剩 1 个字也追不回，拼回去反而超过 max（MiniMax 直接 400）。
        const proportional = Math.floor(left * block.length / remaining)
        const reserve = Math.floor(left / remainingBlocks)
        const want = index === blocks.length - 1 ? left : Math.max(proportional, reserve)
        const size = Math.max(0, Math.min(block.length, want, left))
        used += size
        remaining -= block.length
        return size > 0 ? block.slice(0, size).trimEnd() : ''
      }).filter(Boolean).join('\n\n')
    }
  }

  const parts = []
  if (tail) parts.push(tail)
  if (kept) parts.push(kept)
  if (aspect) parts.push(aspect)
  return parts.join('\n\n')
}

/**
 * 带超时的请求。外层传进来的 signal（用户点「停止」）也要能立刻中断，
 * 否则出图要等满 300 秒，界面上的停止按钮等于没用。
 */
function combineSignals(a, b) {
  if (typeof AbortSignal.any === 'function') return AbortSignal.any([a, b])
  // 老一点的 Node 没有 AbortSignal.any：手动跟随任一信号
  const controller = new AbortController()
  for (const source of [a, b]) {
    if (source.aborted) { controller.abort(); break }
    source.addEventListener('abort', () => controller.abort(), { once: true })
  }
  return controller.signal
}

async function withTimeout(fn, ms, label, outer) {
  const timeout = AbortSignal.timeout(ms)
  const signal = outer ? combineSignals(outer, timeout) : timeout
  try {
    return await fn(signal, label)
  } catch (err) {
    if (outer?.aborted) throw new Error(`${label}已停止`)
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new Error(`${label}超时（${Math.round(ms / 1000)} 秒）`)
    }
    throw err
  }
}

/** 生图尺寸统一夹到合法区间，避免把 0 或 9999 直接发给服务端。 */
export function clampImageSize(value, fallback) {
  const n = Math.round(Number(value) || fallback)
  return Math.max(512, Math.min(2048, n))
}

/** 把各家五花八门的报错翻成人话，并说清下一步该干什么。 */
function describeFailure(status, raw, endpoint) {
  const local = /^https?:\/\/(127\.0\.0\.1|localhost)/i.test(String(endpoint ?? ''))
  let message = ''
  try {
    const parsed = JSON.parse(raw)
    message = parsed?.error?.message || parsed?.message || ''
  } catch {
    message = String(raw ?? '').slice(0, 160)
  }
  if (status === 503 && /comfy|不可达|unreachable/i.test(message)) {
    return `本机生图模型没启动：${message}。到 Gen Studio 控制台（127.0.0.1:8090）启动 Qwen-Image，或在设置里换成平台通道。`
  }
  if (status === 401 || status === 403) {
    return `生图密钥被拒绝（HTTP ${status}），地址是通的：${message || '换一个 key 试试'}`
  }
  if (status === 404) {
    return `生图路径不对（HTTP 404），地址要填到 /v1 为止：${message}`
  }
  if (status === 429) return `生图通道限流（HTTP 429）：${message}`
  if (status >= 500) {
    return local
      ? `本机生图服务出错（HTTP ${status}）：${message || '看 Gen Studio 的状态页'}`
      : `生图服务出错（HTTP ${status}）：${message || raw.slice(0, 120)}`
  }
  return `生图失败（HTTP ${status}）：${message || raw.slice(0, 160)}`
}

/**
 * 连接层失败（fetch 抛 TypeError: fetch failed）没有 HTTP 状态码，真实原因
 * 藏在 err.cause.code 里。原样往上抛，界面只剩「fetch failed」，用户不知道
 * 是服务没起、网络断了还是地址填错。这里翻成能直接照做的话。
 */
const TRANSPORT_HINTS = {
  ECONNREFUSED: '本机生图服务没有在监听这个端口',
  ECONNRESET: '连接被服务端重置',
  ETIMEDOUT: '连接超时',
  ENOTFOUND: '生图地址的域名解析失败',
  EAI_AGAIN: '域名解析超时',
  EPIPE: '连接被对端关闭',
  EHOSTUNREACH: '主机不可达',
  ENETUNREACH: '网络不可达',
  UND_ERR_CONNECT_TIMEOUT: '连接超时',
  UND_ERR_SOCKET: '连接被服务端关闭',
}

export function describeTransportError(err, endpoint) {
  const cause = err?.cause
  const code = String(cause?.code ?? err?.code ?? '').toUpperCase()
  const text = [
    err?.message,
    cause?.message,
    code,
  ].filter(Boolean).join(' ')
  if (!/fetch failed|socket hang up|other side closed|ECONN|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE|EHOSTUNREACH|ENETUNREACH|UND_ERR/i.test(text)) return null
  const detail = String(cause?.message || err?.message || code || '未知网络错误').slice(0, 160)
  const hint = TRANSPORT_HINTS[code] ?? '网络连接失败'
  const local = isLocalEndpoint(endpoint)
  if (local) {
    return `${hint}（${detail}）。本机生图服务 ${trimSlash(endpoint)} 不可达：先在 Gen Studio 控制台（127.0.0.1:8090）或 serve_api.sh 启动 Qwen-Image，再点「补缺图」；也可以在设置里换成平台通道。`
  }
  return `${hint}：连不上生图服务 ${trimSlash(endpoint)}（${detail}）。确认服务在跑、地址和网络可达后，再点「补缺图」。`
}

function isLocalEndpoint(endpoint) {
  return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::|\/|$)/i.test(String(endpoint ?? ''))
}

const PRIVATE_NETWORKS = new BlockList()
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
]) PRIVATE_NETWORKS.addSubnet(network, prefix, 'ipv4')
for (const [network, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['::', 96], // IPv4-compatible 与 IPv4-mapped
  ['64:ff9b::', 96], // NAT64
  ['64:ff9b:1::', 48], // 本地 NAT64
  ['2001::', 32], // Teredo
  ['2002::', 16], // 6to4
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
  ['2001:db8::', 32],
]) PRIVATE_NETWORKS.addSubnet(network, prefix, 'ipv6')

/** 本机、私网、链路本地、保留地址和云元数据段都不允许由公网生图服务回连。 */
export function isPrivateAddress(address) {
  let ip = String(address ?? '').trim().toLowerCase()
  if (ip.startsWith('[') && ip.endsWith(']')) ip = ip.slice(1, -1)
  if (ip.startsWith('::ffff:')) {
    const tail = ip.slice(7)
    const mapped = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(tail)
    if (mapped) {
      const high = Number.parseInt(mapped[1], 16)
      const low = Number.parseInt(mapped[2], 16)
      ip = [high >> 8, high & 255, low >> 8, low & 255].join('.')
    } else {
      ip = tail
    }
  }
  const family = isIP(ip)
  if (family === 4) return PRIVATE_NETWORKS.check(ip, 'ipv4')
  if (family === 6) return PRIVATE_NETWORKS.check(ip, 'ipv6')
  return false
}

async function resolveImageTarget(rawUrl, { allowPrivate, lookup = dnsLookup }) {
  const url = new URL(String(rawUrl))
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`生图返回了不支持的图片地址协议：${url.protocol}`)
  }
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host)) {
    if (!allowPrivate && isPrivateAddress(host)) throw new Error('生图服务返回了本机或私网图片地址，已拒绝下载')
    return { url, pinned: { address: host, family: isIP(host) } }
  }
  let rows
  try {
    rows = await lookup(host, { all: true, verbatim: true })
  } catch {
    throw new Error(`无法解析生图返回的图片域名：${host}`)
  }
  if (!Array.isArray(rows) || !rows.length) throw new Error(`生图返回的图片域名没有可用地址：${host}`)
  if (!allowPrivate && rows.some(row => isPrivateAddress(row?.address))) {
    throw new Error('生图服务返回的图片域名解析到本机或私网，已拒绝下载')
  }
  const picked = rows[0]
  return {
    url,
    pinned: {
      address: picked.address,
      family: Number(picked.family) || isIP(picked.address),
    },
  }
}

/**
 * 下载图片字节时把 TCP 目标固定到已经校验的 IP。
 * 只校验 DNS 后再交给 fetch，会在第二次解析时留下 DNS rebinding 窗口。
 */
export function requestPinnedImage(target, pinned, { signal, maxBytes = 25 * 1024 * 1024 } = {}) {
  const url = target instanceof URL ? target : new URL(target)
  return new Promise((resolve, reject) => {
    const transport = url.protocol === 'https:' ? httpsRequest : httpRequest
    const hostname = url.hostname.replace(/^\[|\]$/g, '')
    const request = transport({
      protocol: url.protocol,
      hostname,
      port: url.port || undefined,
      path: `${url.pathname}${url.search}`,
      method: 'GET',
      headers: { accept: 'image/*', 'accept-encoding': 'identity' },
      servername: url.protocol === 'https:' ? hostname : undefined,
      signal,
      lookup: (_host, options, callback) => {
        if (options?.all) callback(null, [{ address: pinned.address, family: pinned.family }])
        else callback(null, pinned.address, pinned.family)
      },
    }, response => {
      const status = Number(response.statusCode) || 0
      const headers = response.headers ?? {}
      if ([301, 302, 303, 307, 308].includes(status)) {
        response.resume()
        resolve({ status, location: headers.location || '', buffer: Buffer.alloc(0) })
        return
      }
      const declared = Number(headers['content-length'])
      if (Number.isFinite(declared) && declared > maxBytes) {
        response.destroy()
        reject(new Error(`生图结果超过 ${Math.round(maxBytes / 1024 / 1024)}MB 上限`))
        return
      }
      const chunks = []
      let total = 0
      response.on('data', chunk => {
        const buffer = Buffer.from(chunk)
        total += buffer.length
        if (total > maxBytes) {
          response.destroy()
          reject(new Error(`生图结果超过 ${Math.round(maxBytes / 1024 / 1024)}MB 上限`))
          return
        }
        chunks.push(buffer)
      })
      response.on('end', () => resolve({ status, location: '', buffer: Buffer.concat(chunks) }))
      response.on('error', reject)
    })
    request.on('error', reject)
    request.end()
  })
}

/**
 * 下载平台生图返回的 URL。重定向逐跳重新校验，响应体有上限。
 * 只有用户明确配置的本机服务允许回连私网，公网平台不能借这个入口探测 Host 网络。
 */
export async function downloadImageUrl(rawUrl, {
  signal,
  allowPrivate = false,
  lookup = dnsLookup,
  requestImpl = requestPinnedImage,
  maxBytes = 25 * 1024 * 1024,
  maxRedirects = 5,
} = {}) {
  let current = await resolveImageTarget(rawUrl, { allowPrivate, lookup })
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const res = await requestImpl(current.url, current.pinned, { signal, maxBytes })
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      if (hop === maxRedirects) throw new Error('生图图片地址重定向次数过多')
      const location = res.location
      if (!location) throw new Error(`生图图片地址重定向缺少 location（HTTP ${res.status}）`)
      current = await resolveImageTarget(new URL(location, current.url), { allowPrivate, lookup })
      continue
    }
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`生图返回了图片地址，但下载失败（HTTP ${res.status}）`)
    }
    if (res.buffer?.length) {
      if (res.buffer.length > maxBytes) throw new Error(`生图结果超过 ${Math.round(maxBytes / 1024 / 1024)}MB 上限`)
      return res.buffer
    }
    throw new Error('生图返回的图片地址下载回来是空的')
  }
  throw new Error('生图图片地址重定向次数过多')
}

/**
 * 在可用模型列表里找最接近的那个。
 * 只做「忽略大小写」这一种纠正：模型名的大小写普遍没语义，但确实有些平台
 * 对驼峰敏感（MiniMax-H3-Image），所以只在找不到原名时才退一步猜。
 */
export function matchModelName(available, wanted) {
  const list = Array.isArray(available) ? available.filter(id => typeof id === 'string' && id) : []
  const target = String(wanted ?? '').trim()
  if (!target) return null
  if (list.includes(target)) return target
  const lower = target.toLowerCase()
  return list.find(id => id.toLowerCase() === lower) ?? null
}

/** 拉一次 /v1/models，给「模型名写错」时兜底用。失败返回空数组，不抛。 */
async function listModels(endpoint, key, signal) {
  const timeout = AbortSignal.timeout(15_000)
  try {
    const res = await fetch(`${trimSlash(endpoint)}/models`, {
      headers: key ? { authorization: `Bearer ${key}` } : {},
      signal: signal ? combineSignals(signal, timeout) : timeout,
    })
    if (!res.ok) return []
    const parsed = await res.json()
    return Array.isArray(parsed?.data) ? parsed.data.map(row => row?.id).filter(Boolean) : []
  } catch (err) {
    if (signal?.aborted) {
      const stopped = new Error('模型列表查询已停止')
      stopped.name = 'AbortError'
      throw stopped
    }
    return []
  }
}

async function generatePlatform({ endpoint, key, model, prompt, width, height, seed, signal, plainFormat = false }) {
  // 本机自建服务免密钥；平台通道必须填 key
  if (!key && !isLocalEndpoint(endpoint)) throw new Error('还没有配置平台生图密钥')
  // 读 body 也要算进超时：b64 大图有上百 KB，卡在读取阶段时只包住建连是没用的
  const { response, raw } = await withTimeout(
    async signal => {
      const hit = await fetch(`${trimSlash(endpoint)}/images/generations`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
        // b64_json 省掉一次下载往返；不传就按标准的 url 默认走。
        // 严格校验参数的服务会拒绝未知字段，那种情况由下面的重试兜住。
        body: JSON.stringify({
          model,
          prompt,
          size: `${width}x${height}`,
          ...(plainFormat ? {} : { response_format: 'b64_json' }),
          // seed 只在明确传入时才发：严格校验的服务会因未知字段直接 400
          ...(Number.isInteger(seed) ? { seed } : {}),
          n: 1,
        }),
        signal,
      })
      return { response: hit, raw: await hit.text() }
    },
    300_000,
    '平台生图',
    signal,
  )
  if (!response.ok) {
    // 服务不认识 response_format：去掉这个可选参数，按标准默认（url）再要一次
    if (!plainFormat && /response_format|unknown (field|parameter)|extra (field|input)|invalid (field|parameter)/i.test(raw)) {
      return generatePlatform({ endpoint, key, model, prompt, width, height, seed, signal, plainFormat: true })
    }
    // 模型名大小写写错是最常见的一类：拉一次模型列表，纠正得了就重试一次
    const looksLikeModel = response.status === 404 || /model/i.test(raw)
    if (looksLikeModel) {
      const fixed = matchModelName(await listModels(endpoint, key, signal), model)
      if (fixed && fixed !== model) {
        return generatePlatform({ endpoint, key, model: fixed, prompt, width, height, seed, signal })
      }
    }
    throw new Error(describeFailure(response.status, raw, endpoint))
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('平台生图返回的不是 JSON')
  }
  const b64 = parsed?.data?.[0]?.b64_json
  if (typeof b64 === 'string' && b64) return Buffer.from(b64, 'base64')
  // 本机自建服务（ComfyUI 之类包一层）常常不认 response_format，只回一个 url。
  // 这种情况不能当失败——把图下载下来就行。
  const url = parsed?.data?.[0]?.url
  if (typeof url === 'string' && /^https?:\/\//.test(url)) {
    return withTimeout(
      current => downloadImageUrl(url, { signal: current, allowPrivate: isLocalEndpoint(endpoint) }),
      60_000,
      '下载生图结果',
      signal,
    )
  }
  throw new Error('平台生图没有返回图片数据（既没有 b64_json 也没有 url）')
}

/** image-01 系列只活在 MiniMax 原生接口上，OpenAI 兼容入口不认它。 */
const MINIMAX_NATIVE_MODEL = /^image-01(-live)?$/i

export function isMinimaxNativeModel(model) {
  return MINIMAX_NATIVE_MODEL.test(String(model ?? '').trim())
}

/**
 * MiniMax 原生接口 POST /v1/image_generation（下划线，不是 /images/generations）。
 * 只有这条能吃 image-01，也正是它便宜的原因：固定 ¥0.025/张，与分辨率无关。
 * 请求体认 width/height（512–2048，8 的倍数），响应在 data.image_base64[] 里。
 */
async function generateMinimaxNative({ endpoint, key, model, prompt, suffix, width, height, signal }) {
  if (!key) throw new Error('还没有配置平台生图密钥')
  const { response, raw } = await withTimeout(
    async signal => {
      const hit = await fetch(`${trimSlash(endpoint)}/image_generation`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          // 官方上限 1500 字符，超了整个请求直接 400；截断时要保住完整风格后缀
          prompt: truncatePrompt(prompt, suffix),
          // 官方范围 512–2048、8 的倍数；越界会直接 400
          width: Math.round(clampImageSize(width, 1024) / 8) * 8,
          height: Math.round(clampImageSize(height, 1792) / 8) * 8,
          response_format: 'base64',
          n: 1,
        }),
        signal,
      })
      return { response: hit, raw: await hit.text() }
    },
    300_000,
    '平台生图',
    signal,
  )
  if (!response.ok) throw new Error(describeFailure(response.status, raw, endpoint))
  let parsed = null
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('平台生图返回的不是 JSON')
  }
  // 这条接口连鉴权失败都回 HTTP 200，真正的结论在 base_resp 里
  if (parsed?.base_resp) {
    const code = Number(parsed.base_resp.status_code)
    const detail = String(parsed.base_resp.status_msg ?? '').slice(0, 160)
    if (code === 1004 || code === 1008) throw new Error(`生图密钥被拒绝（${code}），地址是通的：${detail || '换一个 key 试试'}`)
    if (code === 1002) throw new Error(`生图通道限流（${code}）：${detail}`)
    if (code !== 0) throw new Error(`MiniMax 生图失败（${code}）：${detail}`)
  }
  const b64 = parsed?.data?.image_base64?.[0]
  if (typeof b64 !== 'string' || !b64) throw new Error('平台生图没有返回图片数据')
  return Buffer.from(b64, 'base64')
}

/** 生成一张分镜图，返回图片字节（PNG/JPEG 不论，调用方会统一规范化）。 */
/**
 * 本机 Qwen 的参考图通道：走原生 /generate（不是 OpenAI 兼容端点），
 * 把上传的真照片作为参考，专门治「日军军装被画成中国军装」这类形制问题。
 */
async function generateLocalReference({ endpoint, prompt, references, width, height, seed, signal }) {
  const base = trimSlash(endpoint).replace(/\/v1$/i, '')
  // 和其他外网请求一样带超时：服务连上但不回（队列满、显存打爆）时不能一直挂着，
  // 读 body 也放进同一个超时里，避免响应头回来、图片数据卡住时白等。
  const { response, raw } = await withTimeout(
    async current => {
      const hit = await fetch(`${base}/generate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          prompt,
          images: references,
          width,
          height,
          return_b64: true,
          ...(Number.isInteger(seed) ? { seed } : {}),
        }),
        signal: current,
      })
      return { response: hit, raw: await hit.text() }
    },
    300_000,
    '本机参考图生图',
    signal,
  )
  if (!response.ok) throw new Error(`本机参考图生图失败（HTTP ${response.status}）：${raw.slice(0, 200)}`)
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('本机参考图生图返回的不是 JSON')
  }
  const b64 = parsed?.images?.[0]?.b64 || parsed?.images_b64?.[0]
  if (typeof b64 === 'string' && b64) {
    return Buffer.from(b64.replace(/^data:image\/[\w.+-]+;base64,/, ''), 'base64')
  }
  const path = parsed?.images?.[0]?.path
  if (typeof path === 'string' && path) return readFile(path)
  throw new Error('本机参考图生图没有返回图片')
}

/**
 * 角色锁：长解说一条两百多张图，人物必须长一个样。
 * 把角色设定插在风格段之后、内容段之前——风格决定媒介，角色决定这一张里站着谁。
 */
/**
 * 结构化逐句提示词已经按句写过人物外貌，再叠整段角色锁会把同一个人描述两次，
 * 长设定还会盖过场景本身。这类提示词只走 anchor 的短卡，不再走角色锁。
 *
 * 判据只看逐句才有、分镜不写的 Environment/Foreground/Light 标签：分镜提示词也用
 * Frame/Subject 排版，但 SHOT_SYSTEM 从不要求写人物外貌，按 Frame/Subject 判会把
 * 角色锁一起吞掉，分镜图逐镜换脸。
 */
export function shouldAttachCharacter(prompt) {
  return !/(^|\n)(Environment|Foreground|Light):/i.test(String(prompt ?? ''))
}

export function attachCharacter(prompt, character) {
  const lock = String(character ?? '').trim().slice(0, 400)
  if (!lock) return prompt
  const block = `Character lock (must look identical in every frame): ${lock}`
  const parts = String(prompt ?? '').split('\n\n')
  if (parts.length <= 1) return `${prompt}\n\n${block}`
  return [parts[0], block, ...parts.slice(1)].join('\n\n')
}

/**
 * 结构化逐句提示词已经写过外貌，但模型仍会按训练审美画成欧美脸。
 * 族群/面孔是硬约束，必须追加在最终 prompt 末尾；放在分镜 system prompt 里不够。
 */
export function attachAppearance(prompt, appearance) {
  const lock = String(appearance ?? '').trim().slice(0, 300)
  if (!lock) return prompt
  return `${String(prompt ?? '').trim()}\n\nAppearance lock (same ethnicity, face shape and age in every frame; never switch to a Western/Caucasian face): ${lock}`
}

/** 结构化提示词的短角色锁：追加在末尾，不打断 Lighting/Frame/Subject 的顺序。 */
export function attachCharacterTail(prompt, character) {
  const lock = String(character ?? '').trim().slice(0, 240)
  if (!lock) return prompt
  return `${String(prompt ?? '').trim()}\n\nCharacter lock: ${lock}`
}

export async function generateImage(settings, secrets, { content, spec, width, height, seed, signal, references = [] }) {
  const endpoint = settings.imageEndpoint
  const model = settings.imageModel
  const key = secrets?.imageKey
  const style = VISUAL_STYLES[settings.visualStyle] ?? VISUAL_STYLES.cinematic
  // spec 走完整六段拼装；老 content 路径也按请求宽高构建，避免横屏仍拿到竖屏约束。
  const rawPrompt = spec
    ? composePrompt({ ...spec, body: spec.body ?? content }, settings.visualStyle, { width, height })
    : buildPrompt(content, settings.visualStyle, { width, height })
  // 结构化提示词也要拿到角色/外观锁：只在分镜 system prompt 里说，生图模型看不到。
  const locked = shouldAttachCharacter(rawPrompt)
    ? attachCharacter(rawPrompt, settings.character)
    : attachCharacterTail(rawPrompt, settings.character)
  const prompt = attachAppearance(locked, settings.appearance)
  const refs = Array.isArray(references) ? references.filter(Boolean).slice(0, 2) : []
  try {
    // 只有本机 Qwen 原生接口吃参考图；平台通道忽略参考图，走原来的协议。
    if (refs.length && isLocalEndpoint(endpoint) && !isMinimaxNativeModel(model)) {
      try {
        return await generateLocalReference({ endpoint, prompt, references: refs, width, height, seed, signal })
      } catch (err) {
        // 参考图失败就退回纯文生图：照片是加分项，不能把整张图卡死
        console.warn?.('[sound-picture-desk] 参考图生图失败，退回文生图：', err?.message ?? err)
      }
    }
    return isMinimaxNativeModel(model)
      ? await generateMinimaxNative({ endpoint, key, model, prompt, suffix: style.suffix, width, height, signal })
      : await generatePlatform({ endpoint, key, model, prompt, width, height, seed, signal })
  } catch (err) {
    // 连接层错误没有状态码，把 cause 里的真实原因翻成人话再往上抛
    const friendly = describeTransportError(err, endpoint)
    if (friendly) throw Object.assign(new Error(friendly), { code: err?.cause?.code ?? err?.code })
    throw err
  }
}

/**
 * 预设：只负责填好地址与模型，密钥永远由用户自己填。
 * 本机部署的服务同样走 OpenAI 兼容协议（它自己就提供 /v1/images/generations），
 * 所以这里不单列「本机」一档——地址填 127.0.0.1 即可，免密钥。
 */
export const IMAGE_PRESETS = [
  {
    id: 'qwen-maas',
    label: '阿里云 MaaS（qwen-image）',
    endpoint: 'https://maas.qianwenaiapi.com/compatible-mode/v1',
    model: 'qwen-image-2.1-turbo',
    needsKey: true,
    note: '阿里云百炼的 OpenAI 兼容入口，按张计费（约 ¥0.1/张）。',
  },
  {
    // 便宜一档：固定 ¥0.025/张，走原生接口，代码里按模型名自动认路
    id: 'minimax-image-01',
    label: 'MiniMax（image-01 · ¥0.025/张）',
    endpoint: 'https://api.minimaxi.com/v1',
    model: 'image-01',
    needsKey: true,
    note: '海螺原生接口 /v1/image_generation，固定 ¥0.025/张、与分辨率无关；文生图几秒一张，画质比 H3 低一档。',
  },
  {
    id: 'minimax-h3',
    label: 'MiniMax（H3-Image · 按 token）',
    endpoint: 'https://api.minimaxi.com/v1',
    model: 'MiniMax-H3-Image-Highspeed',
    needsKey: true,
    note: 'OpenAI 兼容入口，按 token 计费：1024×1792 约 ¥0.25/张（极速版 6–8 秒）；标准版约 ¥0.15，但实测很慢。',
  },
  {
    id: 'openai',
    label: 'OpenAI 兼容',
    endpoint: 'https://api.openai.com/v1',
    model: 'gpt-image-1',
    needsKey: true,
    note: '任何兼容 /v1/images/generations 的服务或中转；本机部署填 http://127.0.0.1:30021/v1，免密钥。',
  },
]

/**
 * 真打一次请求来验通道。不能只检查「密钥非空」——配了错的 key
 * 和没配 key 在界面上的样子一样，只有打过去才知道。
 */
export async function testImageChannel({ endpoint, model, key }) {
  const base = trimSlash(endpoint)
  if (!base) return { ok: false, detail: '地址为空' }
  const started = Date.now()
  const elapsed = () => Date.now() - started

  if (isMinimaxNativeModel(model)) return probeMinimaxNative({ base, model, key, elapsed })

  // 先问 /models：不花钱，同时验了地址与密钥。本机部署免密钥，所以没 key 也照样请求。
  let response
  try {
    response = await fetch(`${base}/models`, {
      headers: key ? { authorization: `Bearer ${key}` } : {},
      signal: AbortSignal.timeout(15_000),
    })
  } catch (err) {
    return { ok: false, detail: `连不上 ${base}：${err?.message ?? err}` }
  }
  if (response.ok) {
    let models = []
    try {
      const parsed = await response.json()
      models = [...new Set((parsed?.data ?? []).map(row => row?.id).filter(Boolean))]
    } catch {
      // 有的服务 /models 返回空体，不影响结论
    }
    // 图像模型常常不出现在 /models 列表里，所以缺了也不判失败，只是提示。
    // 能猜出正确写法就直接说出来——大小写写错是最常见的一种。
    const missing = model && models.length && !models.includes(model)
    const fix = missing ? matchModelName(models, model) : null
    const hint = !missing
      ? ''
      : fix
        ? `，模型名大小写不对，应为「${fix}」`
        : '，当前模型不在列表里，可以从下方候选里选一个'
    return { ok: true, models, detail: `地址与密钥可用（${elapsed()} ms）${hint}` }
  }
  if (response.status === 404 || response.status === 405) {
    return { ok: false, detail: `地址可达，但不支持 /models（HTTP ${response.status}）。确认地址填到 /v1 为止；这个服务只能靠出图验证。` }
  }
  if (response.status === 401 || response.status === 403) {
    return { ok: false, detail: `密钥被拒绝（HTTP ${response.status}），地址是通的，换一个 key 试试` }
  }
  const text = await response.text().catch(() => '')
  return { ok: false, detail: `HTTP ${response.status}：${text.slice(0, 160)}` }
}

/**
 * image-01 不在 /models 列表里，所以换个免费的问法：发一个空请求体。
 * 密钥错时原生接口回 HTTP 200 + base_resp 1004（登录失败），
 * 密钥对时回 1004 以外的参数错误码（2013）——空请求不生成图，不计费。
 */
async function probeMinimaxNative({ base, model, key, elapsed }) {
  let response
  let text = ''
  try {
    response = await fetch(`${base}/image_generation`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: '{}',
      signal: AbortSignal.timeout(15_000),
    })
    text = await response.text()
  } catch (err) {
    return { ok: false, detail: `连不上 ${base}：${err?.message ?? err}` }
  }
  if (response.status === 404 || response.status === 405) {
    return { ok: false, detail: `地址可达，但 ${base} 上没有 /image_generation（HTTP ${response.status}）。地址要填到 /v1 为止。` }
  }
  if (!response.ok) return { ok: false, detail: `HTTP ${response.status}：${text.slice(0, 160)}` }
  let parsed = null
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = null
  }
  const code = Number(parsed?.base_resp?.status_code)
  if (code === 1004 || code === 1008) {
    return { ok: false, detail: `密钥被拒绝（${code}），地址是通的：换一个 key 试试` }
  }
  if (parsed?.base_resp) {
    return {
      ok: true,
      detail: `地址与密钥可用（${elapsed()} ms），${model} 走原生 /image_generation，出图按 ¥0.025/张计费`,
    }
  }
  return { ok: false, detail: `返回的不是 MiniMax 原生格式：${text.slice(0, 140)}` }
}
