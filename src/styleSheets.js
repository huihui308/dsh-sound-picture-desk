// 风格板：每个插画风格一张无人物参考图，生图时挂在参考图第一位。
//
// 为什么需要它：扁平分镜的逐句提示词会写进桌椅、地板、窗光这些细节，
// 模型只看开头的风格后缀时会把背景画成半写实。实测挂一张无人物风格板后，
// 同样的长提示词也能稳定画成粗描边平涂；有人的参考图会把人物脸型带进每一张，
// 所以风格板必须没有人，人物仍由角色锁和定稿人物图负责。
import { join } from 'node:path'
import { composePrompt } from './images.js'
import { VISUAL_STYLES } from './script.js'

/** 只有带 lock 的插画风格需要风格板；写实/暗调风格返回空。 */
export function styleSheetStyles() {
  return Object.entries(VISUAL_STYLES)
    .filter(([, style]) => Boolean(style?.lock))
    .map(([id]) => id)
}

/** 风格板路径：$DSH_HOME/sound-picture-desk/assets/style-sheets/<style>.png。 */
export function styleSheetFile(home, styleId) {
  if (!styleSheetStyles().includes(styleId)) return ''
  return join(home, 'sound-picture-desk', 'assets', 'style-sheets', `${styleId}.png`)
}

/** 生成风格板的固定提示词：空场景 + 两三件道具，绝对不能有人。 */
export function buildStyleSheetPrompt(styleId) {
  if (!styleSheetStyles().includes(styleId)) return ''
  const body = [
    'Frame: 全景，平视，主体占画面六成',
    'Subject: 一张木桌、三把空椅；桌上一叠白纸、一只杯子、一支笔；画面里没有人',
    'Environment: 白天，米白墙面，左侧一扇窗',
    'Light: 左侧窗光，平光',
  ].join('\n')
  return composePrompt({ body }, styleId, { width: 2048, height: 1152 })
}
