(function (S) {
  S.dictionaries.nexusmods = {
    global: {
      'Games': '游戏',
      'Mods': '模组',
      'Categories': '分类',
      'Collections': '合集',
      'Forums': '论坛',
      'Wiki': '维基',
      'Art': '艺术',
      'Search mods...': '搜索模组...',
      'Search mods, games and collections': '搜索模组、游戏和合集',
      'Browse Mods': '浏览模组',
      'New Mods': '最新模组',
      'Top Mods': '热门模组',
      'Trending Mods': '流行模组',
      'Explore': '探索',
      'Browse all games': '浏览所有游戏',
      'Latest': '最新',
      'Endorsements': '点赞',
      'Unique Downloads': '独立下载量',
      'Endorse': '点赞',
      'Endorsed': '已点赞',
      'Manual Download': '手动下载',
      'Download with Mod Manager': '用模组管理器下载',
      'Slow Download': '慢速下载',
      'Fast Download': '高速下载',
      'Premium': '高级会员',
      'Get Premium': '开通高级会员',
      'My Mods': '我的模组',
      'My Collections': '我的合集',
      'Upload Mod': '上传模组',
      'Add Mod': '添加模组',
      'Create Collection': '创建合集',
      'Post a comment': '发表评论',
      'Rate': '评分',
      'Reviews': '评价',
      'Changelog': '更新日志',
      'Requirements': '前置要求',
      'Recommended': '推荐',
      'Author': '作者',
      'Uploaded by': '上传者',
      'Uploaded on': '上传于',
      'Updated on': '更新于',
      'File Name': '文件名',
      'File Size': '文件大小',
      'Release Date': '发布日期',
      'Game': '游戏',
      'Category': '分类',
      'Relevance': '相关度',
      'Most Endorsed': '最多点赞',
      'Most Downloaded': '最多下载',
      'Recently Updated': '最近更新',
      'All Games': '所有游戏',
      'All Categories': '所有分类',
      'Clear': '清除',
      'Add to Collection': '加入合集',
      'Add to Favorites': '加入收藏',
      'Favorites': '收藏',
      'Back to Mods': '返回模组列表',
      'Next Page': '下一页',
      'Previous Page': '上一页',
      'Donate': '打赏',
      'Clear filters': '清除筛选',
      'Search results': '搜索结果'
    },
    scoped: {
      home: {
        'Feature Mods': '精选模组',
        'New and Updated': '最新更新',
        'Popular Games': '热门游戏',
        'Featured Mods': '精选模组'
      },
      search: {
        'Refine results': '优化结果',
        'No results': '无结果',
        'Filter by': '筛选条件'
      },
      gameMods: {
        'Game Versions': '游戏版本',
        'Sort results': '排序结果',
        'Filter mods': '筛选模组'
      },
      modDetail: {
        'Endorse this mod': '为这个模组点赞',
        'Download this file': '下载此文件',
        'View all files': '查看所有文件',
        'File Details': '文件详情',
        'Mod Description': '模组描述',
        'Installation': '安装说明',
        'Installation Instructions': '安装说明',
        'Permissions': '权限',
        'This mod requires': '此模组需要',
        'Alternative download': '备用下载',
        'Preview': '预览',
        'Open in new tab': '在新标签页打开'
      },
      game: {
        'Popular Tags': '热门标签',
        'Top Mods this week': '本周热门模组',
        'Browse': '浏览',
        'Game Versions': '游戏版本'
      },
      collection: {
        'Add Mods': '添加模组',
        'Edit Collection': '编辑合集',
        'New Collection': '新建合集'
      },
      user: {
        'My Mods': '我的模组',
        'My Collections': '我的合集',
        'Endorsements': '点赞'
      },
      account: {
        'Username': '用户名',
        'Email': '邮箱',
        'Password': '密码',
        'Confirm Password': '确认密码',
        'Remember me': '记住我',
        'Forgot password?': '忘记密码？'
      }
    },
    regex: [
      { pattern: '(\\d+) unique downloads', replacement: '$1 次独立下载' },
      { pattern: '(\\d+) endorsements', replacement: '$1 次点赞' },
      { pattern: '(\\d+) mods', replacement: '$1 个模组' }
    ],
    attributes: {
      'Search mods': '搜索模组',
      'Search mods, games and collections': '搜索模组、游戏和合集',
      'Filter mods': '筛选模组',
      'Endorse this mod': '为这个模组点赞',
      'Download with Mod Manager': '用模组管理器下载'
    },
    ignore: [
      '[class*="review"]',
      '[class*="mod-description"]',
      '[class*="file-table"]'
    ]
  };
})(window.SiteCN);
