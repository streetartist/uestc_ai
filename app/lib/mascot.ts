export const mascotMoods = {
  "empty": "寻找资料",
  "damaged": "文件损坏",
  "searching": "正在查找",
  "loading": "正在加载",
  "thinking": "正在思考",
  "idea": "灵感来了",
  "found": "找到啦",
  "not-found": "没找到",
  "downloading": "正在下载",
  "uploading": "正在上传",
  "saved": "保存成功",
  "fixing": "正在修复",
  "repaired": "修复完成",
  "offline": "网络断开",
  "reconnect": "重新连接",
  "waiting": "请稍等",
  "low-battery": "电量不足",
  "charging": "充电中",
  "roger": "收到",
  "thanks": "谢谢",
  "tea": "辛苦啦",
  "go": "冲鸭",
  "yay": "好耶",
  "off-work": "下班啦",
  "morning": "早上好",
  "night": "晚安",
  "hug": "抱抱",
  "sorry": "对不起",
  "pout": "委屈",
  "surprise": "震惊",
  "melon": "吃瓜",
  "love": "爱校",
} as const;

export type MascotMood = keyof typeof mascotMoods;
export const moodNames = Object.keys(mascotMoods) as MascotMood[];

// Keep the originals and the club's captioned variants independently addressable.
export const clubStickers = {
  ranking: { original: "waiting", name: "等揭榜" },
  insight: { original: "idea", name: "有灵感了" },
  team: { original: "go", name: "组队吗" },
  publish: { original: "yay", name: "投稿啦" },
  debug: { original: "repaired", name: "跑通了" },
  break: { original: "tea", name: "歇一会" },
  training: { original: "charging", name: "模型在跑" },
  result: { original: "melon", name: "蹲个结果" },
} as const satisfies Record<string, { original: MascotMood; name: string }>;

export type ClubSticker = keyof typeof clubStickers;
export const clubStickerNames = Object.keys(clubStickers) as ClubSticker[];
