// 弹层共享样式:遮罩 + 面板基础类,Modal/Drawer/ConfirmDialog 复用。
export const overlayCls =
  "fixed inset-0 z-[var(--z-modal)] bg-black/55 backdrop-blur-[2px] data-[state=open]:animate-[penai-fade-in_.15s_ease-out]";

export const panelCls = "border border-line bg-overlay shadow-pop outline-none";
