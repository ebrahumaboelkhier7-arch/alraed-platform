export const gradeLabelMap: Record<string, string> = {
  '1st_prep': 'الصف الأول الإعدادي',
  '2nd_prep': 'الصف الثاني الإعدادي',
  '3rd_prep': 'الصف الثالث الإعدادي',
  '1st_sec': 'الصف الأول الثانوي',
  '2nd_sec': 'الصف الثاني الثانوي',
  '3rd_sec': 'الصف الثالث الثانوي',
};

export const gradeOrder = [
  '1st_prep',
  '2nd_prep',
  '3rd_prep',
  '1st_sec',
  '2nd_sec',
  '3rd_sec',
];

export const getGradeLabel = (grade?: string) => {
  if (!grade) return 'غير محدد';
  return gradeLabelMap[grade] || grade;
};

export const gradeOptions = [
  { value: '', label: 'كل الصفوف' },
  { value: '1st_prep', label: 'الصف الأول الإعدادي' },
  { value: '2nd_prep', label: 'الصف الثاني الإعدادي' },
  { value: '3rd_prep', label: 'الصف الثالث الإعدادي' },
  { value: '1st_sec', label: 'الصف الأول الثانوي' },
  { value: '2nd_sec', label: 'الصف الثاني الثانوي' },
  { value: '3rd_sec', label: 'الصف الثالث الثانوي' },
];
