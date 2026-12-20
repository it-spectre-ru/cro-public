import type { ComponentProps, ReactNode } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import * as Popover from "@radix-ui/react-popover";
import * as Tooltip from "@radix-ui/react-tooltip";
import * as Toast from "@radix-ui/react-toast";
import { CheckCircle, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export function Tabs(props: ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" {...props} />;
}
export function TabsList(props: ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List data-slot="tabs-list" {...props} />;
}
export function TabsTrigger(props: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return <TabsPrimitive.Trigger data-slot="tabs-trigger" {...props} />;
}
export function TabsContent(props: ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" {...props} />;
}
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("rounded-xl bg-slate-100 motion-safe:animate-pulse", className)}
      {...props}
    />
  );
}
export function Accordion(props: ComponentProps<typeof AccordionPrimitive.Root>) {
  return <AccordionPrimitive.Root data-slot="accordion" {...props} />;
}
export function AccordionItem({
  value,
  heading,
  children,
}: {
  value: string;
  heading: ReactNode;
  children: ReactNode;
}) {
  return (
    <AccordionPrimitive.Item value={value} data-slot="accordion-item">
      <AccordionPrimitive.Header>
        <AccordionPrimitive.Trigger data-slot="accordion-trigger">
          {heading}
          <ChevronDown size={18} aria-hidden />
        </AccordionPrimitive.Trigger>
      </AccordionPrimitive.Header>
      <AccordionPrimitive.Content data-slot="accordion-content">
        {children}
      </AccordionPrimitive.Content>
    </AccordionPrimitive.Item>
  );
}

export function InfoPopover({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content data-slot="explanation" sideOffset={8} collisionPadding={16}>
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function Hint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip.Provider delayDuration={200}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content data-slot="explanation" sideOffset={8} collisionPadding={16}>
            {label}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
export function Notice({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider duration={3500}>
      <Toast.Root data-slot="notice">
        <CheckCircle size={18} aria-hidden />
        <Toast.Description>{children}</Toast.Description>
      </Toast.Root>
      <Toast.Viewport data-slot="notices" />
    </Toast.Provider>
  );
}
