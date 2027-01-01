import type { LinkProps } from "next/link";
import { BadgeTone, ButtonVariant, IconName, LoadingShape, NavLayout, NavTheme } from "@/utils/enum";

// A part whose scripts come when it is opened: itself once they are here.
export interface LaterPart<P> {
  ready: () => React.ComponentType<P> | null;
  load: () => Promise<React.ComponentType<P>>;
}

export interface ClientProviderProps {
  children: React.ReactNode;
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  ref?: React.Ref<HTMLInputElement>;
}

export interface SelectOption {
  value: string;
  label: string;
}

// A few ways to go on, one of them chosen: buttons side by side.
export interface ChoiceButtonsProps<Value extends string> {
  label: string;
  // The label is read out, not shown: what is around says it already.
  labelHidden?: boolean;
  name: string;
  value: Value;
  options: { value: Value; label: string }[];
  onChange: (value: Value) => void;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
}

export interface SpinnerProps {
  className?: string;
}

export interface MessageStateProps {
  message: string;
}

export interface LoadingStateProps extends MessageStateProps {
  shape?: LoadingShape;
}

export interface PageHeaderProps {
  title: string;
  description?: string;
}

export interface NavItem {
  href: string;
  label: string;
  // Shown beside the label in the desktop sidebar.
  icon?: IconName;
  // Active only on this exact page (an estate's first tab), not its sub-pages.
  exact?: boolean;
}

// UI-M: a group in the phone's "More" sheet (a heading is optional).
export interface NavSection {
  title?: string;
  items: NavItem[];
}

// Every menu of the signed-in app, worked out once from the role and
// permissions: the desktop sidebar has all of it; the phone's navigation bar
// and the tablet's rail have the primary four plus More, which opens the rest.
export interface AppNavigation {
  all: NavItem[];
  primary: NavItem[];
  more: NavSection[];
}

export interface NavLinksProps {
  items: NavItem[];
  layout: NavLayout;
  theme?: NavTheme;
}

export interface StatusBadgeProps {
  label: string;
  tone: BadgeTone;
}

export interface IconProps {
  name: IconName;
  className?: string;
}

export interface AppLogoProps {
  href?: string;
  // On a dark background (desktop sign-in panel, platform header).
  onDark?: boolean;
  // Headers: only the mark on screens under 400 px.
  compact?: boolean;
  // Height in px; the width follows the drawing (default 32).
  height?: number;
}

// What the security headers depend on, per request (src/lib/security.ts).
export interface SecurityHeaderOptions {
  nonce: string;
  // The page was requested over HTTPS (directly or behind a proxy).
  https: boolean;
}

// Next's Link; `prefetch` is decided for it (doc 18 §B).
export interface PageLinkProps extends Omit<LinkProps<string>, "prefetch">, Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps<string>> {
  ref?: React.Ref<HTMLAnchorElement>;
}

export interface FetchAheadProviderProps {
  // The menu's screens, the bar's before More's, in the order to fetch them ahead.
  screens: string[];
  children: React.ReactNode;
}

export interface ButtonLinkProps {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  // Leaves the app (tel:, WhatsApp): a plain link; web addresses open in a new tab.
  external?: boolean;
  // External links only: looks off, and goes nowhere.
  disabled?: boolean;
  children: React.ReactNode;
}

export interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
}

// UI-M snackbar: a short message after an action succeeded, with at most
// one action (Undo only where a safe, non-money reverse exists).
export interface SnackbarAction {
  label: string;
  onAction: () => void;
}

export interface SnackbarMessage {
  message: string;
  action?: SnackbarAction;
}

export interface SnackbarContextValue {
  show: (snack: SnackbarMessage) => void;
  dismiss: () => void;
}

// What sits at the bottom of a phone screen, so the snackbar can sit above it.
export interface BottomChrome {
  navBar: boolean;
  fab: boolean;
}

export interface BottomChromeContextValue {
  chrome: BottomChrome;
  setChrome: (part: keyof BottomChrome, shown: boolean) => void;
}

export interface FabProps {
  label: string;
  icon: IconName;
  href: string;
}

export interface SkeletonProps {
  className?: string;
}

export interface SkeletonFrameProps {
  // Read to screen readers while the shapes are shown.
  label: string;
  children: React.ReactNode;
}

export interface MoreSheetProps {
  sections: NavSection[];
  open: boolean;
  onClose: () => void;
  onSignOut: () => void;
  isSigningOut: boolean;
}

export interface PrimaryNavProps {
  items: NavItem[];
  moreActive: boolean;
  moreOpen: boolean;
  onMore: () => void;
}

// Mirrors IBuyerRef in estapath-backend/src/buyer/interface.ts. A removed
// buyer has no page and no number: "Removed buyer" (18 §E4a).
export interface BuyerRef {
  id: string;
  name: string;
  isRemoved?: true;
}

export interface MoreFieldsProps {
  label: string;
  // Open from the start: something in it is already filled in.
  startOpen?: boolean;
  children: ReactNode;
}

export interface MissingStepProps {
  message: string;
  // Left out for somebody who can't do it.
  href?: string;
  label?: string;
}
