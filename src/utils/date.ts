const isValidDate = (date: Date) => !Number.isNaN(date.getTime());

export const formatDate = (dateString?: string) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (!isValidDate(date)) return '';
  return date.toLocaleDateString('ar-EG', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

export const formatTime = (dateString?: string) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (!isValidDate(date)) return '';
  return date.toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

export const getDateInputValue = (dateString?: string) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (!isValidDate(date)) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getTimeInputValue = (dateString?: string) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (!isValidDate(date)) return '';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
};

export const parseTimeFromDisplay = (displayValue?: string) => {
  if (!displayValue) return '';
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(displayValue);
  return match ? displayValue : '';
};

export const combineDateAndTime = (date: string, time: string) => {
  if (!date) return '';
  const normalizedTime = time || '00:00';
  return `${date}T${normalizedTime}:00`;
};

export const formatDateTime = (dateString?: string) => {
  if (!dateString) return '';
  return `${formatDate(dateString)} ${formatTime(dateString)}`.trim();
};
