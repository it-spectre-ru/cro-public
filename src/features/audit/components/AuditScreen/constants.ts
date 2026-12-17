import { Briefcase, GraduationCap, ShoppingBag, Smartphone } from "lucide-react";

export const examples = [
  {
    label: "shopLabel",
    host: "allbirds.com",
    url: "https://www.allbirds.com",
    tone: "blue",
    Icon: ShoppingBag,
  },
  {
    label: "saasLabel",
    host: "linear.app",
    url: "https://linear.app",
    tone: "high",
    Icon: Briefcase,
  },
  {
    label: "mobileLabel",
    host: "calm.com",
    url: "https://www.calm.com",
    tone: "violet",
    Icon: Smartphone,
  },
  {
    label: "coursesLabel",
    host: "duolingo.com",
    url: "https://www.duolingo.com",
    tone: "mid",
    Icon: GraduationCap,
  },
] as const;
