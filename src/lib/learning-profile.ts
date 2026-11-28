export function lessonCompletion(lessonIds: string[], completedIds: string[]) {
  const lessons = new Set(lessonIds);
  const completed = new Set(completedIds.filter(id => lessons.has(id))).size;
  return { total: lessons.size, completed, percent: lessons.size ? Math.round(completed / lessons.size * 100) : 0 };
}