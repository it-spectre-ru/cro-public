import type { ComponentProps } from "react";
import { Button } from "./primitives";

export function ButtonLink({ variant, ...props }: ComponentProps<"a"> & Pick<ComponentProps<typeof Button>, "variant">) {
  return (
    <Button asChild variant={variant}>
      <a {...props} />
    </Button>
  );
}
