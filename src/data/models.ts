import { availability, type Model, type ModelStatus, type Look } from '../types/index.ts'
import { pad } from '../utils/format.ts'

const root = './images/models/'
export const portraits = [
  'm01-lin-zhixia', 'm02-su-qingyan', 'm03-shen-weilan',
  'm04-lu-feiyan', 'm05-xu-nanqiao', 'm06-wen-shuyao',
].map(name => root + name + '.jpg')
export const looks = Array.from({ length: 6 }, (_, i) => root + 'look-' + pad(i + 1) + '.jpg')
export const beforeImage = root + 'compare-before-a.jpg'
export const flatlay = root + 'nonmodel-flatlay.jpg'
export const hanger = root + 'nonmodel-hanger.jpg'
export const localPhotos = [...portraits, ...looks, beforeImage, flatlay, hanger]

export function isRemotePhoto(src: string) {
  return /^(?:https?:)?\/\//i.test(src)
}

function profile(
  no: number, name: string, latin: string, style: string, specialties: string[], schedule: string,
  score: number, license: string, outfits: [string, string, number][], status: ModelStatus = 'published',
): Model {
  const photos: Look[] = outfits.map(([photo, label, score]) => ({ photo, label, score }))
  return {
    id: 'M' + pad(no), name, latin, style, specialties, status, score, license,
    schedule: [...schedule].map(i => availability[Number(i)]), photo: photos[0].photo, looks: photos,
  }
}

export const models: Model[] = [
  profile(1, '林知夏', 'Lin Zhixia', '极简通勤 · 都市羊绒', ['大衣/风衣', '通勤套装', '针织'], '100021', 99.6, 'AX26-8C71-LX09', [
    [portraits[0], '驼色羊绒大衣', 99.8], [looks[0], '岩灰精裁套装', 99.5], [looks[1], '象牙白针织裙', 99.5],
  ]),
  profile(2, '苏清晏', 'Su Qingyan', '法式轻奢 · 真丝晚宴', ['连衣裙', '衬衫', '新中式'], '120100', 99.4, 'AX26-A562-SY28', [
    [portraits[1], '月白真丝晚礼裙', 99.6], [looks[2], '藕粉亚麻裹身裙', 99.2],
  ]),
  profile(3, '沈微澜', 'Shen Weilan', '东方美学 · 新中式提花', ['新中式', '连衣裙', '针织'], '012100', 99.7, 'AX26-59F1-SW63', [
    [portraits[2], '墨灰暗纹提花', 99.8], [looks[3], '玉白盘扣长裙', 99.6],
  ]),
  profile(4, '陆绯烟', 'Lu Feiyan', '摩登利落 · 权力套装', ['通勤套装', '衬衫'], '100210', 99.3, 'AX26-B375-LF32', [
    [portraits[3], '黑色精纺西装', 99.5], [looks[4], '真丝风衣衬衫裙', 99.1],
  ]),
  profile(5, '许南乔', 'Xu Nanqiao', '柔和针织 · 松弛日常', ['针织', '衬衫', '连衣裙'], '010200', 99.5, 'AX26-3F86-XQ65', [
    [portraits[4], '燕麦色羊绒毛衣', 99.7], [looks[5], '驼色针织长裙', 99.3],
  ]),
  profile(6, '温书瑶', 'Wen Shuyao', '高定礼服 · 廓形风衣', ['大衣/风衣', '连衣裙'], '210010', 99.8, 'AX26-7D92-WY16', [
    [portraits[5], '高定廓形风衣', 99.8],
  ]),
  // The brief supplies six unique portraits. Unpublished test profiles use lookbook samples.
  profile(7, '顾清禾', 'Gu Qinghe', '清雅知性 · 都市轻奢', ['通勤套装', '连衣裙', '衬衫'], '010000', 99.2, 'AX26-9D23-GH07', [
    [looks[0], '都市通勤套装', 99.2],
  ], 'candidate'),
  profile(8, '季语宁', 'Ji Yuning', '静谧暖调 · 轻柔针织', ['针织', '大衣/风衣'], '001000', 98.6, 'AX26-18F4-JN88', [
    [looks[5], '暖调针织裙', 98.6],
  ], 'watch'),
]
