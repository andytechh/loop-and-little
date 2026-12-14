import type {NextConfig} from 'next';
const config:NextConfig={poweredByHeader:false,...(process.env.LOOP_ADMIN_PREVIEW_DIST==='1'?{distDir:process.env.LOOP_ADMIN_PREVIEW_SLOT==='b'?'.next-loop-admin-b':'.next-loop-admin'}:process.env.LOOP_DEV_TEST_DIST==='1'?{distDir:'.next-loop-test'}:{})};
export default config;
