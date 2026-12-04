import { BadgeTone, ButtonVariant } from "@/utils/enum";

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

export interface PageHeaderProps {
  title: string;
  description?: string;
}

export interface NavItem {
  href: string;
  label: string;
}

export interface StatusBadgeProps {
  label: string;
  tone: BadgeTone;
}

export interface AppLogoProps {
  href?: string;
}

// What the security headers depend on, per request (src/lib/security.ts).
export interface SecurityHeaderOptions {
  nonce: string;
  // The page was requested over HTTPS (directly or behind a proxy).
  https: boolean;
}
