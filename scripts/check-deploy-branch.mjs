/**
 * Only the main branch may become the live site (shravssareecollection.vercel.app).
 * `npm run build` runs this first; on Vercel, a production build of any other branch stops here
 * with an error, so the live site keeps serving the last deployment from main. That covers
 * "Promote to Production" on a dev
 * deployment (Vercel rebuilds it as a production build) and `vercel --prod` from another branch.
 * Preview builds (the dev site) and local builds are not affected.
 */
const {VERCEL, VERCEL_ENV, VERCEL_GIT_COMMIT_REF} = process.env;

if (VERCEL === '1' && VERCEL_ENV === 'production' && VERCEL_GIT_COMMIT_REF !== 'main') {
  console.error(
    `Stopped: this is a production build of "${VERCEL_GIT_COMMIT_REF || 'no Git branch'}", ` +
      'but only main goes live. Merge into main to publish it.',
  );
  process.exit(1);
}
