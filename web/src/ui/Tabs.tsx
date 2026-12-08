import * as RTabs from "@radix-ui/react-tabs";
import { cn } from "./cn";

// 下划线式 Tabs;Radix 默认卸载非激活面板,需要保活时在 Content 上传 forceMount。
export const Tabs = {
  Root: RTabs.Root,

  List: ({ className, ...props }: RTabs.TabsListProps) => (
    <RTabs.List
      className={cn(
        "flex max-w-full items-center gap-1 border-b border-line overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
      {...props}
    />
  ),

  Trigger: ({ className, ...props }: RTabs.TabsTriggerProps) => (
    <RTabs.Trigger
      className={cn(
        "-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-[13px] text-ink-2 outline-none transition-colors hover:text-ink data-[state=active]:border-accent data-[state=active]:font-medium data-[state=active]:text-ink [&_svg]:size-3.5",
        className,
      )}
      {...props}
    />
  ),

  Content: ({ className, ...props }: RTabs.TabsContentProps) => (
    <RTabs.Content className={cn("outline-none", className)} {...props} />
  ),
};
