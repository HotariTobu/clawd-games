declare const __BASE_PATH__: string;

export const homeURL =
  typeof __BASE_PATH__ === "undefined" ? "/" : __BASE_PATH__;
