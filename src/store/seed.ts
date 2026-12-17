import { zones, notices, privacy, hour } from '@/constants';
import type { Media, Person, Report, Post, Chat, Department, Activity, Draft } from '@/types';
const details = [
  [
    '海风与耳机｜夏日色彩练习',
    '绘画',
    '画了想象里海风吹过的瞬间。试着用青色画阴影，给耳机点上了一点红色，你们觉得怎么样？',
  ],
  ['夏天，开往海边的列车', '摄影', '在路口等了三趟车，终于等到了云和列车一起经过的瞬间。'],
  ['红与黑 · 吉他手设定稿', '动漫', '乐队系列的第一张，试了一下大色块和黑白线稿的搭配。'],
  ['紫藤花下的小夜曲', '绘画', '给春日音乐会画的插图，最喜欢裙摆上透过的光。'],
  ['周末拼装记录，终于完工啦！', '模玩', '第一次尝试给机甲做旧化处理，补色花了两天，分享一些成品细节。'],
  ['小猫的金鱼梦 🐾', '平面设计', '社团集市准备做成贴纸，试印了一版，喜欢的小伙伴可以来摊位找我。'],
  ['黄昏骑行，收集城市的晚霞', '摄影', '路过的街角、远处的云和耳机里正好放到的那首歌。'],
  ['风起时 · 角色立绘练习', '游戏', '这次画的是风系剑客，试了新的笔刷，附上了参考配色。'],
  ['和小兔一起过周末 🍰', '活动', '今天的甜品店打卡！下周的社团聚会也想约在这里。'],
  [
    '新刊试读｜沿着海岸线',
    '轻文',
    '列车钻出隧道时，我又看见了那年夏天的海。窗边的白衬衫和手里揉皱的车票，把记忆拉回七月。',
  ],
  ['春日外景的造型参考', 'COS', '新做的发饰终于到啦，想约一组紫藤花下的外景。'],
  ['社团合奏招募，缺一位吉他手', '音乐', '每周日午后在活动室排练，欢迎带着喜欢的曲子来玩。'],
  ['海边舞蹈企划，招募同好', '宅舞', '想在晴天去海边录一期宅舞，周六下午一起排练。'],
  ['分镜练习｜落日的最后一分钟', '视频创作', '这次想把傍晚的变化剪成一段短片，先分享几张分镜。'],
  ['本周游戏部的速写接龙', '游戏', '这一次的主题是风与水。'],
  ['猫咪表情包第二弹', '绘画', '你最喜欢哪一只呢？'],
  ['秋日部活相册', '活动', '谢谢来参加活动的每一个人！'],
  ['给机甲装上新的背包', '模玩', '工作台记录，下一步是打磨和上色。'],
];
const art = [1, 2, 3, 4, 5, 6, 7, 8, 9, 2, 4, 3, 1, 7, 8, 6, 9, 5];
export function seed() {
  const now = Date.now();
  const people: Person[] = [
    '藤野栗',
    '晴空汽水',
    '夏目悠',
    '赤羽 Akane',
    '月見しおり',
    '零号机',
    '桃子乌龙',
    '暮色放映室',
    '凛川',
    '兔子不吃糖',
  ].map((name, id) => ({
    id,
    name,
    qq: String(205637800 + id * 5021),
    avatar: id === 0 ? '/images/6.webp' : '/images/avatar' + id + '.webp',
    bio:
      [
        '收集日常里的灵感，偶尔画画。',
        '喜欢夏天和一切蓝色的东西。',
        '循着海风，记录沿途。',
        '乐队吉他手 / 画画练习中',
      ][id] || '欢迎来我的小小宇宙 ✨',
    dept: ['绘画部', '摄影部', '音乐部', '游戏部'][id % 4],
    followers: 176 + id * 53,
    score: 1296 + id * 923,
    link: '',
    role: id === 0 ? '超级管理员' : id === 2 ? '管理员' : '社团成员',
  }));
  const posts: Post[] = details.map(([title, zone, body], i) => {
    const pic = (n: number) => ({ src: '/images/' + n + '.webp' });
    return {
      id: i + 1,
      title,
      zone,
      body,
      author: [1, 2, 3, 4, 5, 0, 7, 8, 9, 0, 4, 3, 1, 0, 8, 6, 0, 5][i],
      time:
        now -
        [8, 26, 45, 92, 134, 185, 210, 242, 327, 456, 1500, 1680, 2000, 3000, 4000, 6000, 8000, 11000][i] *
          60000,
      likes: [328, 156, 246, 412, 98, 236, 185, 519, 79, 36, 129, 89, 113, 215, 393, 156, 85, 342][i],
      saved: 24 + i,
      ratio: [0.75, 4 / 3, 1, 0.75, 1, 0.75, 4 / 3, 1, 0.75][i % 9],
      cover: '',
      media:
        i === 9
          ? []
          : [
              pic(art[i]),
              ...([0, 1, 4, 7, 12, 13, 16].includes(i) ? [pic(art[(i + 6) % 9]), pic(art[(i + 4) % 9])] : []),
            ],
      comments: [
        {
          id: 101 + i * 2,
          author: 6,
          body: ['好喜欢这个配色！', '想去这里走一走～', '这张好有张力！'][i] || '好喜欢，期待下一次更新！',
          time: now - 180000,
          likes: 12,
        },
        { id: 102 + i * 2, author: 2, body: '收藏啦，下次部活见！', time: now - 60000, likes: 3 },
      ],
    };
  });
  const chats: Record<number, Chat[]> = {};
  for (const [i, text] of [
    '这周六一起去画室吗？',
    '新照片发到相册啦',
    '下次排练见！',
    '已经收到，谢谢你～',
    '有新的模型推荐吗？',
    '下午一起去喝奶茶吧！',
  ].entries())
    chats[i + 1] = [
      { from: 0, text: '最近的社团活动怎么样？', time: now - hour * (i + 2) },
      { from: i + 1, text, time: now - (i + 1) * 620000 },
    ];

  const reports: Report[] = [
    {
      id: 1,
      kind: '帖子',
      target: 12,
      reason: '广告营销',
      description: '请核实招募信息的来源',
      status: '待处理',
    },
    {
      id: 2,
      kind: '用户',
      target: 7,
      reason: '冒充他人',
      description: '昵称与其他成员相似，请核实。',
      status: '待处理',
    },
  ];
  const departments: Department[] = ['绘画部', '摄影部', '音乐部', '游戏部'].map((name, i) => ({
    name,
    leader: people[i + 1].name,
    intro: [
      '从速写到插画，每周一起画画。',
      '带上相机去发现街角的故事。',
      '一起排练，一起站上舞台。',
      '分享游戏体验，尝试独立制作。',
    ][i],
    statement: '欢迎带上热爱，来和我们一起创造新的回忆。',
    image: '/images/' + [1, 2, 3, 8][i] + '.webp',
  }));
  const activities: Activity[] = [
    {
      title: '春日音乐会',
      body: '和社团的乐队一起，在草坪上听一场音乐会。',
      date: '2026-04-18',
      image: '/images/4.webp',
    },
    {
      title: '夏日创作集市',
      body: '原创插画、手作与同人小刊的相遇。',
      date: '2026-06-20',
      image: '/images/6.webp',
    },
  ];
  return {
    me: 0,
    siteDraft: null as null | {
      site: Record<string, string>;
      departments: Department[];
      activities: Activity[];
    },
    events: [] as {
      id: number;
      kind: number;
      actor: number;
      post: number;
      comment: number;
      text: string;
      time: number;
    }[],
    announcementIds: [] as number[],
    people,
    posts,
    zones,
    departments,
    activities,
    reports,
    chats,
    logged: true,
    following: [1, 3, 5, 7],
    fans: [2, 4, 6, 8, 9],
    liked: [7, 8, 11],
    favorites: [2, 3, 9],
    archive: [] as (Post | Post['comments'][number])[],
    likedReplies: [] as number[],
    order: [] as string[],
    unread: [1, 2, 3],
    alerts: [2, 3, 2, 1],
    updates: [1, 3],
    memo: {} as Record<number, string>,
    muted: [] as number[],
    pinned: [] as number[],
    dark: window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
    settings: Object.fromEntries(notices.map((n) => [n, true])),
    privacy: Object.fromEntries(privacy.map((n) => [n, '公开'])),
    drafts: {} as Record<number, Draft>,
    applications: [
      {
        evidence: [] as Media[],
        id: 1,
        user: 3,
        dept: '音乐部',
        reason: '参加了本学期乐队排练。',
        status: '待处理',
      },
    ],
    site: {
      video: '',
      history: '2026 社团春日创作展',
      staff: '晒你技术部',
      sponsors: '全体社团成员',
      heading: '晒你动漫社',
      intro: '在这里，我们因热爱相遇。一起画画、创作、分享生活，让每一种喜欢都能闪闪发光。',
      about: '晒你动漫社是由 ACG 爱好者共同建设的创作交流社区。',
      contact: '欢迎通过晒你 App 联系部门负责人。',
      banner: '/images/club.png',
    },
    announcements: ['欢迎来到晒你社区！分享你的第一篇创作吧。'],
  };
}
