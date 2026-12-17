import {
  Accordion,
  ActionIcon,
  Alert,
  Anchor,
  Autocomplete,
  Badge,
  Button,
  Card,
  Code,
  Collapse,
  Combobox,
  createTheme,
  Drawer,
  FileInput,
  HoverCard,
  Input,
  InputWrapper,
  Loader,
  Menu,
  Modal,
  MultiSelect,
  NavLink,
  NumberInput,
  Paper,
  PasswordInput,
  Popover,
  SegmentedControl,
  Select,
  Table,
  Tabs,
  TagsInput,
  Textarea,
  TextInput,
  Title,
  Tooltip,
  rem,
} from "@mantine/core";

import { dark, gray, iris } from "./colors";
import classes from "./components.module.css";

const FONT_FAMILY =
  '"Inter Variable", Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const FONT_FAMILY_MONOSPACE = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

/** Inputs share one size and one look. */
const INPUT_DEFAULTS = {
  defaultProps: { size: "sm" },
  classNames: {
    input: classes.input,
    label: classes.inputLabel,
    description: classes.inputDescription,
    error: classes.inputError,
  },
};

/**
 * The app's one Mantine theme (UI/UX revamp §4.1 and §4.2), in light and dark. Colours of
 * surfaces and text come from cssVariables.ts.
 */
export const theme = createTheme({
  primaryColor: "iris",
  // Shade 6 in both schemes: white text on a filled button stays readable (5:1). Links and the
  // focus ring use the lighter shade 4 in dark (cssVariables.ts).
  primaryShade: { light: 6, dark: 6 },
  colors: { iris, gray, dark },
  white: "#FFFFFF",
  black: "#15171C",
  autoContrast: true,
  respectReducedMotion: true,
  cursorType: "pointer",
  focusRing: "auto",

  fontFamily: FONT_FAMILY,
  fontFamilyMonospace: FONT_FAMILY_MONOSPACE,
  headings: {
    fontFamily: FONT_FAMILY,
    fontWeight: "600",
    sizes: {
      // h2 is the page title, h4 a section title, h5 a card title.
      h1: { fontSize: rem(28), lineHeight: "1.3" },
      h2: { fontSize: rem(24), lineHeight: rem(32) },
      h3: { fontSize: rem(20), lineHeight: rem(28) },
      h4: { fontSize: rem(18), lineHeight: rem(26) },
      h5: { fontSize: rem(15), lineHeight: rem(22) },
      h6: { fontSize: rem(13), lineHeight: rem(19) },
    },
  },
  fontSizes: {
    xs: rem(12),
    sm: rem(13),
    md: rem(14),
    lg: rem(16),
    xl: rem(18),
  },
  lineHeights: {
    xs: "1.4",
    sm: "1.45",
    md: "1.5",
    lg: "1.5",
    xl: "1.45",
  },
  fontWeights: {
    regular: "400",
    medium: "500",
    bold: "600",
  },
  spacing: {
    xs: rem(8),
    sm: rem(12),
    md: rem(16),
    lg: rem(24),
    xl: rem(32),
  },
  defaultRadius: "md",
  radius: {
    xs: rem(4),
    sm: rem(6),
    md: rem(8),
    lg: rem(12),
    xl: rem(16),
  },
  shadows: {
    xs: "0 1px 2px rgba(16, 17, 20, 0.06)",
    sm: "0 1px 3px rgba(16, 17, 20, 0.08), 0 1px 2px rgba(16, 17, 20, 0.04)",
    md: "0 4px 12px rgba(16, 17, 20, 0.08), 0 1px 3px rgba(16, 17, 20, 0.06)",
    lg: "0 12px 32px rgba(16, 17, 20, 0.12), 0 2px 6px rgba(16, 17, 20, 0.06)",
    xl: "0 24px 48px rgba(16, 17, 20, 0.16), 0 4px 12px rgba(16, 17, 20, 0.08)",
  },

  components: {
    Button: Button.extend({
      defaultProps: { size: "sm", radius: "md" },
      classNames: { root: classes.button },
    }),
    ActionIcon: ActionIcon.extend({
      defaultProps: { variant: "subtle", size: "md" },
      classNames: { root: classes.actionIcon },
    }),
    Badge: Badge.extend({
      defaultProps: { variant: "light", size: "sm", radius: "sm" },
      classNames: { root: classes.badge },
    }),
    // Only the radius: Modal and Drawer draw their content with Paper too, so a default border
    // or padding here would reach them. Call sites give withBorder and p (every card does).
    Paper: Paper.extend({
      defaultProps: { radius: "lg" },
      classNames: { root: classes.paper },
    }),
    Card: Card.extend({
      defaultProps: { withBorder: true, radius: "lg", padding: "md", shadow: "none" },
      classNames: { root: classes.paper },
    }),
    Modal: Modal.extend({
      defaultProps: {
        centered: true,
        radius: "xl",
        overlayProps: { backgroundOpacity: 0.45, blur: 2 },
        transitionProps: { duration: 180 },
      },
      classNames: { content: classes.raised, header: classes.raised, title: classes.modalTitle },
    }),
    Drawer: Drawer.extend({
      defaultProps: {
        position: "right",
        size: 440,
        overlayProps: { backgroundOpacity: 0.35, blur: 2 },
        transitionProps: { duration: 220 },
      },
      classNames: { content: classes.drawerContent, header: classes.raised, title: classes.modalTitle },
      // Rounded on the inner edge only: the edge that faces the page.
      styles: (_theme: unknown, props: { position?: string }) => {
        const radius = "var(--mantine-radius-xl)";
        switch (props.position ?? "right") {
          case "right":
            return { content: { borderTopLeftRadius: radius, borderBottomLeftRadius: radius } };
          case "left":
            return { content: { borderTopRightRadius: radius, borderBottomRightRadius: radius } };
          case "bottom":
            return { content: { borderTopLeftRadius: radius, borderTopRightRadius: radius } };
          default:
            return { content: { borderBottomLeftRadius: radius, borderBottomRightRadius: radius } };
        }
      },
    }),
    Tooltip: Tooltip.extend({
      defaultProps: { withArrow: true, openDelay: 300, multiline: true },
      classNames: { tooltip: classes.tooltip },
    }),
    Menu: Menu.extend({
      defaultProps: { shadow: "md", radius: "md" },
      classNames: { dropdown: classes.raised },
    }),
    Popover: Popover.extend({
      defaultProps: { shadow: "md", radius: "md" },
      classNames: { dropdown: classes.raised },
    }),
    HoverCard: HoverCard.extend({
      defaultProps: { shadow: "md", radius: "md" },
      classNames: { dropdown: classes.raised },
    }),
    Combobox: Combobox.extend({
      defaultProps: { shadow: "md" },
      classNames: { dropdown: classes.raised },
    }),
    Tabs: Tabs.extend({
      classNames: { tab: classes.tab },
    }),
    SegmentedControl: SegmentedControl.extend({
      defaultProps: { size: "sm", radius: "md" },
      classNames: { root: classes.segmentedControl, label: classes.segmentedLabel },
    }),
    Table: Table.extend({
      defaultProps: {
        // 10 px above and below 21 px of text: 40 px rows.
        verticalSpacing: 10,
        highlightOnHover: true,
        stickyHeader: true,
        // Below the app's header, which is fixed.
        stickyHeaderOffset: "var(--app-sticky-top, var(--app-shell-header-offset, 0px))",
      },
      classNames: { table: classes.table, th: classes.tableTh, thead: classes.tableThead },
    }),
    Alert: Alert.extend({
      defaultProps: { variant: "light", radius: "md" },
      classNames: { root: classes.alert, title: classes.alertTitle },
    }),
    NavLink: NavLink.extend({
      classNames: { root: classes.navLink, label: classes.navLinkLabel },
    }),
    Loader: Loader.extend({
      defaultProps: { size: "sm" },
    }),
    Collapse: Collapse.extend({
      defaultProps: { transitionDuration: 180, transitionTimingFunction: "cubic-bezier(0.2, 0, 0, 1)" },
    }),
    Anchor: Anchor.extend({
      defaultProps: { underline: "hover" },
    }),
    Code: Code.extend({
      classNames: { root: classes.code },
    }),
    Title: Title.extend({
      classNames: { root: classes.title },
    }),
    Accordion: Accordion.extend({
      classNames: { control: classes.accordionControl },
    }),
    Input: Input.extend({ classNames: { input: classes.input } }),
    InputWrapper: InputWrapper.extend({
      classNames: { label: classes.inputLabel, description: classes.inputDescription, error: classes.inputError },
    }),
    TextInput: TextInput.extend(INPUT_DEFAULTS),
    Textarea: Textarea.extend(INPUT_DEFAULTS),
    Select: Select.extend(INPUT_DEFAULTS),
    MultiSelect: MultiSelect.extend(INPUT_DEFAULTS),
    NumberInput: NumberInput.extend(INPUT_DEFAULTS),
    Autocomplete: Autocomplete.extend(INPUT_DEFAULTS),
    TagsInput: TagsInput.extend(INPUT_DEFAULTS),
    PasswordInput: PasswordInput.extend(INPUT_DEFAULTS),
    FileInput: FileInput.extend(INPUT_DEFAULTS),
  },
});
