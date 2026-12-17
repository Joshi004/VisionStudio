import {
  IconActivity,
  IconAlertCircle,
  IconAlertTriangle,
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconArchive,
  IconArchiveOff,
  IconArrowUpRight,
  IconArrowsSort,
  IconBan,
  IconBook2,
  IconBrandYoutube,
  IconChalkboard,
  IconChartDots3,
  IconCheck,
  IconChecks,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconCircleCheck,
  IconCircleDashed,
  IconCircleOff,
  IconClock,
  IconCoin,
  IconCopy,
  IconDeviceDesktop,
  IconDots,
  IconEyeOff,
  IconDownload,
  IconExternalLink,
  IconEye,
  IconFileUnknown,
  IconFilter,
  IconFlask,
  IconHandStop,
  IconHeartbeat,
  IconHelpCircle,
  IconHistory,
  IconHourglass,
  IconInbox,
  IconInfoCircle,
  IconKeyboard,
  IconLayoutCards,
  IconLayoutColumns,
  IconLink,
  IconLayoutDashboard,
  IconLayoutGrid,
  IconLayoutRows,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconListCheck,
  IconListDetails,
  IconLoader2,
  IconLock,
  IconLockOpen,
  IconMapPin,
  IconMasksTheater,
  IconMaximize,
  IconMessagePlus,
  IconMicrophone,
  IconMinimize,
  IconMoon,
  IconMovie,
  IconMusic,
  IconPencil,
  IconPhoto,
  IconPin,
  IconPlayerPause,
  IconPlayerRecord,
  IconPlayerPlay,
  IconPlayerStop,
  IconPlayerTrackNext,
  IconPlus,
  IconPresentation,
  IconRefresh,
  IconRefreshDot,
  IconReload,
  IconRepeat,
  IconRotateClockwise,
  IconSearch,
  IconServer2,
  IconSettings,
  IconSlideshow,
  IconSparkles,
  IconSun,
  IconTable,
  IconTrash,
  IconUnlink,
  IconUpload,
  IconUsers,
  IconVideo,
  IconVolume,
  IconVolumeOff,
  IconX,
  IconZoomIn,
  IconZoomOut,
  IconZoomReset,
} from "@tabler/icons-react";
import type { Icon } from "@tabler/icons-react";

/** A Tabler icon component, as stored in `Icons`. */
export type AppIcon = Icon;

/**
 * Icon sizes in pixels (UI/UX revamp §4.3): in a badge, inline with text, in a button, in
 * navigation, in a page header. The stroke (1.75) is set once for every Tabler icon in `ui/theme/global.css`.
 */
export const ICON_SIZE = {
  badge: 12,
  inline: 14,
  button: 16,
  nav: 18,
  header: 20,
} as const;

/**
 * One icon per concept, everywhere (§4.3, D-2). Call sites use a concept, never a Tabler name,
 * so changing a concept's icon is one edit here:
 *
 * ```tsx
 * <Button leftSection={<Icons.generate size={ICON_SIZE.button} />}>Generate</Button>
 * ```
 *
 * The status icons of §4.11 are here too, under the status key's name; `StatusBadge` (UX-006)
 * reads them.
 */
export const Icons = {
  // Places.
  projects: IconLayoutGrid,
  activity: IconActivity,
  lab: IconFlask,
  settings: IconSettings,
  demo: IconPresentation,
  story: IconBook2,
  characters: IconUsers,
  environments: IconMapPin,
  scenes: IconSlideshow,
  speech: IconMicrophone,
  music: IconMusic,
  shots: IconVideo,
  graphics: IconChartDots3,
  render: IconMovie,
  thumbnail: IconPhoto,
  publish: IconBrandYoutube,

  // What a project makes (its kind, UX-012): the new-project cards, a project without a picture.
  storyKind: IconMasksTheater,
  explainerKind: IconChalkboard,

  // Verbs (§4.11).
  generate: IconSparkles,
  regenerate: IconRefresh,
  regenerateWithNote: IconMessagePlus,
  retry: IconRotateClockwise,
  edit: IconPencil,
  accept: IconCheck,
  reject: IconX,
  /** Accept every piece that supports a claim (evidence review, UX-018). */
  acceptAll: IconChecks,
  /** Nothing shown over the words: "No proof on screen", "No footage here" (UX-018). */
  nothingShown: IconEyeOff,
  markReviewed: IconChecks,
  useThis: IconCircleCheck,
  lock: IconLock,
  unlock: IconLockOpen,
  delete: IconTrash,
  /** Hide from a library without deleting (UX-030); `unarchive` brings it back. */
  archive: IconArchive,
  unarchive: IconArchiveOff,
  run: IconPlayerPlay,
  stop: IconPlayerStop,
  continue: IconPlayerTrackNext,
  pause: IconPlayerPause,
  /** Start recording the voice (`Recorder`). */
  record: IconPlayerRecord,
  preview: IconEye,
  openReview: IconListCheck,
  compare: IconLayoutColumns,
  upload: IconUpload,
  download: IconDownload,
  copy: IconCopy,
  copied: IconCheck,
  add: IconPlus,
  /** Take out of a list, nothing destroyed (§4.11 "Remove"); also closes a chip or a tag. */
  remove: IconX,
  /** Join a found character or place to a library item (UX-025); `unlink` removes the link. */
  link: IconLink,
  unlink: IconUnlink,

  // Costs and where work runs (§4.12).
  paid: IconCoin,
  remoteServer: IconServer2,

  // Media (§4.13, UX-008).
  play: IconPlayerPlay,
  volume: IconVolume,
  muted: IconVolumeOff,
  loop: IconRepeat,
  fullscreen: IconMaximize,
  exitFullscreen: IconMinimize,
  zoomIn: IconZoomIn,
  zoomOut: IconZoomOut,
  zoomReset: IconZoomReset,
  /** Closes a full-screen view (the Lightbox). */
  close: IconX,

  // Help and the shell.
  help: IconHelpCircle,
  /** The info mark of `InfoHint`: more about the thing next to it. */
  info: IconInfoCircle,
  keyboard: IconKeyboard,
  /** The system status (the top bar's dot), where it is named in a list: the command palette. */
  systemStatus: IconHeartbeat,
  moreActions: IconDots,
  filter: IconFilter,
  sort: IconArrowsSort,
  search: IconSearch,
  /** Open an item's own page from a menu (a project's ⋯ menu, UX-011). */
  open: IconArrowUpRight,
  /** A list shown as cards or as a table (the projects home's view switch, UX-011). */
  viewCards: IconLayoutCards,
  viewTable: IconTable,
  /** A link that leaves the app (opens in a new tab). */
  external: IconExternalLink,
  empty: IconInbox,
  /** The app shell (UX-009): the sidebar's collapse toggle. */
  collapseSidebar: IconLayoutSidebarLeftCollapse,
  expandSidebar: IconLayoutSidebarLeftExpand,
  /** The theme menu: follow the system, light, dark. */
  themeSystem: IconDeviceDesktop,
  themeLight: IconSun,
  themeDark: IconMoon,
  /** Load every page's data again from the server (the help menu's "Refresh all"). */
  reload: IconReload,
  /** A page that does not exist (Not found). */
  notFound: IconFileUnknown,
  /** The chosen item of a menu (the theme, the open step). */
  chosen: IconCheck,
  /** Between breadcrumbs. */
  crumbSeparator: IconChevronRight,
  /** The project workspace (UX-013): the Overview entry, the step rail's drawer, the classic view. */
  overview: IconLayoutDashboard,
  steps: IconListDetails,
  classicView: IconLayoutRows,

  // Direction and disclosure.
  back: IconArrowLeft,
  /** "leads to", between two things in a line. */
  arrowRight: IconArrowRight,
  moveUp: IconArrowUp,
  moveDown: IconArrowDown,
  moveEarlier: IconArrowLeft,
  moveLater: IconArrowRight,
  previous: IconChevronLeft,
  next: IconChevronRight,
  /** A folded group (`Disclosure`), and a button that opens a menu. */
  collapsed: IconChevronRight,
  expanded: IconChevronDown,
  menu: IconChevronDown,

  // Status (§4.11), by status key.
  done: IconCircleCheck,
  running: IconLoader2,
  queued: IconClock,
  needsYou: IconHandStop,
  problem: IconAlertTriangle,
  failed: IconAlertTriangle,
  outOfDate: IconHistory,
  ready: IconPlayerPlay,
  /** `paused` uses `pause`. */
  waiting: IconHourglass,
  off: IconCircleOff,
  cancelled: IconBan,
  notStarted: IconCircleDashed,
  toReview: IconEye,
  accepted: IconCheck,
  rejected: IconX,
  reviewed: IconChecks,
  changed: IconRefreshDot,
  inUse: IconPin,
  locked: IconLock,
  warning: IconAlertCircle,
} as const satisfies Record<string, AppIcon>;

export type IconConcept = keyof typeof Icons;
