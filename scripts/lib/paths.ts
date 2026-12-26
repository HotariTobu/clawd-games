import { resolve } from "node:path";

export const root = resolve(import.meta.dir, "../..");
export const projectPath = (...paths: string[]) => resolve(root, ...paths);
