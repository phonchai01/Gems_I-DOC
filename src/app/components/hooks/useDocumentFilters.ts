// src/app/components/documents/useDocumentFilters.ts

export default function useDocumentFilters() {
  const parseDate = (v: string) => {
    if (!v) return new Date(NaN);
    const [d, m, y] = v.split("/");
    return new Date(Number(y), Number(m) - 1, Number(d));
  };

  const sameDay = (a: Date, b: Date) =>
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear();

  const filter = (
    items: any[],
    {
      searchText,
      quick,
      start,
      end,
      departmentFilter,
      statusFilter,
    }: any
  ) => {
    const now = new Date();
    const startDate = start ? parseDate(start) : null;
    const endDate = end ? parseDate(end) : null;

    return items.filter((doc) => {
      const d = parseDate(doc.date);
      if (isNaN(d.getTime())) return false;

      if (searchText && !doc.name.toLowerCase().includes(searchText.toLowerCase())) {
        return false;
      }

      if (departmentFilter !== "ทั้งหมด" && doc.department !== departmentFilter) {
        return false;
      }

      if (statusFilter !== "ทั้งหมด" && doc.status !== statusFilter) {
        return false;
      }

      if (quick === "วันนี้" && !sameDay(d, now)) {
        return false;
      }

      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;

      return true;
    });
  };

  return { filter };
}
