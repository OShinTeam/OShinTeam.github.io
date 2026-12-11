/**
 * GitHub 组织与仓库信息。
 * 数据快照取自 https://api.github.com/orgs/OShinTeam（2026-12-11）；
 * Star 数在页面加载后会自动刷新，其余字段更新时重新获取即可。
 */

export interface Repository {
  /** 仓库名，同时用于自动刷新 Star 数时与 GitHub API 结果匹配 */
  name: string;
  description: string;
  url: string;
  language: string | null;
  stars: number;
  updatedAt: string;
}

export interface OrganizationMember {
  login: string;
  name: string;
  url: string;
  blog: string;
  bio: string;
  avatarUrl: string;
  role: string;
}

export const organization = {
  name: 'OShinTeam',
  description: '下一代桌面客户端',
  url: 'https://github.com/OShinTeam',
  website: 'https://oshin.team/',
  email: 'contact@oshin.team',
  location: 'China',
  createdAt: '2026-05-16',
  publicRepos: 14,
  followers: 4,
};

/** 组织公开成员 */
export const members: OrganizationMember[] = [
  {
    login: 'mogumc',
    name: 'MoGuQAQ',
    url: 'https://github.com/mogumc',
    blog: 'https://blog.moguq.top/',
    bio: '咕噜咕噜 :> Not PM',
    avatarUrl: 'https://avatars.githubusercontent.com/u/67809394?v=4',
    role: 'Owner',
  },
  {
    login: 'WenqiOfficial',
    name: 'Chang Lee',
    url: 'https://github.com/WenqiOfficial',
    blog: 'https://blog.wenqi.icu/',
    bio: 'Exploring the vast ocean of programming. Full stack developer.',
    avatarUrl: 'https://avatars.githubusercontent.com/u/67701681?v=4',
    role: 'Member',
  },
  {
    login: 'LunaticBaka9',
    name: 'IceGoblinCoder',
    url: 'https://github.com/LunaticBaka9',
    blog: 'https://lunaticbaka9.github.io/LunaticBaka9/',
    bio: 'Meow',
    avatarUrl: 'https://avatars.githubusercontent.com/u/108184067?v=4',
    role: 'Member',
  },
];

/** 组织公开项目（不含 .github 资料仓库），按 Star 数、最近更新排序 */
export const repositories: Repository[] = [
  {
    name: 'OShin',
    description: 'OShin - 多网盘聚合客户端',
    url: 'https://github.com/OShinTeam/OShin',
    language: 'TypeScript',
    stars: 4,
    updatedAt: '2026-08-13',
  },
  {
    name: 'MGL',
    description: 'Muilt Game Launcher - 一站式游戏启动器',
    url: 'https://github.com/OShinTeam/MGL',
    language: 'Vue',
    stars: 3,
    updatedAt: '2026-05-17',
  },
  {
    name: 'BuddySwitch',
    description: '更高效的 WorkBuddy / CodeBuddy 自定义模型管理',
    url: 'https://github.com/OShinTeam/BuddySwitch',
    language: 'Go',
    stars: 1,
    updatedAt: '2026-11-27',
  },
  {
    name: 'OShinDownload',
    description: 'OShinDownload 是基于OShinD的图形化跨平台下载工具',
    url: 'https://github.com/OShinTeam/OShinDownload',
    language: 'Go',
    stars: 0,
    updatedAt: '2026-12-06',
  },
  {
    name: 'BuddySwitchHub',
    description: '',
    url: 'https://github.com/OShinTeam/BuddySwitchHub',
    language: null,
    stars: 0,
    updatedAt: '2026-10-17',
  },
  {
    name: 'KinhDesktop',
    description: 'KinhWeb 桌面客户端',
    url: 'https://github.com/OShinTeam/KinhDesktop',
    language: 'Go',
    stars: 0,
    updatedAt: '2026-10-05',
  },
  {
    name: 'OShinD',
    description:
      'Go 编写的轻量级多协议多线程下载工具，支持 HTTP/HTTPS/FTP/SFTP，断点续传、多源 CDN、文件校验，支持 CLI 和 FFI 接入',
    url: 'https://github.com/OShinTeam/OShinD',
    language: 'Go',
    stars: 0,
    updatedAt: '2026-10-05',
  },
  {
    name: 'MGL_Res',
    description: 'MGL配置市场',
    url: 'https://github.com/OShinTeam/MGL_Res',
    language: null,
    stars: 0,
    updatedAt: '2026-09-04',
  },
  {
    name: 'OShinC',
    description:
      'Go 编写的Lua 脚本执行引擎，提供安全沙箱环境和权限控制，支持 CLI 和 FFI 接入',
    url: 'https://github.com/OShinTeam/OShinC',
    language: 'Go',
    stars: 0,
    updatedAt: '2026-08-22',
  },
  {
    name: 'Chihaya',
    description: 'Chihaya 是一款轻量级探针后端，基于Komari生态开发。',
    url: 'https://github.com/OShinTeam/Chihaya',
    language: null,
    stars: 0,
    updatedAt: '2026-07-29',
  },
  {
    name: 'Chihaya-web',
    description: '',
    url: 'https://github.com/OShinTeam/Chihaya-web',
    language: null,
    stars: 0,
    updatedAt: '2026-07-22',
  },
  {
    name: 'OShinHub',
    description: 'OShin 插件市场',
    url: 'https://github.com/OShinTeam/OShinHub',
    language: null,
    stars: 0,
    updatedAt: '2026-05-16',
  },
];

/** 所有公开项目的 Star 总数，页面加载后会以 GitHub API 返回的数据刷新 */
export const totalStars = repositories.reduce((sum, repo) => sum + repo.stars, 0);
