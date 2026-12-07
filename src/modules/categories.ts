import type { ModuleCategoryId } from '@/schemas/module';

export interface ModuleCategoryMeta {
  id: ModuleCategoryId;
  code: string;
  label: string;
  englishLabel: string;
  description: string;
}

export const MODULE_CATEGORIES: ModuleCategoryMeta[] = [
  {
    id: 'character',
    code: '01',
    label: '角色基础',
    englishLabel: 'Character Base',
    description: '主视觉、三视图、比例与细节结构展示',
  },
  {
    id: 'profile',
    code: '02',
    label: '角色档案',
    englishLabel: 'Character Profile',
    description: '姓名、身份、性格、爱好与背景故事设定',
  },
  {
    id: 'visual',
    code: '03',
    label: '视觉规范',
    englishLabel: 'Visual Guidelines',
    description: '标准色彩、辅助色彩、字体、辅助图形与纹样',
  },
  {
    id: 'expression',
    code: '04',
    label: '表情动作',
    englishLabel: 'Expressions & Poses',
    description: '表情包矩阵、动态动作、姿态组合与情绪演变',
  },
  {
    id: 'narrative',
    code: '05',
    label: '文化叙事',
    englishLabel: 'Cultural Narrative',
    description: '设计说明、文化背景、元素提取与创作过程',
  },
  {
    id: 'merchandise',
    code: '06',
    label: '文创衍生',
    englishLabel: 'Merchandise',
    description: '文创产品、包装、徽章、钥匙扣、玩偶与服饰',
  },
  {
    id: 'branding',
    code: '07',
    label: '品牌应用',
    englishLabel: 'Brand Applications',
    description: '宣传海报、品牌视觉、空间与社交媒体应用',
  },
  {
    id: 'custom',
    code: '08',
    label: '自定义模块',
    englishLabel: 'Custom Blocks',
    description: '自由图片容器、文字框、图文组合与标题区',
  },
];
