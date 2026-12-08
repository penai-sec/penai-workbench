import { describe, expect, it } from "vitest";
import { z } from "zod";
import { zodResolver } from "./zodResolver";

const schema = z.object({
  target: z.string().min(1, "目标不能为空"),
  port: z.number().int().min(1).max(65535),
});

describe("zodResolver", () => {
  it("合法值原样返回", async () => {
    const resolve = zodResolver(schema);
    const result = await resolve({ target: "192.168.31.0/24", port: 8080 }, undefined, {} as never);
    expect(result.errors).toEqual({});
    expect(result.values).toEqual({ target: "192.168.31.0/24", port: 8080 });
  });

  it("非法值按字段聚合错误信息", async () => {
    const resolve = zodResolver(schema);
    const result = await resolve({ target: "", port: 99999 }, undefined, {} as never);
    expect(result.values).toEqual({});
    expect((result.errors.target as { message: string }).message).toBe("目标不能为空");
    expect(result.errors.port).toBeDefined();
  });
});
