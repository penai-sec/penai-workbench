import React from "react";

export function WeComIcon({ className = "size-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="23" fill="#F4F8FE" />
      <path
        d="M23.5 13C16.6 13 11 18.1 11 24.4c0 3.6 1.8 6.9 4.7 9l-.8 3.6 4-1.8c1.4.5 3 .8 4.6.8 6.9 0 12.5-5.1 12.5-11.4S30.4 13 23.5 13z"
        stroke="#2B7AFB"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="19.5" cy="21.5" r="2" fill="#2B7AFB" />
      <circle cx="27.5" cy="21.5" r="2" fill="#2B7AFB" />
      <path
        d="M32 23c.5-.3 1.2-.5 1.9-.5 3.3 0 6 2.4 6 5.4 0 1.7-.9 3.2-2.3 4.2l.4 1.9-2-1c-.6.2-1.3.4-2 .4-1.2 0-2.3-.3-3.2-.9"
        stroke="#33D075"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="34" cy="30" r="2" fill="#FDB400" />
      <circle cx="14" cy="25" r="2" fill="#E45649" />
    </svg>
  );
}

export function WeChatIcon({ className = "size-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="23" fill="#F0FBF3" />
      {/* 大气泡 */}
      <path
        d="M21.5 14C15.1 14 10 18.7 10 24.5c0 3.2 1.5 6.1 4 8l-.9 3.5 4.1-1.8c1.3.5 2.8.8 4.3.8 6.4 0 11.5-4.7 11.5-10.5S27.9 14 21.5 14z"
        fill="#07C160"
      />
      <circle cx="16.5" cy="21.5" r="1.7" fill="#FFFFFF" />
      <circle cx="25.5" cy="21.5" r="1.7" fill="#FFFFFF" />
      {/* 小气泡 */}
      <path
        d="M29 23c-5.2 0-9.5 3.7-9.5 8.3 0 2.6 1.4 5 3.6 6.5l-.7 2.7 3.2-1.4c1.1.4 2.2.6 3.4.6 5.2 0 9.5-3.7 9.5-8.3S34.2 23 29 23z"
        fill="#05A34F"
      />
      <circle cx="25" cy="29.5" r="1.4" fill="#FFFFFF" />
      <circle cx="32" cy="29.5" r="1.4" fill="#FFFFFF" />
    </svg>
  );
}

export function FeishuIcon({ className = "size-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="23" fill="#F0F8FF" />
      <path
        d="M13.5 31.5L25 14l5.5 8.5-17 9z"
        fill="#00D6B9"
      />
      <path
        d="M17 33.5l17-10.5-8.5 13-8.5-2.5z"
        fill="#3370FF"
      />
      <path
        d="M13.5 31.5l19-15.5-5.5 18-13.5-2.5z"
        fill="#1456F0"
        fillOpacity="0.85"
      />
    </svg>
  );
}

export function QQIcon({ className = "size-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="23" fill="#FDF7F7" />
      {/* 企鹅身体 */}
      <path
        d="M24 11c-5.8 0-9.5 4.5-9.5 11 0 3 .8 5.6 1.5 7.5-.8 1.4-2.5 3.5-3 5.5-.3 1.2.4 2.2 1.6 2 2.2-.4 5.4-2.2 6.5-3.3 1 .4 2 .6 2.9.6s1.9-.2 2.9-.6c1.1 1.1 4.3 2.9 6.5 3.3 1.2.2 1.9-.8 1.6-2-.5-2-2.2-4.1-3-5.5.7-1.9 1.5-4.5 1.5-7.5 0-6.5-3.7-11-9.5-11z"
        fill="#1A1A1A"
      />
      {/* 白肚子 */}
      <ellipse cx="24" cy="27" rx="6.5" ry="7.5" fill="#FFFFFF" />
      {/* 红围巾 */}
      <path
        d="M15.5 22.5c2 2 5 2.5 8.5 2.5s6.5-.5 8.5-2.5c.8 1.3 1 2.5.5 3-2 1.5-5 2-9 2s-7-.5-9-2c-.5-.5-.3-1.7.5-3z"
        fill="#E82A2A"
      />
      <path
        d="M28 23.5c.5 1.5 1.2 3.5 1.5 5.5l-3.5-.5c-.3-1.8-.8-3.5-1-5l3 0z"
        fill="#D61818"
      />
      {/* 眼睛 */}
      <ellipse cx="20.5" cy="18" rx="1.5" ry="2.2" fill="#FFFFFF" />
      <ellipse cx="27.5" cy="18" rx="1.5" ry="2.2" fill="#FFFFFF" />
      <circle cx="21" cy="18" r="1.1" fill="#1A1A1A" />
      <circle cx="27" cy="18" r="1.1" fill="#1A1A1A" />
      {/* 嘴巴 */}
      <path
        d="M21 20.8c1.2.8 4.8.8 6 0-.6 1.4-2.2 2.2-3 2.2s-2.4-.8-3-2.2z"
        fill="#FFA800"
      />
    </svg>
  );
}

export function DingTalkIcon({ className = "size-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="23" fill="#F0F7FF" />
      <path
        d="M13 22.5c2.5-3.5 7.5-7.5 16-8.5-1.5 3.5-3.5 6-6.5 8l10.5-2.5c-3 5-7.5 8.5-12.5 10.5 2-2 3.5-4 4-6l-9 3.5 1.5 7c-4-4-5-8.5-4-12z"
        fill="#0089FF"
      />
      <path
        d="M21 21l3-7.5c2.5.5 4.5 1.5 6 3-1.5 2-3.5 3.5-6 4.5h-3z"
        fill="#38A5FF"
      />
    </svg>
  );
}

export function getImBotIcon(botType: string, className?: string) {
  switch (botType) {
    case "wecom":
      return <WeComIcon className={className} />;
    case "wechat":
      return <WeChatIcon className={className} />;
    case "feishu":
      return <FeishuIcon className={className} />;
    case "qq":
      return <QQIcon className={className} />;
    case "dingtalk":
      return <DingTalkIcon className={className} />;
    default:
      return <WeComIcon className={className} />;
  }
}
