import { useState, useMemo } from "react";
import * as RPopover from "@radix-ui/react-popover";
import { Check, Search, X } from "lucide-react";
import { cn } from "./cn";

// 通用现代化多选组件：下拉搜索、批量操作、成员头像徽章与浮层宽度自适应
export function MultiSelect({
  value,
  onChange,
  options,
  placeholder = "请选择",
  disabled,
  className,
  ariaLabel,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  options: Array<{ value: string; label: string; description?: string }>;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = search.toLowerCase();
    return options.filter(
      (opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q)
    );
  }, [options, search]);

  const selectedOptions = useMemo(() => {
    return value
      .map((v) => options.find((opt) => opt.value === v) ?? { value: v, label: v })
      .filter(Boolean);
  }, [value, options]);

  const toggle = (optionValue: string) => {
    onChange(
      value.includes(optionValue)
        ? value.filter((v) => v !== optionValue)
        : [...value, optionValue]
    );
  };

  const removeTag = (optionValue: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(value.filter((v) => v !== optionValue));
  };

  const selectAll = () => {
    const allFilteredValues = filteredOptions.map((o) => o.value);
    const combined = Array.from(new Set([...value, ...allFilteredValues]));
    onChange(combined);
  };

  const clearAll = () => {
    onChange([]);
  };

  return (
    <RPopover.Root open={open} onOpenChange={setOpen}>
      <RPopover.Trigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn(
            "flex min-h-[36px] w-full items-center justify-between gap-2 rounded-md border border-line-strong bg-elevated px-2.5 py-1.5 text-left text-[13px] text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent-soft disabled:cursor-not-allowed disabled:opacity-45 hover:border-accent/60",
            className
          )}
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            {selectedOptions.length === 0 ? (
              <span className="text-ink-3 select-none">{placeholder}</span>
            ) : (
              selectedOptions.map((opt) => (
                <span
                  key={opt.value}
                  className="inline-flex items-center gap-1 rounded bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent border border-accent/20"
                >
                  <span className="max-w-[140px] truncate">{opt.label}</span>
                  {!disabled && (
                    <span
                      role="button"
                      aria-label={`移除 ${opt.label}`}
                      onClick={(e) => removeTag(opt.value, e)}
                      className="cursor-pointer rounded-full p-0.5 hover:bg-accent/20 transition-colors"
                    >
                      <X className="size-2.5" />
                    </span>
                  )}
                </span>
              ))
            )}
          </div>
          <span className="shrink-0 text-ink-3 text-xs">▾</span>
        </button>
      </RPopover.Trigger>
      <RPopover.Portal>
        <RPopover.Content
          sideOffset={5}
          align="start"
          style={{ zIndex: "var(--z-popover, 80)" }}
          className="z-[80] w-[var(--radix-popover-trigger-width)] min-w-[280px] rounded-lg border border-line bg-overlay p-2 shadow-pop"
        >
          {/* 搜索框 */}
          {options.length > 3 && (
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" />
              <input
                type="text"
                placeholder="搜索成员或选项..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 w-full rounded-md border border-line bg-surface pl-8 pr-7 text-xs text-ink outline-none transition focus:border-accent focus:ring-1 focus:ring-accent"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink text-xs p-0.5"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          )}

          {/* 快捷操作区 */}
          {options.length > 1 && (
            <div className="flex items-center justify-between px-1 pb-1.5 mb-1 border-b border-line text-[11px] text-ink-3">
              <span>已选 {value.length} / {options.length} 项</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={selectAll}
                  className="hover:text-accent transition-colors cursor-pointer"
                >
                  全选
                </button>
                <span className="text-line">|</span>
                <button
                  type="button"
                  onClick={clearAll}
                  className="hover:text-danger transition-colors cursor-pointer"
                >
                  清空
                </button>
              </div>
            </div>
          )}

          {/* 选项列表 */}
          <div className="max-h-60 overflow-y-auto flex flex-col gap-0.5 pr-0.5">
            {filteredOptions.length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-3">
                {search ? "没有找到匹配项" : "暂无可选项"}
              </p>
            ) : (
              filteredOptions.map((option) => {
                const checked = value.includes(option.value);
                const initial = (option.label || option.value).slice(0, 1).toUpperCase();
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => toggle(option.value)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] outline-none transition-colors",
                      checked
                        ? "bg-accent/10 text-accent font-medium"
                        : "text-ink hover:bg-hover"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded border transition-colors",
                        checked
                          ? "border-accent bg-accent text-on-accent"
                          : "border-line-strong bg-surface"
                      )}
                    >
                      {checked && <Check className="size-3" strokeWidth={3} />}
                    </span>
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[10px] font-semibold text-accent">
                      {initial}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  </button>
                );
              })
            )}
          </div>
        </RPopover.Content>
      </RPopover.Portal>
    </RPopover.Root>
  );
}
