import * as RSwitch from "@radix-ui/react-switch";
import * as RCheckbox from "@radix-ui/react-checkbox";
import { forwardRef } from "react";
import { Check, Minus } from "lucide-react";
import { cn } from "./cn";

export const Switch = forwardRef<HTMLButtonElement, RSwitch.SwitchProps>(function Switch(
  { className, ...props },
  ref,
) {
  return (
    <RSwitch.Root
      ref={ref}
      className={cn(
        "inline-flex h-5 w-[34px] shrink-0 cursor-pointer items-center rounded-full border border-line-strong bg-hover outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/60 data-[state=checked]:border-transparent data-[state=checked]:bg-accent disabled:cursor-not-allowed disabled:opacity-45",
        className,
      )}
      {...props}
    >
      <RSwitch.Thumb className="pointer-events-none block size-3.5 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-[16px]" />
    </RSwitch.Root>
  );
});

export const Checkbox = forwardRef<HTMLButtonElement, RCheckbox.CheckboxProps>(function Checkbox(
  { className, ...props },
  ref,
) {
  return (
    <RCheckbox.Root
      ref={ref}
      className={cn(
        "flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-[5px] border border-line-strong bg-elevated outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/60 data-[state=checked]:border-transparent data-[state=checked]:bg-accent data-[state=indeterminate]:border-transparent data-[state=indeterminate]:bg-accent disabled:cursor-not-allowed disabled:opacity-45",
        className,
      )}
      {...props}
    >
      <RCheckbox.Indicator className="text-on-accent">
        {props.checked === "indeterminate" ? <Minus className="size-3" /> : <Check className="size-3" strokeWidth={3} />}
      </RCheckbox.Indicator>
    </RCheckbox.Root>
  );
});
