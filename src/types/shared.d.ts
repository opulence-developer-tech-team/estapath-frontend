import { BadgeTone, ButtonVariant, IconName, NavLayout, NavTheme } from "@/utils/enum";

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
}

export interface LogoMarkProps {
  size?: number;
  onDark?: boolean;
}

// What the security headers depend on, per request (src/lib/security.ts).
export interface SecurityHeaderOptions {
  nonce: string;
  // The page was requested over HTTPS (directly or behind a proxy).
  https: boolean;
}

export interface ButtonLinkProps {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  // Leaves the app (tel:, WhatsApp): a plain link; web addresses open in a new tab.
  external?: boolean;
  children: React.ReactNode;
}

export interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
}
