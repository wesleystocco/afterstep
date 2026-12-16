const PATHS = {
  home: ['M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  dumbbell: ['M6 8v8M2 10v4M18 8v8M22 10v4M6 12h12'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0'],
  plus: ['M12 5v14M5 12h14'],
  droplet: ['M12 3s6 6.2 6 10.5A6 6 0 0 1 6 13.5C6 9.2 12 3 12 3z'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  close: ['M6 6l12 12M18 6L6 18'],
  'chevron-left': ['M15 5l-7 7 7 7'],
  'chevron-right': ['M9 5l7 7-7 7'],
  alert: ['M12 4l9 16H3L12 4z', 'M12 10v4M12 17.5v.01'],
  'wifi-off': ['M3 3l18 18', 'M2 9a15 15 0 0 1 5-3M22 9a15 15 0 0 0-8-4', 'M5.5 12.5a10 10 0 0 1 3-2M18.5 12.5a10 10 0 0 0-4-2.2', 'M12 19.5v.01'],
  'arrow-right': ['M5 12h14M13 6l6 6-6 6'],
  trash: ['M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3'],
} as const;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

export function Icon({ name, size = 22, title }: { name: IconName; size?: number; title?: string }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round"
      {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
    >
      {title && <title>{title}</title>}
      {PATHS[name].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
