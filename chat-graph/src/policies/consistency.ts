export type AdviceConclusion = {
  key: string;
  value: string;
  sourceTurn: number;
  evidenceKey?: string;
};

export type ConsistencyIssue = { key: string; previous: string; current: string };

export const findContradictions = (previous: AdviceConclusion[], current: AdviceConclusion[]): ConsistencyIssue[] => {
  const byKey = new Map(previous.map((item) => [item.key, item]));
  return current.flatMap((item) => {
    const prior = byKey.get(item.key);
    if (!prior || prior.value === item.value || (item.evidenceKey && item.evidenceKey !== prior.evidenceKey)) return [];
    return [{ key: item.key, previous: prior.value, current: item.value }];
  });
};

export const conditionalAdvice = (issue: ConsistencyIssue): string => (
  `Mình cần kiểm tra thêm dữ liệu cho ${issue.key} trước khi khẳng định lại; kết luận trước đó là ${issue.previous}.`
);
