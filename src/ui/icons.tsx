import {
  ArrowRight, ArrowsClockwise, ArrowsLeftRight, Barbell, Buildings, Calendar, ChalkboardTeacher, Camera, CaretDown, CaretLeft, CaretRight, CaretUp, ChartLineUp, Check, Clock, CloudCheck, CloudSlash, DotsThree, Drop, Eye, EyeSlash, Fire, ForkKnife, Gear, Heartbeat, House, Lightning, ListChecks, Lock, Moon, Palette, PencilSimple, PersonSimpleRun, Play, Pause, Plus, QrCode, Ruler, Scan, ShieldCheck, SignOut, Sparkle, Star, Target, Timer, Trash, Trophy, User, UsersThree, Warning, WifiSlash, X,
  type Icon as PhosphorIcon, type IconWeight,
} from '@phosphor-icons/react';

/** Ícones do app: família Phosphor (6 pesos; "duotone" para estados ativos com brilho). */
const ICONS = {
  home: House,
  dumbbell: Barbell,
  user: User,
  plus: Plus,
  droplet: Drop,
  check: Check,
  close: X,
  'chevron-left': CaretLeft,
  'chevron-right': CaretRight,
  alert: Warning,
  'wifi-off': WifiSlash,
  trash: Trash,
  'arrow-right': ArrowRight,
  food: ForkKnife,
  star: Star,
  chart: ChartLineUp,
  heart: Heartbeat,
  ruler: Ruler,
  bolt: Lightning,
  sparkle: Sparkle,
  run: PersonSimpleRun,
  timer: Timer,
  fire: Fire,
  moon: Moon,
  target: Target,
  'cloud-check': CloudCheck,
  'cloud-off': CloudSlash,
  sync: ArrowsClockwise,
  eye: Eye,
  'eye-off': EyeSlash,
  shield: ShieldCheck,
  play: Play,
  pause: Pause,
  gear: Gear,
  logout: SignOut,
  camera: Camera,
  scan: Scan,
  calendar: Calendar,
  list: ListChecks,
  more: DotsThree,
  edit: PencilSimple,
  clock: Clock,
  trophy: Trophy,
  lock: Lock,
  gym: Buildings,
  teacher: ChalkboardTeacher,
  palette: Palette,
  qr: QrCode,
  users: UsersThree,
  'chevron-up': CaretUp,
  'chevron-down': CaretDown,
  swap: ArrowsLeftRight,
} satisfies Record<string, PhosphorIcon>;

export type IconName = keyof typeof ICONS;
export type { IconWeight };
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

export function Icon({
  name, size = 22, title, weight = 'regular', className,
}: { name: IconName; size?: number; title?: string; weight?: IconWeight; className?: string }) {
  const Glyph = ICONS[name];
  return (
    <Glyph
      size={size} weight={weight} className={className}
      {...(title ? { role: 'img', 'aria-label': title, alt: title } : { 'aria-hidden': true })}
    />
  );
}
