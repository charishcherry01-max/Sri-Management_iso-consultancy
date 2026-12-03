export const DOCUMENT_CATEGORIES = [
  'Manuals',
  'Procedures',
  "Work Instructions / SOP's",
  'Forms and Formats',
  'Audit Reports',
  'Certificates',
  'Other',
] as const;

export const ISO_STANDARD_OPTIONS = [
  'ISO 9001:2015',
  'ISO 14001:2015',
  'ISO 45001:2018',
  'ISO 27001:2022',
  'ISO 22000:2018',
  'ISO 15189:2022',
  'ISO 22301:2019',
  'ISO 21001:2018',
  'ISO 42001:2023',
  'IMS (Integrated Management System)',
] as const;

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function getFileBadgeLabel(filename: string): string {
  const parts = filename.split('.');
  if (parts.length < 2) return 'FILE';
  return parts[parts.length - 1].toUpperCase().slice(0, 4);
}
