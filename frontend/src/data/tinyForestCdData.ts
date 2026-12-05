export const TINYFORESTCD_META = {
  journal: 'IEEE Transactions on Geoscience and Remote Sensing, Vol. 64, 2026 (5600916)',
  title:
    'TinyForestCD: A Lightweight Approach for Enhanced Detection of Forest Changes in Sentinel-2 Imagery',
  authors: 'Changlong Lei, Enping Yan, Kaiqi Li, Dengkui Mo, and Jiawei Jiang',
  affiliations:
    'Central South University of Forestry and Technology (Changsha) & Sun Yat-sen University (Zhuhai)',
  doi: '10.1109/TGRS.2025.3647674',
  publishedDate: '7 January 2026',
  pdfPath: '/papers/TinyForestCD_IEEE_TGRS_2026.pdf',
  pdfFilename: 'TinyForestCD_IEEE_TGRS_2026.pdf',
  faoDefinition:
    'FAO defines forest as land > 0.5 ha with tree canopy cover > 10%. At Sentinel-2 10 m resolution, 0.5 ha equals 50 contiguous pixels.',
  abstract:
    'Deep learning forest change detectors suffer from extreme class imbalance (only 0.62% positive change area) and high false-positive rates caused by seasonal phenology and non-forest vegetation. TinyForestCD combines a shared-weight Siamese EfficientNet-b4 (first 3 blocks) encoder, Mix and Attention Mask Blocks (MAMB), a Global Grouped Coordinate Attention (GGCA, G=4) module, and a hybrid Dice + CE_OHEM (threshold 0.7) loss — achieving 80.65% F1 and 67.57% IoU with only 0.29M parameters and 1.54G FLOPs (~70 FPS).',
  bibtex: `@article{lei2026tinyforestcd,
  author={Lei, Changlong and Yan, Enping and Li, Kaiqi and Mo, Dengkui and Jiang, Jiawei},
  journal={IEEE Transactions on Geoscience and Remote Sensing},
  title={TinyForestCD: A Lightweight Approach for Enhanced Detection of Forest Changes in Sentinel-2 Imagery},
  year={2026},
  volume={64},
  pages={1-16},
  doi={10.1109/TGRS.2025.3647674}
}`,
};

export const PAPER_BENCHMARK_TABLE_III = [
  { model: 'FC-EF', paramsM: 1.35, flopsG: 3.57, precision: 70.27, recall: 67.42, f1: 68.82, iou: 52.46 },
  { model: 'FC-Siam-conc', paramsM: 1.55, flopsG: 5.32, precision: 67.72, recall: 71.25, f1: 69.44, iou: 53.19 },
  { model: 'FC-Siam-diff', paramsM: 1.35, flopsG: 4.72, precision: 68.83, recall: 66.71, f1: 66.75, iou: 51.23 },
  { model: 'IFNet', paramsM: 50.71, flopsG: 82.26, precision: 76.30, recall: 74.19, f1: 75.23, iou: 60.29 },
  { model: 'SNUNet', paramsM: 12.04, flopsG: 54.82, precision: 72.10, recall: 87.40, f1: 79.02, iou: 65.31 },
  { model: 'BIT', paramsM: 11.94, flopsG: 8.73, precision: 73.84, recall: 73.51, f1: 73.67, iou: 58.32 },
  { model: 'ChangeFormer', paramsM: 41.11, flopsG: 202.62, precision: 76.72, recall: 75.19, f1: 75.94, iou: 61.22 },
  { model: 'AMTNet', paramsM: 24.67, flopsG: 21.56, precision: 73.82, recall: 74.09, f1: 73.96, iou: 58.67 },
  { model: 'TinyCD', paramsM: 0.28, flopsG: 1.54, precision: 80.50, recall: 78.96, f1: 79.72, iou: 66.28 },
  { model: 'HANet', paramsM: 3.03, flopsG: 17.62, precision: 74.21, recall: 77.78, f1: 75.96, iou: 61.23 },
  { model: 'TinyForestCD (Ours)', paramsM: 0.29, flopsG: 1.54, precision: 82.03, recall: 79.31, f1: 80.65, iou: 67.57, highlight: true },
];

export const PAPER_ABLATION_TABLE_IV = [
  { variant: 'TinyCD (Base)', paramsM: 0.28, flopsG: 1.54, precision: 80.50, recall: 78.96, f1: 79.72, iou: 66.28 },
  { variant: 'Base + Hybrid Loss (Dice + CE_OHEM)', paramsM: 0.28, flopsG: 1.54, precision: 78.54, recall: 81.34, f1: 79.91, iou: 66.55 },
  { variant: 'Base + GGCA (G=4)', paramsM: 0.29, flopsG: 1.54, precision: 82.45, recall: 78.60, f1: 80.48, iou: 67.33 },
  { variant: 'TinyForestCD (GGCA + Hybrid OHEM)', paramsM: 0.29, flopsG: 1.54, precision: 82.03, recall: 79.31, f1: 80.65, iou: 67.57 },
];

export const PAPER_GGCA_GROUPS_TABLE_V = [
  { groups: 2, studyPre: 83.47, studyRc: 76.31, studyF1: 79.73, studyIoU: 66.29, shaoguanF1: 80.47, shaoguanIoU: 67.33 },
  { groups: 4, studyPre: 82.45, studyRc: 78.60, studyF1: 80.48, studyIoU: 67.33, shaoguanF1: 81.14, shaoguanIoU: 68.27, optimal: true },
  { groups: 8, studyPre: 79.91, studyRc: 80.46, studyF1: 80.18, studyIoU: 66.92, shaoguanF1: 80.71, shaoguanIoU: 67.66 },
  { groups: 16, studyPre: 78.65, studyRc: 81.25, studyF1: 79.93, studyIoU: 66.57, shaoguanF1: 80.42, shaoguanIoU: 67.25 },
];

export const PAPER_ATTENTION_TABLE_VI = [
  { variant: 'Base (No Extra Attention)', paramsM: 0.28, flopsG: 1.54, f1: 79.72, iou: 66.28 },
  { variant: 'Base + scSE', paramsM: 0.29, flopsG: 1.54, f1: 79.83, iou: 66.43 },
  { variant: 'Base + CoordAttention (CA)', paramsM: 0.29, flopsG: 1.54, f1: 80.06, iou: 66.76 },
  { variant: 'Base + CrissCrossAttention (CCA)', paramsM: 0.29, flopsG: 1.62, f1: 80.04, iou: 66.72 },
  { variant: 'TinyForestCD (GGCA)', paramsM: 0.29, flopsG: 1.54, f1: 80.65, iou: 67.57 },
];

export const PAPER_EQUATIONS = [
  {
    name: 'MAMB Temporal Channel Interleaving & Grouped Mixing',
    formula: 'Z_k^c = M_k^(c/2) if c even, N_k^((c-1)/2) if c odd;  Z\'_k = PReLU(IN2d(Conv(Z_k, groups=C_k)))',
    note: 'Pairs corresponding T1/T2 channels in the same convolution group for fine-grained spatiotemporal change.',
  },
  {
    name: 'Global Grouped Coordinate Attention (GGCA, G = 4)',
    formula: 'A_h = σ(Conv_s(U\'_h,avg) + Conv_s(U\'_h,max)),  A_w = σ(Conv_s(U\'_w,avg) + Conv_s(U\'_w,max)),  U\'\' = U\' × A_h × A_w',
    note: 'Captures directional global context across height & width simultaneously at 0.01M parameter cost.',
  },
  {
    name: 'Hybrid Imbalanced Loss with OHEM (τ_OHEM = 0.7)',
    formula: 'L = L_Dice + L_CE_OHEM,  where L_Dice = 1 - (2G · Softmax(P)) / (G + Softmax(P))',
    note: 'Combines overlap optimization with Online Hard Example Mining to handle 0.62% positive change sparsity.',
  },
];
