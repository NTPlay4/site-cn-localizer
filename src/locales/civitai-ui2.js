// 从采集表 (2) 整理的界面文案词条（第二批）。
// 只收录界面/操作类文案；用户名、模型名、文件名、歌曲名、提示词片段等用户内容不收录。
(function (S) {
  var d = S.dictionaries.civitai;
  var ui = {
    // 修复「保存图片 to collection」等中英混杂：补全片段词组
    'to collection': '到合集',
    'Save image': '保存图片',
    'Save image to collection': '保存图片到合集',
    'Save to collection': '保存到合集',
    'Add to wishlist': '加入愿望单',
    'Save to playlist': '保存到播放列表',
    'Add to Liked Songs': '添加到喜欢的歌曲',
    'Add to up next': '添加到接下来播放',

    // 按钮 / 操作
    'Preview': '预览', 'Preview 3D model': '预览 3D 模型',
    'Song options': '歌曲选项', 'Model actions': '模型操作',
    'Thumbs up this model': '为该模型点赞', 'Unfollow': '取消关注',
    'Next image': '下一张图片', 'Previous image': '上一张图片',
    'Add to Showcase': '添加到展示', 'Add to Vault': '添加到保险库',
    'Add to folder': '添加到文件夹', 'Add to hub': '添加到枢纽',
    'Add Content Decoration': '添加内容装饰', 'Add Party Hat': '添加派对帽',
    'Add Comment': '添加评论', 'Add Post': '添加帖子', 'Add Review': '添加评价',
    'Claim ornament': '领取装饰品', 'Claim a free ornament': '领取免费装饰品',
    'Open the shop': '打开商店', 'Visit the shop': '访问商店',
    'Search the shop': '搜索商店', 'Buy 10': '购买 10 个', 'Buy and open': '购买并打开',
    'Collapse Discussion': '收起讨论', 'Edit Post': '编辑帖子',
    'Report article': '举报文章', 'Report comic': '举报漫画',
    'Report crucible': '举报熔炉', 'Report song': '举报歌曲',
    'Flag as minor': '标记为未成年', 'Hide details': '隐藏详情',
    'Show details': '显示详情', 'Show all tags': '显示所有标签',
    'Show fewer tags': '显示更少标签', 'Select users': '选择用户',
    'Select at least 1 user above': '请至少选择上方 1 位用户',
    'Choose profile tabs': '选择个人主页标签', 'Keep profile tab labels': '保留主页标签文字',
    'Customize homepage': '自定义主页', 'Show labels': '显示标签',
    'Mark all read': '全部标为已读', 'Mark all as read': '全部标为已读',
    'Start Chat': '开始聊天', 'New Chat': '新建聊天', 'Chat settings': '聊天设置',
    'Notification settings': '通知设置', 'Comment notification settings': '评论通知设置',
    'Get notifications for this model': '接收此模型的通知',
    'Tip': '打赏', 'Referral': '推荐', 'Referrals': '推荐', 'Prizes': '奖品',
    'Prize Pool': '奖池', 'License': '许可', 'Stats': '统计', 'Type': '类型',
    'Color': '颜色', 'Shape': '形状', 'Variant': '变体', 'Gallery': '画廊',
    'Inbox': '收件箱', 'My hubs': '我的枢纽', 'Requests': '请求',
    'Folders': '文件夹', 'Sticker Book': '贴纸簿', 'Tag': '标签',

    // 区块 / 状态
    'entrants': '参赛者', 'entries': '参赛作品', 'Tree #': '树编号',
    'Profile Background': '个人主页背景', 'Browsing mode': '浏览模式',
    'Content Decoration': '内容装饰', 'Avatar Decoration': '头像装饰',
    'Badge': '徽章', 'Badges': '徽章', 'Sticker': '贴纸',
    'Comment options': '评论选项', 'Discussion': '讨论', 'Announcement': '公告',
    'Announcements': '公告', 'announcement': '公告', 'announcements': '公告',
    'Upcoming': '即将推出', 'Unlocked': '已解锁', 'Achievements': '成就',
    'Latest achievements': '最新成就', 'View all achievements': '查看全部成就',
    'Most recent': '最新', 'Best match': '最佳匹配', 'Most Collected': '最多收藏',
    'Rising this week': '本周上升', 'Hide Free': '隐藏免费', 'Hide Paid': '隐藏付费',
    'Ending soon': '即将结束', 'Earned before launch': '上线前获得',
    'Remaining': '剩余', 'remaining': '剩余', 'Leaves in': '剩余时间',
    'Delivery': '交付', 'Joined': '加入时间', 'Active only': '仅活跃',
    'No chats.': '暂无聊天', 'Your gallery is open': '你的画廊已开放',
    'Your Active Crucibles': '你正在进行的熔炉', 'Your crucible record': '你的熔炉记录',
    'Discover Crucibles': '发现熔炉', 'Crucible Discovery': '熔炉发现',
    'Create Crucible': '创建熔炉', 'Create collection': '创建合集',
    'Create a Bounty': '创建悬赏', 'Create a Challenge': '创建挑战',
    'Create a Comic': '创建漫画', 'Start Judging': '开始评审',
    'Welcome to the Crucible': '欢迎来到熔炉', 'From ended crucibles': '来自已结束的熔炉',
    'What\'s a remix gallery?': '什么是二次创作画廊？', 'Why we built this': '我们为什么做这个',
    'Remix gallery': '二次创作画廊', 'Remix galleries on your images': '图片上的二次创作画廊',
    'Trees shipped toward the next unlock': '已寄出的树木，用于下一次解锁',
    'Trees ship, everyone wins': '树木寄出，人人有奖',
    'Your ornaments': '你的装饰品', 'Ornament shop': '装饰品商店',
    'View all images': '查看全部图片', 'back to the top': '回到顶部',
    'Back to the top': '回到顶部', 'Show more': '显示更多', 'Load more': '加载更多',
    'Show me the celebration board': '查看庆祝榜', 'Opened': '已打开',
    'Learned': '已了解', 'You are all caught up': '你已全部看完',
    'No stickers yet — place the first one': '还没有贴纸，放置第一个吧',
    'No results found': '未找到结果', 'No Image': '无图片',
  };
  Object.keys(ui).forEach(function (k) { d.global[k] = ui[k]; });

  // 音乐流派与内容标签只绑定到标签、徽章、选项和按钮等界面元素，
  // 避免在提示词、模型名、描述正文里把同名英文单词误当成界面文案。
  var tags = {
    // 音乐流派
    'Pop': '流行', 'Rock': '摇滚', 'Metal': '金属', 'Electronic': '电子',
    'Hip-Hop': '嘻哈', 'Punk': '朋克', 'Comedy': '喜剧', 'Romance': '浪漫',
    'Drama': '剧情', 'Horror': '恐怖', 'Thriller': '惊悚', 'Adventure': '冒险',
    'Sci Fi': '科幻', 'Folk': '民谣', 'Country': '乡村', 'Blues': '蓝调',
    'Ambient': '氛围', 'Techno': '科技舞曲', 'Synthwave': '合成器浪潮',
    'Lo-fi': '低保真', 'Classical': '古典', 'Jazz': '爵士', 'Reggae': '雷鬼',
    'K-Pop': '韩流', 'Latin': '拉丁', 'R&B': '节奏布鲁斯', 'Dance': '舞曲',

    // 内容标签（中性分类词，非用户内容）
    'cartoon': '卡通', 'fantasy': '奇幻', 'beach': '海滩', 'cat': '猫',
    'cosplay': '角色扮演', 'cyberpunk': '赛博朋克', 'dog': '狗', 'dragon': '龙',
    'elf': '精灵', 'maid': '女仆', 'mecha': '机甲', 'monster': '怪物',
    'portrait': '肖像', 'realistic': '写实', 'robot': '机器人', 'selfie': '自拍',
    'steampunk': '蒸汽朋克', 'long hair': '长发', 'very long hair': '超长发',
    'smile': '微笑', 'hat': '帽子', 'solo': '单人', 'dress': '连衣裙',
    'gloves': '手套', 'looking at viewer': '看向观众', 'indoors': '室内',
    'blonde hair': '金发', 'pink hair': '粉发', 'blue eyes': '蓝眼睛',
    'red eyes': '红眼', 'short hair': '短发', 'twintails': '双马尾',
    'animal ears': '兽耳', 'wolf': '狼', 'flower': '花朵', 'sky': '天空',
    'night': '夜晚', 'snow': '雪', 'rain': '雨', 'fire': '火焰',
    'water': '水', 'gold': '金色', 'silver': '银色', 'purple': '紫色',
    'green': '绿色', 'pink': '粉色', 'red': '红色', 'black': '黑色',
    'white': '白色', 'blue': '蓝色', 'yellow': '黄色', 'orange': '橙色',
    'circle': '圆形', 'square': '方形', 'heart': '心形', 'star': '星形',
  };
  var tagSelector = [
    'button', '[role="button"]', '[role="tab"]', '[role="option"]',
    '[class*="mantine-Badge"]', '[class*="mantine-Pill"]', '[class*="mantine-Chip"]',
    '[class*="mantine-Tag"]', '[class*="mantine-Select-option"]',
    'a[href*="/tags"]', 'a[href*="tag="]', 'a[href*="tags="]'
  ].join(', ');
  d.bindings = (d.bindings || []).concat([
    { selector: tagSelector, dictionary: tags },
  ]);

  var attrs = {
    'Save image to collection': '保存图片到合集', 'to collection': '到合集',
    'Song options': '歌曲选项', 'Model actions': '模型操作',
    'Comment options': '评论选项', 'More options': '更多选项',
    'Preview': '预览', 'Unfollow': '取消关注',
  };
  Object.keys(attrs).forEach(function (k) { d.attributes[k] = attrs[k]; });

  // 计数 / 时间 / 状态类正则（动态数字）
  d.regex = (d.regex || []).concat([
    { pattern: 'Score: (\\d+)', replacement: '评分：$1' },
    { pattern: 'Followers - (\\d+)', replacement: '粉丝 - $1' },
    { pattern: 'Likes - (\\d+)', replacement: '喜欢 - $1' },
    { pattern: '(\\d+) reactions', replacement: '$1 次互动' },
    { pattern: '(\\d+) plays', replacement: '$1 次播放' },
    { pattern: '(\\d+) stickers', replacement: '$1 个贴纸' },
    { pattern: '(\\d+)% of reviews are positive', replacement: '好评率 $1%' },
    { pattern: '(\\d+) of (\\d+) used', replacement: '已用 $1/$2' },
    { pattern: '(\\d+) days? ago', replacement: '$1 天前' },
    { pattern: '(\\d+) hours? ago', replacement: '$1 小时前' },
    { pattern: '(\\d+) minutes? ago', replacement: '$1 分钟前' },
    { pattern: '(\\d+)d (\\d+)h (\\d+)m', replacement: '$1 天 $2 小时 $3 分钟' },
    { pattern: '(\\d+) BUZZ', replacement: '$1 Buzz' },
    { pattern: '· (\\d+) Buzz per extra use', replacement: '· 每次额外使用 $1 Buzz' },
    { pattern: '(\\d+) trees shipped', replacement: '已寄出 $1 棵树' },
  ]);
})(window.SiteCN);
