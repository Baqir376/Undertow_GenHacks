// Static export: the whole site is plain files, so any free host can serve it.
// Set BASE_PATH=/undertow when hosting under a sub-path such as GitHub Pages.
const basePath = process.env.BASE_PATH ?? '';
export default { output: 'export', trailingSlash: true, basePath, images: { unoptimized: true }, env: { NEXT_PUBLIC_BASE: basePath }, devIndicators: false };
