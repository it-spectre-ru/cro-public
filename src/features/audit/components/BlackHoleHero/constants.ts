import { BadgeDollarSign, BadgeRussianRuble, FileText, PhoneIncoming } from "lucide-react";

export const icons = {
  form: FileText,
  phone: PhoneIncoming,
  rub: BadgeRussianRuble,
  usd: BadgeDollarSign,
};
export const slots = Array.from({ length: 10 }, (_, i) => i);
