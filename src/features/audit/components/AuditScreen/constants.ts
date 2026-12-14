import { Briefcase, GraduationCap, ShoppingBag, Smartphone } from "lucide-react";

export const examples = [
  {
    label: "shopLabel",
    hint: "shopHint",
    url: "https://www.allbirds.com",
    tone: "blue",
    Icon: ShoppingBag,
  },
  {
    label: "saasLabel",
    hint: "saasHint",
    url: "https://linear.app",
    tone: "high",
    Icon: Briefcase,
  },
  {
    label: "mobileLabel",
    hint: "mobileHint",
    url: "https://www.calm.com",
    tone: "violet",
    Icon: Smartphone,
  },
  {
    label: "coursesLabel",
    hint: "coursesHint",
    url: "https://www.duolingo.com",
    tone: "mid",
    Icon: GraduationCap,
  },
] as const;
