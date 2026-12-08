import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { ThemeProvider, useTheme } from "./theme";

function Probe() {
  const { theme, effective, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="choice">{theme}</span>
      <span data-testid="effective">{effective}</span>
      <button type="button" onClick={() => setTheme("light")}>
        to-light
      </button>
      <button type="button" onClick={() => setTheme("system")}>
        to-system
      </button>
    </div>
  );
}

describe("ThemeProvider", () => {
  it("默认跟随系统并使用系统浅色", () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("choice").textContent).toBe("system");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("切换浅色并持久化选择", () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    act(() => {
      screen.getByText("to-light").click();
    });
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("penai-theme")).toBe("light");
  });

  it("system 模式跟随 matchMedia", () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    act(() => {
      screen.getByText("to-system").click();
    });
    // 测试环境 matchMedia.matches = false → 浅色
    expect(screen.getByTestId("effective").textContent).toBe("light");
  });
});
