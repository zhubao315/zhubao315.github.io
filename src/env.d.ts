/// <reference types="astro/client" />

// 本站不安装 posthog-js；window.posthog 是自研公开 SDK 包装注入的最小接口。
interface PostHogClient {
  capture: (eventName: string, properties?: Record<string, unknown>) => void;
  logger?: {
    info: (message: string, properties?: Record<string, unknown>) => void;
  };
}

declare global {
  interface Window {
    posthog?: PostHogClient;
  }
}

export {};
