// GitHub project Pages and standalone hosts use the same build.
export const APP_BASE = new URL(import.meta.env.BASE_URL, document.baseURI)
  .href;
export const assetUrl = (path: string) =>
  new URL(path.replace(/^\/+/, ""), APP_BASE).href;
