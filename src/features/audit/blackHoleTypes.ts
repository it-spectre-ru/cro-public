export type LeadIconType = "form" | "phone" | "rub" | "usd";
export interface LeadItem {
  id: string;
  label: string;
  shortLabel?: string;
  icon?: LeadIconType;
  value?: string;
}
export interface BlackHoleHeroProps {
  size?: number;
  preset?: "warm" | "cool";
  colors?: { core?: string; ringPrimary?: string; ringSecondary?: string; calmAccent?: string };
  speed?: number;
  leads: LeadItem[];
  objections?: string[];
  enableObjections?: boolean;
  enableClickBurst?: boolean;
  isPausedByCTA: boolean;
  className?: string;
}
