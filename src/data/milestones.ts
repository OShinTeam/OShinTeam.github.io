/** 组织发展历程节点 */
export interface Milestone {
  /** 时间，格式 YYYY-MM */
  date: string;
  title: string;
  description?: string;
}

/** 按数据顺序展示为时间线（新 → 旧） */
export const milestones: Milestone[] = [
  {
    date: '2026-12',
    title: '官网上线',
    description: '官网仓库建立，开始搭建组织门户。',
  },
  {
    date: '2026-05',
    title: '组织成立',
    description: 'OShinTeam 在 GitHub 成立，明确打造下一代桌面客户端的目标。',
  },
];
