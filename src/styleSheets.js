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

/**
 * 生成风格板的固定提示词：只做材质样张，不能有可辨认的物体。
 * 实测「红圆 + 蓝方 + 黄三角」会被模型当成场景元素搬进每一张分镜
 * （墙上、白板、电视屏幕上反复出现），所以改成不规则色块 + 弧线 + 排线：
 * 只传递线宽、平涂和配色，不给模型任何可以直接复用的闭合形状。
 */
export function buildStyleSheetPrompt(styleId) {
  if (!styleSheetStyles().includes(styleId)) return ''
  const body = [
    'Frame: 平视，一张铺满画面的平涂插画材质样张，像印刷打样卡',
    'Subject: 暖米色底上几笔不规则的平涂色块——砖红、深海军蓝、芥末黄，边缘是同一种粗黑描边；旁边几笔粗黑弧线和一小片斜排线；没有圆形、方形、三角形等闭合几何体，没有家具、没有人物、没有文字',
    'Environment: 纯暖米色背景，没有桌子、没有椅子、没有房间或任何场景',
    'Light: 平光',
  ].join('\n')
  return composePrompt({ body }, styleId, { width: 2048, height: 1152 })
}
