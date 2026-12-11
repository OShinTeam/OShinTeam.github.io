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
    description: '我们的官网正式上线',
  },
  {
    date: '2026-05',
    title: '组织成立',
    description: 'OShinTeam 在 GitHub 成立。',
  },
];
