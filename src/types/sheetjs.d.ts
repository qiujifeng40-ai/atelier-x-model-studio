// Use the same SheetJS ESM entry in Node and Vite. The package points
// its declarations at the root, but omits them for its ESM subpath.
declare module 'xlsx/xlsx.mjs' {
  export * from 'xlsx'
}
