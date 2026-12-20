import * as React from "react";
import { cn } from "@/lib/cn";
import * as ProgressPrimitive from "@radix-ui/react-progress";

function Progress({
  className,
  value,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  return (
    <ProgressPrimitive.Root
      value={value}
      data-slot="progress"
      className={cn("cn-progress relative flex w-full items-center overflow-hidden", className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className="cn-progress-indicator size-full flex-1"
        style={{ transform: `translateX(var(--progress-offset, ${(value ?? 0) - 100}%))` }}
      />
    </ProgressPrimitive.Root>
  );
}

export { Progress };
