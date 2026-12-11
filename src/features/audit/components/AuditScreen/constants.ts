import { Briefcase, GraduationCap, ShoppingBag, Smartphone } from "lucide-react";

export const examples = [
  {
    label: "Интернет-магазин",
    hint: "Корзина ~2,3%",
    url: "https://www.allbirds.com",
    tone: "blue",
    Icon: ShoppingBag,
  },
  {
    label: "B2B SaaS",
    hint: "Триал ~4,1%",
    url: "https://linear.app",
    tone: "high",
    Icon: Briefcase,
  },
  {
    label: "Мобильные сервисы",
    hint: "Заявки ~3,5%",
    url: "https://www.calm.com",
    tone: "violet",
    Icon: Smartphone,
  },
  {
    label: "Онлайн-курсы",
    hint: "Заявки ~2,8%",
    url: "https://www.duolingo.com",
    tone: "mid",
    Icon: GraduationCap,
  },
] as const;
