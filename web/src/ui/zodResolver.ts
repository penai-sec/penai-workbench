import type { FieldErrors, FieldValues, Resolver } from "react-hook-form";

// 自带的 zod 适配器:react-hook-form 官方 @hookform/resolvers 会拖进 effect 等
// 可选 peer 依赖树,这里只需要 safeParse 一个能力,15 行搞定且兼容 zod 3/4。
interface ZodLikeSchema {
  safeParse(
    data: unknown,
  ):
    | { success: true; data: unknown }
    | { success: false; error: { issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string; code?: string }> } };
}

export function zodResolver<TValues extends FieldValues>(
  schema: ZodLikeSchema,
): Resolver<TValues> {
  const resolver = async (values: TValues) => {
    const result = schema.safeParse(values);
    if (result.success) {
      return { values, errors: {} };
    }
    const errors: FieldErrors<TValues> = {};
    for (const issue of result.error.issues) {
      const path = issue.path.map(String).join(".");
      const key = (path || "root") as keyof FieldErrors<TValues>;
      if (!errors[key]) {
        errors[key] = { type: issue.code ?? "validation", message: issue.message } as never;
      }
    }
    return { values: {}, errors };
  };
  // RHF 的 ResolverResult 对成功/失败两分支的 values 类型要求不同,这里统一断言。
  return resolver as Resolver<TValues>;
}
