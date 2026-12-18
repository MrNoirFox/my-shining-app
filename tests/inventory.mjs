// Independent product scope. Adding or removing an executor must not change this file.
export const groups = [
  ['home', '首页发现', '6.2.3'],
  ['detail', '帖子与评论', '6.2.8'],
  ['notification', '消息中心', '6.2.4'],
  ['release', '发布创作', '6.2.5'],
  ['management', '社团管理', '6.2.6'],
  ['profile', '个人资料', '6.2.7'],
  ['site', '社团官网', '6.1'],
  ['common', '公共能力', '4'],
  ['settings', '账号与设置', '6.2.9–11', 'common'],
  ['tools', '输入与媒体', '4.4–5', 'common'],
  ['server', '本地后端联调', '4、6'],
  ['flows', '跨模块流程', '5'],
].map(([id, name, section, parentId]) => ({ id, name, source: '产品需求文档 §' + section, parentId }));

export const objects = [],
  inventory = [],
  requirements = [];
function object(groupId, id, name, section, defaults, rows) {
  const source = '产品需求文档 §' + section;
  const info = {
    id,
    groupId,
    name,
    source,
    tags: [source],
    ...(defaults
      ? { defaults }
      : {
          noPreviewReason:
            groupId === 'flows' ? '从正式入口验证跨页状态' : '通过正式入口验证，不提供独立画布',
        }),
  };
  objects.push(info);
  for (const [key, label, note, values = {}, layer = 'interaction', gap] of rows) {
    const args = { ...defaults, ...values };
    const scene = {
      id: 'scenario.' + key,
      key,
      objectId: id,
      label,
      note,
      source,
      args,
      gap,
      layer: groupId === 'flows' ? 'flow' : layer,
    };
    inventory.push(scene);
    requirements.push({ id: 'rule.' + key, sceneId: scene.id, title: note, layer: scene.layer });
  }
}
object(
  'home',
  'card',
  '帖子卡片',
  '6.2.3.2',
  { 标题: '海风与耳机｜夏日色彩练习', 点赞数: 328, 已点赞: false, 纯文字: false },
  [
    ['home.like', '帖子点赞可逆', '点赞增加一赞，兄弟卡片不变，再次点击恢复原值'],
    [
      'home.words',
      '无媒体封面',
      '纯文字帖子显示正文封面和标题，不生成破图',
      { 标题: '新刊试读｜沿着海岸线', 纯文字: true },
      'display',
    ],
    [
      'home.count',
      '万、亿与临界值',
      '9999 保留原数，10000 与 1 亿转换为一位小数的对应单位',
      { 点赞数: 10000, 已点赞: true },
      'display',
    ],
  ],
);
requirements.push({
  id: 'rule.home.like.image',
  sceneId: 'scenario.home.like',
  title: '1440 × 900 首页与人工批准的基线一致',
  layer: 'display',
});
object('home', 'feed', '瀑布流与分页', '6.2.3.2', { 帖子数: 18 }, [
  ['home.mobile', '移动端双列布局', '390px 宽度为双列，没有视口横向溢出', { 帖子数: 12 }, 'display'],
  [
    'home.columns',
    '列数切换边界',
    '在 674、675、959、960px 容器下分别为 2、3、3、4 列',
    { 帖子数: 6 },
    'display',
  ],
  ['home.more', '触底加载', '跨越首批 12 条后能看到全部 18 条且没有重复'],
  ['home.empty', '没有帖子', '列表为空时提示无结果，不显示加载占位', { 帖子数: 0 }, 'display'],
]);
object('home', 'browse', '分区与筛选', '6.2.3.1', { 分区: '综合', 搜索: '' }, [
  ['home.zone', '切换绘画分区', '只展示绘画作品，切换分区时清除上一次搜索', { 分区: '绘画' }],
  ['home.sort', '热度排序与重置', '最热首先呈现风起时，重置恢复推荐顺序'],
  ['home.date', '日期范围与恢复', '未来日期无结果，重置后恢复所有作品'],
  ['home.following', '仅看关注作者', '关注分区清除提醒并可只看一个作者', { 分区: '关注' }],
  ['home.order', '拖动分区顺序', '拖动后重新加载仍保留顺序，列表无重复'],
  [
    'home.search',
    '搜索无结果后恢复',
    '无匹配时为空，清除后重新出现原帖',
    { 搜索: '不存在的关键词' },
    'business',
  ],
  [
    'home.people',
    '按 QQ 搜索用户',
    '精确 QQ 仅命中目标，错误查询提示无相关用户',
    { 分区: '用户', 搜索: '205642821' },
  ],
  ['home.fans', '用户粉丝排序', '最多与最少粉丝切换后首位用户相应改变', { 分区: '用户' }],
]);
object('detail', 'post', '详情与评论区', '6.2.8', { 帖子编号: 1, 定位评论: 0, 清空评论: false }, [
  ['detail.zoom', '大图缩放与返回', '双击放大后可拖动，翻页还原倍率，退出后保留当前图片与键盘焦点'],
  ['detail.touch', '触摸缩放和快速翻页', '双指放大后能还原，快速横滑后第一次点击即可关闭并保留图序'],
  ['detail.undo', '撤销点赞', '点赞后操作提示可撤销，数字和持久化状态同步还原'],
  ['detail.save', '收藏与取消', '收藏数加一，重新打开仍有效，取消后恢复'],
  ['detail.sort', '按新旧排序', '最早和最新分别对应两条不同评论'],
  ['detail.reply', '回复指定评论', '回复引用正确作者，刷新后仍挂在原评论下', { 定位评论: 101 }],
  ['detail.empty', '空评论区', '提示还没有评论，用户仍可进入评论编辑', { 清空评论: true }, 'display'],
  ['detail.delete', '删除本人评论', '取消不删除，确认后仅删除刚发表的评论'],
  ['detail.share', '分享当前帖子', '复制文案包含目标标题与当前域名下的帖子路径', { 帖子编号: 2 }],
  ['detail.owner', '本人作品菜单', '仅本人作品提供编辑和删除，取消删除保留内容', { 帖子编号: 6 }],
]);
object('detail', 'report', '举报表单', '6.2.6.1', { 对象: '用户' }, [
  ['detail.userReport', '举报用户需要说明', '未输入说明时不能提交，补充后可以提交'],
  ['detail.cancel', '取消提交举报', '取消确认保留原因和说明，不新增举报记录', { 对象: '帖子' }],
]);
object('notification', 'chat', '联系人与会话', '6.2.4.1', { 会话编号: 1, 搜索: '', 空会话: false }, [
  ['notification.chat', '发送私信与会话隔离', '目标对话收到消息，其他会话不展示'],
  [
    'notification.contacts',
    '联系人与历史检索',
    '按消息片段定位唯一联系人，错误关键字显示空态',
    { 会话编号: 0, 搜索: '画室' },
  ],
  ['notification.find', '当前会话内检索', '只显示命中的历史消息，无结果时提示并可清除'],
  [
    'notification.clear',
    '清空当前会话',
    '取消后记录仍在，确认后当前会话为空，其他联系人不受影响',
    { 空会话: true },
  ],
  ['notification.mute', '免打扰与置顶', '两种设置可逆，切换会话后各自独立', { 会话编号: 2 }],
  ['notification.input', '空白与组合键', '空白禁止发送，Ctrl + Enter 发送后清空输入'],
  ['notification.mobile', '手机返回联系人', '窄屏返回会话列表后仍能进入其他联系人'],
]);
object('notification', 'alerts', '互动与社团通知', '4.1、6.2.4', { 栏目: '评论和 @' }, [
  ['notification.comment', '评论通知定位', '进入原帖并高亮通知对应的评论'],
  ['notification.reactions', '赞和收藏', '展示两种互动，点开后到达对应帖子', { 栏目: '赞和收藏' }],
  ['notification.follow', '新增关注', '新粉丝可回关，重复点击恢复原关系', { 栏目: '新增关注' }],
  ['notification.notice', '清除通知红点', '进入晒你通知只清除该分类红点，刷新后保持', { 栏目: '晒你通知' }],
]);
object('release', 'editor', '内容编辑与草稿', '6.2.5', { 标题: '', 正文: '', 分区: '', 素材数: 0 }, [
  ['release.empty', '空内容拦截', '空表单和纯空白标题均不能提交'],
  [
    'release.limit',
    '标题长度上限',
    '19、20、21 字输入分别保留 19、20、20 字',
    { 标题: '12345678901234567890' },
  ],
  ['release.reset', '保存后重置', '取消保留编辑，确认重置后刷新也不再恢复旧草稿', { 标题: '原始草稿' }],
  ['release.leave', '编辑离开保护', '取消离开保留输入，确认离开后草稿可恢复', { 标题: '测试离开保护' }],
  [
    'release.confirm',
    '发布二次确认',
    '取消发布保留标题、分区且不创建作品',
    { 标题: '暂不发布', 分区: '绘画' },
  ],
  [
    'release.mention',
    '正文提及用户',
    '输入昵称片段后按 Enter 插入正确用户',
    { 正文: '一起创作吧 @晴空汽水 ' },
  ],
]);
object('release', 'assets', '素材队列', '6.2.5.1', { 素材数: 2 }, [
  ['release.move', '调整与删除素材', '首项不可前移，后移改变顺序，删除只移除目标'],
  ['release.invalid', '格式错误后重试', '拒绝文本文件且可继续添加合法图片', { 素材数: 0 }],
  ['release.max', '素材数上限', '19 张可追加，超额批量选择不写入，满 20 张隐藏入口', { 素材数: 19 }],
  [
    'release.storage',
    '清理缓存保护素材',
    '编辑中素材在清理、保存和刷新后仍可读取',
    { 素材数: 1 },
    'business',
  ],
]);
object('release', 'crop', '封面裁剪', '4.5、6.2.12', { 图片编号: 1 }, [
  ['release.cover', '竖版封面与分区校验', '完成 3:4 裁剪并看到预览，未选分区不能发布', {}, 'business'],
  ['release.cropCancel', '取消替换与移除', '取消二次裁剪保留首张封面，移除后恢复选择入口', { 图片编号: 2 }],
]);
object('management', 'moderate', '举报受理', '6.2.6.1', { 待处理: true }, [
  ['management.review', '驳回前取消', '驳回取消后仍可处理，确认后归档', {}, 'business'],
  ['management.remove', '删除违规帖子', '处理原因必填，归档后旧链接不可访问'],
  [
    'management.noReports',
    '无待处理记录',
    '没有举报时显示空态，不出现处理按钮',
    { 待处理: false },
    'display',
  ],
]);
object('management', 'permissions', '权限管理', '6.2.6.2', { 当前身份: '超级管理员' }, [
  ['management.grant', '批量变更权限', '未选禁用、本人成员不可选，确认只变更目标角色'],
  [
    'management.role',
    '管理员权限边界',
    '普通管理员可处理举报但看不到权限管理入口',
    { 当前身份: '管理员' },
    'business',
  ],
]);
object('management', 'certification', '认证审核', '6.2.6.3', { 有申请: true }, [
  ['management.deny', '驳回申请', '填写原因并确认后申请进入已处理，生成反馈通知'],
  ['management.noApps', '无待审申请', '无记录时没有通过操作', { 有申请: false }, 'display'],
]);
object('management', 'zones', '分区编辑', '6.2.6.4', { 分区数量: 12 }, [
  ['management.invalid', '名称校验与恢复', '拒绝重名、保留名和 13 字名称，允许 12 字名称'],
  ['management.migrate', '分区删除与迁移', '将绘画迁移到摄影后，历史作品、已有草稿一同更新'],
  ['management.last', '最后一个分区', '仅剩一个分区时禁用删除', { 分区数量: 1 }, 'business'],
]);
object('management', 'departments', '部门与徽章', '6.2.6.5', { 部门数: 4 }, [
  ['management.departments', '批量添加与删除', '批量添加两个部门后只删除勾选项'],
  ['management.badge', '改名联动', '修改部门名后个人资料徽章同步更新'],
]);
object('management', 'siteForm', '官网编辑器', '6.2.6.6', { 社团名称: '晒你动漫社', 活动数: 2 }, [
  ['management.draft', '官网草稿与重置', '保存草稿后重新打开可恢复，正式官网不变，确认重置恢复原稿'],
  ['management.heading', '名称不能为空', '空白名称提示并阻止更新', { 社团名称: '' }],
  ['management.activity', '增删活动', '新增活动允许编辑，移除后保留其他活动', { 活动数: 1 }],
]);
object(
  'management',
  'announcement',
  '通知管理',
  '6.2.6.7',
  { 通知内容: '欢迎来到晒你社区！分享你的第一篇创作吧。' },
  [
    ['management.note', '发布通知', '空白禁用，取消不发布，确认后新通知置顶'],
    ['management.deleteNote', '删除通知', '取消后仍在，确认删除后不再展示'],
  ],
);
object('profile', 'profile', '个人主页与作品', '6.2.7', { 用户编号: 0, 搜索: '' }, [
  ['profile.lists', '帖子、收藏与点赞', '切换后展示对应作品，当前列表内可搜索与恢复'],
  ['profile.friends', '关注与粉丝检索', '搜索结果限定于当前关系列表，关闭后清空查询'],
  ['profile.other', '他人资料入口', '非本人有私信和备注操作，不可编辑本人资料', { 用户编号: 1 }],
  ['profile.missing', '无效用户', '无效编号显示未找到用户，不能误展示本人资料', { 用户编号: 99 }, 'display'],
]);
object('profile', 'edits', '资料编辑与认证', '6.2.7.2', { 操作: '修改昵称' }, [
  ['profile.empty', '空昵称', '空白昵称禁止保存，取消后保持原昵称'],
  ['profile.links', '个人链接校验', '非法协议被拒绝，修正为 HTTPS 后保存成功', { 操作: '编辑个人链接' }],
  ['profile.invalid', '认证材料校验', '缺少申请说明时提示且不新增申请', { 操作: '申请身份认证' }],
  [
    'profile.replace',
    '替换待审申请',
    '重复申请取消后原记录保留，确认后只保留新申请',
    { 操作: '申请身份认证' },
  ],
]);
object(
  'profile',
  'user',
  '用户资料卡',
  '6.2.3.2、6.2.7',
  { 昵称: '晴空汽水', 简介: '喜欢夏天和一切蓝色的东西。', 已关注: true, 是粉丝: false, 显示统计: false },
  [
    ['profile.follow', '关注关系切换', '已关注可取消，恢复后状态同步'],
    [
      'profile.fan',
      '回关与互关',
      '粉丝回关后显示互相关注，粉丝数增加一',
      { 已关注: false, 是粉丝: true, 显示统计: true },
    ],
  ],
);
object('site', 'website', '官网页面与栏目', '6.1', { 社团名称: '晒你动漫社', 清空栏目: false }, [
  ['site.about', '简介和关于网站', '切换历程、联系方式和网站成员分别显示对应内容'],
  ['site.departments', '部门、宣言与活动', '选中不同部门、部长和活动时展示对应资料'],
  ['site.hot', '热门动态与社区入口', '热度前八条可见，全部动态进入首页'],
  ['site.empty', '缺少栏目资料', '部门、活动无数据时明确显示暂无信息', { 清空栏目: true }, 'display'],
]);
object('settings', 'login', '登录与首次加入', '4.3、4.7', { 首次加入: false }, [
  ['home.guest', '游客权限和成员登录', '游客点赞需登录，社团成员不能进入管理', {}, 'business'],
  [
    'common.register',
    '邀请码与 QQ 校验',
    '错误信息不能注册，正确邀请码和合法 QQ 以成员身份加入',
    { 首次加入: true },
  ],
]);
object('settings', 'preferences', '通知与隐私设置', '6.2.9–10', { 设置项: '通知设置' }, [
  ['common.settings', '互动通知开关', '关闭私信通知后刷新保持，系统推送保持禁用'],
  ['common.privacy', '禁止私信', '隐私选项刷新保持，其他用户主页不显示私信入口', { 设置项: '隐私设置' }],
]);
object('settings', 'menu', '全局导航与更多菜单', '6.2.1–2', { 深色: false }, [
  ['home.theme', '移动端切换主题', '深色刷新后保持，详情可关闭，可切回浅色', { 深色: true }],
  ['common.download', '下载入口', '本地二维码可解码为图片，关闭后返回原页面'],
]);
object('tools', 'gallery', '媒体画廊', '4.5、6.2.12', { 图片数量: 3, 起始图片: 1 }, [
  ['home.gallery', '多图预览返回', '翻页并关闭全屏后原详情仍在'],
  ['common.single', '单张图片', '仅一张时不显示上一张和下一张', { 图片数量: 1 }, 'display'],
  ['common.wrap', '首尾循环与键盘', '最后一张前进回首张，后退回末张，Esc 退出全屏', { 起始图片: 3 }],
]);
object('tools', 'mentions', '提及输入框', '4.4', { 内容: '', 最大字数: 100 }, [
  ['common.mentions', '候选与键盘操作', '上下键移动候选，Esc 关闭菜单且保留输入'],
  ['common.max', '输入上限', '达到字数上限后插入提及也不能超过上限', { 内容: '创作中', 最大字数: 4 }],
]);
object('tools', 'format', '时间与数字格式', '3.1、3.3', { 分钟前: 1, 数量: 9999 }, [
  ['common.time', '分钟、小时与天', '校验刚刚、分钟、小时和天的临界显示', {}, 'display'],
  [
    'common.number',
    '数量级',
    '9,999、10,000、100,000,000 分别使用原值、万和亿',
    { 数量: 100000000 },
    'display',
  ],
]);
object('common', 'confirm', '操作确认框', '4', { 确认内容: '确认清空当前内容？' }, [
  ['common.confirm', '取消与确认回调', '取消仅关闭弹窗，重新打开并确认后才执行回调'],
]);
object('common', 'routing', '路由与本地状态', '2.3、5.2.2', null, [
  ['common.notfound', '无效内容与返回', '404 页可返回首页，原页面不残留'],
  ['common.storage', '损坏的本地数据', '损坏的 JSON 回退到初始数据，之后仍可保存'],
  ['common.redirect', '游客深链登录', '游客访问受限地址先登录，成功后回到目标会话'],
]);
object('home', 'refresh', '缓存与刷新', '6.2.3.2', null, [
  [
    'home.refresh',
    '缓存首屏与下拉更新',
    '有缓存先展示旧内容，刷新成功后替换，重进不重复加载',
    {},
    'business',
    '未实现离线缓存首屏，缺少由旧内容切换到新内容的验证。',
  ],
]);
object('release', 'transfer', '上传任务与恢复', '6.2.5', null, [
  [
    'release.retry',
    '断线重传与取消',
    '持续断线时可重试或取消，恢复后仅发布一次',
    {},
    'flow',
    '支持单分片自动重试，尚无持久上传队列与手动取消的验证。',
  ],
  [
    'release.large',
    '大文件边界',
    '验证图片 100 MB、视频 2 GB 上限两侧的选择与压缩',
    {},
    'business',
    '尚未执行大文件与存储压力测试。',
  ],
]);
object('site', 'video', '宣传片播放', '6.1', null, [
  [
    'site.video',
    '首屏宣传片全屏播放',
    '播放后可返回官网首屏继续浏览栏目',
    {},
    'interaction',
    '已支持上传和转码，尚未验证官网全屏播放和返回。',
  ],
]);
object('tools', 'native', '设备媒体兼容', '6.2.8、6.2.12', null, [
  [
    'common.live',
    '实况照片',
    '默认静音播放，可取消静音并重播',
    {},
    'interaction',
    '暂无实况媒体支持与样本。',
  ],
  [
    'common.orientation',
    '视频方向切换',
    '全屏播放时横竖屏符合素材比例，退出恢复原方向',
    {},
    'display',
    '尚未接入原生方向切换，也未做真机验证。',
  ],
]);
object('flows', 'social', '社区互动与治理', '6.2.8、6.2.6', null, [
  ['home.post', '进入详情并评论', '详情 ID 正确，新评论写入且刷新后仍存在'],
  ['home.report', '举报帖子进入管理', '后台新举报关联用户填写的说明与原帖'],
  ['profile.message', '从用户主页私信', '打开指定用户会话并读取历史'],
  ['notification.memo', '会话备注同步', '备注同步到帖子作者展示，原联系人仍可检索'],
  ['management.broadcast', '社团通知分发', '管理发布的通知出现在消息中心，刷新后保留'],
]);
object('flows', 'creation', '编辑、分区与内容发布', '6.2.5、6.2.6', null, [
  ['release.publish', '草稿恢复到正式发布', '刷新恢复草稿，二次确认后首页展示新帖'],
  ['release.edit', '编辑已有作品', '编辑本人作品保留实体 ID 和评论，不重复发布'],
  ['release.denied', '非作者编辑', '非本人链接不可编辑，原帖不被修改'],
  ['management.zone', '新增分区用于发布', '新建分区后发布表单可选'],
  ['site.content', '更新官网与查看图集', '后台提交后独立官网展示新名称，图集可打开和退出'],
]);
object('flows', 'account', '身份与跨页资料', '6.2.7、6.2.6', null, [
  ['profile.identity', '修改昵称后同步', '本人资料及首页本人帖子显示新昵称'],
  ['profile.apply', '提交认证到管理员审核', '审核通过后个人资料显示认证标签'],
]);

object('server', 'accounts', '本地账号与授权', '4.3、4.7', null, [
  ['server.session', '登录与注销', '游客拒绝写入，注册仅授予成员权限，退出使会话失效，重复注册失败'],
  [
    'server.profile',
    '关注、隐私与备注隔离',
    '昵称与粉丝跨账号同步，隐藏关注和私人备注不泄露，非法链接被拒绝',
  ],
]);
object('server', 'community', '社区数据与实时同步', '6.2.3–5、6.2.8', null, [
  ['server.feedback', '评论响应丢失后重试', '保留输入并复用请求标识，真实数据库中只生成一条评论'],
  ['server.editing', '保存中继续编辑', '保存请求返回后保留后续输入，明确未保存，再次保存后刷新可恢复'],
  ['server.connection', '社区断线与重连', '快照失败可重连，列表加载有骨架，刷新失败保留已加载作品，重试恢复'],
  ['server.reaction', '点赞失败回退', '等待时原位显示等大加载图标，被拒后恢复心形和计数，重试与撤销同步到后端'],
  ['server.batch', '单项上传重试', '两份素材中一项失败，重试只补发失败项，保留原顺序'],
  ['server.publish', '草稿、发布和作者校验', '从真实页面恢复草稿并发布，其他账号不能编辑或删除该作品'],
  [
    'server.interact',
    '并发点赞与幂等提交',
    '并发点赞仅计一次，重复评论请求不新增，回复不能串帖，作者可收到通知并标为已读',
  ],
  ['server.chat', '两个独立浏览器会话', '私信实时到达，单方清空不影响另一方，隐私限制由服务端执行'],
  [
    'server.media',
    '分片上传、重试与访问',
    '重复分片不重复写，私人素材不可被其他用户利用，发布后可读且字节一致',
  ],
  ['server.video', '视频转码与分段播放', '真实视频上传后可按字节区间读取转码后的 MP4'],
  ['server.feed', '分页与筛选', '稳定数据集下相邻页不重复，关键词与分区联合筛选正确'],
]);
object('server', 'governance', '管理事务与同步', '6.1、6.2.6', null, [
  ['server.moderate', '举报与处置', '普通成员不可看管理记录，处理后帖子下架，举报人收到通知'],
  ['server.ban', '封禁与会话失效', '举报处理后已有账号退出，封禁期间无法登录和发帖'],
  ['server.roles', '认证与角色边界', '替换申请后审批，拒绝管理员越权与批量自改，合法授权即时生效'],
  ['server.group', '跨账号分区迁移', '改名与删除同步迁移他人草稿和已发布帖，部门联动个人徽章'],
  ['server.site', '官网草稿与通知', '官网草稿隔离，正式更新与公告可见，普通成员不能更新官网'],
]);
